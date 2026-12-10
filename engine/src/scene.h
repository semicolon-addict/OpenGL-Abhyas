// scene.h - entities, components and the pools that hold them.
// An entity is only a number. Data lives in one tightly packed array per component type.
// Lessons: ecs, scenegraph, dynarray
#pragma once
#include "core.h"
#include "math3d.h"
#include <tuple>

struct Entity
{
    uint32_t index = 0xFFFFFFFF, generation = 0;
    bool operator==(Entity o) const { return index == o.index && generation == o.generation; }
    bool operator!=(Entity o) const { return !(*this == o); }
};
const Entity NO_ENTITY;

// ---------------------------------------------------------------- sparse set
// sparse[entity] says where in "data" the component is. Removing moves the last one into the hole,
// so "data" never has gaps and a loop over it is as fast as a plain array.
template <class T> struct Pool
{
    static const uint32_t NONE = 0xFFFFFFFF;
    std::vector<uint32_t> sparse;
    std::vector<Entity> owner;
    std::vector<T> data;

    T* get(Entity e) { return e.index < sparse.size() && sparse[e.index] != NONE ? &data[sparse[e.index]] : nullptr; }
    T& add(Entity e)
    {
        if (T* old = get(e)) return *old;
        if (e.index >= sparse.size()) sparse.resize(e.index + 1, NONE);
        sparse[e.index] = (uint32_t)data.size();
        owner.push_back(e);
        data.emplace_back();
        return data.back();
    }
    void remove(Entity e)
    {
        if (!get(e)) return;
        uint32_t hole = sparse[e.index], last = (uint32_t)data.size() - 1;
        data[hole] = std::move(data[last]);
        owner[hole] = owner[last];
        sparse[owner[hole].index] = hole;
        sparse[e.index] = NONE;
        data.pop_back();
        owner.pop_back();
    }
    int size() const { return (int)data.size(); }
};

// ---------------------------------------------------------------- components
struct Node                                 // every entity has one: its name and its place in the tree
{
    static constexpr const char* NAME = "Node";
    std::string name;
    Entity parent;
    std::vector<Entity> children;
};
struct Transform
{
    static constexpr const char* NAME = "Transform";
    Vec3 position;
    Vec3 euler;                             // degrees, what the Inspector shows
    Quat rotation;                          // what the maths uses
    Vec3 scale = { 1, 1, 1 };
    Mat4 world;                             // filled by Scene::updateWorld
    void setEuler(Vec3 d) { euler = d; rotation = fromEuler(d); }
    void setRotation(Quat q) { rotation = normalize(q); euler = toEuler(rotation); }
};
struct MeshRenderer
{
    static constexpr const char* NAME = "Mesh Renderer";
    std::string mesh = "cube";
    std::string texture;
    Vec3 color = { 0.8f, 0.8f, 0.8f };
    float metallic = 0, roughness = 0.6f, glow = 0, tiling = 1;
    bool castShadow = true;
};
struct Light
{
    static constexpr const char* NAME = "Light";
    int type = 0;                           // 0 sun, 1 point
    Vec3 color = { 1, 0.95f, 0.85f };
    float intensity = 3, range = 10;
};
struct Camera
{
    static constexpr const char* NAME = "Camera";
    float fov = 60, nearPlane = 0.1f, farPlane = 300;
};
struct RigidBody
{
    static constexpr const char* NAME = "Rigid Body";
    float mass = 1, bounce = 0.2f, friction = 0.5f, gravity = 1;
    bool fixedBody = false;
    Vec3 velocity;
    bool grounded = false;                  // filled by the physics step
};
struct Collider
{
    static constexpr const char* NAME = "Collider";
    int shape = 0;                          // 0 box, 1 sphere
    Vec3 size = { 1, 1, 1 };
    float radius = 0.5f;
    bool trigger = false;                   // tells you about a touch, but does not push
};
struct Script
{
    static constexpr const char* NAME = "Script";
    int kind = 0;                           // index into the list in scripts.cpp
    float speed = 1, amount = 1;
    Vec3 axis = { 0, 1, 0 };
    float clock = 0;                        // private to the running script
    Vec3 start;
    bool started = false;
};
struct Emitter
{
    static constexpr const char* NAME = "Particle Emitter";
    float rate = 40, life = 1.5f, speed = 2, spread = 0.4f, size = 0.15f, gravity = 0;
    Vec3 color = { 1, 0.6f, 0.2f };
    float owed = 0;                         // part of a particle left over from the last frame
};
struct Terrain
{
    static constexpr const char* NAME = "Terrain";
    float size = 60, height = 6, detail = 3;
    int seed = 7;
    std::string built;                      // what the current mesh was made from
};
struct Environment                          // one per scene
{
    Vec3 skyTop = { 0.16f, 0.36f, 0.72f }, skyHorizon = { 0.66f, 0.78f, 0.88f }, ground = { 0.24f, 0.22f, 0.20f };
    float ambient = 1, fog = 0.006f, exposure = 1, bloom = 0.35f;
};

using Pools = std::tuple<Pool<Transform>, Pool<MeshRenderer>, Pool<Light>, Pool<Camera>, Pool<RigidBody>, Pool<Collider>, Pool<Script>, Pool<Emitter>, Pool<Terrain>>;

// ---------------------------------------------------------------- the scene
struct Scene
{
    std::vector<uint32_t> generations;      // goes up each time a slot is reused, so an old handle stops working
    std::vector<uint32_t> freeSlots;        // a stack of empty slots
    Pool<Node> nodes;
    Pools pools;
    std::vector<Entity> roots;
    std::vector<Entity> doomed;             // destroyed at the end of the step, never in the middle of a loop
    Environment environment;
    int score = 0;

