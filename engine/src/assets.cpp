// assets.cpp - primitives, the OBJ reader, terrain and images.
#include "assets.h"
#include <objidl.h>
#include <gdiplus.h>
#include <sstream>
#pragma comment(lib, "gdiplus.lib")
#pragma comment(lib, "ole32.lib")

Assets assets;

// Put vertices and indices on the GPU and describe the layout once, in a vertex array object
Mesh& Assets::upload(const std::string& name, const std::vector<Vertex>& v, const std::vector<unsigned>& index)
{
    Mesh& m = meshes[name];
    if (m.vao == 0)
    {
        glGenVertexArrays(1, &m.vao);
        glGenBuffers(1, &m.vbo);
        glGenBuffers(1, &m.ebo);
    }
    glBindVertexArray(m.vao);
    glBindBuffer(GL_ARRAY_BUFFER, m.vbo);
    glBufferData(GL_ARRAY_BUFFER, v.size() * sizeof(Vertex), v.data(), GL_STATIC_DRAW);
    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, m.ebo);
    glBufferData(GL_ELEMENT_ARRAY_BUFFER, index.size() * sizeof(unsigned), index.data(), GL_STATIC_DRAW);

    const int floats[4] = { 3, 3, 2, 3 };
    size_t at = 0;
    for (int i = 0; i < 4; i++)
    {
        glVertexAttribPointer(i, floats[i], GL_FLOAT, GL_FALSE, sizeof(Vertex), (void*)at);
        glEnableVertexAttribArray(i);
        at += floats[i] * sizeof(float);
    }
    // Attributes 4 to 9 are 24 floats per instance: a matrix, then two vec4
    glBindBuffer(GL_ARRAY_BUFFER, instanceBuffer);
    for (int i = 0; i < 6; i++)
    {
        glVertexAttribPointer(4 + i, 4, GL_FLOAT, GL_FALSE, 96, (void*)(size_t)(i * 16));
        glEnableVertexAttribArray(4 + i);
        glVertexAttribDivisor(4 + i, 1);
    }
    glBindVertexArray(0);

    m.count = (int)index.size();
    m.box = Box();
    for (const Vertex& x : v) m.box.add(x.position);
    return m;
}

// A grid of points bent into a shape. f(u, v) gives the point for u and v from 0 to 1
template <class F> static void surface(std::vector<Vertex>& out, std::vector<unsigned>& index, int columns, int rows, F f)
{
    unsigned first = (unsigned)out.size();
    for (int j = 0; j <= rows; j++)
        for (int i = 0; i <= columns; i++) { Vertex p = f((float)i / columns, (float)j / rows); p.u = (float)i / columns; p.v = (float)j / rows; out.push_back(p); }
    for (int j = 0; j < rows; j++)
        for (int i = 0; i < columns; i++)
        {
            unsigned a = first + j * (columns + 1) + i, b = a + 1, c = a + columns + 1, d = c + 1;
            for (unsigned k : { a, c, b, b, c, d }) index.push_back(k);
        }
}
static Vertex point(Vec3 p, Vec3 n) { Vertex v; v.position = p; v.normal = normalize(n); return v; }

