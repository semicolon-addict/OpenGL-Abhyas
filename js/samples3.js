/* samples3.js - shared parts for the C++ programs (console and modern OpenGL) */
(function (G) {
const P = G.DSParts;

P.con = `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <vector>
#include <algorithm>
`;
P.gl = `#include <windows.h>
#include <gl/GL.h>
#include <gl/GLU.h>
#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <vector>
#include <algorithm>
#include "gl_loader.h"  // shaders, buffers and everything newer than OpenGL 1.1
#include "study.h"      // getTime(), keyDown(), ImGui sliders
#undef min                // windows.h has macros with these names, and they break std::min and std::max
#undef max

#define PI 3.14159265f
`;
P.vec = `
// ---- vectors ----
struct Vec3 { float x, y, z; };

Vec3 operator+(Vec3 a, Vec3 b) { return { a.x + b.x, a.y + b.y, a.z + b.z }; }
Vec3 operator-(Vec3 a, Vec3 b) { return { a.x - b.x, a.y - b.y, a.z - b.z }; }
Vec3 operator*(Vec3 a, float s) { return { a.x * s, a.y * s, a.z * s }; }

float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
Vec3 cross(Vec3 a, Vec3 b) { return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; }
float length(Vec3 a) { return sqrtf(dot(a, a)); }
Vec3 normalize(Vec3 a) { float n = length(a); return n > 0.00001f ? a * (1.0f / n) : a; }
`;
P.mat = P.vec + `
// ---- matrices, stored column by column like OpenGL: m[column * 4 + row] ----
struct Mat4 { float m[16]; };

Mat4 identity()
{
    Mat4 r = { { 1, 0, 0, 0,  0, 1, 0, 0,  0, 0, 1, 0,  0, 0, 0, 1 } };
    return r;
}
Mat4 operator*(const Mat4& a, const Mat4& b)
{
    Mat4 r;
    for (int c = 0; c < 4; c++)
        for (int i = 0; i < 4; i++)
            r.m[c * 4 + i] = a.m[i] * b.m[c * 4] + a.m[4 + i] * b.m[c * 4 + 1] + a.m[8 + i] * b.m[c * 4 + 2] + a.m[12 + i] * b.m[c * 4 + 3];
    return r;
}
Mat4 translate(Vec3 p) { Mat4 r = identity(); r.m[12] = p.x; r.m[13] = p.y; r.m[14] = p.z; return r; }
Mat4 scale(Vec3 s) { Mat4 r = identity(); r.m[0] = s.x; r.m[5] = s.y; r.m[10] = s.z; return r; }
Mat4 rotate(float degrees, Vec3 axis)
{
    Vec3 a = normalize(axis);
    float t = degrees * PI / 180.0f, c = cosf(t), s = sinf(t), k = 1.0f - c;
    Mat4 r = { { a.x * a.x * k + c, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, 0,
                 a.x * a.y * k - a.z * s, a.y * a.y * k + c, a.z * a.y * k + a.x * s, 0,
                 a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, a.z * a.z * k + c, 0,
                 0, 0, 0, 1 } };
    return r;
}
Mat4 perspective(float fovDegrees, float aspect, float zn, float zf)
{
    float f = 1.0f / tanf(fovDegrees * PI / 360.0f);
    Mat4 r = { { f / aspect, 0, 0, 0,  0, f, 0, 0,  0, 0, (zf + zn) / (zn - zf), -1,  0, 0, 2.0f * zf * zn / (zn - zf), 0 } };
    return r;
}
Mat4 ortho(float half, float zn, float zf)
{
    Mat4 r = { { 1.0f / half, 0, 0, 0,  0, 1.0f / half, 0, 0,  0, 0, -2.0f / (zf - zn), 0,  0, 0, -(zf + zn) / (zf - zn), 1 } };
    return r;
}
Mat4 lookAt(Vec3 eye, Vec3 target, Vec3 up)
{
    Vec3 f = normalize(target - eye), s = normalize(cross(f, up)), u = cross(s, f);
    Mat4 r = { { s.x, u.x, -f.x, 0,  s.y, u.y, -f.y, 0,  s.z, u.z, -f.z, 0,  -dot(s, eye), -dot(u, eye), dot(f, eye), 1 } };
    return r;
}
`;
P.prog = `
// ---- compile two shaders and link them. Returns 0 and prints the log if something is wrong ----
GLuint makeShader(GLenum type, const char* text)
{
    GLuint id = glCreateShader(type);
    glShaderSource(id, 1, &text, NULL);
    glCompileShader(id);

    GLint ok = 0;
    glGetShaderiv(id, GL_COMPILE_STATUS, &ok);
    if (!ok)
    {
        char log[1024];
        glGetShaderInfoLog(id, 1024, NULL, log);
        printf("shader: %s\\n", log);
    }
    return id;
}
GLuint makeProgram(const char* vertexText, const char* fragmentText)
{
    GLuint vs = makeShader(GL_VERTEX_SHADER, vertexText);
    GLuint fs = makeShader(GL_FRAGMENT_SHADER, fragmentText);
    GLuint program = glCreateProgram();
    glAttachShader(program, vs);
    glAttachShader(program, fs);
    glLinkProgram(program);
    glDeleteShader(vs);
    glDeleteShader(fs);

    GLint ok = 0;
    glGetProgramiv(program, GL_LINK_STATUS, &ok);
    return ok ? program : 0;
}
`;
P.cube = `
// ---- a unit cube: position and normal for each of the 36 corners ----
struct Vertex { Vec3 position; Vec3 normal; };

struct Mesh { GLuint vao; GLuint vbo; int count; };

Mesh makeMesh(const std::vector<Vertex>& v)
{
    Mesh mesh;
    mesh.count = (int)v.size();
    glGenVertexArrays(1, &mesh.vao);
    glBindVertexArray(mesh.vao);
    glGenBuffers(1, &mesh.vbo);
    glBindBuffer(GL_ARRAY_BUFFER, mesh.vbo);
    glBufferData(GL_ARRAY_BUFFER, v.size() * sizeof(Vertex), v.data(), GL_STATIC_DRAW);

    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vertex), (void*)0);      // position
    glEnableVertexAttribArray(0);
    glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(Vertex), (void*)12);     // normal, 12 bytes in
    glEnableVertexAttribArray(1);
    glBindVertexArray(0);
    return mesh;
}
Mesh makeCube()
{
    std::vector<Vertex> v;
    for (int face = 0; face < 6; face++)
    {
        float s = face % 2 ? -1.0f : 1.0f;                  // which side of the axis
        Vec3 n = { 0, 0, 0 }, a = { 0, 0, 0 };
        if (face / 2 == 0)      { n.x = s; a.y = 1; }
        else if (face / 2 == 1) { n.y = s; a.z = 1; }
        else                    { n.z = s; a.x = 1; }
        Vec3 b = cross(n, a);                               // n, a, b are at right angles

        Vec3 p0 = (n - a - b) * 0.5f, p1 = (n + a - b) * 0.5f, p2 = (n + a + b) * 0.5f, p3 = (n - a + b) * 0.5f;
        Vec3 order[6] = { p0, p1, p2, p0, p2, p3 };         // two triangles, counter-clockwise
        for (Vec3 p : order) v.push_back({ p, n });
    }
    return makeMesh(v);
}
`;
P.view = `
// ---- 2D drawing for the algorithm views: x from 0 to 16, y from 0 to 9 ----
void resize(int width, int height)
{
    if (height <= 0) height = 1;
    glViewport(0, 0, width, height);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(0.0, 16.0, 0.0, 9.0);
    glMatrixMode(GL_MODELVIEW);
}
void rect(float x, float y, float w, float h, float r, float g, float b)
{
    glColor3f(r, g, b);
    glBegin(GL_QUADS);
    glVertex2f(x, y); glVertex2f(x + w, y); glVertex2f(x + w, y + h); glVertex2f(x, y + h);
    glEnd();
}
void disc(float x, float y, float radius, float r, float g, float b)
{
    glColor3f(r, g, b);
    glBegin(GL_TRIANGLE_FAN);
    glVertex2f(x, y);
    for (int i = 0; i <= 24; i++)
        glVertex2f(x + radius * cosf(i * PI / 12.0f), y + radius * sinf(i * PI / 12.0f));
    glEnd();
}
void line(float x0, float y0, float x1, float y1, float r, float g, float b)
{
    glColor3f(r, g, b);
    glBegin(GL_LINES);
    glVertex2f(x0, y0); glVertex2f(x1, y1);
    glEnd();
}
// A number drawn like a calculator display, centred on (x, y)
void number(int n, float x, float y, float size)
{
    const int segments[10] = { 119, 36, 93, 109, 46, 107, 123, 37, 127, 111 };   // one bit per stroke
    const float s[7][4] = { {0,2,1,2}, {0,1,0,2}, {1,1,1,2}, {0,1,1,1}, {0,0,0,1}, {1,0,1,1}, {0,0,1,0} };
    char text[16];
    sprintf(text, "%d", n);
    int count = (int)strlen(text);
    x -= count * size * 0.8f - size * 0.3f;
    y -= size;
    glBegin(GL_LINES);
    for (int i = 0; i < count; i++)
        for (int k = 0; k < 7; k++)
            if (text[i] == '-' ? k == 3 : (segments[text[i] - '0'] >> k) & 1)
            {
                glVertex2f(x + (i * 1.6f + s[k][0]) * size, y + s[k][1] * size);
                glVertex2f(x + (i * 1.6f + s[k][2]) * size, y + s[k][3] * size);
            }
    glEnd();
}
float worldMouseX() { return mouseX() * 16.0f / winWidth(); }
float worldMouseY() { return 9.0f - mouseY() * 9.0f / winHeight(); }
`;
})(typeof window !== 'undefined' ? window : globalThis);
