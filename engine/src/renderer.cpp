// renderer.cpp
#include "renderer.h"
#include <algorithm>

static const int SHADOW_SIZE = 2048;

// ================================================================ shaders
static const char* VERSION = "#version 330 core\n";

static const char* INSTANCE_INPUT = R"(
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
layout(location = 2) in vec2 uv;
layout(location = 3) in vec3 tint;
layout(location = 4) in mat4 model;         // takes locations 4, 5, 6 and 7
layout(location = 8) in vec4 color;         // rgb, glow
layout(location = 9) in vec4 params;        // metallic, roughness, tiling, entity number
)";
static const char* LIT_VERTEX = R"(
uniform mat4 viewProjection;
out vec3 vWorld, vNormal, vColor;
out vec2 vUv;
flat out vec4 vParams;
flat out float vGlow;
void main()
{
    vec4 world = model * vec4(position, 1.0);
    vWorld = world.xyz;
    // Normals need the inverse transpose. For rotate * scale that is the same matrix with the scale divided out twice
    vec3 s = vec3(dot(model[0].xyz, model[0].xyz), dot(model[1].xyz, model[1].xyz), dot(model[2].xyz, model[2].xyz));
    vNormal = mat3(model) * (normal / max(s, vec3(1e-8)));
    vColor = pow(color.rgb * tint, vec3(2.2));
    vGlow = color.a;
    vUv = uv * params.z;
    vParams = params;
    gl_Position = viewProjection * world;
}
)";
static const char* SKY_COLOR = R"(
uniform vec3 skyTop, skyHorizon, ground, sunDirection, sunColor;
vec3 skyColor(vec3 d)
{
    vec3 c = d.y > 0.0 ? mix(skyHorizon, skyTop, pow(d.y, 0.55)) : mix(skyHorizon, ground, pow(-d.y, 0.35));
    return pow(c, vec3(2.2));
}
)";
static const char* LIT_FRAGMENT = R"(
in vec3 vWorld, vNormal, vColor;
in vec2 vUv;
flat in vec4 vParams;
flat in float vGlow;
uniform vec3 eye;
uniform mat4 sunMatrix;
uniform sampler2D albedoMap, shadowMap;
uniform float ambient, fog;
uniform int lightCount;
uniform vec4 lightPlace[16];                // xyz, range
uniform vec3 lightColor[16];
out vec4 outColor;
const float PI = 3.14159265;

