// editor.h - the windows around the scene: Hierarchy, Scene, Game, Inspector, Project, Console, Profiler.
// Dear ImGui is immediate mode: every frame we describe the whole interface again from the current data,
// so the panels can never show something old. Lessons: editorui, picking, undo
#pragma once
#include "game.h"
#include "imgui.h"

struct Editor
{
    Scene scene;
    Game game;
    Renderer renderer;
    Target sceneTarget, gameTarget;
    View camera;                            // the editor's own eye, not part of the scene
    Vec3 pivot;                             // what Alt + drag turns around
    Entity selected;
    std::string scenePath = "assets/scenes/sample.scene";
    bool wantQuit = false;

    enum Mode { Edit, Play, Pause } mode = Edit;
    enum Tool { Move, Rotate, Scale } tool = Move;
    bool worldSpace = false, snap = false;

    bool start();
    void frame(float dt);
    void play();
    void stop();
    void pause() { if (mode != Edit) mode = mode == Play ? Pause : Play; }

    // Undo keeps whole scenes as text. "committed" is the scene as of the last finished action
    std::vector<std::string> undoStack, redoStack;
    std::string committed;
    bool dirty = false, unsaved = false;
    void changed() { if (mode == Edit) dirty = true; }
    void commitIfIdle();
    void undo();
    void redo();

    void openScene(const std::string& path);
    void saveSceneFile();
    void newScene();
    Entity createObject(const char* kind, Entity parent = NO_ENTITY);
    Entity duplicate(Entity e);
    void remove(Entity e);
    void focusSelection();

private:
    float leftWidth = 250, rightWidth = 310, bottomHeight = 210;
    int tab = 0, wantTab = -1;              // 0 Scene, 1 Game
    bool gameFocus = false, filterInfo = true, filterWarning = true, filterError = true, showHelp = false;
    std::string renaming, folder = "assets";
    Entity renameTarget;
    char renameText[128] = {}, nameText[128] = {}, search[64] = {};
    int gizmoAxis = -1;                     // which handle is held: 0 1 2 for x y z
    Vec3 gizmoStart, gizmoScale; float gizmoFrom = 0; Quat gizmoRotation; Ray gizmoRay;

    void restore(const std::string& text);
    void shortcuts();
    void menuBar();
    void toolbar(float y);
    void hierarchy();
    void hierarchyRow(Entity e);
    void createMenu(Entity parent);
    void inspector();
    void sceneView(float dt);
    void gameView();
    void flyCamera(float dt, bool hovered);
    bool gizmo(float x, float y, float w, float h, bool hovered);
    void outline(float x, float y, float w, float h);
    void icons(float x, float y, float w, float h);
    void project();
    void console();
    void profilerPanel();
    void help();
};
