// renderer.h - draws a Scene into a texture. The editor shows that texture inside an ImGui window.
// One frame: collect, cull, sort, shadow pass, lit pass, particles, post-process.
// Lessons: shaders, uniforms, framebuffer, shadowmap, instancing, pbr, culling, picking
#pragma once
#include "assets.h"

struct View                                 // where we look from
{
    Vec3 eye;
    Quat rotation;
    float fov = 60, nearPlane = 0.1f, farPlane = 500;
    Mat4 view, projection;                  // filled by Renderer::draw
    Ray ray(float u, float v) const;        // u, v from 0 to 1, v downwards: the ray through that point of the picture
    bool project(Vec3 p, float& u, float& v) const;
};
struct Target                               // a picture we can draw into
{
    int width = 0, height = 0;
    GLuint hdrFbo = 0, hdr = 0, depth = 0, fbo = 0, color = 0, idFbo = 0, idColor = 0, idDepth = 0;
    void resize(int w, int h);
};
struct Particle { Vec3 position, velocity, color; float age, life, size, gravity; };

struct Renderer
{
    struct Stats { int objects = 0, culled = 0, calls = 0, triangles = 0, particles = 0; } stats;
    std::vector<Particle> particles;
    bool showGrid = true;

    bool start();
    void draw(Scene& scene, View& view, Target& target, bool editorView);
    Entity pick(Scene& scene, const View& view, Target& target, float u, float v);

private:
    struct Instance { Mat4 model; float color[4], params[4]; };         // 96 bytes, matches Assets::upload
    struct Item { uint64_t key; Mesh* mesh; GLuint texture; Entity owner; Instance data; Box box; bool shadow; };
    struct Shader { GLuint id = 0; std::unordered_map<std::string, GLint> at; GLint operator[](const char* name); };

    Shader lit, depthOnly, sky, grid, particle, post, idShader;
    GLuint shadowFbo = 0, shadowMap = 0, emptyVao = 0, particleVao = 0, particleBuffer = 0, white = 0;
    Item* items = nullptr;
    int itemCount = 0;

    bool load(Shader& s, const char* name, const std::string& vertex, const std::string& fragment);
    void collect(Scene& scene);
    void drawItems(const Frustum* frustum, bool shadowPass);
};
