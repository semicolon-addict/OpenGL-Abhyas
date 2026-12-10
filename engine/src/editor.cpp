// editor.cpp - panels and commands. The gizmo and the camera are in viewport.cpp
#include "editor.h"
#include <filesystem>
#include <ctype.h>
namespace fs = std::filesystem;

// ================================================================ the Inspector's version of "reflect"
// Writer puts a field in a file, Reader takes it out, this one draws a widget for it.
struct Inspector
{
    bool any = false;
    bool editing() { return true; }
    void label(const char* k)
    {
        ImGui::TableNextRow();
        ImGui::TableNextColumn();
        std::string s = k;
        s[0] = (char)toupper(s[0]);
        ImGui::AlignTextToFramePadding();
        ImGui::TextUnformatted(s.c_str());
        ImGui::TableNextColumn();
        ImGui::SetNextItemWidth(-FLT_MIN);
        ImGui::PushID(k);
    }
    bool done(bool changed) { ImGui::PopID(); any |= changed; return changed; }
    bool number(const char* k, float& v, float low, float high)
    {
        label(k);
        float speed = std::max((high - low) / 400.0f, 0.001f);
        return done(ImGui::DragFloat("##v", &v, speed, low, high, "%.3g", ImGuiSliderFlags_AlwaysClamp));
    }
    bool whole(const char* k, int& v, int low, int high) { label(k); return done(ImGui::DragInt("##v", &v, 0.2f, low, high)); }
    bool flag(const char* k, bool& v) { label(k); return done(ImGui::Checkbox("##v", &v)); }
    bool color(const char* k, Vec3& v) { label(k); return done(ImGui::ColorEdit3("##v", &v.x)); }
    bool vec3(const char* k, Vec3& v, float speed)
    {
        label(k);
        bool changed = false;
        float w = (ImGui::GetContentRegionAvail().x - 8) / 3;
        const ImVec4 tint[3] = { { 0.85f, 0.30f, 0.30f, 1 }, { 0.40f, 0.75f, 0.30f, 1 }, { 0.30f, 0.50f, 0.95f, 1 } };
        for (int i = 0; i < 3; i++)
        {
            ImGui::PushID(i);
            if (i) ImGui::SameLine(0, 4);
            ImGui::SetNextItemWidth(w);
            changed |= ImGui::DragFloat("##c", &v[i], speed, 0, 0, "%.2f");
            ImVec2 a = ImGui::GetItemRectMin(), b = ImGui::GetItemRectMax();
            ImGui::GetWindowDrawList()->AddRectFilled(a, { a.x + 3, b.y }, ImGui::GetColorU32(tint[i]), 2);
            ImGui::PopID();
        }
        return done(changed);
    }
    bool choice(const char* k, int& v, const std::vector<const char*>& names) { label(k); return done(ImGui::Combo("##v", &v, names.data(), (int)names.size())); }
    bool file(const char* k, std::string& v, const char* const* builtIn, int count, const char* endings)
    {
        label(k);
        bool changed = false;
        if (ImGui::BeginCombo("##v", v.empty() ? "none" : v.c_str()))
        {
            for (int i = 0; i < count; i++)
                if (ImGui::Selectable(builtIn[i][0] ? builtIn[i] : "none", v == builtIn[i])) { v = builtIn[i]; changed = true; }
            std::error_code error;
            for (auto& f : fs::recursive_directory_iterator("assets", error))
            {
                std::string path = fs::relative(f.path(), "assets").generic_string(), ending = f.path().extension().string();
                if (!ending.empty() && strstr(endings, ending.c_str()) && ImGui::Selectable(path.c_str(), v == path)) { v = path; changed = true; }
            }
            ImGui::EndCombo();
        }
        if (ImGui::BeginDragDropTarget())   // a file dragged here from the Project panel
        {
            if (const ImGuiPayload* p = ImGui::AcceptDragDropPayload("FILE"))
            {
                std::string path = (const char*)p->Data, ending = fs::path(path).extension().string();
                if (strstr(endings, ending.c_str())) { v = path.substr(7); changed = true; }       // without "assets/"
            }
            ImGui::EndDragDropTarget();
        }
        return done(changed);
    }
    bool mesh(const char* k, std::string& v) { static const char* names[] = { "cube", "sphere", "cylinder", "cone", "torus", "plane" }; return file(k, v, names, 6, ".obj"); }
    bool texture(const char* k, std::string& v) { static const char* names[] = { "", "checker" }; return file(k, v, names, 2, ".png.jpg.jpeg.bmp"); }
};

