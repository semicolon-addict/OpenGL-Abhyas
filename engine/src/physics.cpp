// physics.cpp - boxes that stay upright and spheres: move, find pairs, push apart.
#include "game.h"
#include <unordered_map>

struct Body
{
    Entity e;
    Transform* t;
    RigidBody* body;                        // null for scenery
    Vec3 center, half;
    float radius, inverseMass, bounce, friction;
    bool sphere, trigger;
};

static float closest(float v, float low, float high) { return clamp(v, low, high); }

// Do a and b overlap? If so: the direction from a to b, and how deep
static bool touch(const Body& a, const Body& b, Vec3& normal, float& depth)
{
    Vec3 d = b.center - a.center;
    if (a.sphere && b.sphere)
    {
        float r = a.radius + b.radius, dist = length(d);
        if (dist >= r) return false;
        normal = dist > 1e-5f ? d * (1 / dist) : Vec3(0, 1, 0);
        depth = r - dist;
        return true;
    }
    if (!a.sphere && !b.sphere)
    {
        Vec3 o(a.half.x + b.half.x - fabsf(d.x), a.half.y + b.half.y - fabsf(d.y), a.half.z + b.half.z - fabsf(d.z));
        if (o.x <= 0 || o.y <= 0 || o.z <= 0) return false;
        int axis = o.x < o.y ? (o.x < o.z ? 0 : 2) : (o.y < o.z ? 1 : 2);      // push out along the shortest way
        normal = Vec3();
        normal[axis] = d[axis] < 0 ? -1.0f : 1.0f;
        depth = o[axis];
        return true;
    }
    const Body& s = a.sphere ? a : b;
    const Body& box = a.sphere ? b : a;
    Vec3 low = box.center - box.half, high = box.center + box.half;
    Vec3 p(closest(s.center.x, low.x, high.x), closest(s.center.y, low.y, high.y), closest(s.center.z, low.z, high.z));
    Vec3 out = s.center - p;                // from the box to the sphere
    float dist = length(out);
    if (dist >= s.radius) return false;
    Vec3 n;
    if (dist > 1e-5f) { n = out * (1 / dist); depth = s.radius - dist; }
    else                                    // the centre is inside the box: leave through the nearest face
    {
        Vec3 q = s.center - box.center;
        float best = 1e30f; int axis = 1;
        for (int i = 0; i < 3; i++) { float gap = box.half[i] - fabsf(q[i]); if (gap < best) { best = gap; axis = i; } }
        n[axis] = q[axis] < 0 ? -1.0f : 1.0f;
        depth = best + s.radius;
    }
    normal = a.sphere ? -n : n;
    return true;
}

static void resolve(Body& a, Body& b, Vec3 n, float depth)
{
    float total = a.inverseMass + b.inverseMass;
    if (total <= 0) return;

    Vec3 push = n * (std::max(depth - 0.005f, 0.0f) / total * 0.8f);       // leave a little overlap, so resting things stay in touch
    Vec3 va, vb;
    if (a.body) va = a.body->velocity;
    if (b.body) vb = b.body->velocity;
    Vec3 relative = vb - va;
    float along = dot(relative, n);

    Vec3 impulse;
    if (along < 0)                          // only when they move towards each other
    {
        float bounce = along < -0.6f ? std::max(a.bounce, b.bounce) : 0;   // slow contacts do not bounce, or they jitter forever
        float j = -(1 + bounce) * along / total;
        impulse = n * j;
        Vec3 slide = relative - n * along;
        float speed = length(slide);
        if (speed > 1e-4f) impulse -= slide * (1 / speed) * std::min(speed / total, j * sqrtf(a.friction * b.friction));     // Coulomb friction
    }
    if (a.inverseMass > 0) { a.center -= push * a.inverseMass; a.body->velocity -= impulse * a.inverseMass; if (n.y < -0.5f) a.body->grounded = true; }
    if (b.inverseMass > 0) { b.center += push * b.inverseMass; b.body->velocity += impulse * b.inverseMass; if (n.y > 0.5f) b.body->grounded = true; }
}