void Assets::start()
{
    glGenBuffers(1, &instanceBuffer);
    std::vector<Vertex> v;
    std::vector<unsigned> x;

    for (int f = 0; f < 6; f++)             // cube: six flat grids of one cell
    {
        Vec3 n, a; n[f / 2] = f % 2 ? -1.0f : 1.0f; a[(f / 2 + 1) % 3] = 1;
        Vec3 b = cross(a, n);                // b x a = n, so the corners run counter-clockwise seen from outside
        surface(v, x, 1, 1, [&](float s, float t) { return point(n * 0.5f + b * (s - 0.5f) + a * (0.5f - t), n); });
    }
    upload("cube", v, x);

    v.clear(); x.clear();
    surface(v, x, 48, 24, [](float s, float t)
    {
        float a = s * 2 * PI, b = t * PI;
        Vec3 p(sinf(b) * sinf(a), cosf(b), sinf(b) * cosf(a));
        return point(p * 0.5f, p);
    });
    upload("sphere", v, x);

    v.clear(); x.clear();
    surface(v, x, 32, 1, [](float s, float t) { float a = s * 2 * PI; Vec3 p(sinf(a) * 0.5f, 0, cosf(a) * 0.5f); return point(p + Vec3(0, 0.5f - t, 0), p); });
    surface(v, x, 32, 1, [](float s, float t) { float a = s * 2 * PI; return point({ sinf(a) * 0.5f * t, 0.5f, cosf(a) * 0.5f * t }, { 0, 1, 0 }); });
    surface(v, x, 32, 1, [](float s, float t) { float a = -s * 2 * PI; return point({ sinf(a) * 0.5f * t, -0.5f, cosf(a) * 0.5f * t }, { 0, -1, 0 }); });
    upload("cylinder", v, x);

    v.clear(); x.clear();
    surface(v, x, 32, 1, [](float s, float t) { float a = s * 2 * PI; return point({ sinf(a) * 0.5f * t, 0.5f - t, cosf(a) * 0.5f * t }, { sinf(a), 0.5f, cosf(a) }); });
    surface(v, x, 32, 1, [](float s, float t) { float a = -s * 2 * PI; return point({ sinf(a) * 0.5f * t, -0.5f, cosf(a) * 0.5f * t }, { 0, -1, 0 }); });
    upload("cone", v, x);

    v.clear(); x.clear();
    surface(v, x, 48, 20, [](float s, float t)
    {
        float a = s * 2 * PI, b = -t * 2 * PI;
        Vec3 n(cosf(b) * sinf(a), sinf(b), cosf(b) * cosf(a));
        return point(Vec3(sinf(a), 0, cosf(a)) * 0.36f + n * 0.14f, n);
    });
    upload("torus", v, x);

    v.clear(); x.clear();
    surface(v, x, 1, 1, [](float s, float t) { return point({ s - 0.5f, 0, t - 0.5f }, { 0, 1, 0 }); });
    upload("plane", v, x);

    std::vector<unsigned char> checks(64 * 64 * 4);
    for (int i = 0; i < 64 * 64; i++)
    {
        unsigned char c = ((i / 64 / 32 + i % 64 / 32) & 1) ? 255 : 190;
        checks[i * 4] = checks[i * 4 + 1] = checks[i * 4 + 2] = c; checks[i * 4 + 3] = 255;
    }
    Texture& t = textures["checker"];
    t.width = t.height = 64;
    glGenTextures(1, &t.id);
    glBindTexture(GL_TEXTURE_2D, t.id);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, 64, 64, 0, GL_RGBA, GL_UNSIGNED_BYTE, checks.data());
    glGenerateMipmap(GL_TEXTURE_2D);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
}

// The cache: look the name up first. Only a miss touches the disk
Mesh& Assets::mesh(const std::string& name)
{
    auto it = meshes.find(name);
    if (it != meshes.end()) return it->second;

    std::vector<Vertex> v;
    std::vector<unsigned> x;
    if (name.compare(0, 8, "terrain:") != 0 && loadObj("assets/" + name, v, x))
    {
        logInfo("Loaded %s: %d triangles", name.c_str(), (int)x.size() / 3);
        return upload(name, v, x);
    }
    logError("Mesh %s was not found. The cube takes its place", name.c_str());
    return meshes[name] = meshes["cube"];   // remember the failure too, or it is reported every frame
}
GLuint Assets::texture(const std::string& name)
{
    if (name.empty()) return 0;
    auto it = textures.find(name);
    if (it != textures.end()) return it->second.id;

    Texture& t = textures[name];            // created even when loading fails, so the error comes once
    std::vector<unsigned char> pixels;
    if (!loadImage("assets/" + name, pixels, t.width, t.height)) { logError("Texture %s could not be loaded", name.c_str()); return 0; }
    glGenTextures(1, &t.id);
    glBindTexture(GL_TEXTURE_2D, t.id);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, t.width, t.height, 0, GL_RGBA, GL_UNSIGNED_BYTE, pixels.data());
    glGenerateMipmap(GL_TEXTURE_2D);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
    logInfo("Loaded %s: %d x %d", name.c_str(), t.width, t.height);
    return t.id;
}