// ================================================================ commands
bool Editor::start()
{
    assets.start();
    if (!renderer.start()) return false;
    newScene();
    if (fs::exists("assets/scenes/sample.scene")) openScene("assets/scenes/sample.scene");
    return true;
}
void Editor::newScene()
{
    scene.clear();
    selected = NO_ENTITY;
    Entity sun = createObject("Sun"), cam = createObject("Camera");
    scene.get<Transform>(sun)->setEuler({ -50, 35, 0 });
    scene.get<Transform>(cam)->position = { 0, 4, 9 };
    scene.get<Transform>(cam)->setEuler({ -20, 0, 0 });
    camera.eye = { 8, 6, 12 };
    pivot = { 0, 1, 0 };
    camera.rotation = lookRotation(pivot - camera.eye);
    scenePath = "assets/scenes/untitled.scene";
    selected = NO_ENTITY;
    undoStack.clear(); redoStack.clear();
    committed = saveScene(scene);
    dirty = unsaved = false;
}
void Editor::openScene(const std::string& path)
{
    std::string text;
    if (mode != Edit) stop();
    if (!readFile(path, text)) return;
    loadScene(scene, text);
    scenePath = path;
    selected = NO_ENTITY;
    undoStack.clear(); redoStack.clear();
    committed = saveScene(scene);
    dirty = unsaved = false;
    logInfo("Opened %s with %d objects", path.c_str(), scene.nodes.size());
}
void Editor::saveSceneFile()
{
    if (mode != Edit) { logWarning("Stop the game before saving. Changes made while playing are thrown away"); return; }
    commitIfIdle();
    if (writeFile(scenePath, saveScene(scene))) { unsaved = false; logInfo("Saved %s", scenePath.c_str()); }
}

// Play works on the same scene. The text copy brings everything back on Stop
void Editor::play()
{
    if (mode != Edit) return;
    commitIfIdle();
    committed = saveScene(scene);
    game.begin();
    renderer.particles.clear();
    mode = Play;
    wantTab = 1;
    gameFocus = true;
    logInfo("Play");
}
void Editor::stop()
{
    if (mode == Edit) return;
    mode = Edit;
    restore(committed);
    renderer.particles.clear();
    wantTab = 0;
    gameFocus = false;
    logInfo("Stop after %d steps", game.steps);
}

void Editor::restore(const std::string& text)
{
    int at = -1;                            // handles change when the scene is rebuilt, the order does not
    std::vector<Entity> order = scene.inOrder();
    for (size_t i = 0; i < order.size(); i++) if (order[i] == selected) at = (int)i;
    loadScene(scene, text);
    order = scene.inOrder();
    selected = at >= 0 && at < (int)order.size() ? order[at] : NO_ENTITY;
}
// One drag of a slider changes the scene a hundred times but must be one undo step: wait until the mouse is released
void Editor::commitIfIdle()
{
    if (!dirty || mode != Edit || ImGui::IsAnyItemActive() || gizmoAxis >= 0) return;
    dirty = false;
    std::string now = saveScene(scene);
    if (now == committed) return;
    undoStack.push_back(committed);
    if (undoStack.size() > 100) undoStack.erase(undoStack.begin());
    redoStack.clear();                      // a new action ends the old future
    committed = now;
    unsaved = true;
}
void Editor::undo()
{
    commitIfIdle();
    if (mode != Edit || undoStack.empty()) return;
    redoStack.push_back(committed);
    committed = undoStack.back();
    undoStack.pop_back();
    restore(committed);
    unsaved = true;
}
void Editor::redo()
{
    if (mode != Edit || redoStack.empty()) return;
    undoStack.push_back(committed);
    committed = redoStack.back();
    redoStack.pop_back();
    restore(committed);
    unsaved = true;
}

Entity Editor::createObject(const char* kind, Entity parent)
{
    std::string k = kind;
    Entity e = scene.create(kind, parent);
    auto mesh = [&](const char* name) { scene.add<MeshRenderer>(e).mesh = name; };
    auto light = [&](int type, float intensity) { Light& l = scene.add<Light>(e); l.type = type; l.intensity = intensity; };
    if (k == "Cube") { mesh("cube"); scene.add<Collider>(e); }
    else if (k == "Sphere") { mesh("sphere"); scene.add<Collider>(e).shape = 1; }
    else if (k == "Cylinder") mesh("cylinder");
    else if (k == "Cone") mesh("cone");
    else if (k == "Torus") mesh("torus");
    else if (k == "Plane") mesh("plane");
    else if (k == "Sun") light(0, 3);
    else if (k == "Point Light") light(1, 12);
    else if (k == "Camera") scene.add<Camera>(e);
    else if (k == "Particles") scene.add<Emitter>(e);
    else if (k == "Terrain") { MeshRenderer& m = scene.add<MeshRenderer>(e); m.color = { 1, 1, 1 }; m.roughness = 0.95f; scene.add<Terrain>(e); }
    if (k != "Sun" && k != "Camera" && k != "Terrain" && !scene.alive(parent))
        scene.get<Transform>(e)->position = pivot;
    selected = e;
    changed();
    return e;
}
Entity Editor::duplicate(Entity e)
{
    if (!scene.alive(e)) return NO_ENTITY;
    Entity copy = loadBranch(scene, saveBranch(scene, e), scene.nodes.get(e)->parent);      // save and load is already a deep copy
    selected = copy;
    changed();
    return copy;
}
void Editor::remove(Entity e)
{
    if (!scene.alive(e)) return;
    scene.destroy(e);
    if (!scene.alive(selected)) selected = NO_ENTITY;
    changed();
}
void Editor::focusSelection()
{
    Transform* t = scene.get<Transform>(selected);
    if (!t) return;
    scene.updateWorld();
    float size = 1.5f;
    if (MeshRenderer* m = scene.get<MeshRenderer>(selected)) size = std::min(length(transformBox(t->world, assets.mesh(m->mesh).box).half()), 20.0f);
    pivot = t->world.column(3);
    camera.eye = pivot - rotate(camera.rotation, { 0, 0, -1 }) * std::max(size * 3.2f, 2.0f);
}