void Game::physics(Scene& scene)
{
    Timed timed("Physics");
    scene.updateWorld();
    std::vector<Body> bodies;
    Pool<Collider>& colliders = scene.pool<Collider>();
    Pool<Terrain>& lands = scene.pool<Terrain>();
    for (int i = 0; i < colliders.size(); i++)
    {
        Collider& c = colliders.data[i];
        Body b = {};
        b.e = colliders.owner[i];
        b.t = scene.pool<Transform>().get(b.e);
        b.body = scene.pool<RigidBody>().get(b.e);
        const Mat4& w = b.t->world;
        Vec3 scale(length(w.column(0)), length(w.column(1)), length(w.column(2)));
        b.center = w.column(3);
        b.sphere = c.shape == 1;
        b.trigger = c.trigger;
        b.radius = c.radius * std::max(scale.x, std::max(scale.y, scale.z));
        // A turned box is replaced by the upright box around it
        Vec3 h = c.size * 0.5f;
        b.half = { fabsf(w.m[0]) * h.x + fabsf(w.m[4]) * h.y + fabsf(w.m[8]) * h.z, fabsf(w.m[1]) * h.x + fabsf(w.m[5]) * h.y + fabsf(w.m[9]) * h.z, fabsf(w.m[2]) * h.x + fabsf(w.m[6]) * h.y + fabsf(w.m[10]) * h.z };
        if (b.sphere) b.half = { b.radius, b.radius, b.radius };
        bool moves = b.body && !b.body->fixedBody && !scene.alive(scene.nodes.get(b.e)->parent);    // children follow their parent instead
        b.inverseMass = moves ? 1 / b.body->mass : 0;
        b.bounce = b.body ? b.body->bounce : 0;
        b.friction = b.body ? b.body->friction : 0.6f;
        if (moves)
        {
            b.body->velocity.y -= 9.81f * b.body->gravity * STEP;           // velocity first, then position: semi-implicit Euler
            b.center += b.body->velocity * STEP;
            b.body->grounded = false;
            for (int k = 0; k < lands.size(); k++)                          // stand on the land
            {
                Transform* lt = scene.pool<Transform>().get(lands.owner[k]);
                Vec3 p = b.center - lt->world.column(3);
                const Terrain& land = lands.data[k];
                if (fabsf(p.x) > land.size / 2 || fabsf(p.z) > land.size / 2) continue;
                float under = terrainHeight(land, p.x, p.z) - (p.y - b.half.y);
                if (under <= 0 || under > b.half.y * 2 + 1) continue;
                b.center.y += under;
                if (b.body->velocity.y < 0) b.body->velocity.y *= b.body->velocity.y < -0.8f ? -b.bounce : 0;
                b.body->velocity.x *= 1 - b.friction * 0.1f; b.body->velocity.z *= 1 - b.friction * 0.1f;
                b.body->grounded = true;
            }
        }
        bodies.push_back(b);
    }

    // Broad phase: a hash grid. Only things that share a cell are tested against each other
    const float CELL = 2.5f;
    std::unordered_map<uint64_t, std::vector<int>> cells;
    std::vector<int> big;                                                   // the floor would fill a thousand cells
    auto key = [](int x, int y, int z) { return (uint64_t)(x & 0x1FFFFF) << 42 | (uint64_t)(y & 0x1FFFFF) << 21 | (uint64_t)(z & 0x1FFFFF); };
    std::vector<std::pair<int, int>> pairs;
    for (int i = 0; i < (int)bodies.size(); i++)
    {
        Body& b = bodies[i];
        if (std::max(b.half.x, std::max(b.half.y, b.half.z)) > CELL * 2) { for (int j : big) pairs.push_back({ j, i }); big.push_back(i); continue; }
        Vec3 lo = (b.center - b.half) * (1 / CELL), hi = (b.center + b.half) * (1 / CELL);
        for (int x = (int)floorf(lo.x); x <= (int)floorf(hi.x); x++)
            for (int y = (int)floorf(lo.y); y <= (int)floorf(hi.y); y++)
                for (int z = (int)floorf(lo.z); z <= (int)floorf(hi.z); z++)
                {
                    std::vector<int>& cell = cells[key(x, y, z)];
                    for (int j : cell) pairs.push_back({ j, i });
                    cell.push_back(i);
                }
    }
    for (int i : big) for (int j = 0; j < (int)bodies.size(); j++) if (std::find(big.begin(), big.end(), j) == big.end()) pairs.push_back({ std::min(i, j), std::max(i, j) });
    std::sort(pairs.begin(), pairs.end());
    pairs.erase(std::unique(pairs.begin(), pairs.end()), pairs.end());      // two bodies can share several cells
    pairsTested = (int)pairs.size();

    // Narrow phase. A few rounds, because fixing one contact disturbs its neighbours
    contacts.clear();
    for (int round = 0; round < 6; round++)
        for (auto& p : pairs)
        {
            Body &a = bodies[p.first], &b = bodies[p.second];
            if (a.inverseMass + b.inverseMass <= 0) continue;
            Vec3 n; float depth;
            if (!touch(a, b, n, depth)) continue;
            bool trigger = a.trigger || b.trigger;
            if (round == 0) contacts.push_back({ a.e, b.e, n, depth, trigger });
            if (!trigger) resolve(a, b, n, depth);
        }
    for (Body& b : bodies) if (b.inverseMass > 0) b.t->position = b.center;
}

