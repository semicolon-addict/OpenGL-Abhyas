// viewport.cpp - the Scene and Game pictures, the editor camera, picking and the gizmo.
// The gizmo is drawn with ImGui lines on top of the picture. All its maths is rays against axes and planes.
#include "editor.h"

static const ImU32 AXIS_COLOR[3] = { IM_COL32(235, 85, 80, 255), IM_COL32(130, 205, 85, 255), IM_COL32(85, 140, 245, 255) };

void Editor::gameView()
{
    ImVec2 p = ImGui::GetCursorScreenPos(), size = ImGui::GetContentRegionAvail();
    size.x = std::max(size.x, 16.0f); size.y = std::max(size.y, 16.0f);
    Entity e = scene.findCamera();
    Camera* c = scene.get<Camera>(e);
    if (!c) { ImGui::SetCursorPos({ 20, 50 }); ImGui::TextWrapped("This scene has no camera. GameObject > Camera adds one."); return; }

    View view;
    Quat q; Vec3 s;
    decompose(scene.get<Transform>(e)->world, view.eye, q, s);
    view.rotation = q;
    view.fov = c->fov; view.nearPlane = c->nearPlane; view.farPlane = c->farPlane;
    gameTarget.resize((int)size.x, (int)size.y);
    renderer.draw(scene, view, gameTarget, false);
    ImGui::Image((ImTextureID)gameTarget.color, size, { 0, 1 }, { 1, 0 });      // OpenGL's first row is the bottom one
    if (ImGui::IsItemClicked()) gameFocus = true;
    else if (ImGui::IsMouseClicked(0) && !ImGui::IsItemHovered()) gameFocus = false;

    ImDrawList* d = ImGui::GetWindowDrawList();
    if (mode != Edit)
    {
        char text[64];
        snprintf(text, sizeof(text), "Score %d", scene.score);
        d->AddText(nullptr, 24, { p.x + 17, p.y + 13 }, IM_COL32(0, 0, 0, 140), text);
        d->AddText(nullptr, 24, { p.x + 16, p.y + 12 }, IM_COL32_WHITE, text);
        if (!gameFocus) d->AddText({ p.x + 16, p.y + size.y - 28 }, IM_COL32(255, 255, 255, 200), "Click the picture to control the player");
    }
}

void Editor::sceneView(float dt)
{
    ImVec2 p = ImGui::GetCursorScreenPos(), size = ImGui::GetContentRegionAvail();
    size.x = std::max(size.x, 16.0f); size.y = std::max(size.y, 16.0f);
    sceneTarget.resize((int)size.x, (int)size.y);
    renderer.draw(scene, camera, sceneTarget, true);
    ImGui::Image((ImTextureID)sceneTarget.color, size, { 0, 1 }, { 1, 0 });
    bool hovered = ImGui::IsItemHovered();

    if (ImGui::BeginDragDropTarget())       // a prefab or a model from the Project panel, placed where the mouse is
    {
        if (const ImGuiPayload* payload = ImGui::AcceptDragDropPayload("FILE"))
        {
            std::string path = (const char*)payload->Data, text;
            ImVec2 m = ImGui::GetMousePos();
            Ray ray = camera.ray((m.x - p.x) / size.x, (m.y - p.y) / size.y);
            float t = rayPlane(ray, { 0, 0, 0 }, { 0, 1, 0 });
            Vec3 at = t > 0 && t < 200 ? ray.origin + ray.direction * t : pivot;
            size_t dot = path.rfind('.');
            std::string ending = dot == std::string::npos ? "" : path.substr(dot), name = path.substr(path.rfind('/') + 1);
            Entity e;
            if (ending == ".prefab" && readFile(path, text)) e = loadBranch(scene, text);
            if (ending == ".obj") { e = createObject("Object"); scene.name(e) = name.substr(0, name.size() - 4); scene.add<MeshRenderer>(e).mesh = path.substr(7); }
            if (Transform* tr = scene.get<Transform>(e)) { tr->position = at; selected = e; changed(); }
        }
        ImGui::EndDragDropTarget();
    }

    ImGui::PushClipRect(p, { p.x + size.x, p.y + size.y }, true);
    flyCamera(dt, hovered);
    icons(p.x, p.y, size.x, size.y);
    outline(p.x, p.y, size.x, size.y);
    bool onGizmo = gizmo(p.x, p.y, size.x, size.y, hovered);
    ImGui::PopClipRect();

    if (hovered && !onGizmo && ImGui::IsMouseClicked(0) && !ImGui::GetIO().KeyAlt)
    {
        ImVec2 m = ImGui::GetMousePos();
        float u = (m.x - p.x) / size.x, v = (m.y - p.y) / size.y;
        selected = NO_ENTITY;
        float best = 14;                    // icons first: lights and cameras have no mesh to hit
        for (Entity e : scene.inOrder())
        {
            float iu, iv;
            if (scene.get<MeshRenderer>(e) || (!scene.get<Light>(e) && !scene.get<Camera>(e) && !scene.get<Emitter>(e))) continue;
            if (!camera.project(scene.get<Transform>(e)->world.column(3), iu, iv)) continue;
            float gap = hypotf((iu - u) * size.x, (iv - v) * size.y);
            if (gap < best) { best = gap; selected = e; }
        }
        if (!scene.alive(selected)) selected = renderer.pick(scene, camera, sceneTarget, u, v);
    }
}

