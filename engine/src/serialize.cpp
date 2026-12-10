// serialize.cpp - a scene as plain text, and back.
//   entity Player            one block per entity, parents first
//     parent 0               number of the parent block, -1 for none
//     [Transform]
//       position 0 1 0
// A field that is missing from the file keeps its default, so old files still load after you add one.
// Lesson: serialization
#include "scene.h"
#include <sstream>
#include <fstream>
#include <map>

struct Writer
{
    std::ostringstream& out;
    bool editing() { return false; }
    void key(const char* k) { std::string s = k; for (char& c : s) if (c == ' ') c = '_'; out << "    " << s << ' '; }
    bool number(const char* k, float& v, float, float) { key(k); out << v << '\n'; return false; }
    bool whole(const char* k, int& v, int, int) { key(k); out << v << '\n'; return false; }
    bool flag(const char* k, bool& v) { key(k); out << (v ? 1 : 0) << '\n'; return false; }
    bool vec3(const char* k, Vec3& v, float) { key(k); out << v.x << ' ' << v.y << ' ' << v.z << '\n'; return false; }
    bool color(const char* k, Vec3& v) { return vec3(k, v, 0); }
    bool choice(const char* k, int& v, const std::vector<const char*>& names) { key(k); out << (v >= 0 && v < (int)names.size() ? names[v] : "?") << '\n'; return false; }
    bool mesh(const char* k, std::string& v) { key(k); out << v << '\n'; return false; }
    bool texture(const char* k, std::string& v) { key(k); out << v << '\n'; return false; }
};

struct Reader
{
    std::map<std::string, std::string> values;
    bool editing() { return false; }
    const char* find(const char* k)
    {
        std::string s = k;
        for (char& c : s) if (c == ' ') c = '_';
        auto it = values.find(s);
        return it == values.end() ? nullptr : it->second.c_str();
    }
    bool number(const char* k, float& v, float, float) { const char* s = find(k); if (s) v = (float)atof(s); return s != nullptr; }
    bool whole(const char* k, int& v, int, int) { const char* s = find(k); if (s) v = atoi(s); return s != nullptr; }
    bool flag(const char* k, bool& v) { const char* s = find(k); if (s) v = atoi(s) != 0; return s != nullptr; }
    bool vec3(const char* k, Vec3& v, float) { const char* s = find(k); return s && sscanf_s(s, "%f %f %f", &v.x, &v.y, &v.z) == 3; }
    bool color(const char* k, Vec3& v) { return vec3(k, v, 0); }
    bool choice(const char* k, int& v, const std::vector<const char*>& names)
    {
        const char* s = find(k);
        for (int i = 0; s && i < (int)names.size(); i++) if (strcmp(names[i], s) == 0) { v = i; return true; }
        return false;
    }
    bool mesh(const char* k, std::string& v) { const char* s = find(k); if (s) v = s; return s != nullptr; }
    bool texture(const char* k, std::string& v) { return mesh(k, v); }
};

static std::string saveList(Scene& scene, const std::vector<Entity>& list, bool withEnvironment)
{
    std::ostringstream out;
    Writer w{ out };
    if (withEnvironment) { out << "environment\n  [Environment]\n"; reflect(scene.environment, w); }
    for (Entity e : list)
    {
        Entity parent = scene.nodes.get(e)->parent;
        int at = -1;
        for (size_t i = 0; i < list.size(); i++) if (list[i] == parent) at = (int)i;
        out << "entity " << scene.name(e) << "\n  parent " << at << '\n';
        scene.eachPool([&](auto& pool)
        {
            if (auto* c = pool.get(e)) { out << "  [" << c->NAME << "]\n"; reflect(*c, w); }
        });
    }
    return out.str();
}

static void startOf(std::string& s) { size_t i = s.find_first_not_of(" \t"); s = i == std::string::npos ? "" : s.substr(i); while (!s.empty() && (s.back() == '\r' || s.back() == ' ')) s.pop_back(); }

static std::vector<Entity> loadList(Scene& scene, const std::string& text, Entity parentOfRoots)
{
    std::vector<Entity> list;
    std::istringstream in(text);
    std::string line, component;
    Reader reader;

    auto finish = [&]()                     // the component block ended: create it and fill it
    {
        if (component == "Environment") reflect(scene.environment, reader);
        else if (!component.empty() && !list.empty())
        {
            bool known = false;
            scene.eachPool([&](auto& pool)
            {
                using T = std::decay_t<decltype(pool.data[0])>;
                if (component == T::NAME) { reflect(pool.add(list.back()), reader); known = true; }
            });
            if (!known) logWarning("Unknown component [%s] was skipped", component.c_str());
        }
        component.clear();
        reader.values.clear();
    };
    while (std::getline(in, line))
    {
        startOf(line);
        if (line.empty()) continue;
        if (line.compare(0, 7, "entity ") == 0) { finish(); list.push_back(scene.create(line.substr(7), parentOfRoots)); }
        else if (line == "environment") finish();
        else if (line[0] == '[') { finish(); component = line.substr(1, line.find(']') - 1); }
        else
        {
            size_t space = line.find(' ');
            std::string key = line.substr(0, space), value = space == std::string::npos ? "" : line.substr(space + 1);
            if (component.empty() && key == "parent")
            {
                int at = atoi(value.c_str());
                if (at >= 0 && at < (int)list.size() - 1)
                {
                    // the transform is read later, so a plain re-link is enough here
                    Entity e = list.back();
                    std::vector<Entity>& from = scene.alive(parentOfRoots) ? scene.nodes.get(parentOfRoots)->children : scene.roots;
                    from.pop_back();
                    scene.nodes.get(list[at])->children.push_back(e);
                    scene.nodes.get(e)->parent = list[at];
                }
            }
            else reader.values[key] = value;
        }
    }
    finish();
    return list;
}

std::string saveScene(Scene& scene) { return saveList(scene, scene.inOrder(), true); }

bool loadScene(Scene& scene, const std::string& text)
{
    scene.clear();
    loadList(scene, text, NO_ENTITY);
    scene.updateWorld();
    return true;
}

static void branch(Scene& s, Entity e, std::vector<Entity>& out) { out.push_back(e); for (Entity c : s.nodes.get(e)->children) branch(s, c, out); }

std::string saveBranch(Scene& scene, Entity root)
{
    std::vector<Entity> list;
    branch(scene, root, list);
    return saveList(scene, list, false);
}
Entity loadBranch(Scene& scene, const std::string& text, Entity parent)
{
    std::vector<Entity> list = loadList(scene, text, parent);
    return list.empty() ? NO_ENTITY : list[0];
}

bool writeFile(const std::string& path, const std::string& text)
{
    std::ofstream f(path, std::ios::binary);
    f << text;
    if (!f) logError("Could not write %s", path.c_str());
    return (bool)f;
}
bool readFile(const std::string& path, std::string& text)
{
    std::ifstream f(path, std::ios::binary);
    if (!f) { logError("Could not read %s", path.c_str()); return false; }
    std::ostringstream all;
    all << f.rdbuf();
    text = all.str();
    return true;
}