void Editor::shortcuts()
{
    ImGuiIO& io = ImGui::GetIO();
    if (ImGui::IsKeyPressed(ImGuiKey_F5, false)) { if (mode == Edit) play(); else stop(); }
    if (ImGui::IsKeyPressed(ImGuiKey_F6, false)) pause();
    if (io.WantTextInput) return;
    if (io.KeyCtrl)
    {
        if (ImGui::IsKeyPressed(ImGuiKey_Z)) undo();
        if (ImGui::IsKeyPressed(ImGuiKey_Y)) redo();
        if (ImGui::IsKeyPressed(ImGuiKey_S, false)) saveSceneFile();
        if (ImGui::IsKeyPressed(ImGuiKey_D, false)) duplicate(selected);
        if (ImGui::IsKeyPressed(ImGuiKey_P, false)) { if (mode == Edit) play(); else stop(); }
        return;
    }
    if (gameFocus && mode == Play) { if (ImGui::IsKeyPressed(ImGuiKey_Escape, false)) gameFocus = false; return; }
    if (ImGui::IsKeyPressed(ImGuiKey_Delete, false)) remove(selected);
    if (!ImGui::IsMouseDown(ImGuiMouseButton_Right))
    {
        if (ImGui::IsKeyPressed(ImGuiKey_W, false)) tool = Move;
        if (ImGui::IsKeyPressed(ImGuiKey_E, false)) tool = Rotate;
        if (ImGui::IsKeyPressed(ImGuiKey_R, false)) tool = Scale;
        if (ImGui::IsKeyPressed(ImGuiKey_F, false)) focusSelection();
    }
}

// ================================================================ layout
static bool panel(const char* title, float x, float y, float w, float h, ImGuiWindowFlags flags = 0)
{
    ImGui::SetNextWindowPos({ x, y });
    ImGui::SetNextWindowSize({ w, h });
    return ImGui::Begin(title, nullptr, ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoBringToFrontOnFocus | flags);
}
static void splitter(const char* id, float x, float y, float w, float h, float& size, float sign, float low, float high)
{
    ImGui::SetNextWindowPos({ x, y });
    ImGui::SetNextWindowSize({ w, h });
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, { 0, 0 });
    ImGui::PushStyleVar(ImGuiStyleVar_WindowMinSize, { 1, 1 });
    ImGui::Begin(id, nullptr, ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoBackground | ImGuiWindowFlags_NoSavedSettings);
    ImGui::InvisibleButton("drag", { w, h });
    if (ImGui::IsItemHovered() || ImGui::IsItemActive()) ImGui::SetMouseCursor(w < h ? ImGuiMouseCursor_ResizeEW : ImGuiMouseCursor_ResizeNS);
    if (ImGui::IsItemActive()) size = clamp(size + sign * (w < h ? ImGui::GetIO().MouseDelta.x : ImGui::GetIO().MouseDelta.y), low, high);
    ImGui::End();
    ImGui::PopStyleVar(2);
}

