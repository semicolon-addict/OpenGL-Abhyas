/* notes.js - how each graphics lesson looks in modern OpenGL and in the engine, goals for the home page,
   and the text of the engine page */
(function (G) {
G.DSModern = {
  pipeline: `<p>The steps are the same today. Two of them became programs that you write: the vertex shader and the fragment shader. Continue with <a href="#/lesson/shaders">Shaders</a> when this lesson is clear.</p>`,
  vectors: `<p>In <code>engine/src/math3d.h</code>, <code>Vec3</code> has operators, so you write <code>a + b * t</code>. GLSL has <code>dot</code>, <code>cross</code>, <code>normalize</code> and <code>reflect</code> built in.</p>`,
  transforms: `<p>Without <code>glTranslatef</code> you build the matrix yourself and send it with <code>glUniformMatrix4fv</code>. See <a href="#/lesson/uniforms">Uniforms and matrices</a>. In the engine, each object has a <code>Transform</code> with position, rotation and scale.</p>`,
  hierarchy: `<p>In an engine the push and pop become a tree that can be shown, saved and edited. See <a href="#/lesson/scenegraph">Scene graph</a>.</p>`,
  camera: `<p>The camera is an object like any other. Its view matrix is the inverse of its world matrix. The engine builds both matrices in <code>math3d.h</code>, and the editor has its own camera that is not part of the scene.</p>`,
  depth: `<p>Nothing has changed here: <code>glEnable(GL_DEPTH_TEST)</code> is the same. New is that the depth buffer can be a texture that shaders read, which makes <a href="#/lesson/shadowmap">shadow maps</a> possible.</p>`,
  voxels: `<p>Display lists became vertex buffers: upload once, draw with one call. For many equal objects use <a href="#/lesson/instancing">instancing</a>. Games with block worlds build one mesh for each chunk of 16 × 16 × 16 blocks.</p>`,
  terrain: `<p>The engine has a <b>Terrain</b> component that makes its mesh from noise. Change size, height, detail and seed in the Inspector. <code>assets.cpp</code> builds it, and <code>physics.cpp</code> uses the same height function for the ground.</p>`,
  color: `<p>In a shader the ramp is one <code>mix()</code> for each pixel, so the change can follow a texture or a noise value instead of whole bricks.</p>`,
  lighting: `<p>The same formula moves into the fragment shader. Computed for each pixel, highlights stay round on large triangles. The modern version is <a href="#/lesson/pbr">physically based shading</a>.</p>`,
  textures: `<p>Textures work the same way. A shader reads them with <code>texture(sampler, uv)</code>, and <code>glGenerateMipmap</code> replaces <code>gluBuild2DMipmaps</code>. The engine loads them in <code>assets.cpp</code>.</p>`,
  sky: `<p>The engine draws the sky with one triangle that covers the screen. The fragment shader turns each pixel into a direction and mixes three colours. Select nothing, and the Inspector shows them.</p>`,
  blending: `<p>Blending is still fixed-function, even in the newest OpenGL. The calls are the same. Transparent objects must still be drawn last and from far to near, see <a href="#/lesson/culling">render queue</a>.</p>`,
  fog: `<p>Fog is now two lines at the end of the fragment shader: compute the amount from the distance, then <code>mix</code>. The engine does this and takes the fog colour from the sky in the same direction.</p>`,
  particles: `<p>The engine has a <b>Particle Emitter</b> component. The particles live in one array, and all are drawn with one <a href="#/lesson/instancing">instanced</a> call.</p>`,
  water: `<p>Move the vertices in the vertex shader: the processor then sends only the time. Reflections come from a second picture drawn into a <a href="#/lesson/framebuffer">framebuffer</a>.</p>`,
  shadows: `<p>Flattened shadows work only on planes. <a href="#/lesson/shadowmap">Shadow maps</a> work on every surface, and the engine uses them.</p>`,
  easing: `<p>Nothing to change, this is plain maths. In an engine, keyframes are data in a file, and a Timeline window edits them. That is a good extension to write.</p>`,
  curves: `<p>The same code works in any engine. Store the points as child objects, so that you can move them with the gizmo and see the path at once.</p>`,
  walking: `<p>Large engines store poses as a <a href="#/lesson/quaternion">quaternion</a> for each bone, blend two animations, and then correct the feet with exactly this kind of inverse kinematics.</p>`,
  nature: `<p>Thousands of blades of grass are one <a href="#/lesson/instancing">instanced</a> draw. The wind is a sine in the vertex shader that bends only the upper corners.</p>`,
  sonar: `<p>With shaders this is a post-process: draw the scene into a <a href="#/lesson/framebuffer">framebuffer</a>, then turn it grey, add lines and darken the rim in one fragment shader.</p>`,
  montage: `<p>Draw both scenes into textures and <code>mix</code> them in a shader. No copying with <code>glCopyTexSubImage2D</code>.</p>`,
  text: `<p>ImGui draws its text the same way: all letters in one texture, and two triangles for each letter. Games use signed distance fields, which stay sharp at any size.</p>`,
  director: `<p>In an engine, each scene is a file. A director loads and unloads them on time. <a href="#/lesson/serialization">Saving scenes</a> explains the format.</p>`
};

G.DSGoals = [
  ['Build the engine', 'From the loop to an editor with undo.', ['loop', 'dynarray', 'memory', 'ecs', 'scenegraph', 'shaders', 'uniforms', 'framebuffer', 'editorui', 'picking', 'serialization', 'undo', 'collision', 'scripts']],
  ['Prepare for interviews', 'The data structures and algorithms that are asked most.', ['complexity', 'dynarray', 'linkedlist', 'stackqueue', 'hashmap', 'searching', 'sorting', 'tree', 'heap', 'recursion', 'graph']],
  ['Make things look good', 'Light, shadow, materials and glow.', ['vectors', 'lighting', 'textures', 'shaders', 'uniforms', 'shadowmap', 'framebuffer', 'pbr']],
  ['Make a small game', 'Movement, physics, enemies and speed.', ['loop', 'transforms', 'camera', 'collision', 'scripts', 'astar', 'spatial', 'particles', 'culling']]
];

/* what each source file does, in the order in which a frame uses them */
G.DSMap = [
  ['main.cpp', 'Window, OpenGL context, ImGui start and the main loop', ['loop', 'editorui']],
  ['core.h', 'Log, timer, profiler and the memory that lives for one frame', ['memory', 'stackqueue', 'complexity']],
  ['math3d.h', 'Vectors, matrices, quaternions, rays and the view frustum', ['vectors', 'transforms', 'quaternion', 'culling']],
  ['scene.h, scene.cpp', 'Entities, components in sparse sets, the tree, world matrices', ['ecs', 'dynarray', 'scenegraph', 'tree']],
  ['scripts.cpp', 'Eight behaviours you can attach, and the list they are in', ['scripts', 'easing']],
  ['physics.cpp', 'Fixed steps, a grid to find pairs, contacts and the solver', ['collision', 'spatial', 'loop', 'sorting']],
  ['assets.cpp', 'OBJ models, PNG and JPG textures, basic shapes, terrain', ['assets', 'hashmap', 'terrain']],
  ['renderer.cpp', 'Shadow map, instanced drawing, materials, sky, bloom, picking picture', ['shaders', 'shadowmap', 'instancing', 'pbr', 'framebuffer', 'culling']],
  ['editor.cpp', 'Hierarchy, Inspector, Project, Console, Profiler, menus, Play and undo', ['editorui', 'undo']],
  ['viewport.cpp', 'Scene and Game pictures, editor camera, picking and gizmo', ['picking', 'camera']],
  ['serialize.cpp', 'Scenes and prefabs as text', ['serialization', 'recursion']],
  ['tests.cpp', '29 checks that run with engine.exe --test', []]
];

const c = t => '<c>\n' + t + '\n</c>';
G.DSSteps = [
  ['Your first script: a jump pad', ['scripts'], `<p>In <code>scripts.cpp</code>, add this above the list, then add <code>{ "Jump Pad", jumpPad }</code> at the end of the list. Build, give a flat cube a Collider with <b>trigger</b> on, and choose the script.</p>` + c(String.raw`static void jumpPad(Context& c)             // amount: height in metres
{
    for (const Contact& k : c.game.contacts)
    {
        Entity other = k.a == c.self ? k.b : k.b == c.self ? k.a : NO_ENTITY;
        if (RigidBody* b = c.scene.get<RigidBody>(other)) b->velocity.y = sqrtf(2 * 9.81f * c.script.amount);
    }
}`)],
  ['A component of your own: health', ['ecs', 'serialization'], `<p>Three small changes in <code>scene.h</code>. Afterwards the Inspector shows it, scenes save it and undo knows it, because all of them walk over the same list of pools.</p><ol><li>Write <code>struct Health</code> with a <code>NAME</code>, <code>points</code> and <code>full</code>, like the structs next to it.</li><li>Add <code>Pool&lt;Health&gt;</code> at the end of <code>Pools</code>.</li><li>Write <code>reflect(Health&amp; c, V&amp; v)</code> with one line for each number.</li></ol><p>Then let <b>Chase Player</b> take points away when there is a contact with the player.</p>`],
  ['Enemies that find their way: grid and A*', ['astar', 'heap', 'graph'], `<p>Chase Player walks straight and gets stuck at walls. Make a new file <code>src/path.h</code>. I compiled and tested this one: the chaser walks around a wall and reaches the player.</p>` + c(String.raw`#pragma once
#include "scene.h"
#include <algorithm>
#include <queue>

struct Path
{
    static const int N = 64;                                // 64 x 64 cells of half a metre
    static constexpr float CELL = 0.5f;
    Vec3 corner;
    std::vector<bool> wall = std::vector<bool>(N * N);

    int cell(Vec3 p) const
    {
        int x = (int)clamp((p.x - corner.x) / CELL, 0, N - 1), z = (int)clamp((p.z - corner.z) / CELL, 0, N - 1);
        return z * N + x;
    }
    Vec3 middle(int c, float y) const { return { corner.x + (c % N + 0.5f) * CELL, y, corner.z + (c / N + 0.5f) * CELL }; }

    void build(Scene& scene, Vec3 me, float radius)         // the map has me in the middle
    {
        corner = me - Vec3(N * CELL / 2, 0, N * CELL / 2);
        auto& shapes = scene.pool<Collider>();
        for (int i = 0; i < shapes.size(); i++)
        {
            const Collider& c = shapes.data[i];
            Transform* t = scene.get<Transform>(shapes.owner[i]);
            RigidBody* body = scene.get<RigidBody>(shapes.owner[i]);
            if (c.trigger || (body && !body->fixedBody)) continue;              // only things that never move
            Vec3 at = t->world.column(3), half = c.size * t->scale * 0.5f;     // good for boxes that are not turned
            if (at.y + half.y < me.y || at.y - half.y > me.y + 1) continue;     // floor or ceiling
            for (int n = 0; n < N * N; n++)
            {
                Vec3 p = middle(n, 0);
                if (fabsf(p.x - at.x) < half.x + radius && fabsf(p.z - at.z) < half.z + radius) wall[n] = true;
            }
        }
    }
    Vec3 next(Vec3 from, Vec3 to) const                     // the point to walk to now
    {
        int start = cell(from), goal = cell(to);
        std::vector<float> cost(N * N, 1e9f);
        std::vector<int> before(N * N, -1);
        auto guess = [&](int c) { return length(middle(c, 0) - middle(goal, 0)) / CELL; };
        std::priority_queue<std::pair<float, int>, std::vector<std::pair<float, int>>, std::greater<>> open;
        cost[start] = 0;
        open.push({ guess(start), start });
        while (!open.empty())
        {
            int c = open.top().second;
            open.pop();
            if (c == goal) break;
            for (int dz = -1; dz <= 1; dz++)
                for (int dx = -1; dx <= 1; dx++)
                {
                    int x = c % N + dx, z = c / N + dz, n = z * N + x;
                    if (x < 0 || z < 0 || x >= N || z >= N || (wall[n] && n != goal)) continue;
                    if (dx && dz && (wall[c + dx] || wall[c + dz * N])) continue;       // do not cut corners
                    float k = cost[c] + (dx && dz ? 1.414f : 1.0f);
                    if (k < cost[n]) { cost[n] = k; before[n] = c; open.push({ k + guess(n), n }); }
                }
        }
        if (before[goal] < 0) return from;                  // no way: stand still
        int c = goal;
        while (before[c] != start) c = before[c];
        return middle(c, to.y);
    }
};`) + `<p>Include it in <code>scripts.cpp</code> and replace the body of <code>chase</code> after the first <code>if</code>:</p>` + c(String.raw`    Vec3 want;
    if (length(target->position - c.transform.position) < c.script.amount)
    {
        Path path;
        path.build(c.scene, c.transform.position, 0.6f);
        Vec3 to = path.next(c.transform.position, target->position) - c.transform.position;
        to.y = 0;
        if (length(to) > 0.01f) want = normalize(to) * c.script.speed;
    }
    b->velocity.x = mix(b->velocity.x, want.x, 0.1f);
    b->velocity.z = mix(b->velocity.z, want.z, 0.1f);`) + `<p>It plans again in each step. Next: plan only four times a second, and smooth the path.</p>`],
  ['Smooth motion above 60 Hz', ['loop'], `<p>Add <code>Vec3 before</code> to <code>Transform</code>. Store the position in it before each step, and let the renderer use the blend with <code>owed / STEP</code>. Compare on a fast screen with and without.</p>`],
  ['Sound', ['scripts', 'stackqueue'], `<p>Begin with <code>PlaySoundW(L"coin.wav", NULL, SND_FILENAME | SND_ASYNC)</code> and <code>winmm.lib</code>. It plays one sound at a time. Then move to XAudio2, which is part of Windows: one source voice for each sound that plays, kept in a pool.</p>`],
  ['Boxes that tip over', ['collision', 'quaternion'], `<p>Bodies do not rotate yet. You need angular velocity, the moment of inertia, contacts at the corners of the box, and impulses that act at a point. This is the hardest step here and it teaches the most physics.</p>`],
  ['Animated characters', ['quaternion', 'hierarchy', 'walking'], `<p>Read glTF with skin and animation, blend the bones with slerp, send the bone matrices to the vertex shader, and move each vertex with up to four of them.</p>`],
  ['Windows that dock', ['editorui'], `<p>The included ImGui is the normal branch, so the panels have fixed places. Get the docking branch from the Dear ImGui project, replace the files in <code>engine/external/imgui</code>, and open the panels inside <code>ImGui::DockSpaceOverViewport()</code>.</p>`],
  ['Scripts without restarting', ['scripts', 'serialization'], `<p>Build <code>scripts.cpp</code> as a DLL. When the file changes, save the scene as text, free the library, load the new one, and load the scene again. This works because the scene holds no pointers into the DLL.</p>`],
  ['Your own project in the engine', ['assets', 'director'], `<p>Export your models as OBJ into <code>engine/assets/models</code>, make one scene for each shot or level, and save repeated objects as prefabs. Add a <b>Director</b> script that loads the next scene at a given time.</p>`]
];
})(window);