vec3 brdf(vec3 n, vec3 v, vec3 l, vec3 base, float metallic, float roughness, vec3 f0)
{
    vec3 h = normalize(v + l);
    float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.001), nh = max(dot(n, h), 0.0), vh = max(dot(v, h), 0.0);
    float a = roughness * roughness, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * d * d);
    float k = (roughness + 1.0) * (roughness + 1.0) / 8.0;
    float G = nv / (nv * (1.0 - k) + k) * nl / (nl * (1.0 - k) + k);
    vec3 F = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
    return ((1.0 - F) * (1.0 - metallic) * base / PI + F * D * G / (4.0 * nv * max(nl, 0.001))) * nl;
}
float sunVisible(vec3 n)
{
    vec3 s = (sunMatrix * vec4(vWorld + n * 0.03, 1.0)).xyz * 0.5 + 0.5;
    if (any(lessThan(s, vec3(0.0))) || any(greaterThan(s, vec3(1.0)))) return 1.0;
    float bias = 0.0004 + 0.0012 * (1.0 - max(dot(n, sunDirection), 0.0)), sum = 0.0;
    vec2 texel = 1.0 / vec2(textureSize(shadowMap, 0));
    for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++)
            sum += s.z - bias > texture(shadowMap, s.xy + vec2(x, y) * texel).r ? 0.0 : 1.0;
    return sum / 9.0;
}
void main()
{
    vec3 n = normalize(vNormal), v = normalize(eye - vWorld);
    if (!gl_FrontFacing) n = -n;
    vec3 base = vColor * pow(texture(albedoMap, vUv).rgb, vec3(2.2));
    float metallic = vParams.x, roughness = vParams.y;
    vec3 f0 = mix(vec3(0.04), base, metallic);

    vec3 light = brdf(n, v, sunDirection, base, metallic, roughness, f0) * sunColor * sunVisible(n);
    for (int i = 0; i < lightCount; i++)
    {
        vec3 to = lightPlace[i].xyz - vWorld;
        float d = length(to), fade = clamp(1.0 - pow(d / lightPlace[i].w, 4.0), 0.0, 1.0);
        light += brdf(n, v, to / d, base, metallic, roughness, f0) * lightColor[i] * fade * fade / (d * d + 0.25);
    }
    vec3 around = skyColor(normalize(n + vec3(0.0, 0.2, 0.0))), mirror = skyColor(reflect(-v, n));
    vec3 F = f0 + (max(vec3(1.0 - roughness), f0) - f0) * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    light += (around * base * (1.0 - metallic) * (1.0 - F) + mix(mirror, around, roughness) * F) * ambient;
    light += vColor * vGlow;

    float far = length(eye - vWorld);
    light = mix(skyColor(normalize(vec3(vWorld.x - eye.x, max(vWorld.y - eye.y, 0.0), vWorld.z - eye.z))), light, exp(-pow(far * fog, 1.6)));
    outColor = vec4(light, 1.0);
}
)";
static const char* SCREEN_VERTEX = R"(
out vec2 uv;
void main()
{
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);     // one big triangle over the whole picture
    gl_Position = vec4(uv * 2.0 - 1.0, 1.0, 1.0);
}
)";
static const char* SKY_FRAGMENT = R"(
in vec2 uv;
uniform mat4 unproject;
out vec4 outColor;
void main()
{
    vec4 a = unproject * vec4(uv * 2.0 - 1.0, 1.0, 1.0), b = unproject * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
    vec3 d = normalize(a.xyz / a.w - b.xyz / b.w);
    float s = max(dot(d, sunDirection), 0.0);
    vec3 c = skyColor(d) + sunColor * (pow(s, 1500.0) * 8.0 + pow(s, 12.0) * 0.03) * step(-0.02, d.y);
    outColor = vec4(c, 1.0);
}
)";
static const char* GRID_VERTEX = R"(
uniform mat4 viewProjection;
uniform vec3 eye;
out vec3 vWorld;
void main()
{
    vec2 c = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4, gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5) * 2.0 - 1.0;
    vWorld = vec3(c.x * 120.0 + floor(eye.x), 0.0, c.y * 120.0 + floor(eye.z));
    gl_Position = viewProjection * vec4(vWorld, 1.0);
}
)";
static const char* GRID_FRAGMENT = R"(
in vec3 vWorld;
uniform vec3 eye;
out vec4 outColor;
float lines(vec2 p) { vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - min(min(g.x, g.y), 1.0); }
void main()
{
    float fade = clamp(1.0 - length(vWorld.xz - eye.xz) / 70.0, 0.0, 1.0);
    float a = max(lines(vWorld.xz) * 0.22, lines(vWorld.xz / 10.0) * 0.5) * fade;
    vec3 c = vec3(0.75);
    vec2 w = fwidth(vWorld.xz);
    if (abs(vWorld.z) < w.y) { c = vec3(1.0, 0.25, 0.25); a = max(a, 0.8 * fade); }
    if (abs(vWorld.x) < w.x) { c = vec3(0.25, 0.45, 1.0); a = max(a, 0.8 * fade); }
    outColor = vec4(c, a);
}
)";
static const char* PARTICLE_VERTEX = R"(
layout(location = 0) in vec4 place;         // xyz, size
layout(location = 1) in vec4 color;
uniform mat4 viewProjection;
uniform vec3 right, up;
out vec2 vCorner;
out vec4 vColor;
void main()
{
    vCorner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
    vColor = color;
    gl_Position = viewProjection * vec4(place.xyz + (right * vCorner.x + up * vCorner.y) * place.w, 1.0);
}
)";
static const char* PARTICLE_FRAGMENT = R"(
in vec2 vCorner;
in vec4 vColor;
out vec4 outColor;
void main() { float d = max(1.0 - dot(vCorner, vCorner), 0.0); outColor = vec4(pow(vColor.rgb, vec3(2.2)) * vColor.a * d * d * 3.0, 1.0); }
)";
static const char* POST_FRAGMENT = R"(
in vec2 uv;
uniform sampler2D scene;
uniform float exposure, bloom;
out vec4 outColor;
void main()
{
    vec3 c = texture(scene, uv).rgb, glow = vec3(0.0);
    for (int i = 3; i <= 6; i++) glow += max(textureLod(scene, uv, float(i)).rgb - vec3(1.0), vec3(0.0));   // small mip levels are a free blur
    c = (c + glow * bloom * 0.5) * exposure;
    c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);       // ACES curve: bright light rolls off like film
    c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;              // hides banding in the sky
    outColor = vec4(c, 1.0);
}
)";
static const char* ID_VERTEX = R"(
uniform mat4 viewProjection;
flat out float vId;
void main() { vId = params.w; gl_Position = viewProjection * model * vec4(position, 1.0); }
)";
static const char* ID_FRAGMENT = R"(
flat in float vId;
out vec4 outColor;
void main()                                 // the entity number, 8 bits in each channel
{
    int i = int(vId + 0.5) + 1;
    outColor = vec4(float(i & 255), float((i >> 8) & 255), float((i >> 16) & 255), 255.0) / 255.0;
}
)";

