// assets.h - meshes and textures, loaded once and then shared by name.
// Lessons: hashmap, assets, shaders
#pragma once
#include "gl_loader.h"
#include "scene.h"
#include <unordered_map>

struct Vertex { Vec3 position, normal; float u = 0, v = 0; Vec3 color = { 1, 1, 1 }; };

struct Mesh
{
    GLuint vao = 0, vbo = 0, ebo = 0;
    int count = 0;
    Box box;
};
struct Texture { GLuint id = 0; int width = 0, height = 0; };

struct Assets
{
    std::unordered_map<std::string, Mesh> meshes;
    std::unordered_map<std::string, Texture> textures;
    GLuint instanceBuffer = 0;              // every mesh reads its per-instance data from this one buffer

    void start();                           // builds the primitives
    Mesh& mesh(const std::string& name);    // "cube", or "models/tree.obj"
    GLuint texture(const std::string& name);
    Mesh& upload(const std::string& name, const std::vector<Vertex>& v, const std::vector<unsigned>& index);
    void buildTerrain(const std::string& name, const Terrain& t);
    static bool loadObj(const std::string& path, std::vector<Vertex>& v, std::vector<unsigned>& index);
};
float terrainHeight(const Terrain& t, float x, float z);
extern Assets assets;
bool loadImage(const std::string& path, std::vector<unsigned char>& rgba, int& w, int& h);      // PNG, JPG, BMP through GDI+
bool saveImage(const std::string& path, const std::vector<unsigned char>& rgba, int w, int h);  // bottom row first, like glReadPixels
