// scene.cpp - creating, destroying and parenting entities, and the world matrices of the tree.
#include "scene.h"

Entity Scene::create(const std::string& name, Entity parent)
{
    Entity e;
    if (!freeSlots.empty()) { e.index = freeSlots.back(); freeSlots.pop_back(); }
    else { e.index = (uint32_t)generations.size(); generations.push_back(0); }
    e.generation = generations[e.index];

    Node& n = nodes.add(e);
    n.name = name;
    n.parent = parent;
    add<Transform>(e);
    if (alive(parent)) nodes.get(parent)->children.push_back(e);
    else roots.push_back(e);
    return e;
}

static void eraseFrom(std::vector<Entity>& list, Entity e)
{
    for (size_t i = 0; i < list.size(); i++)
        if (list[i] == e) { list.erase(list.begin() + i); return; }
}

void Scene::destroy(Entity e)
{
    if (!alive(e)) return;
    std::vector<Entity> children = nodes.get(e)->children;      // a copy: the list changes while we walk it
    for (Entity c : children) destroy(c);

    Entity parent = nodes.get(e)->parent;
    eraseFrom(alive(parent) ? nodes.get(parent)->children : roots, e);
    nodes.remove(e);
    eachPool([&](auto& p) { p.remove(e); });
    generations[e.index]++;                                     // every old handle to this slot is now stale
    freeSlots.push_back(e.index);
}

bool Scene::isInside(Entity e, Entity ancestor)
{
    while (alive(e)) { if (e == ancestor) return true; e = nodes.get(e)->parent; }
    return false;
}

Mat4 Scene::parentWorld(Entity e)
{
    Entity p = nodes.get(e)->parent;
    if (!alive(p)) return Mat4();
    Transform* t = get<Transform>(p);
    return parentWorld(p) * compose(t->position, t->rotation, t->scale);
}

bool Scene::setParent(Entity e, Entity parent, int at)
{
    if (!alive(e) || isInside(parent, e)) return false;         // an object cannot go inside its own child
    Transform* t = get<Transform>(e);
    Mat4 world = parentWorld(e) * compose(t->position, t->rotation, t->scale);

    Node* n = nodes.get(e);
    eraseFrom(alive(n->parent) ? nodes.get(n->parent)->children : roots, e);
    std::vector<Entity>& list = alive(parent) ? nodes.get(parent)->children : roots;
    list.insert(at < 0 || at > (int)list.size() ? list.end() : list.begin() + at, e);
    n->parent = parent;

    Quat q;
    decompose(inverse(parentWorld(e)) * world, t->position, q, t->scale);
    t->setRotation(q);
    return true;
}

void Scene::updateWorld()
{
    // Depth first with our own stack, parent before child
    struct Item { Entity e; Mat4 parent; };
    static std::vector<Item> stack;
    stack.clear();
    for (Entity e : roots) stack.push_back({ e, Mat4() });
    while (!stack.empty())
    {
        Item it = stack.back();
        stack.pop_back();
        Transform* t = pool<Transform>().get(it.e);
        t->world = it.parent * compose(t->position, t->rotation, t->scale);
        for (Entity c : nodes.get(it.e)->children) stack.push_back({ c, t->world });
    }
}

static void collect(Scene& s, Entity e, std::vector<Entity>& out)
{
    out.push_back(e);
    for (Entity c : s.nodes.get(e)->children) collect(s, c, out);
}
std::vector<Entity> Scene::inOrder()
{
    std::vector<Entity> out;
    for (Entity e : roots) collect(*this, e, out);
    return out;
}

void Scene::clear()
{
    std::vector<Entity> all = roots;
    for (Entity e : all) destroy(e);
    doomed.clear();
    environment = Environment();
    score = 0;
}