// ---------------------------------------------------------------- OBJ: v, vt, vn and f lines
bool Assets::loadObj(const std::string& path, std::vector<Vertex>& out, std::vector<unsigned>& index)
{
    std::string text;
    if (!readFile(path, text)) return false;
    std::vector<Vec3> p, n, uv, rgb;
    std::unordered_map<std::string, unsigned> seen;         // "3/1/2" was vertex number ...
    std::istringstream in(text);
    std::string line, word;
    bool hasNormals = false;

    while (std::getline(in, line))
    {
        std::istringstream s(line);
        s >> word;
        Vec3 a;
        if (word == "v") { s >> a.x >> a.y >> a.z; p.push_back(a); Vec3 c(1, 1, 1); if (s >> a.x >> a.y >> a.z) c = a; rgb.push_back(c); }
        else if (word == "vn") { s >> a.x >> a.y >> a.z; n.push_back(a); }
        else if (word == "vt") { s >> a.x >> a.y; uv.push_back(a); }
        else if (word == "f")
        {
            std::vector<unsigned> face;
            while (s >> word)
            {
                auto it = seen.find(word);
                if (it != seen.end()) { face.push_back(it->second); continue; }
                int i = 0, t = 0, k = 0;
                if (sscanf_s(word.c_str(), "%d/%d/%d", &i, &t, &k) < 3 && sscanf_s(word.c_str(), "%d//%d", &i, &k) < 2) sscanf_s(word.c_str(), "%d/%d", &i, &t);
                if (i < 0) i += (int)p.size() + 1;          // a negative number counts back from the end
                if (t < 0) t += (int)uv.size() + 1;
                if (k < 0) k += (int)n.size() + 1;
                if (i < 1 || i > (int)p.size()) { logError("%s: bad vertex number in a face", path.c_str()); return false; }
                Vertex v;
                v.position = p[i - 1];
                v.color = rgb[i - 1];
                if (t > 0 && t <= (int)uv.size()) { v.u = uv[t - 1].x; v.v = uv[t - 1].y; }
                if (k > 0 && k <= (int)n.size()) { v.normal = n[k - 1]; hasNormals = true; }
                seen[word] = (unsigned)out.size();
                face.push_back((unsigned)out.size());
                out.push_back(v);
            }
            for (size_t i = 2; i < face.size(); i++)        // a polygon becomes a fan of triangles
                for (unsigned k : { face[0], face[i - 1], face[i] }) index.push_back(k);
        }
    }
    if (!hasNormals)                        // flat shading: three separate corners per triangle
    {
        std::vector<Vertex> flat;
        for (size_t i = 0; i + 2 < index.size(); i += 3)
        {
            Vertex a = out[index[i]], b = out[index[i + 1]], c = out[index[i + 2]];
            a.normal = b.normal = c.normal = normalize(cross(b.position - a.position, c.position - a.position));
            flat.push_back(a); flat.push_back(b); flat.push_back(c);
        }
        out = flat;
        for (size_t i = 0; i < index.size(); i++) index[i] = (unsigned)i;
    }
    return !index.empty();
}

// ---------------------------------------------------------------- terrain: value noise, four octaves
static float hash(int x, int z, int seed)
{
    unsigned h = (unsigned)x * 374761393u + (unsigned)z * 668265263u + (unsigned)seed * 2246822519u;
    h = (h ^ (h >> 13)) * 1274126177u;
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0f;
}
static float noise(float x, float z, int seed)
{
    int ix = (int)floorf(x), iz = (int)floorf(z);
    float fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
    return mix(mix(hash(ix, iz, seed), hash(ix + 1, iz, seed), fx), mix(hash(ix, iz + 1, seed), hash(ix + 1, iz + 1, seed), fx), fz);
}
float terrainHeight(const Terrain& t, float x, float z)
{
    float sum = 0, weight = 0.5f, f = t.detail / t.size * 2;
    for (int i = 0; i < 4; i++) { sum += noise(x * f + 100, z * f + 100, t.seed + i) * weight; weight *= 0.5f; f *= 2; }
    float edge = clamp(sqrtf(x * x + z * z) / (t.size * 0.5f) * 1.6f - 0.35f, 0, 1);    // flat in the middle, hills around
    return (sum / 0.9375f) * t.height * edge;
}
void Assets::buildTerrain(const std::string& name, const Terrain& t)
{
    const int N = 160;
    std::vector<Vertex> v;
    std::vector<unsigned> x;
    surface(v, x, N, N, [&](float s, float q)
    {
        float px = (s - 0.5f) * t.size, pz = (q - 0.5f) * t.size, e = t.size / N;
        Vec3 normal(terrainHeight(t, px - e, pz) - terrainHeight(t, px + e, pz), 2 * e, terrainHeight(t, px, pz - e) - terrainHeight(t, px, pz + e));
        Vertex p = point({ px, terrainHeight(t, px, pz), pz }, normal);
        float steep = 1 - p.normal.y, high = t.height > 0 ? p.position.y / t.height : 0;
        Vec3 c = mix(Vec3(0.30f, 0.46f, 0.18f), Vec3(0.44f, 0.52f, 0.24f), noise(px * 0.7f + 50, pz * 0.7f + 50, 3));
        c = mix(c, Vec3(0.42f, 0.37f, 0.32f), clamp(steep * 5 - 0.4f, 0, 1));
        p.color = mix(c, Vec3(0.92f, 0.94f, 0.97f), clamp(high * 6 - 4.2f, 0, 1));
        return p;
    });
    upload(name, v, x);
}