void Editor::flyCamera(float dt, bool hovered)
{
    static float flySpeed = 6;
    static int holding = -1;                // the button that started the drag keeps it, even outside the picture
    ImGuiIO& io = ImGui::GetIO();
    Vec3 forward = rotate(camera.rotation, { 0, 0, -1 }), right = rotate(camera.rotation, { 1, 0, 0 }), up = rotate(camera.rotation, { 0, 1, 0 });

    if (hovered)
        for (int b : { 0, 1, 2 }) if (ImGui::IsMouseClicked(b) && (b != 0 || io.KeyAlt)) { holding = b; ImGui::SetWindowFocus(); }
    if (holding >= 0 && !ImGui::IsMouseDown(holding)) holding = -1;

    if (holding == 1 || holding == 0)       // look around, or turn around the pivot
    {
        float reach = length(camera.eye - pivot), limit = sinf(radians(88));
        camera.rotation = normalize(Quat::axisAngle({ 0, 1, 0 }, -io.MouseDelta.x * 0.005f) * camera.rotation);
        Quat tilted = normalize(camera.rotation * Quat::axisAngle({ 1, 0, 0 }, -io.MouseDelta.y * 0.005f));
        if (fabsf(rotate(tilted, { 0, 0, -1 }).y) < limit) camera.rotation = tilted;        // never roll over the top
        if (holding == 0) camera.eye = pivot - rotate(camera.rotation, { 0, 0, -1 }) * reach;
    }
    if (holding == 1)
    {
        auto key = [](ImGuiKey k) { return ImGui::IsKeyDown(k) ? 1.0f : 0.0f; };
        Vec3 go = forward * (key(ImGuiKey_W) - key(ImGuiKey_S)) + right * (key(ImGuiKey_D) - key(ImGuiKey_A)) + Vec3(0, 1, 0) * (key(ImGuiKey_E) - key(ImGuiKey_Q));
        if (io.MouseWheel != 0) flySpeed = clamp(flySpeed * powf(1.2f, io.MouseWheel), 0.5f, 100);
        camera.eye += normalize(go) * (flySpeed * (io.KeyShift ? 3 : 1) * dt);
        pivot = camera.eye + rotate(camera.rotation, { 0, 0, -1 }) * 10;
    }
    if (holding == 2)
    {
        Vec3 slide = (up * io.MouseDelta.y - right * io.MouseDelta.x) * (length(camera.eye - pivot) * 0.0016f);
        camera.eye += slide;
        pivot += slide;
    }
    if (hovered && holding != 1 && io.MouseWheel != 0)
        camera.eye = pivot + (camera.eye - pivot) * powf(0.88f, io.MouseWheel);             // each notch is 12 percent, near or far
}