    template <class T> Pool<T>& pool() { return std::get<Pool<T>>(pools); }
    template <class T> T* get(Entity e) { return alive(e) ? pool<T>().get(e) : nullptr; }
    template <class T> T& add(Entity e) { return pool<T>().add(e); }
    template <class F> void eachPool(F f) { std::apply([&](auto&... p) { (f(p), ...); }, pools); }

    bool alive(Entity e) const { return e.index < generations.size() && generations[e.index] == e.generation; }
    Entity create(const std::string& name, Entity parent = NO_ENTITY);
    void destroy(Entity e);                 // with everything below it
    void destroyLater(Entity e) { doomed.push_back(e); }
    void sweep() { for (Entity e : doomed) destroy(e); doomed.clear(); }
    bool setParent(Entity e, Entity parent, int at = -1);       // keeps the object where it is on screen
    bool isInside(Entity e, Entity ancestor);
    std::string& name(Entity e) { return nodes.get(e)->name; }
    void updateWorld();
    Mat4 parentWorld(Entity e);
    std::vector<Entity> inOrder();          // parents before children
    void clear();
    Entity findCamera() { return pool<Camera>().size() ? pool<Camera>().owner[0] : NO_ENTITY; }
};

// ---------------------------------------------------------------- reflection
// One list of fields per component. The Inspector, the saver and the loader all walk the same list,
// so a new field needs one new line here and nothing anywhere else. Lesson: serialization
template <class V> void reflect(Transform& c, V& v)
{
    v.vec3("position", c.position, 0.05f);
    if (v.vec3("rotation", c.euler, 0.5f)) c.rotation = fromEuler(c.euler);
    v.vec3("scale", c.scale, 0.02f);
}
template <class V> void reflect(MeshRenderer& c, V& v)
{
    v.mesh("mesh", c.mesh);
    v.texture("texture", c.texture);
    v.color("color", c.color);
    v.number("metallic", c.metallic, 0, 1);
    v.number("roughness", c.roughness, 0.04f, 1);
    v.number("glow", c.glow, 0, 20);
    v.number("tiling", c.tiling, 0.1f, 50);
    v.flag("cast shadow", c.castShadow);
}
template <class V> void reflect(Light& c, V& v)
{
    v.choice("type", c.type, { "Sun", "Point" });
    v.color("color", c.color);
    v.number("intensity", c.intensity, 0, 60);
    v.number("range", c.range, 0.5f, 60);
}
template <class V> void reflect(Camera& c, V& v)
{
    v.number("field of view", c.fov, 15, 110);
    v.number("near", c.nearPlane, 0.01f, 5);
    v.number("far", c.farPlane, 10, 2000);
}
template <class V> void reflect(RigidBody& c, V& v)
{
    v.flag("fixed", c.fixedBody);
    v.number("mass", c.mass, 0.1f, 100);
    v.number("bounce", c.bounce, 0, 1);
    v.number("friction", c.friction, 0, 1);
    v.number("gravity", c.gravity, 0, 3);
    v.vec3("velocity", c.velocity, 0.1f);
}
template <class V> void reflect(Collider& c, V& v)
{
    v.choice("shape", c.shape, { "Box", "Sphere" });
    if (c.shape == 0 || !v.editing()) v.vec3("size", c.size, 0.02f);
    if (c.shape == 1 || !v.editing()) v.number("radius", c.radius, 0.01f, 20);
    v.flag("trigger", c.trigger);
}
const std::vector<const char*>& scriptNames();
template <class V> void reflect(Script& c, V& v)
{
    v.choice("script", c.kind, scriptNames());
    v.number("speed", c.speed, 0, 20);
    v.number("amount", c.amount, 0, 20);
    v.vec3("axis", c.axis, 0.05f);
}
template <class V> void reflect(Emitter& c, V& v)
{
    v.number("rate", c.rate, 0, 500);
    v.number("life", c.life, 0.05f, 10);
    v.number("speed", c.speed, 0, 20);
    v.number("spread", c.spread, 0, 1);
    v.number("size", c.size, 0.01f, 2);
    v.number("gravity", c.gravity, -2, 2);
    v.color("color", c.color);
}
template <class V> void reflect(Terrain& c, V& v)
{
    v.number("size", c.size, 5, 400);
    v.number("height", c.height, 0, 60);
    v.number("detail", c.detail, 0.5f, 12);
    v.whole("seed", c.seed, 0, 999);
}
template <class V> void reflect(Environment& c, V& v)
{
    v.color("sky top", c.skyTop);
    v.color("sky horizon", c.skyHorizon);
    v.color("ground", c.ground);
    v.number("ambient", c.ambient, 0, 3);
    v.number("fog", c.fog, 0, 0.1f);
    v.number("exposure", c.exposure, 0.1f, 4);
    v.number("bloom", c.bloom, 0, 2);
}

// ---------------------------------------------------------------- save and load (serialize.cpp)
std::string saveScene(Scene& scene);
bool loadScene(Scene& scene, const std::string& text);                          // replaces everything
std::string saveBranch(Scene& scene, Entity root);                              // one object with its children: a prefab
Entity loadBranch(Scene& scene, const std::string& text, Entity parent = NO_ENTITY);
bool writeFile(const std::string& path, const std::string& text);
bool readFile(const std::string& path, std::string& text);
