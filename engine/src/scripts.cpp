// scripts.cpp - behaviours you attach in the Inspector.
// To add one: write a function like the ones below and put one line in the list. It appears in the menu by itself.
// Lesson: scripts
#include "game.h"

struct Context
{
    Scene& scene;
    Game& game;
    Renderer& renderer;
    Entity self;
    Transform& transform;
    Script& script;
    float dt;
};

static Entity playerOf(Scene& scene);

static void spin(Context& c)
{
    c.transform.setRotation(Quat::axisAngle(c.script.axis, c.script.speed * c.dt) * c.transform.rotation);
}
static void bob(Context& c)
{
    c.transform.position = c.script.start + c.script.axis * (sinf(c.script.clock * c.script.speed) * c.script.amount);
}
static void orbit(Context& c)               // circles around the place where it started
{
    float a = c.script.clock * c.script.speed;
    c.transform.position = c.script.start + Vec3(cosf(a), 0, sinf(a)) * c.script.amount;
}
static void patrol(Context& c)              // there and back along the axis, slowing down at both ends
{
    float t = 0.5f - 0.5f * cosf(c.script.clock * c.script.speed);
    c.transform.position = c.script.start + c.script.axis * (t * c.script.amount);
}
static void player(Context& c)              // WASD and space. speed: metres per second, amount: jump height
{
    RigidBody* b = c.scene.get<RigidBody>(c.self);
    if (!b) { if (c.script.clock <= c.dt) logWarning("%s has a Player script but no Rigid Body", c.scene.name(c.self).c_str()); return; }
    Vec3 forward(0, 0, -1), right(1, 0, 0);
    if (Transform* cam = c.scene.get<Transform>(c.scene.findCamera()))      // "up" means away from the camera
    {
        forward = rotate(cam->rotation, { 0, 0, -1 }); forward.y = 0; forward = normalize(forward);
        right = cross(forward, { 0, 1, 0 });
    }
    Vec3 want = (right * c.game.input.x + forward * c.game.input.y) * c.script.speed;
    float grip = clamp((b->grounded ? 14.0f : 4.0f) * c.dt, 0, 1);
    b->velocity.x += (want.x - b->velocity.x) * grip;
    b->velocity.z += (want.z - b->velocity.z) * grip;
    if (c.game.input.jump && b->grounded) b->velocity.y = sqrtf(2 * 9.81f * b->gravity * c.script.amount);      // v = sqrt(2 g h)
    if (length(want) > 0.1f) c.transform.setRotation(slerp(c.transform.rotation, lookRotation(want), clamp(10 * c.dt, 0, 1)));
    if (c.transform.position.y < -20) { c.transform.position = c.script.start; b->velocity = Vec3(); logInfo("The player fell off and starts again"); }
}
static void follow(Context& c)              // a camera that glides after the player. axis: where it stands, seen from the player
{
    Transform* target = c.scene.get<Transform>(playerOf(c.scene));
    if (!target) return;
    Vec3 want = target->position + c.script.axis;
    c.transform.position = mix(c.transform.position, want, 1 - expf(-c.script.speed * c.dt));      // the same glide at any frame rate
    c.transform.setRotation(slerp(c.transform.rotation, lookRotation(target->position + Vec3(0, c.script.amount, 0) - c.transform.position), 1 - expf(-c.script.speed * c.dt)));
}
static void collect(Context& c)             // needs a Collider with trigger on
{
    Entity p = playerOf(c.scene);
    spin(c);
    for (const Contact& k : c.game.contacts)
        if ((k.a == c.self && k.b == p) || (k.b == c.self && k.a == p))
        {
            c.scene.score++;
            MeshRenderer* m = c.scene.get<MeshRenderer>(c.self);
            burst(c.renderer.particles, c.transform.world.column(3), m ? m->color : Vec3(1, 1, 1), 40);
            logInfo("Collected %s. Score %d", c.scene.name(c.self).c_str(), c.scene.score);
            c.scene.destroyLater(c.self);   // not now: the loop over all scripts is still running
            return;
        }
}
static void chase(Context& c)               // walks to the player once closer than "amount"
{
    Transform* target = c.scene.get<Transform>(playerOf(c.scene));
    RigidBody* b = c.scene.get<RigidBody>(c.self);
    if (!target || !b) return;
    Vec3 to = target->position - c.transform.position;
    to.y = 0;
    Vec3 want = length(to) < c.script.amount ? normalize(to) * c.script.speed : Vec3();
    b->velocity.x = mix(b->velocity.x, want.x, 0.1f);
    b->velocity.z = mix(b->velocity.z, want.z, 0.1f);
}

struct Entry { const char* name; void (*update)(Context&); };
static const Entry LIST[] = {
    { "Spin", spin }, { "Bob", bob }, { "Orbit", orbit }, { "Patrol", patrol },
    { "Player", player }, { "Follow Player", follow }, { "Collectable", collect }, { "Chase Player", chase },
};

const std::vector<const char*>& scriptNames()
{
    static std::vector<const char*> names;
    if (names.empty()) for (const Entry& e : LIST) names.push_back(e.name);
    return names;
}
static Entity playerOf(Scene& scene)
{
    Pool<Script>& pool = scene.pool<Script>();
    for (int i = 0; i < pool.size(); i++) if (LIST[pool.data[i].kind].update == player) return pool.owner[i];
    return NO_ENTITY;
}

void Game::scripts(Scene& scene, Renderer& renderer)
{
    Timed timed("Scripts");
    Pool<Script>& pool = scene.pool<Script>();
    for (int i = 0; i < pool.size(); i++)
    {
        Script& s = pool.data[i];
        Transform& t = *scene.pool<Transform>().get(pool.owner[i]);
        if (!s.started) { s.started = true; s.start = t.position; s.clock = 0; }
        s.clock += STEP;
        Context c = { scene, *this, renderer, pool.owner[i], t, s, STEP };
        LIST[s.kind].update(c);
    }
}