// ================================================================ set-up
GLint Renderer::Shader::operator[](const char* name)
{
    auto it = at.find(name);
    return it != at.end() ? it->second : at[name] = glGetUniformLocation(id, name);
}
static GLuint compile(GLenum type, const char* name, const std::string& text)
{
    GLuint id = glCreateShader(type);
    std::string all = VERSION + text;
    const char* p = all.c_str();
    glShaderSource(id, 1, &p, nullptr);
    glCompileShader(id);
    GLint ok = 0;
    glGetShaderiv(id, GL_COMPILE_STATUS, &ok);
    if (!ok) { char log[2048]; glGetShaderInfoLog(id, 2048, nullptr, log); logError("Shader %s: %s", name, log); }
    return id;
}
bool Renderer::load(Shader& s, const char* name, const std::string& vertex, const std::string& fragment)
{
    GLuint v = compile(GL_VERTEX_SHADER, name, vertex), f = compile(GL_FRAGMENT_SHADER, name, fragment);
    s.id = glCreateProgram();
    glAttachShader(s.id, v); glAttachShader(s.id, f);
    glLinkProgram(s.id);
    glDeleteShader(v); glDeleteShader(f);
    GLint ok = 0;
    glGetProgramiv(s.id, GL_LINK_STATUS, &ok);
    if (!ok) { char log[2048]; glGetProgramInfoLog(s.id, 2048, nullptr, log); logError("Program %s: %s", name, log); }
    return ok != 0;
}
bool Renderer::start()
{
    std::string in = INSTANCE_INPUT, sk = SKY_COLOR;
    bool ok = load(lit, "lit", in + LIT_VERTEX, sk + LIT_FRAGMENT)
        & load(depthOnly, "depth", in + "uniform mat4 viewProjection; void main() { gl_Position = viewProjection * model * vec4(position, 1.0); }", "void main() { }")
        & load(sky, "sky", SCREEN_VERTEX, sk + SKY_FRAGMENT)
        & load(grid, "grid", GRID_VERTEX, GRID_FRAGMENT)
        & load(particle, "particle", PARTICLE_VERTEX, PARTICLE_FRAGMENT)
        & load(post, "post", SCREEN_VERTEX, POST_FRAGMENT)
        & load(idShader, "id", in + ID_VERTEX, ID_FRAGMENT);

    glGenVertexArrays(1, &emptyVao);
    glGenVertexArrays(1, &particleVao);
    glGenBuffers(1, &particleBuffer);
    glBindVertexArray(particleVao);
    glBindBuffer(GL_ARRAY_BUFFER, particleBuffer);
    for (int i = 0; i < 2; i++)
    {
        glVertexAttribPointer(i, 4, GL_FLOAT, GL_FALSE, 32, (void*)(size_t)(i * 16));
        glEnableVertexAttribArray(i);
        glVertexAttribDivisor(i, 1);
    }
    glBindVertexArray(0);

    unsigned char one[4] = { 255, 255, 255, 255 };
    glGenTextures(1, &white);               // objects without a texture use this, so one shader serves both
    glBindTexture(GL_TEXTURE_2D, white);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, 1, 1, 0, GL_RGBA, GL_UNSIGNED_BYTE, one);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);

    glGenTextures(1, &shadowMap);
    glBindTexture(GL_TEXTURE_2D, shadowMap);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, GL_DEPTH_COMPONENT, GL_UNSIGNED_INT, nullptr);
    for (GLenum p : { GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER }) glTexParameteri(GL_TEXTURE_2D, p, GL_NEAREST);
    for (GLenum p : { GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T }) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE);
    GLenum none = GL_NONE;
    glGenFramebuffers(1, &shadowFbo);
    glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, shadowMap, 0);
    glDrawBuffers(1, &none);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    return ok;
}

