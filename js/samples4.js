/* samples4.js - modern OpenGL programs */
(function (G) {
const P = G.DSParts, S = G.DSSamples;
const gl = P.gl + P.mat + P.prog;
const add = (id, title, code) => { S[id] = { title, code: code.trim() + '\n' }; };

add('shaders', 'Your first shader: one triangle', P.gl + P.prog + `
GLuint program, vao, vbo;
int timeAt;
float wobble = 0.2f;

const char* vertexText = R"(#version 330 core
layout(location = 0) in vec2 position;      // attribute 0: two floats
layout(location = 1) in vec3 color;         // attribute 1: three floats
uniform float time;
uniform float wobble;
out vec3 vColor;                            // handed to the fragment shader
void main()
{
    vec2 p = position;
    p.x += sin(time * 2.0 + p.y * 4.0) * wobble;
    gl_Position = vec4(p, 0.0, 1.0);
    vColor = color;
}
)";

const char* fragmentText = R"(#version 330 core
in vec3 vColor;                             // blended between the three corners
out vec4 outColor;
void main()
{
    outColor = vec4(vColor, 1.0);
}
)";

int initialize(void)
{
    program = makeProgram(vertexText, fragmentText);
    if (program == 0)
        return -1;

    // x, y,   r, g, b
    float data[] = {
         0.0f,  0.7f,   1.0f, 0.6f, 0.1f,
        -0.7f, -0.6f,   0.1f, 0.7f, 0.5f,
         0.7f, -0.6f,   0.3f, 0.4f, 1.0f
    };

    glGenVertexArrays(1, &vao);             // remembers the layout below
    glBindVertexArray(vao);
    glGenBuffers(1, &vbo);                  // holds the bytes on the GPU
    glBindBuffer(GL_ARRAY_BUFFER, vbo);
    glBufferData(GL_ARRAY_BUFFER, sizeof(data), data, GL_STATIC_DRAW);

    int stride = 5 * sizeof(float);
    glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, stride, (void*)0);
    glEnableVertexAttribArray(0);
    glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, stride, (void*)8);
    glEnableVertexAttribArray(1);

    glClearColor(0.08f, 0.09f, 0.12f, 1.0f);
    return 0;
}
void resize(int width, int height) { glViewport(0, 0, width, height); }

void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glUseProgram(program);
    glUniform1f(glGetUniformLocation(program, "time"), getTime());
    glUniform1f(glGetUniformLocation(program, "wobble"), wobble);
    glBindVertexArray(vao);
    glDrawArrays(GL_TRIANGLES, 0, 3);
    glUseProgram(0);

    ImGui::SliderFloat("wobble", &wobble, 0.0f, 0.6f);
}
void update(void) { }
`);

const LIT = `
const char* vertexText = R"(#version 330 core
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
uniform mat4 model;
uniform mat4 viewProjection;
out vec3 vNormal;
out vec3 vWorld;
void main()
{
    vec4 world = model * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = mat3(model) * normal;         // fine while the scale is uniform
    gl_Position = viewProjection * world;
}
)";
`;
add('uniforms', 'Model, view, projection and light in shaders', gl + P.cube + LIT + `
const char* fragmentText = R"(#version 330 core
in vec3 vNormal;
in vec3 vWorld;
uniform vec3 color;
uniform vec3 eye;
uniform vec3 sunDirection;                  // towards the sun
uniform float shininess;
out vec4 outColor;
void main()
{
    vec3 n = normalize(vNormal);
    vec3 v = normalize(eye - vWorld);
    vec3 h = normalize(sunDirection + v);   // half way between light and eye
    float diffuse = max(dot(n, sunDirection), 0.0);
    float specular = diffuse > 0.0 ? pow(max(dot(n, h), 0.0), shininess) : 0.0;
    outColor = vec4(color * (0.22 + 0.78 * diffuse) + vec3(0.5) * specular, 1.0);
}
)";

GLuint program;
Mesh cube;
float aspect = 1.6f;
float shininess = 40.0f, distance = 6.0f;

int initialize(void)
{
    program = makeProgram(vertexText, fragmentText);
    if (program == 0)
        return -1;
    cube = makeCube();
    glEnable(GL_DEPTH_TEST);
    glClearColor(0.10f, 0.12f, 0.16f, 1.0f);
    return 0;
}
void resize(int width, int height)
{
    glViewport(0, 0, width, height);
    aspect = (float)width / (height > 0 ? height : 1);
}
void setMat4(const char* name, const Mat4& m) { glUniformMatrix4fv(glGetUniformLocation(program, name), 1, GL_FALSE, m.m); }
void setVec3(const char* name, Vec3 v) { glUniform3f(glGetUniformLocation(program, name), v.x, v.y, v.z); }

void drawCube(Vec3 at, Vec3 size, float angle, Vec3 color)
{
    setMat4("model", translate(at) * rotate(angle, { 0, 1, 0 }) * scale(size));   // read from right to left
    setVec3("color", color);
    glDrawArrays(GL_TRIANGLES, 0, cube.count);
}
void render(void)
{
    float t = getTime();
    Vec3 eye = { distance * sinf(t * 0.3f), 2.5f, distance * cosf(t * 0.3f) };

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glUseProgram(program);
    setMat4("viewProjection", perspective(50.0f, aspect, 0.1f, 100.0f) * lookAt(eye, { 0, 0.4f, 0 }, { 0, 1, 0 }));
    setVec3("eye", eye);
    setVec3("sunDirection", normalize(Vec3{ 0.5f, 0.9f, 0.3f }));
    glUniform1f(glGetUniformLocation(program, "shininess"), shininess);

    glBindVertexArray(cube.vao);
    drawCube({ 0, -0.55f, 0 }, { 6, 0.1f, 6 }, 0, { 0.45f, 0.55f, 0.42f });
    drawCube({ 0, 0.2f, 0 }, { 1.3f, 1.3f, 1.3f }, t * 40.0f, { 0.95f, 0.55f, 0.2f });
    drawCube({ 1.8f, 0.0f, 0.4f }, { 0.9f, 0.9f, 0.9f }, -t * 60.0f, { 0.25f, 0.6f, 0.85f });
    glUseProgram(0);

    ImGui::SliderFloat("shininess", &shininess, 2.0f, 120.0f);
    ImGui::SliderFloat("distance", &distance, 3.0f, 12.0f);
}
void update(void) { }
`);

add('framebuffer', 'Draw into a texture, then filter the picture', gl + P.cube + LIT + `
const char* fragmentText = R"(#version 330 core
in vec3 vNormal;
in vec3 vWorld;
uniform vec3 color;
uniform float glow;
out vec4 outColor;
void main()
{
    float d = max(dot(normalize(vNormal), normalize(vec3(0.4, 0.8, 0.5))), 0.0);
    outColor = vec4(color * (0.2 + 0.8 * d) + color * glow, 1.0);   // may go above 1.0
}
)";
// One triangle that covers the whole screen. No vertex buffer: the corners come from gl_VertexID
const char* screenVertex = R"(#version 330 core
out vec2 uv;
void main()
{
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}
)";
const char* screenFragment = R"(#version 330 core
in vec2 uv;
uniform sampler2D scene;
uniform vec2 texel;             // size of one pixel in uv units
uniform int effect;
uniform float strength;
out vec4 outColor;

vec3 blur(float reach)
{
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int y = -3; y <= 3; y++)
        for (int x = -3; x <= 3; x++)
        {
            float w = exp(-float(x * x + y * y) / 6.0);         // Gaussian weight
            sum += w * max(texture(scene, uv + vec2(x, y) * texel * reach).rgb, 0.0);
            total += w;
        }
    return sum / total;
}
void main()
{
    vec3 c = texture(scene, uv).rgb;
    if (effect == 1) c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), strength);          // grey
    if (effect == 2) c = mix(c, blur(1.0 + strength * 3.0), strength);                          // blur
    if (effect == 3) c += max(blur(5.0) - vec3(0.6), vec3(0.0)) * strength * 2.5;               // bloom
    if (effect == 4) c *= 1.0 - strength * dot(uv - 0.5, uv - 0.5) * 2.4;                       // vignette
    c = c / (c + vec3(0.6)) * 1.6;                                                              // tone mapping
    outColor = vec4(c, 1.0);
}
)";

GLuint program, screenProgram, fbo, colorTexture, depthBuffer, emptyVao;
Mesh cube;
int W = 1, H = 1, effect = 3;
float strength = 0.8f;

int initialize(void)
{
    program = makeProgram(vertexText, fragmentText);
    screenProgram = makeProgram(screenVertex, screenFragment);
    if (program == 0 || screenProgram == 0)
        return -1;
    cube = makeCube();
    glGenVertexArrays(1, &emptyVao);
    glGenFramebuffers(1, &fbo);
    glGenTextures(1, &colorTexture);
    glGenRenderbuffers(1, &depthBuffer);
    return 0;
}
void resize(int width, int height)
{
    W = width > 0 ? width : 1;
    H = height > 0 ? height : 1;

    glBindTexture(GL_TEXTURE_2D, colorTexture);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA16F, W, H, 0, GL_RGBA, GL_FLOAT, NULL);   // 16 bits: keeps values above 1
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);

    glBindRenderbuffer(GL_RENDERBUFFER, depthBuffer);
    glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH_COMPONENT24, W, H);

    glBindFramebuffer(GL_FRAMEBUFFER, fbo);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, colorTexture, 0);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, depthBuffer);
    if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE)
        printf("The framebuffer is not complete\\n");
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
}
void render(void)
{
    float t = getTime();

    // Pass 1: the 3D scene, into our texture
    glBindFramebuffer(GL_FRAMEBUFFER, fbo);
    glViewport(0, 0, W, H);
    glEnable(GL_DEPTH_TEST);
    glClearColor(0.05f, 0.06f, 0.12f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glUseProgram(program);
    Mat4 vp = perspective(50.0f, (float)W / H, 0.1f, 100.0f) * lookAt({ 0, 2.2f, 7 }, { 0, 0, 0 }, { 0, 1, 0 });
    glUniformMatrix4fv(glGetUniformLocation(program, "viewProjection"), 1, GL_FALSE, vp.m);
    glBindVertexArray(cube.vao);
    for (int i = 0; i < 7; i++)
    {
        float a = i * 0.9f + t * 0.4f;
        Mat4 m = translate({ 2.6f * cosf(a), 0.5f * sinf(t + i), 2.6f * sinf(a) }) * rotate(t * 50 + i * 40, { 1, 1, 0 });
        glUniformMatrix4fv(glGetUniformLocation(program, "model"), 1, GL_FALSE, m.m);
        glUniform3f(glGetUniformLocation(program, "color"), 0.5f + 0.5f * sinf(i * 1.1f), 0.5f + 0.5f * sinf(i * 1.7f + 2), 0.5f + 0.5f * cosf(i * 0.8f));
        glUniform1f(glGetUniformLocation(program, "glow"), i == 0 ? 3.0f : 0.0f);       // one cube is a lamp
        glDrawArrays(GL_TRIANGLES, 0, cube.count);
    }

    // Pass 2: the texture onto the window, through the effect
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glDisable(GL_DEPTH_TEST);
    glUseProgram(screenProgram);
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, colorTexture);
    glUniform1i(glGetUniformLocation(screenProgram, "scene"), 0);
    glUniform2f(glGetUniformLocation(screenProgram, "texel"), 1.0f / W, 1.0f / H);
    glUniform1i(glGetUniformLocation(screenProgram, "effect"), effect);
    glUniform1f(glGetUniformLocation(screenProgram, "strength"), strength);
    glBindVertexArray(emptyVao);
    glDrawArrays(GL_TRIANGLES, 0, 3);
    glUseProgram(0);

    ImGui::RadioButton("none", &effect, 0);
    ImGui::RadioButton("grey", &effect, 1);
    ImGui::RadioButton("blur", &effect, 2);
    ImGui::RadioButton("bloom", &effect, 3);
    ImGui::RadioButton("vignette", &effect, 4);
    ImGui::SliderFloat("strength", &strength, 0.0f, 1.0f);
}
void update(void) { }
`);

add('shadowmap', 'Shadow mapping: two passes', gl + P.cube + LIT + `
const char* fragmentText = R"(#version 330 core
in vec3 vNormal;
in vec3 vWorld;
uniform vec3 color;
uniform vec3 sunDirection;
uniform mat4 sunMatrix;
uniform sampler2D shadowMap;
uniform float bias;
uniform int soft;
out vec4 outColor;

float lit()
{
    vec4 p = sunMatrix * vec4(vWorld, 1.0);
    vec3 s = p.xyz / p.w * 0.5 + 0.5;                       // -1..1 becomes 0..1
    if (s.z > 1.0 || s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return 1.0;
    if (soft == 0) return s.z - bias > texture(shadowMap, s.xy).r ? 0.0 : 1.0;

    float sum = 0.0;                                        // percentage closer filtering
    vec2 texel = 1.0 / vec2(textureSize(shadowMap, 0));
    for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++)
            sum += s.z - bias > texture(shadowMap, s.xy + vec2(x, y) * texel).r ? 0.0 : 1.0;
    return sum / 9.0;
}
void main()
{
    float d = max(dot(normalize(vNormal), sunDirection), 0.0);
    outColor = vec4(color * (0.25 + 0.75 * d * lit()), 1.0);
}
)";
const char* depthVertex = R"(#version 330 core
layout(location = 0) in vec3 position;
uniform mat4 model;
uniform mat4 viewProjection;
void main() { gl_Position = viewProjection * model * vec4(position, 1.0); }
)";
const char* depthFragment = R"(#version 330 core
void main() { }                             // only the depth is kept
)";

#define SIZE 1024
GLuint program, depthProgram, shadowFbo, shadowMap;
Mesh cube;
int W = 1, H = 1;
float bias = 0.004f, sunAngle = 40.0f;
bool soft = true;

int initialize(void)
{
    program = makeProgram(vertexText, fragmentText);
    depthProgram = makeProgram(depthVertex, depthFragment);
    if (program == 0 || depthProgram == 0)
        return -1;
    cube = makeCube();

    glGenTextures(1, &shadowMap);
    glBindTexture(GL_TEXTURE_2D, shadowMap);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT24, SIZE, SIZE, 0, GL_DEPTH_COMPONENT, GL_UNSIGNED_INT, NULL);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);

    GLenum none = GL_NONE;
    glGenFramebuffers(1, &shadowFbo);
    glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, shadowMap, 0);
    glDrawBuffers(1, &none);                // there is no colour to draw
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glEnable(GL_DEPTH_TEST);
    return 0;
}
void resize(int width, int height) { W = width; H = height > 0 ? height : 1; }

// The same scene is drawn twice, so it lives in one function
void drawScene(GLuint p)
{
    float t = getTime();
    GLint model = glGetUniformLocation(p, "model");
    GLint color = p == program ? glGetUniformLocation(p, "color") : -1;

    glBindVertexArray(cube.vao);
    glUniformMatrix4fv(model, 1, GL_FALSE, (translate({ 0, -0.05f, 0 }) * scale({ 14, 0.1f, 14 })).m);
    glUniform3f(color, 0.62f, 0.66f, 0.55f);
    glDrawArrays(GL_TRIANGLES, 0, cube.count);
    for (int i = 0; i < 6; i++)
    {
        float a = i * PI / 3.0f;
        Mat4 m = translate({ 2.6f * cosf(a), 0.9f + 0.4f * sinf(t * 1.5f + i), 2.6f * sinf(a) }) * rotate(t * 30 + i * 20, { 0, 1, 0 }) * scale({ 0.8f, 1.2f, 0.8f });
        glUniformMatrix4fv(model, 1, GL_FALSE, m.m);
        glUniform3f(color, 0.9f, 0.35f + i * 0.09f, 0.25f);
        glDrawArrays(GL_TRIANGLES, 0, cube.count);
    }
}
void render(void)
{
    float a = sunAngle * PI / 180.0f;
    Vec3 sun = normalize(Vec3{ cosf(a), sinf(a), 0.35f });
    Mat4 sunMatrix = ortho(7.0f, 1.0f, 30.0f) * lookAt(sun * 15.0f, { 0, 0, 0 }, { 0, 1, 0 });

    // Pass 1: what does the sun see? Keep the depth
    glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo);
    glViewport(0, 0, SIZE, SIZE);
    glClear(GL_DEPTH_BUFFER_BIT);
    glUseProgram(depthProgram);
    glUniformMatrix4fv(glGetUniformLocation(depthProgram, "viewProjection"), 1, GL_FALSE, sunMatrix.m);
    drawScene(depthProgram);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);

    // Pass 2: the real picture. Each pixel asks the map: am I the closest thing to the sun?
    glViewport(0, 0, W, H);
    glClearColor(0.55f, 0.72f, 0.88f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glUseProgram(program);
    Mat4 vp = perspective(45.0f, (float)W / H, 0.1f, 100.0f) * lookAt({ 5, 5.5f, 8 }, { 0, 0.4f, 0 }, { 0, 1, 0 });
    glUniformMatrix4fv(glGetUniformLocation(program, "viewProjection"), 1, GL_FALSE, vp.m);
    glUniformMatrix4fv(glGetUniformLocation(program, "sunMatrix"), 1, GL_FALSE, sunMatrix.m);
    glUniform3f(glGetUniformLocation(program, "sunDirection"), sun.x, sun.y, sun.z);
    glUniform1f(glGetUniformLocation(program, "bias"), bias);
    glUniform1i(glGetUniformLocation(program, "soft"), soft ? 1 : 0);
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, shadowMap);
    glUniform1i(glGetUniformLocation(program, "shadowMap"), 0);
    drawScene(program);
    glUseProgram(0);

    ImGui::SliderFloat("sun angle", &sunAngle, 15.0f, 85.0f);
    ImGui::SliderFloat("bias", &bias, 0.0f, 0.02f);
    ImGui::Checkbox("soft edges", &soft);
}
void update(void) { }
`);

add('instancing', 'Instancing: 20,000 blades of grass in one call', gl + `
const char* vertexText = R"(#version 330 core
layout(location = 0) in vec2 blade;         // the same 3 corners for every blade
layout(location = 1) in vec4 place;         // x, z, turn, height: one per instance
uniform mat4 viewProjection;
uniform float time;
uniform float wind;
out float vHeight;
void main()
{
    float c = cos(place.z), s = sin(place.z);
    float h = blade.y * place.w;
    float sway = sin(time * 2.0 + place.x * 0.6 + place.y * 0.4) * wind * blade.y * blade.y;
    vec3 p = vec3(place.x + blade.x * c + sway, h, place.y + blade.x * s + sway * 0.4);
    vHeight = blade.y;
    gl_Position = viewProjection * vec4(p, 1.0);
}
)";
const char* fragmentText = R"(#version 330 core
in float vHeight;
out vec4 outColor;
void main() { outColor = vec4(mix(vec3(0.07, 0.22, 0.08), vec3(0.62, 0.85, 0.30), vHeight), 1.0); }
)";

#define MOST 20000
struct Instance { float x, z, turn, height; };

GLuint program, vao, bladeBuffer, instanceBuffer;
int blades = MOST, W = 1, H = 1;
float wind = 0.25f;

float random01() { return (float)rand() / RAND_MAX; }

int initialize(void)
{
    program = makeProgram(vertexText, fragmentText);
    if (program == 0)
        return -1;

    float blade[] = { -0.035f, 0.0f,  0.035f, 0.0f,  0.0f, 1.0f };
    std::vector<Instance> all;
    for (int i = 0; i < MOST; i++)
        all.push_back({ (random01() - 0.5f) * 24.0f, (random01() - 0.5f) * 24.0f, random01() * 6.28f, 0.4f + random01() * 0.7f });

    glGenVertexArrays(1, &vao);
    glBindVertexArray(vao);

    glGenBuffers(1, &bladeBuffer);
    glBindBuffer(GL_ARRAY_BUFFER, bladeBuffer);
    glBufferData(GL_ARRAY_BUFFER, sizeof(blade), blade, GL_STATIC_DRAW);
    glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 0, (void*)0);
    glEnableVertexAttribArray(0);

    glGenBuffers(1, &instanceBuffer);
    glBindBuffer(GL_ARRAY_BUFFER, instanceBuffer);
    glBufferData(GL_ARRAY_BUFFER, all.size() * sizeof(Instance), all.data(), GL_STATIC_DRAW);
    glVertexAttribPointer(1, 4, GL_FLOAT, GL_FALSE, sizeof(Instance), (void*)0);
    glEnableVertexAttribArray(1);
    glVertexAttribDivisor(1, 1);            // step to the next value once per instance, not per vertex

    glEnable(GL_DEPTH_TEST);
    glClearColor(0.05f, 0.13f, 0.08f, 1.0f);
    return 0;
}
void resize(int width, int height)
{
    W = width;
    H = height > 0 ? height : 1;
    glViewport(0, 0, W, H);
}
void render(void)
{
    float t = getTime();
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glUseProgram(program);
    Mat4 vp = perspective(50.0f, (float)W / H, 0.1f, 100.0f) * lookAt({ 9 * sinf(t * 0.1f), 2.6f, 9 * cosf(t * 0.1f) }, { 0, 0.4f, 0 }, { 0, 1, 0 });
    glUniformMatrix4fv(glGetUniformLocation(program, "viewProjection"), 1, GL_FALSE, vp.m);
    glUniform1f(glGetUniformLocation(program, "time"), t);
    glUniform1f(glGetUniformLocation(program, "wind"), wind);
    glBindVertexArray(vao);
    glDrawArraysInstanced(GL_TRIANGLES, 0, 3, blades);      // one call for the whole field
    glUseProgram(0);

    ImGui::SliderInt("blades", &blades, 100, MOST);
    ImGui::SliderFloat("wind", &wind, 0.0f, 0.8f);
    ImGui::Text("%d vertices, 1 draw call", blades * 3);
}
void update(void) { }
`);

add('pbr', 'Physically based shading: metal and roughness', gl + P.cube + LIT + `
const char* fragmentText = R"(#version 330 core
in vec3 vNormal;
in vec3 vWorld;
uniform vec3 eye;
uniform vec3 picked;                        // from the colour picker, so in sRGB
uniform float metallic;
uniform float roughness;
uniform vec3 sunDirection;
uniform float sunPower;
out vec4 outColor;
const float PI = 3.14159265;

float distribution(float nh, float a)       // how many tiny mirrors face the half vector (GGX)
{
    float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0;
    return a2 / (PI * d * d);
}
float geometry(float nv, float nl, float r) // how many of them are hidden by their neighbours (Smith)
{
    float k = (r + 1.0) * (r + 1.0) / 8.0;
    return nv / (nv * (1.0 - k) + k) * nl / (nl * (1.0 - k) + k);
}
vec3 fresnel(float vh, vec3 f0)             // everything is a mirror at a grazing angle (Schlick)
{
    return f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
}
void main()
{
    vec3 n = normalize(vNormal), v = normalize(eye - vWorld), l = sunDirection, h = normalize(v + l);
    float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.001), nh = max(dot(n, h), 0.0), vh = max(dot(v, h), 0.0);

    vec3 color = pow(picked, vec3(2.2));                    // light adds up only in linear values
    vec3 f0 = mix(vec3(0.04), color, metallic);             // plastic reflects 4 percent, metal its own colour
    vec3 F = fresnel(vh, f0);
    float a = roughness * roughness;
    vec3 specular = F * distribution(nh, a) * geometry(nv, nl, roughness) / (4.0 * nv * max(nl, 0.001));
    vec3 diffuse = (1.0 - F) * (1.0 - metallic) * color / PI;
    vec3 light = (diffuse + specular) * sunPower * nl;

    vec3 r = reflect(-v, n);                                // a cheap sky in place of an environment map
    vec3 sky = mix(vec3(0.16, 0.14, 0.12), vec3(0.50, 0.65, 0.90), smoothstep(-0.25, 0.35, r.y));
    vec3 up = mix(vec3(0.16, 0.14, 0.12), vec3(0.50, 0.65, 0.90), n.y * 0.5 + 0.5);
    vec3 Fa = f0 + (max(vec3(1.0 - roughness), f0) - f0) * pow(1.0 - nv, 5.0);
    light += up * color * (1.0 - metallic) * 0.35 + mix(sky, up, roughness) * Fa;

    light = light / (light + vec3(1.0));                    // tone mapping
    outColor = vec4(pow(light, vec3(1.0 / 2.2)), 1.0);      // linear light to sRGB
}
)";

GLuint program;
Mesh ball;
int W = 1, H = 1;
float color[3] = { 1.0f, 0.71f, 0.29f };    // gold
float sunPower = 5.0f;

Vertex onSphere(float u, float v)
{
    float a = u * 2 * PI, b = v * PI;
    Vec3 p = { sinf(b) * cosf(a), cosf(b), -sinf(b) * sinf(a) };
    return { p * 0.45f, p };
}
int initialize(void)
{
    program = makeProgram(vertexText, fragmentText);
    if (program == 0)
        return -1;
    std::vector<Vertex> v;
    for (int j = 0; j < 24; j++)
        for (int i = 0; i < 40; i++)
        {
            Vertex a = onSphere(i / 40.0f, j / 24.0f), b = onSphere(i / 40.0f, (j + 1) / 24.0f);
            Vertex c = onSphere((i + 1) / 40.0f, (j + 1) / 24.0f), d = onSphere((i + 1) / 40.0f, j / 24.0f);
            v.push_back(a); v.push_back(b); v.push_back(c);
            v.push_back(a); v.push_back(c); v.push_back(d);
        }
    ball = makeMesh(v);
    glEnable(GL_DEPTH_TEST);
    glClearColor(0.16f, 0.18f, 0.22f, 1.0f);
    return 0;
}
void resize(int width, int height)
{
    W = width;
    H = height > 0 ? height : 1;
    glViewport(0, 0, W, H);
}
void render(void)
{
    float t = getTime();
    Vec3 eye = { 0, 0, 5.6f }, sun = normalize(Vec3{ sinf(t * 0.7f), 0.7f, 0.9f });

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glUseProgram(program);
    Mat4 vp = perspective(45.0f, (float)W / H, 0.1f, 100.0f) * lookAt(eye, { 0, 0, 0 }, { 0, 1, 0 });
    glUniformMatrix4fv(glGetUniformLocation(program, "viewProjection"), 1, GL_FALSE, vp.m);
    glUniform3f(glGetUniformLocation(program, "eye"), eye.x, eye.y, eye.z);
    glUniform3f(glGetUniformLocation(program, "sunDirection"), sun.x, sun.y, sun.z);
    glUniform1f(glGetUniformLocation(program, "sunPower"), sunPower);
    glUniform3fv(glGetUniformLocation(program, "picked"), 1, color);
    glBindVertexArray(ball.vao);
    for (int row = 0; row < 4; row++)
        for (int col = 0; col < 7; col++)
        {
            glUniformMatrix4fv(glGetUniformLocation(program, "model"), 1, GL_FALSE, translate({ col - 3.0f, 1.5f - row, 0 }).m);
            glUniform1f(glGetUniformLocation(program, "metallic"), 1.0f - row / 3.0f);          // top row is metal
            glUniform1f(glGetUniformLocation(program, "roughness"), 0.08f + col * 0.15f);       // left is polished
            glDrawArrays(GL_TRIANGLES, 0, ball.count);
        }
    glUseProgram(0);

    ImGui::ColorEdit3("colour", color);
    ImGui::SliderFloat("sun power", &sunPower, 0.5f, 12.0f);
    ImGui::Text("left to right: roughness 0.08 to 0.98");
    ImGui::Text("bottom to top: metallic 0 to 1");
}
void update(void) { }
`);
})(typeof window !== 'undefined' ? window : globalThis);