void Editor::frame(float dt)
{
    if (mode == Play)
    {
        ImGuiIO& io = ImGui::GetIO();
        bool listen = gameFocus && !io.WantTextInput;
        auto down = [&](ImGuiKey a, ImGuiKey b) { return listen && (ImGui::IsKeyDown(a) || ImGui::IsKeyDown(b)) ? 1.0f : 0.0f; };
        game.input.x = down(ImGuiKey_D, ImGuiKey_RightArrow) - down(ImGuiKey_A, ImGuiKey_LeftArrow);
        game.input.y = down(ImGuiKey_W, ImGuiKey_UpArrow) - down(ImGuiKey_S, ImGuiKey_DownArrow);
        game.input.jump = listen && ImGui::IsKeyDown(ImGuiKey_Space);
        game.update(scene, renderer, dt);
        if (!scene.alive(selected)) selected = NO_ENTITY;
    }
    scene.updateWorld();
    shortcuts();

    Timed timed("Editor UI");
    menuBar();
    ImVec2 size = ImGui::GetIO().DisplaySize;
    static bool first = true;               // bigger text on a high-DPI screen needs wider panels
    if (first) { first = false; float k = ImGui::GetFontSize() / 17; leftWidth *= k; rightWidth *= k; bottomHeight *= k; }
    float top = ImGui::GetFrameHeight(), bar = ImGui::GetFrameHeight() + ImGui::GetStyle().WindowPadding.y * 2, body = top + bar, bottom = size.y - bottomHeight, middle = size.x - leftWidth - rightWidth;
    toolbar(top);

    panel("Hierarchy", 0, body, leftWidth, bottom - body);
    hierarchy();
    ImGui::End();

    panel("Inspector", size.x - rightWidth, body, rightWidth, size.y - body);
    inspector();
    ImGui::End();

    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, { 0, 4 });
    panel("##view", leftWidth, body, middle, bottom - body, ImGuiWindowFlags_NoTitleBar | ImGuiWindowFlags_NoScrollbar | ImGuiWindowFlags_NoScrollWithMouse);
    ImGui::PopStyleVar();
    if (ImGui::BeginTabBar("views"))
    {
        const char* names[2] = { "Scene", "Game" };
        int want = wantTab;
        wantTab = -1;
        for (int i = 0; i < 2; i++)
            if (ImGui::BeginTabItem(names[i], nullptr, want == i ? ImGuiTabItemFlags_SetSelected : 0))
            {
                tab = i;
                if (i == 0) sceneView(dt); else gameView();
                ImGui::EndTabItem();
            }
        ImGui::EndTabBar();
    }
    ImGui::End();

    panel("##bottom", 0, bottom, size.x - rightWidth, bottomHeight, ImGuiWindowFlags_NoTitleBar);
    if (ImGui::BeginTabBar("tools"))
    {
        if (ImGui::BeginTabItem("Project")) { project(); ImGui::EndTabItem(); }
        if (ImGui::BeginTabItem("Console")) { console(); ImGui::EndTabItem(); }
        if (ImGui::BeginTabItem("Profiler")) { profilerPanel(); ImGui::EndTabItem(); }
        ImGui::EndTabBar();
    }
    ImGui::End();

    splitter("##s1", leftWidth - 3, body, 6, bottom - body, leftWidth, 1, 150, size.x * 0.4f);
    splitter("##s2", size.x - rightWidth - 3, body, 6, size.y - body, rightWidth, -1, 220, size.x * 0.45f);
    splitter("##s3", 0, bottom - 3, size.x - rightWidth, 6, bottomHeight, -1, 90, size.y * 0.6f);
    if (showHelp) help();
    commitIfIdle();
}

void Editor::menuBar()
{
    if (!ImGui::BeginMainMenuBar()) return;
    bool askName = false;
    if (ImGui::BeginMenu("File"))
    {
        if (ImGui::MenuItem("New scene", nullptr, false, mode == Edit)) newScene();
        if (ImGui::BeginMenu("Open scene"))
        {
            std::error_code error;
            for (auto& f : fs::directory_iterator("assets/scenes", error))
                if (ImGui::MenuItem(f.path().stem().string().c_str())) openScene(f.path().generic_string());
            ImGui::EndMenu();
        }
        if (ImGui::MenuItem("Save", "Ctrl+S", false, mode == Edit)) saveSceneFile();
        if (ImGui::MenuItem("Save as...", nullptr, false, mode == Edit)) askName = true;
        ImGui::Separator();
        if (ImGui::MenuItem("Exit", "Alt+F4")) wantQuit = true;
        ImGui::EndMenu();
    }
    if (ImGui::BeginMenu("Edit"))
    {
        if (ImGui::MenuItem("Undo", "Ctrl+Z", false, !undoStack.empty() && mode == Edit)) undo();
        if (ImGui::MenuItem("Redo", "Ctrl+Y", false, !redoStack.empty() && mode == Edit)) redo();
        ImGui::Separator();
        bool has = scene.alive(selected);
        if (ImGui::MenuItem("Duplicate", "Ctrl+D", false, has)) duplicate(selected);
        if (ImGui::MenuItem("Delete", "Del", false, has)) remove(selected);
        if (ImGui::MenuItem("Focus", "F", false, has)) focusSelection();
        ImGui::EndMenu();
    }
    if (ImGui::BeginMenu("GameObject")) { createMenu(NO_ENTITY); ImGui::EndMenu(); }
    if (ImGui::BeginMenu("View")) { ImGui::MenuItem("Grid", nullptr, &renderer.showGrid); ImGui::EndMenu(); }
    if (ImGui::BeginMenu("Help")) { ImGui::MenuItem("Controls", nullptr, &showHelp); ImGui::EndMenu(); }

    std::string title = fs::path(scenePath).stem().string() + (unsaved ? " *" : "");
    float w = ImGui::CalcTextSize(title.c_str()).x;
    ImGui::SameLine(ImGui::GetWindowWidth() * 0.5f - w * 0.5f);
    ImGui::TextDisabled("%s", title.c_str());
    ImGui::EndMainMenuBar();

    if (askName) { strcpy_s(nameText, fs::path(scenePath).stem().string().c_str()); ImGui::OpenPopup("Save scene as"); }
    ImGui::SetNextWindowPos(ImGui::GetMainViewport()->GetCenter(), ImGuiCond_Appearing, { 0.5f, 0.5f });
    if (ImGui::BeginPopupModal("Save scene as", nullptr, ImGuiWindowFlags_AlwaysAutoResize))
    {
        if (ImGui::IsWindowAppearing()) ImGui::SetKeyboardFocusHere();
        bool ok = ImGui::InputText("Name", nameText, sizeof(nameText), ImGuiInputTextFlags_EnterReturnsTrue);
        ok |= ImGui::Button("Save", { 90, 0 });
        ImGui::SameLine();
        if (ImGui::Button("Cancel", { 90, 0 }) || ImGui::IsKeyPressed(ImGuiKey_Escape)) ImGui::CloseCurrentPopup();
        if (ok && nameText[0] && !strpbrk(nameText, "\\/:*?\"<>|")) { scenePath = std::string("assets/scenes/") + nameText + ".scene"; saveSceneFile(); ImGui::CloseCurrentPopup(); }
        ImGui::EndPopup();
    }
}