static void colorTarget(GLuint& fbo, GLuint& texture, GLenum format, GLenum type, int w, int h)
{
    if (!texture) { glGenTextures(1, &texture); glGenFramebuffers(1, &fbo); }
    glBindTexture(GL_TEXTURE_2D, texture);
    glTexImage2D(GL_TEXTURE_2D, 0, format, w, h, 0, GL_RGBA, type, nullptr);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    glBindFramebuffer(GL_FRAMEBUFFER, fbo);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, texture, 0);
}
static void depthTarget(GLuint& buffer, int w, int h)       // attaches to the framebuffer bound right now
{
    if (!buffer) glGenRenderbuffers(1, &buffer);
    glBindRenderbuffer(GL_RENDERBUFFER, buffer);
    glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH_COMPONENT24, w, h);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, buffer);
}
void Target::resize(int w, int h)
{
    w = std::max(w, 8); h = std::max(h, 8);
    if (w == width && h == height) return;
    width = w; height = h;
    colorTarget(hdrFbo, hdr, GL_RGBA16F, GL_FLOAT, w, h);
    depthTarget(depth, w, h);
    if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) logError("The %d x %d picture cannot be drawn into", w, h);
    colorTarget(idFbo, idColor, GL_RGBA, GL_UNSIGNED_BYTE, w, h);
    depthTarget(idDepth, w, h);
    colorTarget(fbo, color, GL_RGBA, GL_UNSIGNED_BYTE, w, h);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
}

// ================================================================ one frame
Ray View::ray(float u, float v) const
{
    Mat4 back = inverse(projection * view);
    Vec4 a = back * Vec4{ u * 2 - 1, 1 - v * 2, -1, 1 }, b = back * Vec4{ u * 2 - 1, 1 - v * 2, 1, 1 };
    Vec3 p(a.x / a.w, a.y / a.w, a.z / a.w), q(b.x / b.w, b.y / b.w, b.z / b.w);
    return { p, normalize(q - p) };
}
bool View::project(Vec3 p, float& u, float& v) const
{
    Vec4 c = projection * view * Vec4{ p.x, p.y, p.z, 1 };
    if (c.w < 0.01f) return false;          // behind the camera
    u = c.x / c.w * 0.5f + 0.5f;
    v = 0.5f - c.y / c.w * 0.5f;
    return true;
}

