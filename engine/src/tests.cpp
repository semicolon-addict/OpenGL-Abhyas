// tests.cpp - engine.exe --test. Checks the parts that have a right answer, without opening a window.
#include "game.h"

static int failed = 0, passed = 0;
#define CHECK(x) do { if (x) passed++; else { failed++; logError("FAILED %s line %d: %s", __FILE__, __LINE__, #x); } } while (0)
static bool close(float a, float b, float e = 0.001f) { return fabsf(a - b) < e; }
static bool close(Vec3 a, Vec3 b, float e = 0.001f) { return length(a - b) < e; }

static void maths()
{
    Mat4 m = compose({ 1, 2, 3 }, fromEuler({ 20, 130, -40 }), { 2, 0.5f, 3 });
    Vec3 p(0.3f, -2, 5);
    CHECK(close(transformPoint(inverse(m), transformPoint(m, p)), p, 0.01f));
    Vec3 position, scale; Quat q;
    decompose(m, position, q, scale);
    CHECK(close(position, { 1, 2, 3 }) && close(scale, { 2, 0.5f, 3 }));
    CHECK(close(toEuler(q), { 20, 130, -40 }, 0.05f));
    CHECK(close(rotate(Quat::axisAngle({ 0, 1, 0 }, PI / 2), { 1, 0, 0 }), { 0, 0, -1 }));
    CHECK(close(rotate(lookRotation({ 3, 0, 0 }), { 0, 0, -1 }), { 1, 0, 0 }));
    Quat half = slerp(Quat(), Quat::axisAngle({ 0, 1, 0 }, 1), 0.5f);
    CHECK(close(half.y, sinf(0.25f)));
    Box box; box.add({ -1, -1, -1 }); box.add({ 1, 1, 1 });
    CHECK(close(rayBox({ { 0, 0, 5 }, { 0, 0, -1 } }, box), 4));
    CHECK(rayBox({ { 3, 0, 5 }, { 0, 0, -1 } }, box) < 0);
    Frustum f(perspective(60, 1, 0.1f, 100) * lookAt({ 0, 0, 10 }, { 0, 0, 0 }, { 0, 1, 0 }));
    Box behind; behind.add({ -1, -1, 20 }); behind.add({ 1, 1, 22 });
    CHECK(f.sees(box) && !f.sees(behind));
}
static void entities()
{
    Scene s;
    Entity a = s.create("a"), b = s.create("b", a), c = s.create("c", b);
    s.get<Transform>(a)->position = { 1, 0, 0 };
    s.get<Transform>(a)->setEuler({ 0, 90, 0 });
    s.get<Transform>(b)->position = { 0, 0, -2 };
    s.updateWorld();
    CHECK(close(s.get<Transform>(b)->world.column(3), { -1, 0, 0 }));
    CHECK(!s.setParent(a, c));                          // would make a loop
    CHECK(s.setParent(b, NO_ENTITY));                   // and stays where it was
    CHECK(close(s.get<Transform>(b)->position, { -1, 0, 0 }));
    CHECK(s.get<Transform>(b)->euler.y > 89.9f);
    s.destroy(b);
    CHECK(!s.alive(c) && !s.alive(b) && s.alive(a));
    Entity d = s.create("d");                           // reuses a slot, the old handle must stay dead
    CHECK(!s.alive(c) && s.alive(d) && s.nodes.size() == 2);

    Pool<Light>& pool = s.pool<Light>();
    Entity many[100];
    for (int i = 0; i < 100; i++) { many[i] = s.create("x"); pool.add(many[i]).range = (float)i; }
    for (int i = 0; i < 100; i += 3) s.destroy(many[i]);
    bool right = pool.size() == 66;
    for (int i = 0; i < 100; i++) if (i % 3) right &= pool.get(many[i]) && pool.get(many[i])->range == i;
    CHECK(right);
}
static void files()
{
    Scene s;
    Entity a = s.create("Player one"), b = s.create("Hat", a);
    s.add<MeshRenderer>(a).color = { 0.1f, 0.2f, 0.3f };
    s.add<Script>(a).kind = 4;
    s.add<Light>(b).type = 1;
    s.get<Transform>(b)->setEuler({ 10, 20, 30 });
    s.environment.fog = 0.05f;
    std::string text = saveScene(s);
    Scene t;
    loadScene(t, text);
    CHECK(saveScene(t) == text);
    CHECK(t.roots.size() == 1 && t.name(t.roots[0]) == "Player one" && t.nodes.get(t.roots[0])->children.size() == 1);
    Entity copy = loadBranch(t, saveBranch(t, t.roots[0]));
    CHECK(t.roots.size() == 2 && t.nodes.get(copy)->children.size() == 1);
}
static void falling()
{
    static Renderer none;                               // only its particle list is used
    Scene s;
    Game game;
    Entity floor = s.create("floor"), ball = s.create("ball"), box = s.create("box");
    s.add<Collider>(floor).size = { 20, 1, 20 };
    s.add<Collider>(ball).shape = 1;
    s.add<RigidBody>(ball).bounce = 0;
    s.get<Transform>(ball)->position = { 0, 4, 0 };
    s.add<Collider>(box);
    s.add<RigidBody>(box).bounce = 0;
    s.get<Transform>(box)->position = { 5, 3, 0 };
    for (int i = 0; i < 30; i++) game.step(s, none);
    float t = 0.5f;                                     // half a second of free fall: y = 4 - g t^2 / 2
    CHECK(close(s.get<Transform>(ball)->position.y, 4 - 9.81f * t * t / 2, 0.06f));
    for (int i = 0; i < 200; i++) game.step(s, none);
    CHECK(close(s.get<Transform>(ball)->position.y, 1.0f, 0.02f) && s.get<RigidBody>(ball)->grounded);
    CHECK(close(s.get<Transform>(box)->position.y, 1.0f, 0.02f));

    Game slow, fast;                                    // the same second, cut into 30 or 144 frames
    for (int i = 0; i < 30; i++) slow.update(s, none, 1 / 30.0f);
    for (int i = 0; i < 144; i++) fast.update(s, none, 1 / 144.0f);
    CHECK(abs(slow.steps - fast.steps) <= 1);
}
static void playing()                               // walk over a coin with real input, like a player would
{
    static Renderer none;
    Scene s;
    Game game;
    Entity floor = s.create("floor"), man = s.create("man"), coin = s.create("coin");
    s.get<Transform>(floor)->position = { 0, -0.5f, 0 };
    s.add<Collider>(floor).size = { 40, 1, 40 };
    s.get<Transform>(man)->position = { 0, 0.5f, 0 };
    s.add<Collider>(man);
    s.add<RigidBody>(man).friction = 0.2f;
    Script& walk = s.add<Script>(man);
    walk.kind = 4; walk.speed = 5; walk.amount = 1.5f;          // Player
    s.get<Transform>(coin)->position = { 3, 0.5f, 0 };
    s.add<Collider>(coin).trigger = true;
    s.add<Script>(coin).kind = 6;                               // Collectable
    CHECK(std::string(scriptNames()[4]) == "Player" && std::string(scriptNames()[6]) == "Collectable");

    game.input.x = 1;
    for (int i = 0; i < 60; i++) game.step(s, none);
    CHECK(s.score == 1 && !s.alive(coin) && s.alive(man));
    CHECK(s.get<Transform>(man)->position.x > 3.5f && s.get<Transform>(man)->position.x < 5.5f);

    game.input.x = 0;
    for (int i = 0; i < 60; i++) game.step(s, none);
    float ground = s.get<Transform>(man)->position.y, top = ground;
    game.input.jump = true;
    for (int i = 0; i < 60; i++) { game.step(s, none); game.input.jump = false; top = std::max(top, s.get<Transform>(man)->position.y); }
    CHECK(close(top - ground, 1.5f, 0.08f));                    // "amount" really is the jump height in metres
}
static void logRing()
{
    static Log l;
    for (int i = 0; i < Log::SIZE + 10; i++) l.add(Level::Info, "%d", i);
    CHECK(l.count == Log::SIZE && l.at(0).text == "10" && l.at(Log::SIZE - 1).text == std::to_string(Log::SIZE + 9));
}
bool runTests()
{
    maths(); entities(); files(); falling(); playing(); logRing();
    logInfo("%d checks passed, %d failed", passed, failed);
    return failed == 0;
}