void Editor::toolbar(float y)
{
    ImVec2 size = ImGui::GetIO().DisplaySize;
    panel("##toolbar", 0, y, size.x, ImGui::GetFrameHeight() + ImGui::GetStyle().WindowPadding.y * 2, ImGuiWindowFlags_NoTitleBar | ImGuiWindowFlags_NoScrollbar);
    auto toggle = [&](const char* text, bool on, float w = 0)
    {
        if (on) ImGui::PushStyleColor(ImGuiCol_Button, ImGui::GetStyleColorVec4(ImGuiCol_ButtonActive));
        bool hit = ImGui::Button(text, { w, 0 });
        if (on) ImGui::PopStyleColor();
        return hit;
    };
    if (toggle("Move", tool == Move)) tool = Move;
    ImGui::SameLine(0, 2); if (toggle("Rotate", tool == Rotate)) tool = Rotate;
    ImGui::SameLine(0, 2); if (toggle("Scale", tool == Scale)) tool = Scale;
    ImGui::SameLine(0, 14); if (toggle(worldSpace ? "World" : "Local", false, 58)) worldSpace = !worldSpace;
    ImGui::SetItemTooltip("Whose axes the handles follow");
    ImGui::SameLine(0, 2); if (toggle("Snap", snap)) snap = !snap;
    ImGui::SetItemTooltip("Move in steps of 0.5, turn in steps of 15 degrees. Ctrl does the same while you drag");

    ImGui::SameLine(size.x * 0.5f - 95);
    if (toggle(mode == Edit ? "Play" : "Stop", mode != Edit, 60)) { if (mode == Edit) play(); else stop(); }
    ImGui::SameLine(0, 2); if (toggle("Pause", mode == Pause, 60)) pause();
    ImGui::SameLine(0, 2);
    ImGui::BeginDisabled(mode != Pause);
    if (ImGui::Button("Step", { 60, 0 })) { game.step(scene, renderer); scene.updateWorld(); }
    ImGui::EndDisabled();
    if (mode != Edit) { ImGui::SameLine(0, 16); ImGui::TextColored({ 1, 0.7f, 0.3f, 1 }, "Changes made now are lost on Stop"); }
    ImGui::End();
}

