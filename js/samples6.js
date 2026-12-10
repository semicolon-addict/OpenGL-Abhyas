/* samples6.js - the parts of a game engine, one small program each */
(function (G) {
const P = G.DSParts, S = G.DSSamples;
const add = (id, title, code) => { S[id] = { title, code: code.trim() + '\n' }; };
const view = P.gl + P.view;

P.lit = P.mat + P.prog + P.cube + `
// ---- one lit shader and a function that draws a box with any matrix ----
const char* litVertex = R"(#version 330 core
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
uniform mat4 model, viewProjection;
out vec3 vNormal;
void main()
{
    vNormal = mat3(model) * normal;
    gl_Position = viewProjection * model * vec4(position, 1.0);
}
)";
const char* litFragment = R"(#version 330 core
in vec3 vNormal;
uniform vec3 color;
out vec4 outColor;
void main()
{
    vec3 n = normalize(vNormal);
    float sun = max(dot(n, normalize(vec3(0.5, 0.9, 0.35))), 0.0);
    outColor = vec4(color * (0.35 + 0.15 * n.y + 0.6 * sun), 1.0);
}
)";
GLuint lit;
GLint modelAt, colorAt;                 // asking for a name is slow, so it is done once
Mesh cube;
float aspect = 1.6f;

void startLit()
{
    lit = makeProgram(litVertex, litFragment);
    modelAt = glGetUniformLocation(lit, "model");
    colorAt = glGetUniformLocation(lit, "color");
    cube = makeCube();
    glEnable(GL_DEPTH_TEST);
    glClearColor(0.10f, 0.12f, 0.16f, 1.0f);
}
void resize(int width, int height)
{
    glViewport(0, 0, width, height);
    aspect = (float)width / (height > 0 ? height : 1);
}
void beginLit(const Mat4& viewProjection)
{
    glUseProgram(lit);
    glUniformMatrix4fv(glGetUniformLocation(lit, "viewProjection"), 1, GL_FALSE, viewProjection.m);
    glBindVertexArray(cube.vao);
}
void drawBox(const Mat4& model, Vec3 color)
{
    glUniformMatrix4fv(modelAt, 1, GL_FALSE, model.m);
    glUniform3f(colorAt, color.x, color.y, color.z);
    glDrawArrays(GL_TRIANGLES, 0, cube.count);
}
`;
const lit = P.gl + P.lit;

add('loop', 'Fixed time step against variable time step', view + `
// The same bouncing ball three times. Lower the frame rate and see which one stays right
struct Ball { float y, speed, before; };
Ball a = { 8, 0, 8 }, b = { 8, 0, 8 }, c = { 8, 0, 8 };

const float STEP = 1.0f / 60.0f;        // physics always moves by this much
float saved = 0;                        // time that has passed but is not simulated yet
int fps = 60, stepsNow = 0;
float lastFrame = 0;

void simulate(Ball& ball, float dt)
{
    ball.before = ball.y;
    ball.speed -= 9.81f * dt;
    ball.y += ball.speed * dt;
    if (ball.y < 0.5f) { ball.y = 0.5f; ball.speed = -ball.speed; }     // no energy is lost on purpose
}
void restart()
{
    a.y = b.y = c.y = 8; a.speed = b.speed = c.speed = 0;
    a.before = b.before = c.before = 8;
    saved = 0;
}
int initialize(void)
{
    glClearColor(0.09f, 0.10f, 0.13f, 1.0f);
    return 0;
}
float blendedY = 8;
void render(void)
{
    float now = getTime();
    if (now - lastFrame >= 1.0f / fps)                  // pretend that the computer is this slow
    {
        float dt = now - lastFrame;
        lastFrame = now;
        if (dt > 0.25f) dt = 0.25f;                     // after a long pause do not try to catch up

        simulate(a, dt);                                // 1. whatever time the frame took

        saved += dt;                                    // 2. and 3. whole steps only
        stepsNow = 0;
        while (saved >= STEP)
        {
            simulate(b, STEP);
            simulate(c, STEP);
            saved -= STEP;
            stepsNow++;
        }
        float k = saved / STEP;                         // how far we are into the next step, 0 to 1
        blendedY = c.before + (c.y - c.before) * k;     // 3. draw between the last two states
    }
    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    rect(0, 0, 16, 0.1f, 0.3f, 0.35f, 0.4f);
    line(0, 8, 16, 8, 0.3f, 0.35f, 0.4f);               // the ball should come back to this height for ever
    disc(4, a.y, 0.4f, 0.95f, 0.4f, 0.3f);
    disc(8, b.y, 0.4f, 0.35f, 0.75f, 0.95f);
    disc(12, blendedY, 0.4f, 0.45f, 0.85f, 0.5f);

    ImGui::SliderInt("frames per second", &fps, 5, 60);
    if (ImGui::Button("start again")) restart();
    ImGui::Text("left: variable step, top speed error grows");
    ImGui::Text("middle: fixed step");
    ImGui::Text("right: fixed step, drawn in between");
    ImGui::Text("%d physics steps in this frame", stepsNow);
}
void update(void) { }
`);

add('memory', 'Arena and pool allocators', P.con + `
// An arena hands out pieces of one big block and takes them all back at once
struct Arena
{
    float* block;
    int size, used, peak;

    Arena(int n) : block(new float[n]), size(n), used(0), peak(0) { }
    ~Arena() { delete[] block; }

    float* take(int n)
    {
        if (used + n > size) { printf("arena is full\\n"); return nullptr; }
        float* p = block + used;                // the whole allocator is this line
        used += n;                              // and this one
        peak = std::max(peak, used);
        return p;
    }
    void reset() { used = 0; }                  // frees everything in one step
};

// A pool holds things of one size. A handle says which slot, and which life of that slot
struct Handle { int slot, life; };
struct Enemy { float x; int health; int life; bool alive; };

struct Pool
{
    std::vector<Enemy> items;
    std::vector<int> free;

    Handle make(float x)
    {
        int s;
        if (free.empty()) { s = (int)items.size(); items.push_back({ 0, 0, 0, false }); }
        else { s = free.back(); free.pop_back(); }
        items[s].x = x; items[s].health = 100; items[s].alive = true;
        return { s, items[s].life };
    }
    Enemy* get(Handle h)
    {
        Enemy& e = items[h.slot];
        return e.alive && e.life == h.life ? &e : nullptr;      // an old handle finds nothing
    }
    void remove(Handle h)
    {
        if (!get(h)) return;
        items[h.slot].alive = false;
        items[h.slot].life++;                   // every old handle to this slot is now out of date
        free.push_back(h.slot);
    }
};
int main()
{
    Arena* frame = new Arena(1000);
    for (int f = 0; f < 3; f++)
    {
        float* matrices = frame->take(16 * 10);
        float* list = frame->take(50 + f * 100);
        matrices[0] = 1; list[0] = 2;
        printf("frame %d used %d floats, 0 calls to new\\n", f, frame->used);
        frame->reset();
    }
    printf("most used in one frame: %d\\n\\n", frame->peak);
    delete frame;

    Pool pool;
    Handle boss = pool.make(5);
    Handle homing = boss;                       // a missile remembers its target
    printf("target alive: %s\\n", pool.get(homing) ? "yes" : "no");
    pool.remove(boss);
    Handle rat = pool.make(9);                  // takes the same slot
    printf("new enemy is in slot %d, the boss was in slot %d\\n", rat.slot, boss.slot);
    printf("target alive: %s\\n", pool.get(homing) ? "yes, and it is the wrong one" : "no, the life numbers differ");
    return 0;
}
`);

add('ecs', 'Entities, components and systems', P.con + `
// An entity is only a number. Components are plain data in tight arrays. Systems are functions that loop over them
#define MAX 100

struct Position { float x, y; };
struct Velocity { float x, y; };
struct Health { int points; };

// Sparse set: "where" goes from entity to place, "owner" goes back. The data has no holes
struct PositionPool
{
    std::vector<Position> data;
    std::vector<int> owner;
    int where[MAX];

    PositionPool() { for (int i = 0; i < MAX; i++) where[i] = -1; }
    void add(int e, Position p) { where[e] = (int)data.size(); data.push_back(p); owner.push_back(e); }
    bool has(int e) { return where[e] >= 0; }
    void remove(int e)
    {
        int hole = where[e], last = owner.back();
        data[hole] = data.back();               // the last one fills the hole
        owner[hole] = last;
        where[last] = hole;
        where[e] = -1;
        data.pop_back();
        owner.pop_back();
    }
};
struct VelocityPool
{
    std::vector<Velocity> data;
    std::vector<int> owner;
    void add(int e, Velocity v) { data.push_back(v); owner.push_back(e); }
};
PositionPool positions;
VelocityPool velocities;
Health healths[MAX];                             // the simplest pool: one place for every entity, used or not
int made = 0;

void moveSystem(float dt)                       // everything that has a velocity AND a position
{
    for (int i = 0; i < (int)velocities.data.size(); i++)
    {
        int e = velocities.owner[i];
        if (!positions.has(e)) continue;
        Position& p = positions.data[positions.where[e]];
        p.x += velocities.data[i].x * dt;
        p.y += velocities.data[i].y * dt;
    }
}
void print(const char* text)
{
    printf("%s\\n", text);
    for (int i = 0; i < (int)positions.data.size(); i++)
        printf("  place %d: entity %d at (%.1f, %.1f)\\n", i, positions.owner[i], positions.data[i].x, positions.data[i].y);
}
int main()
{
    int tree = made++, player = made++, arrow = made++;

    positions.add(tree, { 10, 0 });             // a tree has only a position
    positions.add(player, { 0, 0 });
    velocities.add(player, { 2, 0 });
    healths[player].points = 100;
    positions.add(arrow, { 5, 1 });
    velocities.add(arrow, { 20, -0.5f });

    print("start");
    for (int i = 0; i < 60; i++) moveSystem(1 / 60.0f);
    print("after one second");

    positions.remove(tree);
    print("the tree is gone, and there is no hole");
    printf("player is now at place %d, arrow at place %d\\n", positions.where[player], positions.where[arrow]);
    return 0;
}
`);

add('scenegraph', 'Parents, children and world matrices', lit + `
struct Node
{
    const char* name;
    int parent;                     // index of the parent, or -1
    Vec3 position, axis;
    float angle;                    // all three are relative to the parent
    Vec3 size, color;               // the box that is drawn. Children do not inherit the size
    Mat4 world;
};
std::vector<Node> nodes;
int selected = 1;
bool animate = true;

int addNode(const char* name, int parent, Vec3 position, Vec3 axis, Vec3 size, Vec3 color)
{
    Node n;
    n.name = name; n.parent = parent; n.position = position; n.axis = axis;
    n.angle = 0; n.size = size; n.color = color; n.world = identity();
    nodes.push_back(n);
    return (int)nodes.size() - 1;
}
void updateWorld()
{
    for (Node& n : nodes)           // a parent always comes before its children, so one pass is enough
    {
        Mat4 local = translate(n.position) * rotate(n.angle, n.axis);
        n.world = n.parent < 0 ? local : nodes[n.parent].world * local;
    }
}
int initialize(void)
{
    startLit();
    int base = addNode("crane", -1, { 0, 0, 0 }, { 0, 1, 0 }, { 1.6f, 0.4f, 1.6f }, { 0.5f, 0.55f, 0.6f });
    int arm = addNode("arm", base, { 0, 0.3f, 0 }, { 0, 0, 1 }, { 0.35f, 2.2f, 0.35f }, { 0.95f, 0.65f, 0.2f });
    int fore = addNode("forearm", arm, { 0, 2.2f, 0 }, { 0, 0, 1 }, { 0.28f, 1.8f, 0.28f }, { 0.9f, 0.45f, 0.2f });
    int hand = addNode("hand", fore, { 0, 1.8f, 0 }, { 0, 1, 0 }, { 0.8f, 0.15f, 0.4f }, { 0.3f, 0.6f, 0.9f });
    addNode("finger left", hand, { -0.3f, 0.1f, 0 }, { 0, 0, 1 }, { 0.12f, 0.5f, 0.12f }, { 0.4f, 0.8f, 0.5f });
    addNode("finger right", hand, { 0.3f, 0.1f, 0 }, { 0, 0, 1 }, { 0.12f, 0.5f, 0.12f }, { 0.4f, 0.8f, 0.5f });
    return 0;
}
void render(void)
{
    float t = getTime();
    if (animate)
    {
        nodes[0].angle = t * 25;
        nodes[1].angle = 25 * sinf(t);
        nodes[2].angle = 50 + 30 * sinf(t * 1.3f);
        nodes[3].angle = t * 90;
        nodes[4].angle = 15 + 15 * sinf(t * 3);
        nodes[5].angle = -nodes[4].angle;
    }
    updateWorld();

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    beginLit(perspective(50, aspect, 0.1f, 100) * lookAt({ 0, 3.5f, 8 }, { 0, 1.8f, 0 }, { 0, 1, 0 }));
    drawBox(translate({ 0, -0.3f, 0 }) * scale({ 9, 0.1f, 9 }), { 0.35f, 0.45f, 0.38f });
    for (int i = 0; i < (int)nodes.size(); i++)
    {
        const Node& n = nodes[i];
        Vec3 color = i == selected ? Vec3{ 1, 1, 0.6f } : n.color;
        // the box stands on its joint: move it up by half its height, then size it
        drawBox(n.world * translate({ 0, n.size.y / 2, 0 }) * scale(n.size), color);
    }
    glUseProgram(0);

    ImGui::SeparatorText("Hierarchy");
    for (int i = 0; i < (int)nodes.size(); i++)
        if (ImGui::Selectable(nodes[i].name, i == selected)) selected = i;
    ImGui::SeparatorText("Inspector");
    ImGui::Checkbox("animate", &animate);
    ImGui::DragFloat3("local position", &nodes[selected].position.x, 0.05f);
    ImGui::DragFloat("local angle", &nodes[selected].angle, 1.0f);
    Vec3 w = { nodes[selected].world.m[12], nodes[selected].world.m[13], nodes[selected].world.m[14] };
    ImGui::Text("world position %.2f %.2f %.2f", w.x, w.y, w.z);
}
void update(void) { }
`);

add('quaternion', 'Turn smoothly with quaternions', lit + `
struct Quat { float w, x, y, z; };

Quat fromAxis(Vec3 axis, float degrees)
{
    Vec3 a = normalize(axis);
    float h = degrees * PI / 360.0f;                        // half the angle
    return { cosf(h), a.x * sinf(h), a.y * sinf(h), a.z * sinf(h) };
}
Quat operator*(Quat a, Quat b)                              // first b, then a, like matrices
{
    return { a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
             a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
             a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
             a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w };
}
Mat4 toMatrix(Quat q)
{
    float x = q.x, y = q.y, z = q.z, w = q.w;
    Mat4 r = { { 1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0,
                 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0,
                 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0,
                 0, 0, 0, 1 } };
    return r;
}
Quat slerp(Quat a, Quat b, float t)                         // along the shortest arc, at a steady speed
{
    float d = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
    if (d < 0) { b = { -b.w, -b.x, -b.y, -b.z }; d = -d; }  // q and -q are the same turn: take the near one
    float ka = 1 - t, kb = t;
    if (d < 0.9995f)
    {
        float angle = acosf(d);
        ka = sinf((1 - t) * angle) / sinf(angle);
        kb = sinf(t * angle) / sinf(angle);
    }
    return { a.w * ka + b.w * kb, a.x * ka + b.x * kb, a.y * ka + b.y * kb, a.z * ka + b.z * kb };
}
Quat fromEuler(Vec3 e) { return fromAxis({ 0, 1, 0 }, e.y) * fromAxis({ 1, 0, 0 }, e.x) * fromAxis({ 0, 0, 1 }, e.z); }

Vec3 from_ = { 80, 0, 0 }, to_ = { 80, 170, 120 };          // two poses, as angles in the inspector
std::vector<Vec3> trailA, trailB;
float speed = 0.35f, lastK = 1;

void plane(const Mat4& at, Vec3 color)                      // a box shaped like a small plane
{
    drawBox(at * scale({ 0.35f, 0.35f, 2.0f }), color);
    drawBox(at * translate({ 0, 0, -0.1f }) * scale({ 2.2f, 0.08f, 0.5f }), color);
    drawBox(at * translate({ 0, 0.35f, 0.85f }) * scale({ 0.08f, 0.5f, 0.35f }), { 0.9f, 0.9f, 0.9f });
}
Vec3 nose(const Mat4& m) { return { m.m[12] - m.m[8] * 1.6f, m.m[13] - m.m[9] * 1.6f, m.m[14] - m.m[10] * 1.6f }; }

int initialize(void) { startLit(); return 0; }

void render(void)
{
    float p = fmodf(getTime() * speed, 2.0f), k = p < 1 ? p : 2 - p;
    if ((p < 1) != (lastK > 0)) { trailA.clear(); trailB.clear(); }
    lastK = p < 1 ? 1 : -1;

    Vec3 angles = from_ + (to_ - from_) * k;                // left: blend the three angles
    Mat4 left = translate({ -2.2f, 0, 0 }) * toMatrix(fromEuler(angles));
    Mat4 right = translate({ 2.2f, 0, 0 }) * toMatrix(slerp(fromEuler(from_), fromEuler(to_), k));
    if (trailA.size() < 400) { trailA.push_back(nose(left)); trailB.push_back(nose(right)); }

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    beginLit(perspective(50, aspect, 0.1f, 100) * lookAt({ 0, 1.5f, 8 }, { 0, 0, 0 }, { 0, 1, 0 }));
    plane(left, { 0.9f, 0.45f, 0.3f });
    plane(right, { 0.35f, 0.75f, 0.5f });
    for (int i = 0; i < (int)trailA.size(); i += 3)
    {
        drawBox(translate(trailA[i]) * scale({ 0.06f, 0.06f, 0.06f }), { 1, 0.7f, 0.5f });
        drawBox(translate(trailB[i]) * scale({ 0.06f, 0.06f, 0.06f }), { 0.6f, 1, 0.7f });
    }
    glUseProgram(0);

    ImGui::Text("left: blended angles, right: slerp");
    ImGui::DragFloat3("from", &from_.x, 1.0f);
    ImGui::DragFloat3("to", &to_.x, 1.0f);
    ImGui::SliderFloat("speed", &speed, 0.1f, 1.0f);
}
void update(void) { }
`);

add('collision', 'Boxes and balls that push each other', view + `
struct Body
{
    float x, y, vx, vy;
    float w, h;                         // half sizes. For a ball both are the radius
    float inverseMass;                  // 0 means: cannot be moved
    bool ball;
};
std::vector<Body> bodies;
float bounce = 0.3f, friction = 0.4f;
int rounds = 8, contacts = 0;
bool held = false;

struct Hit { float nx, ny, depth; bool touching; };     // the normal points from a to b

Hit test(const Body& a, const Body& b)
{
    Hit hit = { 0, 0, 0, false };
    float dx = b.x - a.x, dy = b.y - a.y;
    if (a.ball && b.ball)
    {
        float d = sqrtf(dx * dx + dy * dy), r = a.w + b.w;
        if (d >= r || d < 0.0001f) return hit;
        return { dx / d, dy / d, r - d, true };
    }
    if (!a.ball && !b.ball)                             // two boxes: the axis with the smaller overlap wins
    {
        float ox = a.w + b.w - fabsf(dx), oy = a.h + b.h - fabsf(dy);
        if (ox <= 0 || oy <= 0) return hit;             // a gap on one axis is enough: no contact
        if (ox < oy) return { dx < 0 ? -1.0f : 1.0f, 0, ox, true };
        return { 0, dy < 0 ? -1.0f : 1.0f, oy, true };
    }
    if (a.ball) { Hit r = test(b, a); r.nx = -r.nx; r.ny = -r.ny; return r; }

    float px = std::max(-a.w, std::min(a.w, dx)), py = std::max(-a.h, std::min(a.h, dy));    // closest point of the box
    float ex = dx - px, ey = dy - py, d = sqrtf(ex * ex + ey * ey);
    if (d >= b.w || d < 0.0001f) return hit;
    return { ex / d, ey / d, b.w - d, true };
}
void solve(Body& a, Body& b, Hit hit)
{
    float total = a.inverseMass + b.inverseMass;
    if (total == 0) return;
    float rx = b.vx - a.vx, ry = b.vy - a.vy;
    float along = rx * hit.nx + ry * hit.ny;            // speed towards each other is negative
    if (along < 0)
    {
        float e = along < -1.0f ? bounce : 0;           // no bounce when slow, or piles never rest
        float j = -(1 + e) * along / total;
        a.vx -= hit.nx * j * a.inverseMass; a.vy -= hit.ny * j * a.inverseMass;
        b.vx += hit.nx * j * b.inverseMass; b.vy += hit.ny * j * b.inverseMass;

        float tx = -hit.ny, ty = hit.nx;                // friction works along the surface
        float slide = rx * tx + ry * ty, f = -slide / total;
        f = std::max(-j * friction, std::min(j * friction, f));
        a.vx -= tx * f * a.inverseMass; a.vy -= ty * f * a.inverseMass;
        b.vx += tx * f * b.inverseMass; b.vy += ty * f * b.inverseMass;
    }
    float push = std::max(hit.depth - 0.01f, 0.0f) * 0.4f / total;      // leave a tiny overlap: the contact stays alive
    a.x -= hit.nx * push * a.inverseMass; a.y -= hit.ny * push * a.inverseMass;
    b.x += hit.nx * push * b.inverseMass; b.y += hit.ny * push * b.inverseMass;
}
void addBody(float x, float y, float w, float h, bool ball, float mass)
{
    bodies.push_back({ x, y, 0, 0, w, h, mass > 0 ? 1 / mass : 0, ball });
}
void scene()
{
    bodies.clear();
    addBody(8, 0.25f, 8, 0.25f, false, 0);              // floor and walls have no mass: they never move
    addBody(0.1f, 5, 0.1f, 5, false, 0);
    addBody(15.9f, 5, 0.1f, 5, false, 0);
    addBody(4, 3.2f, 2, 0.15f, false, 0);
    for (int i = 0; i < 6; i++) addBody(11, 0.9f + i * 0.85f, 0.4f, 0.4f, false, 1);
    for (int i = 0; i < 5; i++) addBody(3 + i * 0.5f, 5 + i * 0.9f, 0.3f, 0.3f, true, 0.7f);
}
int initialize(void)
{
    glClearColor(0.09f, 0.10f, 0.13f, 1.0f);
    scene();
    return 0;
}
void step(float dt)
{
    for (Body& b : bodies)
        if (b.inverseMass > 0) { b.vy -= 9.81f * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    for (int k = 0; k < rounds; k++)                    // one contact disturbs the next, so repeat
    {
        contacts = 0;
        for (int i = 0; i < (int)bodies.size(); i++)
            for (int j = i + 1; j < (int)bodies.size(); j++)
            {
                Hit hit = test(bodies[i], bodies[j]);
                if (hit.touching) { solve(bodies[i], bodies[j], hit); contacts++; }
            }
    }
}
void render(void)
{
    if (mouseDown() && !held && bodies.size() < 60)     // throw a ball from the left towards the mouse
    {
        float dx = worldMouseX() - 1, dy = worldMouseY() - 7;
        addBody(1, 7, 0.3f, 0.3f, true, 1.5f);
        bodies.back().vx = dx * 1.8f; bodies.back().vy = dy * 1.8f + 2;
    }
    held = mouseDown();
    step(1 / 120.0f);
    step(1 / 120.0f);

    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    for (const Body& b : bodies)
    {
        if (b.inverseMass == 0) rect(b.x - b.w, b.y - b.h, b.w * 2, b.h * 2, 0.30f, 0.35f, 0.42f);
        else if (b.ball) disc(b.x, b.y, b.w, 0.95f, 0.6f, 0.25f);
        else rect(b.x - b.w, b.y - b.h, b.w * 2 - 0.03f, b.h * 2 - 0.03f, 0.35f, 0.65f, 0.85f);
    }
    ImGui::Text("click to throw a ball");
    ImGui::SliderFloat("bounce", &bounce, 0, 0.95f);
    ImGui::SliderFloat("friction", &friction, 0, 1);
    ImGui::SliderInt("solver rounds", &rounds, 1, 20);
    if (ImGui::Button("start again")) scene();
    ImGui::Text("%d bodies, %d contacts", (int)bodies.size(), contacts);
}
void update(void) { }
`);

add('picking', 'Click an object and drag it along an axis', lit + `
struct Object { Vec3 position, size, color; };
std::vector<Object> objects;
struct Ray { Vec3 from, way; };

Vec3 eye = { 5, 5, 8 }, target = { 0, 0.5f, 0 };
int selected = -1, axis = -1;                       // axis: which arrow is held, or -1
float grabbed = 0;
bool held = false;

Ray mouseRay()
{
    float x = 2.0f * mouseX() / winWidth() - 1;     // pixel to -1..1
    float y = 1 - 2.0f * mouseY() / winHeight();
    Vec3 f = normalize(target - eye), r = normalize(cross(f, { 0, 1, 0 })), u = cross(r, f);
    float h = tanf(50 * PI / 360);                  // half the height of the picture, one unit away
    return { eye, normalize(f + r * (x * h * aspect) + u * (y * h)) };
}
// Slab test: the ray is inside the box where it is between all three pairs of sides at once
float hitBox(Ray ray, Vec3 centre, Vec3 size)
{
    float enter = 0, leave = 1000;
    const float* o = &ray.from.x;
    const float* d = &ray.way.x;
    const float* c = &centre.x;
    const float* s = &size.x;
    for (int i = 0; i < 3; i++)
    {
        if (fabsf(d[i]) < 0.00001f)                 // parallel to this pair of sides
        {
            if (fabsf(o[i] - c[i]) > s[i] / 2) return -1;
            continue;
        }
        float a = (c[i] - s[i] / 2 - o[i]) / d[i], b = (c[i] + s[i] / 2 - o[i]) / d[i];
        if (a > b) std::swap(a, b);
        enter = std::max(enter, a);
        leave = std::min(leave, b);
        if (enter > leave) return -1;               // it left one pair before it entered another
    }
    return enter;
}
// How far along the axis is the point closest to the ray?
float alongAxis(Ray ray, Vec3 start, Vec3 way)
{
    Vec3 w = start - ray.from;
    float b = dot(way, ray.way), d = dot(way, w), e = dot(ray.way, w), k = 1 - b * b;
    return fabsf(k) < 0.0001f ? 0 : (b * e - d) / k;
}
Vec3 axisWay(int i) { return { i == 0 ? 1.0f : 0.0f, i == 1 ? 1.0f : 0.0f, i == 2 ? 1.0f : 0.0f }; }

int initialize(void)
{
    startLit();
    srand(3);
    for (int i = 0; i < 9; i++)
        objects.push_back({ { (i % 3 - 1) * 2.2f, 0.5f, (i / 3 - 1) * 2.2f }, { 1, 1, 1 }, { 0.35f + rand() % 60 * 0.01f, 0.35f + rand() % 60 * 0.01f, 0.35f + rand() % 60 * 0.01f } });
    return 0;
}
void render(void)
{
    Ray ray = mouseRay();
    if (mouseDown() && !held)
    {
        axis = -1;
        if (selected >= 0)                          // the arrows come first: they are in front
            for (int i = 0; i < 3; i++)
                if (hitBox(ray, objects[selected].position + axisWay(i) * 1.1f, axisWay(i) * 1.2f + Vec3{ 0.25f, 0.25f, 0.25f }) >= 0) axis = i;
        if (axis >= 0) grabbed = alongAxis(ray, objects[selected].position, axisWay(axis));
        else
        {
            float nearest = 1000;
            selected = -1;
            for (int i = 0; i < (int)objects.size(); i++)
            {
                float t = hitBox(ray, objects[i].position, objects[i].size);
                if (t >= 0 && t < nearest) { nearest = t; selected = i; }
            }
        }
    }
    if (mouseDown() && axis >= 0)
    {
        float now = alongAxis(ray, objects[selected].position, axisWay(axis));
        objects[selected].position = objects[selected].position + axisWay(axis) * (now - grabbed);
    }
    if (!mouseDown()) axis = -1;
    held = mouseDown();

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    beginLit(perspective(50, aspect, 0.1f, 100) * lookAt(eye, target, { 0, 1, 0 }));
    drawBox(translate({ 0, -0.06f, 0 }) * scale({ 12, 0.1f, 12 }), { 0.30f, 0.36f, 0.34f });
    for (int i = 0; i < (int)objects.size(); i++)
        drawBox(translate(objects[i].position) * scale(objects[i].size), i == selected ? Vec3{ 1, 0.75f, 0.25f } : objects[i].color);
    if (selected >= 0)
    {
        glClear(GL_DEPTH_BUFFER_BIT);               // the arrows are drawn over everything
        for (int i = 0; i < 3; i++)
        {
            Vec3 w = axisWay(i), color = i == axis ? Vec3{ 1, 1, 0.4f } : w * 0.75f + Vec3{ 0.2f, 0.2f, 0.2f };
            drawBox(translate(objects[selected].position + w * 0.9f) * scale(w * 1.0f + Vec3{ 0.06f, 0.06f, 0.06f }), color);
            drawBox(translate(objects[selected].position + w * 1.5f) * scale({ 0.2f, 0.2f, 0.2f }), color);
        }
    }
    glUseProgram(0);

    ImGui::Text("click a box, then drag an arrow");
    if (selected >= 0)
    {
        ImGui::DragFloat3("position", &objects[selected].position.x, 0.05f);
        ImGui::DragFloat3("size", &objects[selected].size.x, 0.05f);
    }
    ImGui::Text("ray direction %.2f %.2f %.2f", ray.way.x, ray.way.y, ray.way.z);
}
void update(void) { }
`);

add('culling', 'Draw only what the camera sees', lit + `
#define COUNT 700
struct Plane { Vec3 n; float d; };          // a point p is in front when dot(n, p) + d > 0
struct Item { Vec3 at; float radius; Vec3 color; float depth; };
Item items[COUNT];
std::vector<int> queue;                     // indices of the visible ones, near to far
Plane planes[6];
bool cull = true, freeze = false;
float turn = 0;
int width_ = 800, height_ = 500;

// Every plane of the view volume is the sum or difference of two rows of the matrix
void findPlanes(const Mat4& m)
{
    for (int i = 0; i < 6; i++)
    {
        int row = i / 2;
        float s = i % 2 ? -1.0f : 1.0f;
        Vec3 n = { m.m[3] + s * m.m[row], m.m[7] + s * m.m[4 + row], m.m[11] + s * m.m[8 + row] };
        float d = m.m[15] + s * m.m[12 + row], k = 1 / length(n);
        planes[i].n = n * k;
        planes[i].d = d * k;
    }
}
bool visible(Vec3 p, float radius)
{
    for (int i = 0; i < 6; i++)
        if (dot(planes[i].n, p) + planes[i].d < -radius) return false;      // completely behind one plane
    return true;
}
int initialize(void)
{
    startLit();
    for (int i = 0; i < COUNT; i++)
    {
        float s = 0.4f + rand() % 100 * 0.01f;
        float way = (rand() % 628) * 0.01f, far_ = 5 + (rand() % 1000) * 0.055f;
        items[i].at = { cosf(way) * far_, s / 2, sinf(way) * far_ };
        items[i].radius = s * 0.87f;        // the ball around a cube with side s
        items[i].color = { 0.3f + rand() % 50 * 0.01f, 0.5f + rand() % 40 * 0.01f, 0.4f };
    }
    return 0;
}
void drawAll(const Mat4& vp, bool mark)
{
    beginLit(vp);
    drawBox(translate({ 0, -0.05f, 0 }) * scale({ 124, 0.1f, 124 }), { 0.22f, 0.27f, 0.26f });
    if (mark)                               // the map shows everything, and colours what the camera draws
    {
        for (int i = 0; i < COUNT; i++) if (items[i].depth < 0) drawBox(translate(items[i].at) * scale({ 1, 1, 1 }), { 0.35f, 0.38f, 0.42f });
        for (int i : queue) drawBox(translate(items[i].at) * scale({ 1.3f, 1.3f, 1.3f }), { 1, 0.75f, 0.2f });
        return;
    }
    for (int i : queue)
    {
        float s = items[i].radius / 0.87f;
        drawBox(translate(items[i].at) * scale({ s, s, s }), items[i].color);
    }
}
void render(void)
{
    width_ = winWidth(); height_ = winHeight();
    if (!freeze) turn += getDelta() * 0.25f;
    Vec3 eye = { 0, 2.2f, 0 }, way = { sinf(turn), -0.08f, cosf(turn) };
    Mat4 camera = perspective(55, (float)width_ / height_, 0.2f, 45) * lookAt(eye, eye + way, { 0, 1, 0 });
    findPlanes(camera);

    queue.clear();
    for (int i = 0; i < COUNT; i++)
    {
        items[i].depth = -1;
        if (cull && !visible(items[i].at, items[i].radius)) continue;
        items[i].depth = length(items[i].at - eye);
        queue.push_back(i);
    }
    // near things first: the depth test then rejects hidden pixels before they are shaded
    for (int gap = (int)queue.size() / 2; gap > 0; gap /= 2)                // shell sort
        for (int i = gap; i < (int)queue.size(); i++)
        {
            int v = queue[i], j = i;
            while (j >= gap && items[queue[j - gap]].depth > items[v].depth) { queue[j] = queue[j - gap]; j -= gap; }
            queue[j] = v;
        }

    glViewport(0, 0, width_, height_);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    drawAll(camera, false);

    int side = height_ / 2;                 // the map in the corner, seen from above
    glEnable(GL_SCISSOR_TEST);
    glScissor(width_ - side - 10, 10, side, side);
    glViewport(width_ - side - 10, 10, side, side);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    drawAll(ortho(62, 1, 100) * lookAt({ 0, 60, 0 }, { 0, 0, 0 }, { 0, 0, -1 }), true);
    glDisable(GL_SCISSOR_TEST);
    glUseProgram(0);

    ImGui::Checkbox("frustum culling", &cull);
    ImGui::Checkbox("stop turning", &freeze);
    ImGui::Text("%d of %d boxes drawn", (int)queue.size(), COUNT);
}
void update(void) { }
`);

add('assets', 'Load a model file and share it', lit + `
// The same text that Blender writes when you export .obj: v = corner, f = face, numbers start at 1
const char* rocketFile = R"(# a small rocket
v 0 2.2 0
v 0.45 1.2 0.45
v 0.45 1.2 -0.45
v -0.45 1.2 -0.45
v -0.45 1.2 0.45
v 0.45 0 0.45
v 0.45 0 -0.45
v -0.45 0 -0.45
v -0.45 0 0.45
v 1.0 -0.4 0
v -1.0 -0.4 0
v 0 0.8 0
f 1 2 3
f 1 3 4
f 1 4 5
f 1 5 2
f 2 6 7 3
f 3 7 8 4
f 4 8 9 5
f 5 9 6 2
f 6 9 8 7
f 10 12 6
f 10 7 12
f 10 6 7
f 11 9 12
f 11 12 8
f 11 8 9
)";
const char* gemFile = R"(v 0 1.4 0
v 0.7 0.7 0
v 0 0.7 0.7
v -0.7 0.7 0
v 0 0.7 -0.7
v 0 0 0
f 1 3 2
f 1 4 3
f 1 5 4
f 1 2 5
f 6 2 3
f 6 3 4
f 6 4 5
f 6 5 2
)";

// Read one number and move the position past it
float readNumber(const char* t, int& at)
{
    while (t[at] == ' ') at++;
    float sign = 1, v = 0, place = 0.1f;
    if (t[at] == '-') { sign = -1; at++; }
    while (t[at] >= '0' && t[at] <= '9') { v = v * 10 + (t[at] - '0'); at++; }
    if (t[at] == '.')
    {
        at++;
        while (t[at] >= '0' && t[at] <= '9') { v += (t[at] - '0') * place; place *= 0.1f; at++; }
    }
    return v * sign;
}
Mesh loadObj(const char* t)
{
    std::vector<Vec3> corners;
    std::vector<Vertex> out;
    int at = 0;
    while (t[at])
    {
        if (t[at] == 'v' && t[at + 1] == ' ')
        {
            at++;
            float x = readNumber(t, at), y = readNumber(t, at), z = readNumber(t, at);
            corners.push_back({ x, y, z });
        }
        else if (t[at] == 'f')
        {
            at++;
            std::vector<int> face;
            while (t[at] == ' ') face.push_back((int)readNumber(t, at) - 1);
            for (int i = 2; i < (int)face.size(); i++)          // a fan of triangles: 0 1 2, 0 2 3, ...
            {
                Vec3 a = corners[face[0]], b = corners[face[i - 1]], c = corners[face[i]];
                Vec3 n = normalize(cross(b - a, c - a));
                out.push_back({ a, n }); out.push_back({ b, n }); out.push_back({ c, n });
            }
        }
        while (t[at] && t[at] != '\\n') at++;                    // to the next line
        if (t[at]) at++;
    }
    return makeMesh(out);
}

// The cache: ask twice for the same name and you get the same mesh
struct Entry { const char* name; Mesh mesh; int users; };
std::vector<Entry> cache;
int loads = 0;

int acquire(const char* name)
{
    for (int i = 0; i < (int)cache.size(); i++)
        if (strcmp(cache[i].name, name) == 0) { cache[i].users++; return i; }
    loads++;
    Mesh m = loadObj(strcmp(name, "rocket.obj") == 0 ? rocketFile : gemFile);
    printf("loaded %s: %d triangles\\n", name, m.count / 3);
    cache.push_back({ name, m, 1 });
    return (int)cache.size() - 1;
}
struct Thing { int asset; Vec3 at, color; };
std::vector<Thing> things;

int initialize(void)
{
    startLit();
    for (int i = 0; i < 12; i++)
        things.push_back({ acquire(i % 3 ? "gem.obj" : "rocket.obj"), { (i % 4 - 1.5f) * 2.4f, 0, (i / 4 - 1) * 2.4f }, { 0.4f + i % 3 * 0.25f, 0.85f - i % 4 * 0.12f, 0.45f + i % 2 * 0.3f } });
    return 0;
}
void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    beginLit(perspective(50, aspect, 0.1f, 100) * lookAt({ 0, 5, 9 }, { 0, 0.5f, 0 }, { 0, 1, 0 }));
    drawBox(translate({ 0, -0.5f, 0 }) * scale({ 12, 0.1f, 9 }), { 0.28f, 0.33f, 0.36f });
    for (const Thing& t : things)
    {
        glBindVertexArray(cache[t.asset].mesh.vao);
        Mat4 m = translate(t.at) * rotate(getTime() * 40 + t.at.x * 30, { 0, 1, 0 });
        glUniformMatrix4fv(modelAt, 1, GL_FALSE, m.m);
        glUniform3f(colorAt, t.color.x, t.color.y, t.color.z);
        glDrawArrays(GL_TRIANGLES, 0, cache[t.asset].mesh.count);
    }
    glUseProgram(0);
    ImGui::Text("%d things, %d files read", (int)things.size(), loads);
    for (const Entry& e : cache) ImGui::Text("%s: %d users", e.name, e.users);
}
void update(void) { }
`);

add('serialization', 'Save a scene as text and read it back', P.con + `
// One table describes the fields. Saving, loading and the inspector all use it, so they cannot disagree
struct Object { char name[24]; float position[3]; float size; int visible; };

struct Field { const char* name; int kind, count; };        // kind: 0 float, 1 int, 2 text
Field fields[4] = { { "name", 2, 1 }, { "position", 0, 3 }, { "size", 0, 1 }, { "visible", 1, 1 } };

float* numbers(Object& o, int f) { return f == 1 ? &o.position[0] : &o.size; }

char file[2000];                                            // stands in for a file on disk

void save(std::vector<Object>& all)
{
    file[0] = 0;
    char line[200];
    strcat(file, "scene 2\\n");                              // the version number of the format
    for (Object& o : all)
    {
        strcat(file, "object\\n");
        for (int f = 0; f < 4; f++)
        {
            sprintf(line, "  %s", fields[f].name);
            strcat(file, line);
            if (fields[f].kind == 2) { sprintf(line, " %s", o.name); strcat(file, line); }
            if (fields[f].kind == 1) { sprintf(line, " %d", o.visible); strcat(file, line); }
            if (fields[f].kind == 0)
                for (int i = 0; i < fields[f].count; i++) { sprintf(line, " %g", numbers(o, f)[i]); strcat(file, line); }
            strcat(file, "\\n");
        }
    }
}
// Copy the next word of the text into "word" and return the place after it
int nextWord(const char* t, int at, char* word)
{
    while (t[at] == ' ' || t[at] == '\\n') at++;
    int n = 0;
    while (t[at] && t[at] != ' ' && t[at] != '\\n' && n < 63) word[n++] = t[at++];
    word[n] = 0;
    return at;
}
int load(const char* t, std::vector<Object>& out)
{
    char word[64];
    int at = nextWord(t, 0, word);
    if (strcmp(word, "scene") != 0) { printf("this is not a scene file\\n"); return 0; }
    at = nextWord(t, at, word);
    out.clear();
    while (t[at])
    {
        at = nextWord(t, at, word);
        if (word[0] == 0) break;
        if (strcmp(word, "object") == 0)
        {
            Object fresh = { "unnamed", { 0, 0, 0 }, 1, 1 };     // defaults, for fields that the file does not have
            out.push_back(fresh);
            continue;
        }
        bool known = false;
        for (int f = 0; f < 4 && !out.empty(); f++)
            if (strcmp(word, fields[f].name) == 0)
            {
                known = true;
                for (int i = 0; i < fields[f].count; i++)
                {
                    at = nextWord(t, at, word);
                    if (fields[f].kind == 2) strcpy(out.back().name, word);
                    if (fields[f].kind == 1) out.back().visible = atoi(word);
                    if (fields[f].kind == 0) numbers(out.back(), f)[i] = (float)atof(word);
                }
                break;
            }
        if (!known)                                         // from a newer version: skip the line, keep the rest
        {
            printf("unknown field \\"%s\\" skipped\\n", word);
            while (t[at] && t[at] != '\\n') at++;
        }
    }
    return (int)out.size();
}
int main()
{
    std::vector<Object> scene = { { "house", { 0, 0, -5 }, 2, 1 }, { "tree", { 3.5f, 0, -4 }, 1.25f, 1 }, { "ghost", { -2, 1, 0 }, 1, 0 } };
    save(scene);
    printf("%s\\n", file);

    std::vector<Object> again;
    int n = load(file, again);
    printf("read back %d objects, tree is at x = %g with size %g\\n\\n", n, again[1].position[0], again[1].size);

    // A file from another version: one field is new, two are missing
    load("scene 3\\nobject\\n  name rock\\n  glow 5 5 5\\n  position 1 2 3\\n", again);
    printf("%s at (%g, %g, %g), size %g\\n", again[0].name, again[0].position[0], again[0].position[1], again[0].position[2], again[0].size);
    return 0;
}
`);

add('undo', 'Undo and redo with commands', P.con + `
struct Box { float x, size; };
std::vector<Box> boxes;

// A command remembers enough to go both ways
enum class Kind { Move, Resize, Create, Delete };
struct Command { Kind kind; int index; Box before, after; };

std::vector<Command> history;
int now = 0;                                    // how many commands of the history are applied

void apply(const Command& c, bool forward)
{
    bool makes = (c.kind == Kind::Create) == forward;          // undoing a delete creates
    if (c.kind == Kind::Create || c.kind == Kind::Delete)
    {
        if (makes) { boxes.push_back(c.kind == Kind::Create ? c.after : c.before); std::swap(boxes[c.index], boxes.back()); }
        else { std::swap(boxes[c.index], boxes.back()); boxes.pop_back(); }
    }
    else boxes[c.index] = forward ? c.after : c.before;
}
void run(Command c)
{
    while ((int)history.size() > now) history.pop_back();      // a new action ends the old future
    if (now > 0 && c.kind == Kind::Move && history[now - 1].kind == Kind::Move && history[now - 1].index == c.index)
    {
        apply(c, true);                         // a drag is many small moves: join them into one step
        history[now - 1].after = c.after;
        return;
    }
    apply(c, true);
    history.push_back(c);
    now++;
}
void undo() { if (now > 0) { now--; apply(history[now], false); } }
void redo() { if (now < (int)history.size()) { apply(history[now], true); now++; } }

void print(const char* text)
{
    printf("%-22s", text);
    for (const Box& b : boxes) printf("[x %g size %g] ", b.x, b.size);
    printf("  (%d of %d)\\n", now, (int)history.size());
}
void move(int i, float to) { Box b = boxes[i], a = b; a.x = to; run({ Kind::Move, i, b, a }); }
void resizeBox(int i, float s) { Box b = boxes[i], a = b; a.size = s; run({ Kind::Resize, i, b, a }); }
void create(float x) { Box b = { x, 1 }; run({ Kind::Create, (int)boxes.size(), b, b }); }
void erase(int i) { run({ Kind::Delete, i, boxes[i], boxes[i] }); }

int main()
{
    create(0);
    create(5);
    print("create two");
    for (int i = 1; i <= 10; i++) move(0, (float)i);            // a drag: ten mouse events
    print("drag the first");
    resizeBox(1, 3);
    print("resize the second");
    erase(0);
    print("delete the first");
    printf("\\n");
    undo(); print("undo");
    undo(); print("undo");
    undo(); print("undo the whole drag");
    redo(); print("redo");
    create(9);
    print("create, future is gone");
    redo(); print("redo does nothing");
    return 0;
}
`);

add('editorui', 'A small Unity-style editor', lit + `
// Hierarchy, Inspector, Play and Stop, Undo: the skeleton of the big engine in 100 lines
struct Object
{
    char name[24];
    Vec3 position, angles, size, color;
    float spin;                                 // degrees per second, only in play mode
    bool falls;
    float speed;
};
std::vector<Object> objects, saved;             // "saved" is the scene as it was before Play
std::vector<std::vector<Object>> undoList;
int selected = 0, made = 0;
bool playing = false;
float orbit = 35, distance = 9;

void remember() { undoList.push_back(objects); if (undoList.size() > 50) undoList.erase(undoList.begin()); }

void create(Vec3 at, Vec3 size, Vec3 color)
{
    Object o;
    sprintf(o.name, "Cube %d", ++made);
    o.position = at; o.angles = { 0, 0, 0 }; o.size = size; o.color = color;
    o.spin = 0; o.falls = false; o.speed = 0;
    objects.push_back(o);
    selected = (int)objects.size() - 1;
}
int initialize(void)
{
    startLit();
    create({ 0, 0.5f, 0 }, { 1, 1, 1 }, { 0.9f, 0.5f, 0.25f });
    objects[0].spin = 60;
    create({ 2, 3, 0 }, { 0.8f, 0.8f, 0.8f }, { 0.35f, 0.65f, 0.9f });
    objects[1].falls = true;
    create({ -2, 0.75f, -1 }, { 0.6f, 1.5f, 0.6f }, { 0.45f, 0.8f, 0.5f });
    selected = 0;
    return 0;
}
void play(float dt)
{
    for (Object& o : objects)
    {
        o.angles.y += o.spin * dt;
        if (!o.falls) continue;
        o.speed -= 9.81f * dt;
        o.position.y += o.speed * dt;
        if (o.position.y < o.size.y / 2) { o.position.y = o.size.y / 2; o.speed *= -0.6f; }
    }
}
void render(void)
{
    if (playing) play(std::min(getDelta(), 0.03f));

    Vec3 eye = { distance * sinf(orbit * PI / 180), distance * 0.45f, distance * cosf(orbit * PI / 180) };
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    beginLit(perspective(50, aspect, 0.1f, 100) * lookAt(eye, { 0, 0.7f, 0 }, { 0, 1, 0 }));
    for (int i = -5; i <= 5; i++)                // the grid of the editor
    {
        drawBox(translate({ (float)i, 0, 0 }) * scale({ 0.02f, 0.01f, 10 }), { 0.4f, 0.45f, 0.5f });
        drawBox(translate({ 0, 0, (float)i }) * scale({ 10, 0.01f, 0.02f }), { 0.4f, 0.45f, 0.5f });
    }
    for (int i = 0; i < (int)objects.size(); i++)
    {
        const Object& o = objects[i];
        Mat4 m = translate(o.position) * rotate(o.angles.y, { 0, 1, 0 }) * rotate(o.angles.x, { 1, 0, 0 }) * rotate(o.angles.z, { 0, 0, 1 }) * scale(o.size);
        if (i == selected && !playing)           // outline: the same box a bit larger, only its back faces
        {
            glEnable(GL_CULL_FACE); glCullFace(GL_FRONT);
            drawBox(m * scale({ 1.06f, 1.06f, 1.06f }), { 2, 1.3f, 0.2f });
            glCullFace(GL_BACK); glDisable(GL_CULL_FACE);
        }
        drawBox(m, o.color);
    }
    glUseProgram(0);

    if (ImGui::Button(playing ? "Stop" : "Play"))
    {
        if (playing) objects = saved; else saved = objects;      // Stop puts everything back
        playing = !playing;
    }
    if (ImGui::Button("Undo") && !undoList.empty() && !playing)
    {
        objects = undoList.back();
        undoList.pop_back();
        selected = std::min(selected, (int)objects.size() - 1);
    }
    if (ImGui::Button("Add cube"))
    {
        remember();
        create({ (rand() % 60 - 30) * 0.1f, 2, (rand() % 60 - 30) * 0.1f }, { 1, 1, 1 }, { 0.8f, 0.8f, 0.85f });
    }
    ImGui::SeparatorText("Hierarchy");
    for (int i = 0; i < (int)objects.size(); i++)
    {
        ImGui::PushID(i);
        if (ImGui::Selectable(objects[i].name, i == selected)) selected = i;
        ImGui::PopID();
    }
    if (selected >= 0)
    {
        Object& o = objects[selected];
        ImGui::SeparatorText("Inspector");
        ImGui::PushID(selected);                 // the same label may appear again for another object
        ImGui::DragFloat3("Position", &o.position.x, 0.05f);
        ImGui::DragFloat3("Rotation", &o.angles.x, 1.0f);
        ImGui::DragFloat3("Scale", &o.size.x, 0.05f);
        ImGui::ColorEdit3("Color", &o.color.x);
        ImGui::DragFloat("Spin", &o.spin, 1.0f);
        ImGui::Checkbox("Falls", &o.falls);
        if (ImGui::Button("Delete"))
        {
            remember();
            objects.erase(objects.begin() + selected);
            selected = std::min(selected, (int)objects.size() - 1);
        }
        ImGui::PopID();
    }
    ImGui::SeparatorText("Camera");
    ImGui::SliderFloat("Orbit", &orbit, -180, 180);
    ImGui::SliderFloat("Distance", &distance, 4, 20);
}
void update(void) { }
`);

add('scripts', 'Behaviours and events: a tiny game', view + `
// Each kind of behaviour is a function. An actor keeps a pointer to the one it uses
struct Actor
{
    float x, y, size, r, g, b;
    void (*behave)(Actor& me, float dt);
    float timer;
    bool dead;
};
std::vector<Actor> actors;                  // actors[0] is the player

// Events: "something happened". The sender does not know who listens
enum Event { COIN, HURT };
struct Message { Event what; float x, y; };
std::vector<Message> mailbox;
void (*listeners[2][4])(Message m);         // up to four listeners for each event
int listenerCount[2];

void listen(Event e, void (*f)(Message m)) { listeners[e][listenerCount[e]++] = f; }
void send(Event e, float x, float y) { mailbox.push_back({ e, x, y }); }

int score = 0, lives = 3;
float flash = 0, shake = 0;

bool touches(const Actor& a, const Actor& b)
{
    float dx = a.x - b.x, dy = a.y - b.y, r = a.size + b.size;
    return dx * dx + dy * dy < r * r;
}
void player(Actor& me, float dt)
{
    float dx = (float)(keyDown('D') || keyDown(VK_RIGHT)) - (float)(keyDown('A') || keyDown(VK_LEFT));
    float dy = (float)(keyDown('W') || keyDown(VK_UP)) - (float)(keyDown('S') || keyDown(VK_DOWN));
    float n = sqrtf(dx * dx + dy * dy);
    if (n > 0) { me.x += dx / n * 5 * dt; me.y += dy / n * 5 * dt; }        // divide: diagonals are not faster
    me.x = std::max(0.4f, std::min(15.6f, me.x));
    me.y = std::max(0.4f, std::min(8.6f, me.y));
}
void coin(Actor& me, float dt)
{
    me.timer += dt;
    me.size = 0.22f + 0.04f * sinf(me.timer * 5);
    if (touches(me, actors[0])) { send(COIN, me.x, me.y); me.x = 1 + rand() % 14; me.y = 1 + rand() % 7; }
}
void chaser(Actor& me, float dt)            // two states: wait, then run to the player
{
    me.timer += dt;
    if (me.timer < 1.2f) return;
    float dx = actors[0].x - me.x, dy = actors[0].y - me.y, n = sqrtf(dx * dx + dy * dy) + 0.001f;
    me.x += dx / n * 2.6f * dt;
    me.y += dy / n * 2.6f * dt;
    if (touches(me, actors[0])) { send(HURT, me.x, me.y); me.x = 15; me.y = 8; me.timer = 0; }
    if (me.timer > 4) me.timer = 0;
}
void spark(Actor& me, float dt) { me.timer -= dt; me.size = me.timer * 0.5f; if (me.timer <= 0) me.dead = true; }

void addScore(Message m) { score++; }
void burst(Message m)
{
    for (int i = 0; i < 8; i++)
        actors.push_back({ m.x + cosf(i * 0.785f) * 0.5f, m.y + sinf(i * 0.785f) * 0.5f, 0.2f, 1, 0.85f, 0.3f, spark, 0.35f, false });
}
void loseLife(Message m) { lives--; if (lives <= 0) { printf("game over, score %d\\n", score); lives = 3; score = 0; } }
void redFlash(Message m) { flash = 1; shake = 0.3f; }

int initialize(void)
{
    glClearColor(0.10f, 0.13f, 0.16f, 1.0f);
    actors.push_back({ 8, 4, 0.35f, 0.3f, 0.7f, 1.0f, player, 0, false });
    for (int i = 0; i < 5; i++) actors.push_back({ 2.0f + i * 3, 2.0f + i % 2 * 5, 0.22f, 1.0f, 0.8f, 0.2f, coin, i * 0.4f, false });
    actors.push_back({ 15, 8, 0.4f, 0.95f, 0.3f, 0.3f, chaser, 0, false });

    listen(COIN, addScore);                 // the coin knows nothing about the score or the sparks
    listen(COIN, burst);
    listen(HURT, loseLife);
    listen(HURT, redFlash);
    return 0;
}
void render(void)
{
    float dt = std::min(getDelta(), 0.03f);
    for (int i = 0; i < (int)actors.size(); i++) actors[i].behave(actors[i], dt);

    for (int i = 0; i < (int)mailbox.size(); i++)       // deliver after all actors have moved
        for (int k = 0; k < listenerCount[mailbox[i].what]; k++) listeners[mailbox[i].what][k](mailbox[i]);
    mailbox.clear();

    for (int i = (int)actors.size() - 1; i >= 0; i--)   // remove backwards, so nobody is skipped
        if (actors[i].dead) { actors[i] = actors.back(); actors.pop_back(); }

    flash = std::max(0.0f, flash - dt * 2);
    shake = std::max(0.0f, shake - dt);
    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    glTranslatef(sinf(getTime() * 90) * shake, cosf(getTime() * 70) * shake, 0);
    rect(0, 0, 16, 9, 0.12f + flash * 0.5f, 0.17f, 0.20f);
    for (const Actor& a : actors) disc(a.x, a.y, a.size, a.r, a.g, a.b);
    glColor3f(1, 1, 1);
    number(score, 8, 8.3f, 0.25f);
    for (int i = 0; i < lives; i++) disc(0.6f + i * 0.6f, 8.4f, 0.2f, 0.95f, 0.35f, 0.4f);

    ImGui::Text("move with W A S D or the arrow keys");
    ImGui::Text("score %d, lives %d, actors %d", score, lives, (int)actors.size());
}
void update(void) { }
`);
})(typeof window !== 'undefined' ? window : globalThis);