// ---------------------------------------------------------------- images through GDI+, which is part of Windows
static void startGdiplus()
{
    static ULONG_PTR token = 0;
    if (token) return;
    Gdiplus::GdiplusStartupInput input;
    Gdiplus::GdiplusStartup(&token, &input, nullptr);
}
static std::wstring wide(const std::string& s)
{
    std::wstring w(MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, nullptr, 0), 0);
    MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, &w[0], (int)w.size());
    return w;
}
bool loadImage(const std::string& path, std::vector<unsigned char>& rgba, int& w, int& h)
{
    startGdiplus();
    Gdiplus::Bitmap bitmap(wide(path).c_str());
    if (bitmap.GetLastStatus() != Gdiplus::Ok) return false;
    w = bitmap.GetWidth(); h = bitmap.GetHeight();
    Gdiplus::BitmapData data;
    Gdiplus::Rect all(0, 0, w, h);
    if (bitmap.LockBits(&all, Gdiplus::ImageLockModeRead, PixelFormat32bppARGB, &data) != Gdiplus::Ok) return false;
    rgba.resize((size_t)w * h * 4);
    for (int y = 0; y < h; y++)
    {
        const unsigned char* from = (const unsigned char*)data.Scan0 + (ptrdiff_t)y * data.Stride;
        unsigned char* to = &rgba[(size_t)(h - 1 - y) * w * 4];             // OpenGL wants the bottom row first
        for (int x = 0; x < w; x++) { to[x * 4] = from[x * 4 + 2]; to[x * 4 + 1] = from[x * 4 + 1]; to[x * 4 + 2] = from[x * 4]; to[x * 4 + 3] = from[x * 4 + 3]; }
    }
    bitmap.UnlockBits(&data);
    return true;
}
bool saveImage(const std::string& path, const std::vector<unsigned char>& rgba, int w, int h)
{
    startGdiplus();
    Gdiplus::Bitmap bitmap(w, h, PixelFormat24bppRGB);
    Gdiplus::BitmapData data;
    Gdiplus::Rect all(0, 0, w, h);
    bitmap.LockBits(&all, Gdiplus::ImageLockModeWrite, PixelFormat24bppRGB, &data);
    for (int y = 0; y < h; y++)
    {
        unsigned char* to = (unsigned char*)data.Scan0 + (ptrdiff_t)y * data.Stride;
        const unsigned char* from = &rgba[(size_t)(h - 1 - y) * w * 4];
        for (int x = 0; x < w; x++) { to[x * 3] = from[x * 4 + 2]; to[x * 3 + 1] = from[x * 4 + 1]; to[x * 3 + 2] = from[x * 4]; }
    }
    bitmap.UnlockBits(&data);
    const CLSID png = { 0x557cf406, 0x1a04, 0x11d3, { 0x9a, 0x73, 0x00, 0x00, 0xf8, 0x1e, 0xf3, 0x2e } };
    return bitmap.Save(wide(path).c_str(), &png, nullptr) == Gdiplus::Ok;
}