// ================================================================ Hierarchy
void Editor::createMenu(Entity parent)
{
    if (ImGui::MenuItem("Empty object")) createObject("Object", parent);
    ImGui::Separator();
    for (const char* k : { "Cube", "Sphere", "Cylinder", "Cone", "Torus", "Plane", "Terrain" }) if (ImGui::MenuItem(k)) createObject(k, parent);
    ImGui::Separator();
    for (const char* k : { "Sun", "Point Light", "Camera", "Particles" }) if (ImGui::MenuItem(k)) createObject(k, parent);
}
void Editor::hierarchy()
{
    ImGui::SetNextItemWidth(-FLT_MIN);
    ImGui::InputTextWithHint("##search", "Search", search, sizeof(search));
    ImGui::BeginChild("tree");
    std::string want = search;
    for (char& c : want) c = (char)tolower(c);
    if (!want.empty())                      // a flat list while searching
    {
        for (Entity e : scene.inOrder())
        {
            std::string name = scene.name(e);
            for (char& c : name) c = (char)tolower(c);
            if (name.find(want) == std::string::npos) continue;
            ImGui::PushID((int)e.index);
            if (ImGui::Selectable(scene.name(e).c_str(), e == selected)) selected = e;
            ImGui::PopID();
        }
    }
    else
    {
        std::vector<Entity> roots = scene.roots;        // a copy: dropping a row changes the list
        for (Entity e : roots) if (scene.alive(e)) hierarchyRow(e);
    }
    // The empty space below: drop here to leave a parent, right click for the menu
    ImVec2 rest = ImGui::GetContentRegionAvail();
    ImGui::InvisibleButton("##rest", { std::max(rest.x, 10.0f), std::max(rest.y, 40.0f) });
    if (ImGui::IsItemClicked()) selected = NO_ENTITY;
    if (ImGui::BeginDragDropTarget())
    {
        if (const ImGuiPayload* p = ImGui::AcceptDragDropPayload("ENTITY")) if (scene.setParent(*(const Entity*)p->Data, NO_ENTITY)) changed();
        ImGui::EndDragDropTarget();
    }
    if (ImGui::BeginPopupContextItem("new")) { createMenu(NO_ENTITY); ImGui::EndPopup(); }
    ImGui::EndChild();
}
void Editor::hierarchyRow(Entity e)
{
    Node* n = scene.nodes.get(e);
    ImGui::PushID((int)e.index);
    if (renameTarget == e)
    {
        ImGui::SetKeyboardFocusHere();
        ImGui::SetNextItemWidth(-FLT_MIN);
        bool enter = ImGui::InputText("##name", renameText, sizeof(renameText), ImGuiInputTextFlags_EnterReturnsTrue | ImGuiInputTextFlags_AutoSelectAll);
        if (enter || ImGui::IsMouseClicked(0)) { if (renameText[0]) { n->name = renameText; changed(); } renameTarget = NO_ENTITY; }
        if (ImGui::IsKeyPressed(ImGuiKey_Escape)) renameTarget = NO_ENTITY;
        ImGui::PopID();
        return;
    }
    ImGuiTreeNodeFlags flags = ImGuiTreeNodeFlags_OpenOnArrow | ImGuiTreeNodeFlags_SpanAvailWidth | (n->children.size() < 12 ? ImGuiTreeNodeFlags_DefaultOpen : 0);
    if (n->children.empty()) flags |= ImGuiTreeNodeFlags_Leaf;
    if (e == selected) flags |= ImGuiTreeNodeFlags_Selected;
    bool open = ImGui::TreeNodeEx("##row", flags, "%s", n->name.c_str());
    if (ImGui::IsItemClicked() && !ImGui::IsItemToggledOpen()) selected = e;
    if (ImGui::IsItemHovered() && ImGui::IsMouseDoubleClicked(0)) focusSelection();
    if (ImGui::IsItemFocused() && ImGui::IsKeyPressed(ImGuiKey_F2)) { renameTarget = e; strcpy_s(renameText, n->name.c_str()); }

    if (ImGui::BeginDragDropSource())
    {
        ImGui::SetDragDropPayload("ENTITY", &e, sizeof(e));
        ImGui::TextUnformatted(n->name.c_str());
        ImGui::EndDragDropSource();
    }
    if (ImGui::BeginDragDropTarget())
    {
        if (const ImGuiPayload* p = ImGui::AcceptDragDropPayload("ENTITY")) if (scene.setParent(*(const Entity*)p->Data, e)) changed();
        ImGui::EndDragDropTarget();
    }
    bool gone = false;
    if (ImGui::BeginPopupContextItem("row"))
    {
        selected = e;
        if (ImGui::MenuItem("Rename", "F2")) { renameTarget = e; strcpy_s(renameText, scene.name(e).c_str()); }
        if (ImGui::MenuItem("Duplicate", "Ctrl+D")) duplicate(e);
        if (ImGui::MenuItem("Save as prefab"))
        {
            std::string path = "assets/prefabs/" + scene.name(e) + ".prefab";
            if (writeFile(path, saveBranch(scene, e))) logInfo("Saved %s", path.c_str());
        }
        if (ImGui::BeginMenu("Create child")) { createMenu(e); ImGui::EndMenu(); }
        ImGui::Separator();
        if (ImGui::MenuItem("Delete", "Del")) { remove(e); gone = true; }
        ImGui::EndPopup();
    }
    if (open)
    {
        if (!gone)
        {
            std::vector<Entity> children = scene.nodes.get(e)->children;
            for (Entity c : children) if (scene.alive(c)) hierarchyRow(c);
        }
        ImGui::TreePop();
    }
    ImGui::PopID();
}