void Editor::icons(float x, float y, float w, float h)
{
    ImDrawList* d = ImGui::GetWindowDrawList();
    for (Entity e : scene.inOrder())
    {
        Light* light = scene.get<Light>(e);
        Camera* cam = scene.get<Camera>(e);
        Emitter* emitter = scene.get<Emitter>(e);
        if (!light && !cam && !emitter) continue;
        const Mat4& m = scene.get<Transform>(e)->world;
        float u, v;
        if (!camera.project(m.column(3), u, v)) continue;
        ImVec2 c(x + u * w, y + v * h);
        ImU32 col = light ? ImGui::GetColorU32({ light->color.x, light->color.y, light->color.z, 1 }) : cam ? IM_COL32(210, 220, 235, 255) : IM_COL32(255, 170, 90, 255);
        if (light)
        {
            d->AddCircleFilled(c, 5, col);
            for (int i = 0; i < 8; i++) { float a = i * PI / 4; d->AddLine({ c.x + cosf(a) * 8, c.y + sinf(a) * 8 }, { c.x + cosf(a) * 12, c.y + sinf(a) * 12 }, col, 1.5f); }
        }
        else if (cam) { d->AddRectFilled({ c.x - 9, c.y - 6 }, { c.x + 4, c.y + 6 }, col, 2); d->AddTriangleFilled({ c.x + 3, c.y }, { c.x + 10, c.y - 6 }, { c.x + 10, c.y + 6 }, col); }
        else for (int i = 0; i < 4; i++) d->AddCircleFilled({ c.x + (i % 2 ? 4.0f : -4.0f) * (i > 1 ? 1 : 0.5f), c.y - i * 4.0f + 5 }, 3.5f - i * 0.6f, col);

        if (e != selected) continue;
        auto line = [&](Vec3 a, Vec3 b) { float u0, v0, u1, v1; if (camera.project(a, u0, v0) && camera.project(b, u1, v1)) d->AddLine({ x + u0 * w, y + v0 * h }, { x + u1 * w, y + v1 * h }, col, 1.5f); };
        if (cam)                            // the pyramid that this camera sees, up to 4 m
        {
            float t = tanf(radians(cam->fov) / 2) * 4, a = gameTarget.width ? (float)gameTarget.width / gameTarget.height : 1.6f;
            Vec3 k[4] = { { -t * a, -t, -4 }, { t * a, -t, -4 }, { t * a, t, -4 }, { -t * a, t, -4 } };
            for (int i = 0; i < 4; i++) { line(m.column(3), transformPoint(m, k[i])); line(transformPoint(m, k[i]), transformPoint(m, k[(i + 1) % 4])); }
        }
        if (light && light->type == 0) line(m.column(3), m.column(3) - normalize(m.column(2)) * 3);
        if (light && light->type == 1)
            for (int i = 0; i < 32; i++)
            {
                float a = i * PI / 16, b = a + PI / 16, r = light->range;
                line(m.column(3) + Vec3(cosf(a), 0, sinf(a)) * r, m.column(3) + Vec3(cosf(b), 0, sinf(b)) * r);
            }
    }
}

void Editor::outline(float x, float y, float w, float h)
{
    Transform* t = scene.get<Transform>(selected);
    if (!t) return;
    ImDrawList* d = ImGui::GetWindowDrawList();
    auto wire = [&](const Mat4& m, const Box& b, ImU32 color)
    {
        ImVec2 p[8]; bool ok[8];
        for (int i = 0; i < 8; i++)
        {
            float u, v;
            ok[i] = camera.project(transformPoint(m, { i & 1 ? b.high.x : b.low.x, i & 2 ? b.high.y : b.low.y, i & 4 ? b.high.z : b.low.z }), u, v);
            p[i] = { x + u * w, y + v * h };
        }
        for (int i = 0; i < 8; i++)         // two corners share an edge when their numbers differ in one bit
            for (int bit : { 1, 2, 4 }) if (!(i & bit) && ok[i] && ok[i | bit]) d->AddLine(p[i], p[i | bit], color, 1.5f);
    };
    if (MeshRenderer* r = scene.get<MeshRenderer>(selected))
    {
        Terrain* land = scene.get<Terrain>(selected);
        wire(t->world, assets.mesh(land ? "terrain:" + std::to_string(selected.index) : r->mesh).box, IM_COL32(255, 170, 40, 220));
    }
    if (Collider* c = scene.get<Collider>(selected))
    {
        Box b;
        Vec3 half = c->shape == 0 ? c->size * 0.5f : Vec3(c->radius, c->radius, c->radius);
        b.add(-half); b.add(half);
        wire(t->world, b, IM_COL32(120, 230, 120, 130));
    }
}

// Where on the line "origin + t * axis" is the ray closest to it?
static float alongAxis(const Ray& ray, Vec3 origin, Vec3 axis)
{
    Vec3 w = origin - ray.origin;
    float b = dot(axis, ray.direction), d = dot(axis, w), e = dot(ray.direction, w), k = 1 - b * b;
    return fabsf(k) < 1e-5f ? 0 : (b * e - d) / k;
}