// Turn the scene into a flat list of things to draw. The list lives in the frame arena: no new, no delete
void Renderer::collect(Scene& scene)
{
    Pool<MeshRenderer>& pool = scene.pool<MeshRenderer>();
    items = frameArena.take<Item>(pool.size());
    itemCount = 0;
    if (!items) return;
    for (int i = 0; i < pool.size(); i++)
    {
        MeshRenderer& r = pool.data[i];
        Transform* t = scene.pool<Transform>().get(pool.owner[i]);
        std::string name = r.mesh;
        if (Terrain* land = scene.pool<Terrain>().get(pool.owner[i]))
        {
            char key[128];
            snprintf(key, sizeof(key), "terrain:%g/%g/%g/%d", land->size, land->height, land->detail, land->seed);
            name = "terrain:" + std::to_string(pool.owner[i].index);
            if (land->built != key || !assets.meshes.count(name)) { assets.buildTerrain(name, *land); land->built = key; }
        }
        Item& it = items[itemCount++];
        it.mesh = &assets.mesh(name);
        it.texture = assets.texture(r.texture);
        if (!it.texture) it.texture = white;
        it.owner = pool.owner[i];
        it.shadow = r.castShadow;
        it.data.model = t->world;
        float c[4] = { r.color.x, r.color.y, r.color.z, r.glow }, p[4] = { r.metallic, r.roughness, r.tiling, (float)it.owner.index };
        memcpy(it.data.color, c, 16);
        memcpy(it.data.params, p, 16);
        it.box = transformBox(t->world, it.mesh->box);
        it.key = ((uint64_t)it.mesh->vao << 32) | it.texture;       // equal keys end up side by side
    }
    std::sort(items, items + itemCount, [](const Item& a, const Item& b) { return a.key < b.key; });
}

// Walk the sorted list. Neighbours with the same mesh and texture go out in one instanced call
void Renderer::drawItems(const Frustum* frustum, bool shadowPass)
{
    Instance* batch = frameArena.take<Instance>(itemCount);
    if (!batch) return;
    for (int i = 0; i < itemCount; )
    {
        int n = 0;
        Item& head = items[i];
        for (; i < itemCount && items[i].key == head.key; i++)
        {
            if (shadowPass && !items[i].shadow) continue;
            if (frustum && !frustum->sees(items[i].box)) { if (!shadowPass) stats.culled++; continue; }
            batch[n++] = items[i].data;
        }
        if (n == 0) continue;
        glBindBuffer(GL_ARRAY_BUFFER, assets.instanceBuffer);
        glBufferData(GL_ARRAY_BUFFER, n * sizeof(Instance), batch, GL_STREAM_DRAW);
        glBindTexture(GL_TEXTURE_2D, head.texture);
        glBindVertexArray(head.mesh->vao);
        glDrawElementsInstanced(GL_TRIANGLES, head.mesh->count, GL_UNSIGNED_INT, nullptr, n);
        stats.calls++;
        if (!shadowPass) { stats.objects += n; stats.triangles += head.mesh->count / 3 * n; }
    }
}