// ================================================================ Inspector
void Editor::inspector()
{
    Inspector v;
    const ImGuiTableFlags TABLE = ImGuiTableFlags_SizingStretchProp;
    auto fields = [&](auto& c)
    {
        if (!ImGui::BeginTable("fields", 2, TABLE)) return;
        ImGui::TableSetupColumn("name", ImGuiTableColumnFlags_WidthStretch, 0.36f);
        ImGui::TableSetupColumn("value", ImGuiTableColumnFlags_WidthStretch, 0.64f);
        reflect(c, v);
        ImGui::EndTable();
    };
    if (!scene.alive(selected))
    {
        ImGui::SeparatorText("Scene");
        fields(scene.environment);
        ImGui::Spacing();
        ImGui::TextDisabled("Select an object to see its components.");
        if (v.any) changed();
        return;
    }
    char name[128];
    strcpy_s(name, scene.name(selected).c_str());
    ImGui::SetNextItemWidth(-FLT_MIN);
    if (ImGui::InputText("##name", name, sizeof(name)) && name[0]) { scene.name(selected) = name; changed(); }

    Entity e = selected;
    scene.eachPool([&](auto& pool)
    {
        using T = std::decay_t<decltype(pool.data[0])>;
        T* c = pool.get(e);
        if (!c) return;
        ImGui::PushID(T::NAME);
        bool keep = true;                   // the x on the header. A Transform cannot be removed
        bool open = ImGui::CollapsingHeader(T::NAME, std::is_same_v<T, Transform> ? nullptr : &keep, ImGuiTreeNodeFlags_DefaultOpen);
        if (open) { fields(*c); ImGui::Spacing(); }
        if (!keep) { pool.remove(e); changed(); }
        ImGui::PopID();
    });
    ImGui::Spacing();
    float w = ImGui::GetContentRegionAvail().x;
    ImGui::SetCursorPosX(ImGui::GetCursorPosX() + w * 0.15f);
    if (ImGui::Button("Add Component", { w * 0.7f, 0 })) ImGui::OpenPopup("add");
    if (ImGui::BeginPopup("add"))
    {
        scene.eachPool([&](auto& pool)
        {
            using T = std::decay_t<decltype(pool.data[0])>;
            if (!pool.get(e) && ImGui::MenuItem(T::NAME)) { pool.add(e); changed(); }
        });
        ImGui::EndPopup();
    }
    if (v.any) changed();
}