bool Editor::gizmo(float x, float y, float w, float h, bool hovered)
{
    Transform* t = scene.get<Transform>(selected);
    if (!t) { gizmoAxis = -1; return false; }
    ImDrawList* d = ImGui::GetWindowDrawList();
    ImGuiIO& io = ImGui::GetIO();
    Vec3 center = t->world.column(3), scale;
    Quat turned; Vec3 unused;
    decompose(t->world, unused, turned, scale);
    float u, v;
    if (!camera.project(center, u, v)) return false;
    ImVec2 c(x + u * w, y + v * h), mouse = io.MousePos;
    float reach = length(center - camera.eye) * tanf(radians(camera.fov) / 2) * 0.26f;      // the same size on screen at any distance
    Ray ray = camera.ray((mouse.x - x) / w, (mouse.y - y) / h);

    Vec3 axes[3] = { { 1, 0, 0 }, { 0, 1, 0 }, { 0, 0, 1 } };
    if (!worldSpace || tool == Scale) for (Vec3& a : axes) a = rotate(turned, a);

    // 1. Which handle is the mouse over? Measured in pixels
    int over = -1;
    float best = 9;
    for (int i = 0; i < 3; i++)
    {
        if (tool == Rotate)
        {
            Vec3 a = axes[(i + 1) % 3], b = axes[(i + 2) % 3];
            ImVec2 last; bool had = false;
            for (int k = 0; k <= 48; k++)
            {
                float ang = k * PI / 24, pu, pv;
                Vec3 q = center + (a * cosf(ang) + b * sinf(ang)) * reach;
                if (!camera.project(q, pu, pv)) { had = false; continue; }
                ImVec2 p(x + pu * w, y + pv * h);
                bool front = dot(q - center, camera.eye - center) > -0.05f * reach * reach;
                if (had) d->AddLine(last, p, (AXIS_COLOR[i] & 0x00FFFFFF) | (front ? 0xFF000000 : 0x50000000), gizmoAxis == i ? 4.0f : 2.2f);
                if (front) { float gap = hypotf(p.x - mouse.x, p.y - mouse.y); if (gap < best) { best = gap; over = i; } }
                last = p; had = true;
            }
            continue;
        }
        float pu, pv;
        if (!camera.project(center + axes[i] * reach, pu, pv)) continue;
        ImVec2 p(x + pu * w, y + pv * h);
        float lx = p.x - c.x, ly = p.y - c.y, n = lx * lx + ly * ly;
        if (n < 40) continue;                               // this axis points at the eye
        float s = clamp(((mouse.x - c.x) * lx + (mouse.y - c.y) * ly) / n, 0.15f, 1);
        float gap = hypotf(c.x + lx * s - mouse.x, c.y + ly * s - mouse.y);
        if (gap < best) { best = gap; over = i; }
        d->AddLine(c, p, AXIS_COLOR[i], gizmoAxis == i ? 4.5f : 3);
        float k = 1 / sqrtf(n);
        if (tool == Scale) d->AddRectFilled({ p.x - 5, p.y - 5 }, { p.x + 5, p.y + 5 }, AXIS_COLOR[i]);
        else d->AddTriangleFilled({ p.x + lx * k * 12, p.y + ly * k * 12 }, { p.x - ly * k * 6, p.y + lx * k * 6 }, { p.x + ly * k * 6, p.y - lx * k * 6 }, AXIS_COLOR[i]);
    }
    if (tool != Rotate) d->AddCircleFilled(c, 4, IM_COL32(240, 240, 240, 255));

    // 2. Take hold
    auto angleOf = [&](Vec3 axis, Vec3 a, Vec3 b)
    {
        float k = rayPlane(ray, center, axis);
        Vec3 q = ray.origin + ray.direction * k - center;
        return atan2f(dot(q, b), dot(q, a));
    };
    if (gizmoAxis < 0)
    {
        if (hovered && over >= 0 && ImGui::IsMouseClicked(0) && !io.KeyAlt)
        {
            gizmoAxis = over;
            gizmoStart = center;
            gizmoScale = t->scale;
            gizmoRotation = turned;
            gizmoRay = { axes[over], axes[(over + 1) % 3] };        // the axis, and the zero direction for angles, as they were at the start
            gizmoFrom = tool == Rotate ? angleOf(axes[over], axes[(over + 1) % 3], axes[(over + 2) % 3]) : alongAxis(ray, center, axes[over]);
        }
        return hovered && over >= 0;
    }

    // 3. Drag: always from the state at the start, so errors do not add up
    if (ImGui::IsMouseDown(0))
    {
        Vec3 axis = gizmoRay.origin;
        bool steps = snap != io.KeyCtrl;
        Mat4 toParent = inverse(scene.parentWorld(selected));
        if (tool == Move)
        {
            float gap = alongAxis(ray, gizmoStart, axis) - gizmoFrom;
            if (steps) gap = roundf(gap * 2) / 2;
            if (fabsf(gap) < 500) t->position = transformPoint(toParent, gizmoStart + axis * gap);
        }
        if (tool == Rotate)
        {
            Vec3 a = gizmoRay.direction, b = cross(axis, a);
            float turn = angleOf(axis, a, b) - gizmoFrom;
            if (steps) turn = roundf(turn / radians(15)) * radians(15);
            Quat parentTurn; Vec3 p, s;
            decompose(toParent, p, parentTurn, s);
            t->setRotation(parentTurn * Quat::axisAngle(axis, turn) * gizmoRotation);
        }
        if (tool == Scale)
        {
            float k = 1 + (alongAxis(ray, gizmoStart, axis) - gizmoFrom) / reach;
            if (steps) k = roundf(k * 4) / 4;
            k = clamp(k, 0.02f, 50);
            if (io.KeyShift) t->scale = gizmoScale * k;             // Shift: all three together
            else t->scale[gizmoAxis] = gizmoScale[gizmoAxis] * k;
        }
        changed();
    }
    else gizmoAxis = -1;
    return true;
}