void Renderer::draw(Scene& scene, View& view, Target& target, bool editorView)
{
    Timed timed("Render");
    stats = Stats();
    const Environment& env = scene.environment;
    view.projection = perspective(view.fov, (float)target.width / target.height, view.nearPlane, view.farPlane);
    Vec3 forward = rotate(view.rotation, { 0, 0, -1 }), up = rotate(view.rotation, { 0, 1, 0 }), right = cross(forward, up);
    view.view = lookAt(view.eye, view.eye + forward, up);
    Mat4 vp = view.projection * view.view;
    Frustum frustum(vp);
    collect(scene);

    // Lights: the first sun, and up to 16 points
    Vec3 sunDirection = normalize(Vec3(0.4f, 0.8f, 0.3f)), sunColor(0, 0, 0);
    float place[16 * 4], color[16 * 3];
    int points = 0, suns = 0;
    Pool<Light>& lights = scene.pool<Light>();
    for (int i = 0; i < lights.size(); i++)
    {
        Light& l = lights.data[i];
        const Mat4& world = scene.pool<Transform>().get(lights.owner[i])->world;
        Vec3 linear(powf(l.color.x, 2.2f), powf(l.color.y, 2.2f), powf(l.color.z, 2.2f));
        if (l.type == 0) { if (suns++) continue; sunDirection = normalize(transformVector(world, { 0, 0, 1 })); sunColor = linear * l.intensity; }
        else if (points < 16)
        {
            Vec3 p = world.column(3), c = linear * l.intensity;
            float a[4] = { p.x, p.y, p.z, l.range }, b[3] = { c.x, c.y, c.z };
            memcpy(place + points * 4, a, 16); memcpy(color + points * 3, b, 12);
            points++;
        }
    }

    glDisable(GL_SCISSOR_TEST); glDisable(GL_BLEND); glDisable(GL_CULL_FACE);
    glEnable(GL_DEPTH_TEST); glDepthMask(GL_TRUE); glDepthFunc(GL_LEQUAL);
    glActiveTexture(GL_TEXTURE0);

    // 1. Shadow pass. The box follows the camera in whole texels, or the edges would crawl
    const float HALF = 28;
    Vec3 focus = view.eye + forward * 18.0f;
    Vec3 lx = normalize(cross(Vec3(0, 1, 0.01f), sunDirection)), ly = cross(sunDirection, lx);
    float texel = HALF * 2 / SHADOW_SIZE;
    focus = focus - lx * fmodf(dot(focus, lx), texel) - ly * fmodf(dot(focus, ly), texel);
    Mat4 sunMatrix = orthographic(HALF, 1, 160) * lookAt(focus + sunDirection * 80.0f, focus, ly);
    glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo);
    glViewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    glClear(GL_DEPTH_BUFFER_BIT);
    glUseProgram(depthOnly.id);
    glUniformMatrix4fv(depthOnly["viewProjection"], 1, GL_FALSE, sunMatrix.m);
    Frustum sunFrustum(sunMatrix);
    drawItems(&sunFrustum, true);

    // 2. Lit pass, in linear light with 16 bits per channel
    glBindFramebuffer(GL_FRAMEBUFFER, target.hdrFbo);
    glViewport(0, 0, target.width, target.height);
    glClear(GL_DEPTH_BUFFER_BIT);
    for (Shader* s : { &lit, &sky })
    {
        glUseProgram(s->id);
        glUniform3f((*s)["skyTop"], env.skyTop.x, env.skyTop.y, env.skyTop.z);
        glUniform3f((*s)["skyHorizon"], env.skyHorizon.x, env.skyHorizon.y, env.skyHorizon.z);
        glUniform3f((*s)["ground"], env.ground.x, env.ground.y, env.ground.z);
        glUniform3f((*s)["sunDirection"], sunDirection.x, sunDirection.y, sunDirection.z);
        glUniform3f((*s)["sunColor"], sunColor.x, sunColor.y, sunColor.z);
    }
    glUseProgram(lit.id);
    glUniformMatrix4fv(lit["viewProjection"], 1, GL_FALSE, vp.m);
    glUniformMatrix4fv(lit["sunMatrix"], 1, GL_FALSE, sunMatrix.m);
    glUniform3f(lit["eye"], view.eye.x, view.eye.y, view.eye.z);
    glUniform1f(lit["ambient"], env.ambient);
    glUniform1f(lit["fog"], env.fog);
    glUniform1i(lit["lightCount"], points);
    if (points) { glUniform4fv(lit["lightPlace"], points, place); glUniform3fv(lit["lightColor"], points, color); }
    glUniform1i(lit["albedoMap"], 0);
    glUniform1i(lit["shadowMap"], 1);
    glActiveTexture(GL_TEXTURE1);
    glBindTexture(GL_TEXTURE_2D, shadowMap);
    glActiveTexture(GL_TEXTURE0);
    drawItems(&frustum, false);

    // 3. Sky, only where nothing was drawn (depth 1, test less-or-equal)
    glUseProgram(sky.id);
    glUniformMatrix4fv(sky["unproject"], 1, GL_FALSE, inverse(vp).m);
    glBindVertexArray(emptyVao);
    glDrawArrays(GL_TRIANGLES, 0, 3);

    // 4. See-through things last: they test the depth but do not write it
    glEnable(GL_BLEND);
    glDepthMask(GL_FALSE);
    if (editorView && showGrid)
    {
        glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
        glUseProgram(grid.id);
        glUniformMatrix4fv(grid["viewProjection"], 1, GL_FALSE, vp.m);
        glUniform3f(grid["eye"], view.eye.x, view.eye.y, view.eye.z);
        glDrawArrays(GL_TRIANGLES, 0, 6);
    }
    stats.particles = (int)particles.size();
    if (!particles.empty())
    {
        float* data = frameArena.take<float>(particles.size() * 8);
        if (data)
        {
            float* p = data;
            for (const Particle& q : particles)
            {
                float k = q.age / q.life;
                *p++ = q.position.x; *p++ = q.position.y; *p++ = q.position.z; *p++ = q.size * (1 - k * 0.6f);
                *p++ = q.color.x; *p++ = q.color.y; *p++ = q.color.z; *p++ = (1 - k) * std::min(q.age * 12, 1.0f);
            }
            glBlendFunc(GL_ONE, GL_ONE);    // adding needs no back-to-front sort
            glUseProgram(particle.id);
            glUniformMatrix4fv(particle["viewProjection"], 1, GL_FALSE, vp.m);
            glUniform3f(particle["right"], right.x, right.y, right.z);
            glUniform3f(particle["up"], up.x, up.y, up.z);
            glBindVertexArray(particleVao);
            glBindBuffer(GL_ARRAY_BUFFER, particleBuffer);
            glBufferData(GL_ARRAY_BUFFER, particles.size() * 32, data, GL_STREAM_DRAW);
            glDrawArraysInstanced(GL_TRIANGLE_STRIP, 0, 4, (GLsizei)particles.size());
            stats.calls++;
        }
    }
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);

    // 5. Post-process: bloom, exposure, tone curve, sRGB
    glBindTexture(GL_TEXTURE_2D, target.hdr);
    glGenerateMipmap(GL_TEXTURE_2D);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
    glBindFramebuffer(GL_FRAMEBUFFER, target.fbo);
    glDisable(GL_DEPTH_TEST);
    glUseProgram(post.id);
    glUniform1i(post["scene"], 0);
    glUniform1f(post["exposure"], env.exposure);
    glUniform1f(post["bloom"], env.bloom);
    glBindVertexArray(emptyVao);
    glDrawArrays(GL_TRIANGLES, 0, 3);

    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glBindVertexArray(0);
    glBindBuffer(GL_ARRAY_BUFFER, 0);
    glBindTexture(GL_TEXTURE_2D, 0);
    glUseProgram(0);                        // the ImGui backend draws with fixed function next
}