// ================================================================ Project, Console, Profiler
void Editor::project()
{
    if (ImGui::SmallButton("assets")) folder = "assets";
    for (fs::path part, p = fs::path(folder).lexically_relative("assets"); !p.empty() && p != ".";)     // the path as buttons
    {
        part = part / *p.begin();
        ImGui::SameLine(0, 4); ImGui::TextDisabled("/"); ImGui::SameLine(0, 4);
        if (ImGui::SmallButton(part.filename().string().c_str())) folder = "assets/" + part.generic_string();
        fs::path rest;
        for (auto it = std::next(p.begin()); it != p.end(); ++it) rest /= *it;
        p = rest;
    }
    ImGui::Separator();
    ImGui::BeginChild("files");
    float cell = 104;
    int columns = std::max(1, (int)(ImGui::GetContentRegionAvail().x / cell)), i = 0;
    std::error_code error;
    for (auto& f : fs::directory_iterator(folder, error))
    {
        std::string path = f.path().generic_string(), name = f.path().stem().string(), ending = f.path().extension().string();
        if (i++ % columns) ImGui::SameLine(((i - 1) % columns) * cell);
        ImGui::PushID(path.c_str());
        ImGui::BeginGroup();
        ImVec2 p = ImGui::GetCursorScreenPos();
        ImGui::InvisibleButton("file", { cell - 10, 78 });
        bool hover = ImGui::IsItemHovered();
        bool open = hover && ImGui::IsMouseDoubleClicked(0);
        if (!f.is_directory() && ImGui::BeginDragDropSource())
        {
            ImGui::SetDragDropPayload("FILE", path.c_str(), path.size() + 1);
            ImGui::TextUnformatted(name.c_str());
            ImGui::EndDragDropSource();
        }
        ImDrawList* d = ImGui::GetWindowDrawList();
        if (hover) d->AddRectFilled(p, { p.x + cell - 10, p.y + 78 }, ImGui::GetColorU32(ImGuiCol_HeaderHovered), 4);
        ImVec2 a = { p.x + (cell - 10) / 2 - 22, p.y + 6 }, b = { a.x + 44, a.y + 44 };
        bool image = ending == ".png" || ending == ".jpg" || ending == ".bmp";
        if (f.is_directory()) { d->AddRectFilled({ a.x, a.y + 4 }, { a.x + 18, a.y + 12 }, IM_COL32(214, 170, 80, 255), 2); d->AddRectFilled({ a.x, a.y + 8 }, { b.x, b.y - 4 }, IM_COL32(230, 188, 96, 255), 3); }
        else if (image) d->AddImage((ImTextureID)assets.texture(path.substr(7)), a, b, { 0, 1 }, { 1, 0 });
        else
        {
            ImU32 c = ending == ".scene" ? IM_COL32(95, 165, 235, 255) : ending == ".prefab" ? IM_COL32(120, 200, 150, 255) : ending == ".obj" ? IM_COL32(220, 140, 90, 255) : IM_COL32(150, 150, 150, 255);
            d->AddRectFilled(a, b, c, 5);
            const char* t = ending.empty() ? "?" : ending.c_str() + 1;
            ImVec2 s = ImGui::CalcTextSize(t);
            d->AddText({ (a.x + b.x - s.x) / 2, (a.y + b.y - s.y) / 2 }, IM_COL32(20, 22, 26, 255), t);
        }
        ImVec2 s = ImGui::CalcTextSize(name.c_str());
        ImVec4 clip = { p.x, p.y, p.x + cell - 12, p.y + 78 };
        d->AddText(nullptr, 0, { p.x + std::max(0.0f, (cell - 10 - s.x) / 2), p.y + 56 }, ImGui::GetColorU32(ImGuiCol_Text), name.c_str(), nullptr, 0, &clip);
        if (hover && s.x > cell - 12) ImGui::SetTooltip("%s", name.c_str());
        ImGui::EndGroup();
        ImGui::PopID();
        if (!open) continue;
        if (f.is_directory()) { folder = path; break; }
        if (ending == ".scene") { openScene(path); break; }
        std::string text;
        if (ending == ".prefab" && readFile(path, text)) { selected = loadBranch(scene, text); if (scene.alive(selected)) scene.get<Transform>(selected)->position = pivot; changed(); }
        if (ending == ".obj") { Entity e = createObject("Object"); scene.name(e) = name; scene.add<MeshRenderer>(e).mesh = path.substr(7); }
    }
    ImGui::EndChild();
}
void Editor::console()
{
    if (ImGui::SmallButton("Clear")) logger.clear();
    ImGui::SameLine(); ImGui::Checkbox("Info", &filterInfo);
    ImGui::SameLine(); ImGui::Checkbox("Warnings", &filterWarning);
    ImGui::SameLine(); ImGui::Checkbox("Errors", &filterError);
    ImGui::Separator();
    ImGui::BeginChild("lines");
    for (int i = 0; i < logger.count; i++)
    {
        const Log::Line& l = logger.at(i);
        if ((l.level == Level::Info && !filterInfo) || (l.level == Level::Warning && !filterWarning) || (l.level == Level::Error && !filterError)) continue;
        ImVec4 c = l.level == Level::Error ? ImVec4(1, 0.45f, 0.40f, 1) : l.level == Level::Warning ? ImVec4(1, 0.80f, 0.35f, 1) : ImGui::GetStyleColorVec4(ImGuiCol_Text);
        ImGui::PushStyleColor(ImGuiCol_Text, c);
        ImGui::TextWrapped("%s", l.text.c_str());
        ImGui::PopStyleColor();
    }
    if (ImGui::GetScrollY() >= ImGui::GetScrollMaxY() - 4) ImGui::SetScrollHereY(1);      // follow the newest line, unless the user scrolled up
    ImGui::EndChild();
}
void Editor::profilerPanel()
{
    float w = ImGui::GetContentRegionAvail().x * 0.55f;
    ImGui::BeginGroup();
    ImGui::PlotLines("##frames", profiler.frames, 180, profiler.head, "frame time, 0 to 33 ms", 0, 33.3f, { w, ImGui::GetContentRegionAvail().y - 26 });
    float last = profiler.frames[(profiler.head + 179) % 180];
    ImGui::Text("%.1f ms, %.0f frames per second", last, last > 0 ? 1000 / last : 0);
    ImGui::EndGroup();
    ImGui::SameLine(0, 16);
    ImGui::BeginChild("rows");
    for (const Profiler::Row& r : profiler.rows) { ImGui::Text("%-10s %6.2f ms", r.name, r.smooth); ImGui::SameLine(190); ImGui::ProgressBar(r.smooth / 16.7f, { -1, 12 }, ""); }
    const Renderer::Stats& s = renderer.stats;
    ImGui::Separator();
    ImGui::Text("Draw calls %d   Triangles %d", s.calls, s.triangles);
    ImGui::Text("Objects drawn %d   Culled %d", s.objects, s.culled);
    ImGui::Text("Particles %d   Pairs tested %d", s.particles, game.pairsTested);
    ImGui::Text("Frame arena peak %.0f KB", frameArena.peak / 1024.0);
    ImGui::EndChild();
}
void Editor::help()
{
    ImGui::SetNextWindowPos(ImGui::GetMainViewport()->GetCenter(), ImGuiCond_Appearing, { 0.5f, 0.5f });
    if (ImGui::Begin("Controls", &showHelp, ImGuiWindowFlags_AlwaysAutoResize | ImGuiWindowFlags_NoCollapse))
    {
        const char* rows[][2] = {
            { "Right drag + W A S D Q E", "Fly. Shift is faster, the wheel sets the speed" }, { "Alt + left drag", "Turn around the pivot" }, { "Middle drag", "Slide" }, { "Wheel", "Closer, further" },
            { "Left click", "Select" }, { "F", "Look at the selection" }, { "W / E / R", "Move, rotate, scale" }, { "Hold Ctrl while dragging", "Snap" },
            { "Ctrl+D, Del", "Duplicate, delete" }, { "Ctrl+Z, Ctrl+Y", "Undo, redo" }, { "Ctrl+S", "Save" }, { "F5 or Ctrl+P, F6", "Play or stop, pause" }, { "In the game", "W A S D and space. Esc gives the keys back to the editor" } };
        if (ImGui::BeginTable("keys", 2)) { for (auto& r : rows) { ImGui::TableNextColumn(); ImGui::TextUnformatted(r[0]); ImGui::TableNextColumn(); ImGui::TextUnformatted(r[1]); } ImGui::EndTable(); }
    }
    ImGui::End();
}