void Game::step(Scene& scene, Renderer& renderer)
{
    scripts(scene, renderer);
    physics(scene);
    updateParticles(scene, renderer.particles, STEP);
    scene.sweep();
    time += STEP;
    steps++;
}

// Frames come at any length, steps are always 1/60 s. That keeps a jump the same height on every machine
void Game::update(Scene& scene, Renderer& renderer, float dt)
{
    owed += std::min(dt, 0.1f);             // after a long pause, do not try to catch up with all of it
    while (owed >= STEP) { step(scene, renderer); owed -= STEP; }
}

// ---------------------------------------------------------------- particles
void updateParticles(Scene& scene, std::vector<Particle>& particles, float dt)
{
    Pool<Emitter>& emitters = scene.pool<Emitter>();
    for (int i = 0; i < emitters.size(); i++)
    {
        Emitter& e = emitters.data[i];
        const Mat4& w = scene.pool<Transform>().get(emitters.owner[i])->world;
        for (e.owed += e.rate * dt; e.owed >= 1 && particles.size() < 8000; e.owed -= 1)
        {
            Vec3 aim = normalize(transformVector(w, { (random01() - 0.5f) * 2 * e.spread, 1, (random01() - 0.5f) * 2 * e.spread }));
            particles.push_back({ w.column(3), aim * (e.speed * (0.7f + 0.6f * random01())), e.color, 0, e.life * (0.7f + 0.6f * random01()), e.size, e.gravity });
        }
        e.owed = std::min(e.owed, 1.0f);
    }
    for (size_t i = 0; i < particles.size(); )
    {
        Particle& p = particles[i];
        p.age += dt;
        if (p.age >= p.life) { p = particles.back(); particles.pop_back(); continue; }      // swap with the last: O(1), no hole
        p.velocity.y -= 9.81f * p.gravity * dt;
        p.position += p.velocity * dt;
        i++;
    }
}
void burst(std::vector<Particle>& particles, Vec3 at, Vec3 color, int count)
{
    for (int i = 0; i < count; i++)
    {
        Vec3 d = normalize(Vec3(random01() - 0.5f, random01(), random01() - 0.5f));
        particles.push_back({ at, d * (2 + 3 * random01()), color, 0, 0.5f + random01() * 0.5f, 0.12f, 0.6f });
    }
}