// Draw every entity in its own colour, then read the one pixel under the mouse
Entity Renderer::pick(Scene& scene, const View& view, Target& target, float u, float v)
{
    glBindFramebuffer(GL_FRAMEBUFFER, target.idFbo);
    glViewport(0, 0, target.width, target.height);
    glDisable(GL_BLEND); glDisable(GL_SCISSOR_TEST); glEnable(GL_DEPTH_TEST); glDepthMask(GL_TRUE);
    glClearColor(0, 0, 0, 0);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    Stats keep = stats;
    collect(scene);
    glUseProgram(idShader.id);
    glUniformMatrix4fv(idShader["viewProjection"], 1, GL_FALSE, (view.projection * view.view).m);
    glActiveTexture(GL_TEXTURE0);
    drawItems(nullptr, false);
    stats = keep;

    unsigned char p[4] = {};
    int x = (int)clamp(u * target.width, 0, (float)target.width - 1), y = (int)clamp((1 - v) * target.height, 0, (float)target.height - 1);
    glReadPixels(x, y, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, p);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glBindVertexArray(0);
    glBindBuffer(GL_ARRAY_BUFFER, 0);
    glBindTexture(GL_TEXTURE_2D, 0);
    glUseProgram(0);

    uint32_t id = p[0] | p[1] << 8 | p[2] << 16;
    if (id == 0 || id - 1 >= scene.generations.size()) return NO_ENTITY;
    Entity e;
    e.index = id - 1;
    e.generation = scene.generations[id - 1];
    return e;
}
