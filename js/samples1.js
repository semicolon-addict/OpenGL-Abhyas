/* samples1.js - C programs for the IDE (foundations and world building) */
(function (G) {
const P = G.DSParts = {}, S = G.DSSamples = G.DSSamples || {};

P.head = `#include <windows.h>
#include <gl/GL.h>
#include <gl/GLU.h>
#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include "ds_study.h"   // getTime(), keyDown(), ImGui sliders

#define PI 3.14159265f
`;
P.resize = (fov = '45.0f', near = '0.1f', far = '300.0f') => `
void resize(int width, int height)
{
    if (height <= 0)
        height = 1;
    glViewport(0, 0, (GLsizei)width, (GLsizei)height);

    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(${fov}, (GLfloat)width / (GLfloat)height, ${near}, ${far});
    glMatrixMode(GL_MODELVIEW);
}
`;
P.box = `
// A brick of size w x h x d, centred on the origin, with one normal per face
void box(float w, float h, float d)
{
    float x = w / 2.0f, y = h / 2.0f, z = d / 2.0f;

    glBegin(GL_QUADS);
    glNormal3f(0.0f, 0.0f, 1.0f);   // front
    glVertex3f(-x, -y, z);  glVertex3f(x, -y, z);  glVertex3f(x, y, z);  glVertex3f(-x, y, z);
    glNormal3f(0.0f, 0.0f, -1.0f);  // back
    glVertex3f(x, -y, -z);  glVertex3f(-x, -y, -z);  glVertex3f(-x, y, -z);  glVertex3f(x, y, -z);
    glNormal3f(1.0f, 0.0f, 0.0f);   // right
    glVertex3f(x, -y, z);  glVertex3f(x, -y, -z);  glVertex3f(x, y, -z);  glVertex3f(x, y, z);
    glNormal3f(-1.0f, 0.0f, 0.0f);  // left
    glVertex3f(-x, -y, -z);  glVertex3f(-x, -y, z);  glVertex3f(-x, y, z);  glVertex3f(-x, y, -z);
    glNormal3f(0.0f, 1.0f, 0.0f);   // top
    glVertex3f(-x, y, z);  glVertex3f(x, y, z);  glVertex3f(x, y, -z);  glVertex3f(-x, y, -z);
    glNormal3f(0.0f, -1.0f, 0.0f);  // bottom
    glVertex3f(-x, -y, -z);  glVertex3f(x, -y, -z);  glVertex3f(x, -y, z);  glVertex3f(-x, -y, z);
    glEnd();
}

// Same brick, moved to (px, py, pz)
void boxAt(float px, float py, float pz, float w, float h, float d)
{
    glPushMatrix();
    glTranslatef(px, py, pz);
    box(w, h, d);
    glPopMatrix();
}
`;
P.paint = `
// Every model sets its colour through paint(), so one change can recolour the whole scene
void paint(float r, float g, float b)
{
    glColor3f(r, g, b);
}
`;
P.light = `
// One sun, colours taken from glColor
void setupLight(void)
{
    GLfloat ambient[] = { 0.35f, 0.38f, 0.42f, 1.0f };
    GLfloat diffuse[] = { 0.85f, 0.82f, 0.75f, 1.0f };

    glLightfv(GL_LIGHT0, GL_AMBIENT, ambient);
    glLightfv(GL_LIGHT0, GL_DIFFUSE, diffuse);
    glEnable(GL_LIGHT0);
    glEnable(GL_LIGHTING);
    glEnable(GL_NORMALIZE);
    glColorMaterial(GL_FRONT_AND_BACK, GL_AMBIENT_AND_DIFFUSE);
    glEnable(GL_COLOR_MATERIAL);
}
`;
P.thembu = `
// Thembu: a stepped brick dome with five two-part legs.
// phase drives the walk, lift is how high the feet rise (0 = standing still).
void drawThembu(float phase, float lift)
{
    // body: rings of bricks that shrink towards the top
    for (int ring = 0; ring < 4; ring++)
    {
        float radius = 1.35f * cosf(ring * 0.42f);
        int bricks = 14 - ring * 3;

        for (int i = 0; i < bricks; i++)
        {
            float shade = 0.85f + 0.15f * sinf(i * 2.4f + ring);
            paint(0.62f * shade, 0.36f * shade, 0.20f * shade);
            glPushMatrix();
            glRotatef(i * 360.0f / bricks + ring * 11.0f, 0.0f, 1.0f, 0.0f);
            boxAt(0.0f, 1.55f + ring * 0.36f, radius * 0.72f, 0.62f, 0.36f, radius * 0.62f);
            glPopMatrix();
        }
    }

    // legs: one function call per joint, and the matrix stack remembers the parent
    for (int leg = 0; leg < 5; leg++)
    {
        float swing = phase + leg * 2.0f * PI * 2.0f / 5.0f;
        float up = sinf(swing) > 0.0f ? sinf(swing) * lift : 0.0f;

        glPushMatrix();
        glRotatef(leg * 72.0f + 18.0f + cosf(swing) * lift * 14.0f, 0.0f, 1.0f, 0.0f);
        glTranslatef(0.0f, 1.6f, 1.15f);                 // hip
        glRotatef(-28.0f - up * 30.0f, 1.0f, 0.0f, 0.0f);
        paint(0.55f, 0.30f, 0.17f);
        boxAt(0.0f, 0.0f, 0.55f, 0.46f, 0.46f, 1.1f);    // upper leg

        glTranslatef(0.0f, 0.0f, 1.15f);                 // knee
        glRotatef(28.0f + up * 30.0f, 1.0f, 0.0f, 0.0f);
        paint(0.30f, 0.12f, 0.06f);
        boxAt(0.0f, 0.12f, 0.0f, 0.56f, 0.42f, 0.56f);   // knee cap
        paint(0.48f, 0.62f, 0.64f);
        boxAt(0.0f, -0.45f, 0.0f, 0.42f, 0.75f, 0.42f);  // shin
        paint(0.62f, 0.36f, 0.20f);
        boxAt(0.0f, -1.35f, 0.0f, 0.38f, 1.1f, 0.38f);   // foot
        glPopMatrix();
    }
}
`;
P.grace = `
GLUquadric* quadric = NULL;

// Grace: head, hair, sweater, arms and legs. swing is the walk angle in degrees.
void drawGrace(float swing)
{
    paint(0.10f, 0.10f, 0.14f);                          // legs
    for (int s = -1; s <= 1; s += 2)
    {
        glPushMatrix();
        glTranslatef(0.27f * s, 1.1f, 0.0f);
        glRotatef(swing * s, 1.0f, 0.0f, 0.0f);
        boxAt(0.0f, -0.55f, 0.0f, 0.48f, 1.1f, 0.48f);
        glPopMatrix();
    }

    paint(0.86f, 0.82f, 0.72f);                          // sweater
    boxAt(0.0f, 1.65f, 0.0f, 1.1f, 1.1f, 0.55f);
    for (int s = -1; s <= 1; s += 2)
    {
        glPushMatrix();
        glTranslatef(0.78f * s, 2.1f, 0.0f);
        glRotatef(-swing * s, 1.0f, 0.0f, 0.0f);
        glRotatef(8.0f * s, 0.0f, 0.0f, 1.0f);
        boxAt(0.0f, -0.48f, 0.0f, 0.44f, 1.0f, 0.46f);
        glPopMatrix();
    }

    if (quadric == NULL)
        quadric = gluNewQuadric();

    paint(0.93f, 0.80f, 0.62f);                          // head
    glPushMatrix();
    glTranslatef(0.0f, 2.2f, 0.0f);
    glRotatef(-90.0f, 1.0f, 0.0f, 0.0f);
    gluCylinder(quadric, 0.40f, 0.40f, 0.68f, 20, 1);
    glTranslatef(0.0f, 0.0f, 0.68f);
    gluDisk(quadric, 0.0f, 0.40f, 20, 1);
    glPopMatrix();

    paint(0.12f, 0.07f, 0.05f);                          // eyes and smile
    boxAt(-0.14f, 2.62f, 0.39f, 0.06f, 0.12f, 0.05f);
    boxAt(0.14f, 2.62f, 0.39f, 0.06f, 0.12f, 0.05f);
    boxAt(0.0f, 2.42f, 0.40f, 0.20f, 0.04f, 0.05f);

    paint(0.38f, 0.16f, 0.08f);                          // curls
    for (int i = 0; i < 12; i++)
    {
        float a = i * 2.0f * PI / 12.0f;
        float front = sinf(a) > 0.4f ? 0.14f : 0.0f;
        glPushMatrix();
        glTranslatef(cosf(a) * 0.36f, 2.86f + front, sinf(a) * 0.34f);
        gluSphere(quadric, 0.19f, 10, 8);
        glPopMatrix();
    }
    glPushMatrix();
    glTranslatef(0.0f, 3.02f, 0.0f);
    gluSphere(quadric, 0.30f, 12, 8);
    glPopMatrix();
}
`;
P.tree = `
void drawTree(void)
{
    paint(0.33f, 0.22f, 0.14f);
    boxAt(0.0f, 0.8f, 0.0f, 0.4f, 1.6f, 0.4f);
    paint(0.16f, 0.50f, 0.20f);
    boxAt(0.0f, 2.0f, 0.0f, 2.0f, 0.9f, 2.0f);
    paint(0.22f, 0.60f, 0.25f);
    boxAt(0.0f, 2.8f, 0.0f, 1.2f, 0.8f, 1.2f);
}
`;
const std = P.head;

S.first = { title: 'First brick', code: `${std}
// The four functions the window code calls. This is the whole shape of an FFP program.

int initialize(void)
{
    glClearColor(0.42f, 0.55f, 0.62f, 1.0f);   // monsoon sky
    glClearDepth(1.0f);
    glEnable(GL_DEPTH_TEST);
    glDepthFunc(GL_LEQUAL);
    glShadeModel(GL_SMOOTH);

    printf("initialize() ran once\\n");
    return 0;
}
${P.resize()}
float angle = 0.0f;

void render(void)
{
    // 1. wipe the back buffer
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    // 2. place the object
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    glTranslatef(0.0f, 0.0f, -5.0f);
    glRotatef(20.0f, 1.0f, 0.0f, 0.0f);
    glRotatef(angle, 0.0f, 1.0f, 0.0f);

    // 3. send vertices. The current colour sticks to every glVertex that follows it.
    glBegin(GL_QUADS);
    glColor3f(0.85f, 0.33f, 0.12f);             // front
    glVertex3f(-1.0f, -0.6f, 1.0f);
    glVertex3f( 1.0f, -0.6f, 1.0f);
    glVertex3f( 1.0f,  0.6f, 1.0f);
    glVertex3f(-1.0f,  0.6f, 1.0f);

    glColor3f(0.65f, 0.23f, 0.08f);             // right
    glVertex3f(1.0f, -0.6f,  1.0f);
    glVertex3f(1.0f, -0.6f, -1.0f);
    glVertex3f(1.0f,  0.6f, -1.0f);
    glVertex3f(1.0f,  0.6f,  1.0f);

    glColor3f(0.55f, 0.19f, 0.06f);             // left
    glVertex3f(-1.0f, -0.6f, -1.0f);
    glVertex3f(-1.0f, -0.6f,  1.0f);
    glVertex3f(-1.0f,  0.6f,  1.0f);
    glVertex3f(-1.0f,  0.6f, -1.0f);

    glColor3f(0.75f, 0.28f, 0.10f);             // back
    glVertex3f( 1.0f, -0.6f, -1.0f);
    glVertex3f(-1.0f, -0.6f, -1.0f);
    glVertex3f(-1.0f,  0.6f, -1.0f);
    glVertex3f( 1.0f,  0.6f, -1.0f);

    glColor3f(0.98f, 0.52f, 0.25f);             // top
    glVertex3f(-1.0f, 0.6f,  1.0f);
    glVertex3f( 1.0f, 0.6f,  1.0f);
    glVertex3f( 1.0f, 0.6f, -1.0f);
    glVertex3f(-1.0f, 0.6f, -1.0f);
    glEnd();
}

void update(void)
{
    // degrees per second x seconds, so the speed is the same on every PC
    angle = 45.0f * getTime();
}
` };

S.vectors = { title: 'Dot and cross product', code: `${std}
typedef struct Vec3 { float x, y, z; } Vec3;

Vec3 vec(float x, float y, float z) { Vec3 v; v.x = x; v.y = y; v.z = z; return v; }
Vec3 sub(Vec3 a, Vec3 b)            { return vec(a.x - b.x, a.y - b.y, a.z - b.z); }
float dot(Vec3 a, Vec3 b)           { return a.x * b.x + a.y * b.y + a.z * b.z; }
Vec3 cross(Vec3 a, Vec3 b)
{
    return vec(a.y * b.z - a.z * b.y,
               a.z * b.x - a.x * b.z,
               a.x * b.y - a.y * b.x);
}
Vec3 normalize(Vec3 v)
{
    float len = sqrtf(dot(v, v));
    if (len == 0.0f) return v;
    return vec(v.x / len, v.y / len, v.z / len);
}

int initialize(void)
{
    glClearColor(0.93f, 0.95f, 0.94f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    return 0;
}
${P.resize()}
void arrow(Vec3 from, Vec3 v, float r, float g, float b)
{
    glColor3f(r, g, b);
    glLineWidth(4.0f);
    glBegin(GL_LINES);
    glVertex3f(from.x, from.y, from.z);
    glVertex3f(from.x + v.x, from.y + v.y, from.z + v.z);
    glEnd();
    glPointSize(12.0f);
    glEnable(GL_POINT_SMOOTH);
    glBegin(GL_POINTS);
    glVertex3f(from.x + v.x, from.y + v.y, from.z + v.z);
    glEnd();
}

float tilt = 35.0f, sunAngle = 50.0f;

void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(-1.8, 3.4, 5.6,  0.0, 0.6, 0.0,  0.0, 1.0, 0.0);

    ImGui::SliderFloat("Tilt of the brick face", &tilt, -80.0f, 80.0f);
    ImGui::SliderFloat("Sun angle", &sunAngle, 0.0f, 180.0f);

    // three corners of the face
    float t = tilt * PI / 180.0f;
    Vec3 A = vec(-cosf(t) * 1.4f, -sinf(t) * 1.4f,  1.2f);
    Vec3 B = vec( cosf(t) * 1.4f,  sinf(t) * 1.4f,  1.2f);
    Vec3 C = vec( cosf(t) * 1.4f,  sinf(t) * 1.4f, -1.2f);
    Vec3 D = vec(-cosf(t) * 1.4f, -sinf(t) * 1.4f, -1.2f);

    // the normal comes from two edges
    Vec3 N = normalize(cross(sub(B, A), sub(D, A)));

    // the brightness comes from the dot product
    float s = sunAngle * PI / 180.0f;
    Vec3 L = vec(cosf(s), sinf(s), 0.0f);
    float brightness = dot(N, L);
    if (brightness < 0.0f) brightness = 0.0f;

    glColor3f(0.15f + 0.1f * brightness, 0.25f + 0.65f * brightness, 0.15f + 0.1f * brightness);
    glBegin(GL_QUADS);
    glVertex3f(A.x, A.y, A.z);  glVertex3f(B.x, B.y, B.z);
    glVertex3f(C.x, C.y, C.z);  glVertex3f(D.x, D.y, D.z);
    glEnd();

    Vec3 O = vec(0.0f, 0.02f, 0.0f);
    arrow(O, vec(N.x * 1.6f, N.y * 1.6f, N.z * 1.6f), 0.10f, 0.35f, 0.75f);   // blue: normal
    arrow(O, vec(L.x * 2.0f, L.y * 2.0f, L.z * 2.0f), 0.88f, 0.48f, 0.05f);   // orange: to the sun

    ImGui::Text("N = (%.2f, %.2f, %.2f)", N.x, N.y, N.z);
    ImGui::Text("N . L = %.2f", dot(N, L));
}

void update(void) { }
` };

S.transforms = { title: 'Order of transformations', code: `${std}${P.box}
bool rotateFirst = false;
float spin = 40.0f, distance_ = 3.0f;

int initialize(void)
{
    glClearColor(0.93f, 0.95f, 0.94f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    return 0;
}
${P.resize()}
void grid(void)
{
    glColor3f(0.78f, 0.82f, 0.81f);
    glLineWidth(1.0f);
    glBegin(GL_LINES);
    for (int i = -6; i <= 6; i++)
    {
        glVertex3f((float)i, 0.0f, -6.0f);  glVertex3f((float)i, 0.0f, 6.0f);
        glVertex3f(-6.0f, 0.0f, (float)i);  glVertex3f(6.0f, 0.0f, (float)i);
    }
    glEnd();
}

// the local axes show where the matrix has taken us
void axes(void)
{
    glLineWidth(4.0f);
    glBegin(GL_LINES);
    glColor3f(0.85f, 0.2f, 0.1f);  glVertex3f(0, 0, 0);  glVertex3f(1.4f, 0, 0);
    glColor3f(0.1f, 0.6f, 0.2f);   glVertex3f(0, 0, 0);  glVertex3f(0, 1.4f, 0);
    glColor3f(0.1f, 0.3f, 0.8f);   glVertex3f(0, 0, 0);  glVertex3f(0, 0, 1.4f);
    glEnd();
}

void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(5.0, 6.5, 8.5,  0.0, 0.0, 0.0,  0.0, 1.0, 0.0);

    ImGui::Checkbox("Rotate first, then translate", &rotateFirst);
    ImGui::SliderFloat("Angle", &spin, 0.0f, 360.0f);
    ImGui::SliderFloat("Distance", &distance_, 0.0f, 5.0f);

    grid();
    axes();

    glPushMatrix();
    if (rotateFirst)
    {
        // the axes turn first, so "3 units along x" now points somewhere new: an orbit
        glRotatef(spin, 0.0f, 1.0f, 0.0f);
        glTranslatef(distance_, 0.0f, 0.0f);
    }
    else
    {
        // move first, then turn in place: a spin
        glTranslatef(distance_, 0.0f, 0.0f);
        glRotatef(spin, 0.0f, 1.0f, 0.0f);
    }
    axes();
    glColor3f(0.85f, 0.38f, 0.16f);
    box(1.0f, 0.6f, 0.6f);

    // read the matrix back: the last column is the position
    GLfloat m[16];
    glGetFloatv(GL_MODELVIEW_MATRIX, m);
    glPopMatrix();

    ImGui::Text("m[12..14] = %.2f  %.2f  %.2f", m[12], m[13], m[14]);
}

void update(void) { }
` };

S.thembu = { title: 'Thembu on the matrix stack', code: `${std}${P.box}${P.paint}${P.light}${P.thembu}
float walkSpeed = 4.0f, stepLift = 1.0f, turn = 30.0f;

int initialize(void)
{
    glClearColor(0.55f, 0.66f, 0.70f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    setupLight();
    return 0;
}
${P.resize()}
void render(void)
{
    GLfloat sun[] = { 0.5f, 1.0f, 0.6f, 0.0f };

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 4.2, 10.0,  0.0, 1.2, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);      // after the camera, so it stays in the world

    ImGui::SliderFloat("Walk speed", &walkSpeed, 0.0f, 12.0f);
    ImGui::SliderFloat("Step lift", &stepLift, 0.0f, 1.5f);
    ImGui::SliderFloat("Turn", &turn, 0.0f, 360.0f);

    paint(0.27f, 0.58f, 0.28f);
    boxAt(0.0f, -0.6f, 0.0f, 14.0f, 0.5f, 14.0f);

    glPushMatrix();
    glTranslatef(0.0f, 0.03f * sinf(getTime() * walkSpeed * 2.0f), 0.0f);
    glRotatef(turn, 0.0f, 1.0f, 0.0f);
    drawThembu(getTime() * walkSpeed, stepLift);
    glPopMatrix();
}

void update(void) { }
` };

S.camera = { title: 'Camera and lens', code: `${std}${P.box}${P.paint}${P.light}${P.tree}
int winW = 800, winH = 600;
float fov = 45.0f, orbit = 30.0f, height = 5.0f, dist = 16.0f, roll = 0.0f;

int initialize(void)
{
    glClearColor(0.60f, 0.72f, 0.76f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    setupLight();
    return 0;
}

void resize(int width, int height)
{
    winW = width;
    winH = height > 0 ? height : 1;
    glViewport(0, 0, winW, winH);
}

// gluPerspective written by hand, so you can see there is no magic in it
void myPerspective(float fovy, float aspect, float n, float f)
{
    float c = 1.0f / tanf(fovy * PI / 360.0f);
    GLfloat m[16] = {
        c / aspect, 0.0f, 0.0f, 0.0f,                       // column 0
        0.0f, c, 0.0f, 0.0f,                                // column 1
        0.0f, 0.0f, (f + n) / (n - f), -1.0f,               // column 2
        0.0f, 0.0f, 2.0f * f * n / (n - f), 0.0f            // column 3
    };
    glMultMatrixf(m);
}

void render(void)
{
    GLfloat sun[] = { 0.5f, 1.0f, 0.4f, 0.0f };
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    ImGui::SliderFloat("Field of view", &fov, 15.0f, 110.0f);
    ImGui::SliderFloat("Orbit", &orbit, 0.0f, 360.0f);
    ImGui::SliderFloat("Height", &height, 0.5f, 20.0f);
    ImGui::SliderFloat("Distance", &dist, 4.0f, 40.0f);
    ImGui::SliderFloat("Roll", &roll, -45.0f, 45.0f);

    // the lens
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    myPerspective(fov, (float)winW / (float)winH, 0.1f, 200.0f);

    // the tripod
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    float a = orbit * PI / 180.0f, r = roll * PI / 180.0f;
    gluLookAt(sinf(a) * dist, height, cosf(a) * dist,       // eye
              0.0f, 1.5f, 0.0f,                             // looking at
              sinf(r), cosf(r), 0.0f);                      // up
    glLightfv(GL_LIGHT0, GL_POSITION, sun);

    paint(0.30f, 0.62f, 0.30f);
    boxAt(0.0f, -0.25f, 0.0f, 30.0f, 0.5f, 30.0f);

    // the house from 4:07
    paint(0.92f, 0.90f, 0.84f);   boxAt(0.0f, 1.4f, 0.0f, 5.0f, 2.8f, 3.2f);
    paint(0.72f, 0.14f, 0.14f);   boxAt(0.0f, 3.0f, 0.0f, 6.2f, 0.4f, 4.4f);
                                  boxAt(0.0f, 3.4f, 0.0f, 5.4f, 0.4f, 3.0f);
                                  boxAt(0.0f, 3.8f, 0.0f, 4.6f, 0.4f, 1.6f);
    paint(0.40f, 0.20f, 0.12f);   boxAt(0.0f, 1.0f, 1.62f, 0.9f, 2.0f, 0.1f);
    paint(0.20f, 0.45f, 0.70f);   boxAt(-1.6f, 1.6f, 1.62f, 0.8f, 0.8f, 0.1f);
                                  boxAt(1.6f, 1.6f, 1.62f, 0.8f, 0.8f, 0.1f);
    for (int i = 0; i < 8; i++)
    {
        glPushMatrix();
        glTranslatef(-11.0f + (i % 4) * 7.0f, 0.0f, i < 4 ? -7.0f : 8.0f);
        drawTree();
        glPopMatrix();
    }
}

void update(void) { }
` };

S.depth = { title: 'Z-fighting on a road', code: `${std}${P.box}
int winW = 800, winH = 600;
float nearPlane = 0.01f, gap = 0.02f;
bool useOffset = false, depthOn = true;

int initialize(void)
{
    glClearColor(0.60f, 0.72f, 0.76f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    glDepthFunc(GL_LEQUAL);
    return 0;
}

void resize(int width, int height)
{
    winW = width;  winH = height > 0 ? height : 1;
    glViewport(0, 0, winW, winH);
}

void render(void)
{
    ImGui::SliderFloat("zNear", &nearPlane, 0.0005f, 1.0f);
    ImGui::SliderFloat("Gap under the stripes", &gap, 0.0f, 0.2f);
    ImGui::Checkbox("glPolygonOffset", &useOffset);
    ImGui::Checkbox("GL_DEPTH_TEST", &depthOn);

    if (depthOn) glEnable(GL_DEPTH_TEST); else glDisable(GL_DEPTH_TEST);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(45.0f, (float)winW / winH, nearPlane, 4000.0f);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    gluLookAt(sinf(getTime() * 0.4f) * 8.0f, 14.0f, 10.0f,  0.0, 0.0, -60.0,  0.0, 1.0, 0.0);

    // paddy-coloured ground
    glColor3f(0.36f, 0.66f, 0.28f);
    glBegin(GL_QUADS);
    glVertex3f(-120, 0, 40);  glVertex3f(120, 0, 40);  glVertex3f(120, 0, -400);  glVertex3f(-120, 0, -400);
    glEnd();

    // bunds (field borders) lying almost on the ground
    if (useOffset) { glEnable(GL_POLYGON_OFFSET_FILL); glPolygonOffset(-1.0f, -1.0f); }
    glColor3f(0.42f, 0.27f, 0.16f);
    glBegin(GL_QUADS);
    for (int i = 0; i < 20; i++)
    {
        float z = 20.0f - i * 20.0f;
        glVertex3f(-120, gap, z);  glVertex3f(120, gap, z);  glVertex3f(120, gap, z - 4);  glVertex3f(-120, gap, z - 4);
    }
    glEnd();
    glDisable(GL_POLYGON_OFFSET_FILL);

    glColor3f(0.75f, 0.28f, 0.12f);
    for (int i = 0; i < 5; i++)
    {
        glPushMatrix();
        glTranslatef(-12.0f + i * 6.0f, 1.5f, -20.0f - i * 14.0f);
        box(3.0f, 3.0f, 3.0f);
        glPopMatrix();
    }
}

void update(void) { }
` };

S.planet = { title: 'Brick planet in a display list', code: `${std}${P.box}${P.paint}${P.light}
#define R 13
GLuint planetList = 0;
int drawnFaces = 0, allFaces = 0;

int solid(int x, int y, int z) { return x * x + y * y + z * z <= R * R; }

// cheap layered waves make continents
float land(float x, float y, float z)
{
    return sinf(x * 0.34f + 1.0f) * cosf(z * 0.30f) + 0.7f * sinf(y * 0.42f + x * 0.2f) + 0.4f * cosf(z * 0.7f + y * 0.5f);
}

void face(int x, int y, int z, int nx, int ny, int nz)
{
    // u and v are the two directions that lie in the face
    float ux = ny != 0 ? 0.5f : (nz != 0 ? 0.5f : 0.0f), uz = nx != 0 ? 0.5f : 0.0f;
    float vy = ny != 0 ? 0.0f : 0.5f, vz = ny != 0 ? 0.5f : 0.0f;
    float cx = x + nx * 0.5f, cy = y + ny * 0.5f, cz = z + nz * 0.5f;

    glNormal3f((float)nx, (float)ny, (float)nz);
    glVertex3f(cx - ux, cy - vy, cz - uz - vz);
    glVertex3f(cx + ux, cy - vy, cz + uz - vz);
    glVertex3f(cx + ux, cy + vy, cz + uz + vz);
    glVertex3f(cx - ux, cy + vy, cz - uz + vz);
}

void buildPlanet(void)
{
    planetList = glGenLists(1);
    glNewList(planetList, GL_COMPILE);
    glBegin(GL_QUADS);
    for (int x = -R; x <= R; x++)
    for (int y = -R; y <= R; y++)
    for (int z = -R; z <= R; z++)
    {
        if (!solid(x, y, z)) continue;
        allFaces += 6;

        float h = land((float)x, (float)y, (float)z);
        if (abs(y) > R - 2)      paint(0.90f, 0.94f, 0.97f);   // ice caps
        else if (h > 0.85f)      paint(0.45f, 0.34f, 0.18f);   // mountains
        else if (h > 0.25f)      paint(0.16f, 0.52f, 0.18f);   // land
        else                     paint(0.06f, 0.22f, 0.72f);   // sea

        // only faces that touch empty space can ever be seen
        if (!solid(x + 1, y, z)) { face(x, y, z,  1, 0, 0); drawnFaces++; }
        if (!solid(x - 1, y, z)) { face(x, y, z, -1, 0, 0); drawnFaces++; }
        if (!solid(x, y + 1, z)) { face(x, y, z, 0,  1, 0); drawnFaces++; }
        if (!solid(x, y - 1, z)) { face(x, y, z, 0, -1, 0); drawnFaces++; }
        if (!solid(x, y, z + 1)) { face(x, y, z, 0, 0,  1); drawnFaces++; }
        if (!solid(x, y, z - 1)) { face(x, y, z, 0, 0, -1); drawnFaces++; }
    }
    glEnd();
    glEndList();
    printf("faces kept: %d of %d (%.1f%%)\\n", drawnFaces, allFaces, 100.0f * drawnFaces / allFaces);
}

float stars[300][3];

int initialize(void)
{
    glClearColor(0.0f, 0.0f, 0.0f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    setupLight();

    srand(7);
    for (int i = 0; i < 300; i++)
    {
        stars[i][0] = (rand() % 2000 - 1000) / 10.0f;
        stars[i][1] = (rand() % 2000 - 1000) / 16.0f;
        stars[i][2] = -80.0f;
    }
    buildPlanet();
    return 0;
}
${P.resize()}
void render(void)
{
    GLfloat sun[] = { 1.0f, 0.5f, 0.8f, 0.0f };
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();

    glDisable(GL_LIGHTING);
    glColor3f(1.0f, 1.0f, 1.0f);
    glPointSize(2.0f);
    glBegin(GL_POINTS);
    for (int i = 0; i < 300; i++) glVertex3fv(stars[i]);
    glEnd();
    glEnable(GL_LIGHTING);

    glTranslatef(0.0f, 0.0f, -48.0f);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);
    glRotatef(18.0f, 1.0f, 0.0f, 0.0f);
    glRotatef(getTime() * 18.0f, 0.0f, 1.0f, 0.0f);
    glCallList(planetList);                      // thousands of vertices, one call
}

void update(void) { }
` };

P.noise = `
// ---- value noise: random heights on a lattice, blended smoothly ----
float lattice(int x, int z)
{
    unsigned int n = (unsigned int)(x * 374761393 + z * 668265263);
    n = (n ^ (n >> 13)) * 1274126177u;
    n = n ^ (n >> 16);
    return (n & 0xffff) / 65535.0f;              // 0..1, always the same for the same x, z
}
float lerp(float a, float b, float t) { return a + (b - a) * t; }
float fade(float t)                   { return t * t * (3.0f - 2.0f * t); }

float noise(float x, float z)
{
    int xi = (int)floorf(x), zi = (int)floorf(z);
    float u = fade(x - xi), v = fade(z - zi);
    float a = lerp(lattice(xi, zi),     lattice(xi + 1, zi),     u);
    float b = lerp(lattice(xi, zi + 1), lattice(xi + 1, zi + 1), u);
    return lerp(a, b, v);
}

// fBm: add finer and fainter copies
float fbm(float x, float z, int octaves, float gain)
{
    float sum = 0.0f, amp = 1.0f, total = 0.0f;
    for (int o = 0; o < octaves; o++)
    {
        sum += noise(x, z) * amp;
        total += amp;
        x *= 2.0f;  z *= 2.0f;
        amp *= gain;
    }
    return sum / total;                          // back to 0..1
}
`;

S.terrain = { title: 'Terrain: noise, smoothing, steps', code: `${std}${P.noise}
#define N 72
float base[N][N], hgt[N][N];

int octaves = 5, passes = 0;
float gain = 0.5f, scale = 0.07f, amplitude = 14.0f, brick = 1.0f;
bool useImage = false;
unsigned char* image = NULL;
int imgW = 0, imgH = 0, imgN = 0;

void build(void)
{
    for (int i = 0; i < N; i++)
        for (int j = 0; j < N; j++)
        {
            if (useImage && image != NULL)
            {
                // same lookup as loadHeightMapImage() in the heightMap project
                int px = (int)((float)i / (N - 1) * (imgW - 1));
                int py = (int)((float)j / (N - 1) * (imgH - 1));
                base[i][j] = image[py * imgW + px] / 255.0f;
            }
            else
                base[i][j] = fbm(i * scale, j * scale, octaves, gain);
        }

    // 3x3 box blur, repeated
    for (int p = 0; p < passes; p++)
    {
        for (int i = 1; i < N - 1; i++)
            for (int j = 1; j < N - 1; j++)
            {
                float sum = 0.0f;
                for (int di = -1; di <= 1; di++)
                    for (int dj = -1; dj <= 1; dj++)
                        sum += base[i + di][j + dj];
                hgt[i][j] = sum / 9.0f;
            }
        for (int i = 1; i < N - 1; i++)
            for (int j = 1; j < N - 1; j++)
                base[i][j] = hgt[i][j];
    }

    // scale, then snap to whole bricks
    for (int i = 0; i < N; i++)
        for (int j = 0; j < N; j++)
        {
            float h = base[i][j] * amplitude;
            hgt[i][j] = brick > 0.05f ? floorf(h / brick) * brick : h;
        }
}

int initialize(void)
{
    glClearColor(0.66f, 0.76f, 0.79f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    image = stbi_load("heightmap.png", &imgW, &imgH, &imgN, 1);
    build();
    return 0;
}
${P.resize()}
void shade(float h, float k)
{
    float t = h / amplitude;
    glColor3f((0.20f + 0.45f * t) * k, (0.48f - 0.02f * t) * k, (0.20f + 0.16f * t) * k);
}

void render(void)
{
    bool changed = false;
    if (ImGui::SliderInt("Octaves", &octaves, 1, 7)) changed = true;
    if (ImGui::SliderFloat("Gain", &gain, 0.1f, 0.9f)) changed = true;
    if (ImGui::SliderFloat("Scale", &scale, 0.01f, 0.25f)) changed = true;
    if (ImGui::SliderFloat("Amplitude", &amplitude, 1.0f, 30.0f)) changed = true;
    if (ImGui::SliderInt("Smoothing passes", &passes, 0, 8)) changed = true;
    if (ImGui::SliderFloat("Brick height (0 = smooth)", &brick, 0.0f, 3.0f)) changed = true;
    if (ImGui::Checkbox("Use heightmap.png", &useImage)) changed = true;
    if (changed) build();

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 34.0, 62.0,  0.0, 2.0, 0.0,  0.0, 1.0, 0.0);
    glRotatef(getTime() * 8.0f, 0.0f, 1.0f, 0.0f);
    glTranslatef(-N / 2.0f, 0.0f, -N / 2.0f);

    glBegin(GL_QUADS);
    for (int i = 0; i < N - 1; i++)
        for (int j = 0; j < N - 1; j++)
        {
            float h = hgt[i][j], hr = hgt[i + 1][j], hf = hgt[i][j + 1];
            if (brick > 0.05f)
            {
                // voxel look: flat top, plus a wall where the neighbour is at another height
                shade(h, 1.0f);
                glVertex3f(i, h, j);  glVertex3f(i, h, j + 1);  glVertex3f(i + 1, h, j + 1);  glVertex3f(i + 1, h, j);
                if (hr != h) { shade(h, 0.72f); glVertex3f(i + 1, h, j);  glVertex3f(i + 1, h, j + 1);  glVertex3f(i + 1, hr, j + 1);  glVertex3f(i + 1, hr, j); }
                if (hf != h) { shade(h, 0.58f); glVertex3f(i, h, j + 1);  glVertex3f(i + 1, h, j + 1);  glVertex3f(i + 1, hf, j + 1);  glVertex3f(i, hf, j + 1); }
            }
            else
            {
                float slope = 1.0f + (hr - h) * 0.18f + (hf - h) * 0.10f;   // fake side light
                shade(h, slope);               glVertex3f(i, h, j);
                shade(hf, slope);              glVertex3f(i, hf, j + 1);
                shade(hgt[i + 1][j + 1], slope); glVertex3f(i + 1, hgt[i + 1][j + 1], j + 1);
                shade(hr, slope);              glVertex3f(i + 1, hr, j);
            }
        }
    glEnd();
}

void update(void) { }
` };

S.monsoon = { title: 'Sahyadri turns green', code: `${std}${P.noise}
#define W 96
#define D 26
float hill[W][D];

typedef struct Color { float r, g, b; } Color;

float clamp01(float t) { return t < 0.0f ? 0.0f : (t > 1.0f ? 1.0f : t); }

// 0 before a, 1 after b, smooth in between
float smoothstep(float a, float b, float x)
{
    float t = clamp01((x - a) / (b - a));
    return t * t * (3.0f - 2.0f * t);
}
Color mix(Color a, Color b, float t)
{
    Color c;
    c.r = a.r + (b.r - a.r) * t;
    c.g = a.g + (b.g - a.g) * t;
    c.b = a.b + (b.b - a.b) * t;
    return c;
}

float front = 0.0f, softness = 18.0f;
bool playing = true;

int initialize(void)
{
    glClearColor(0.55f, 0.75f, 0.80f, 1.0f);
    glEnable(GL_DEPTH_TEST);

    for (int i = 0; i < W; i++)
        for (int j = 0; j < D; j++)
        {
            // three peaks, plus noise, then snap to bricks
            float x = (float)i;
            float peaks = 17.0f * expf(-powf((x - 24) / 9.0f, 2)) + 22.0f * expf(-powf((x - 50) / 10.0f, 2)) + 18.0f * expf(-powf((x - 75) / 9.0f, 2));
            float back = 1.0f - (float)j / D;
            hill[i][j] = floorf((peaks + 9.0f) * powf(back, 0.45f) + fbm(i * 0.18f, j * 0.18f, 4, 0.5f) * 6.0f);
        }
    return 0;
}
${P.resize()}
void render(void)
{
    Color dryLow  = { 0.60f, 0.50f, 0.36f }, dryHigh = { 0.47f, 0.40f, 0.30f };
    Color wetLow  = { 0.24f, 0.62f, 0.28f }, wetHigh = { 0.10f, 0.45f, 0.28f };

    ImGui::Checkbox("Play", &playing);
    ImGui::SliderFloat("Rain front", &front, -20.0f, 130.0f);
    ImGui::SliderFloat("Softness", &softness, 0.5f, 60.0f);
    if (playing) front = -20.0f + fmodf(getTime() * 22.0f, 170.0f);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(48.0, 20.0, 92.0,  48.0, 13.0, 0.0,  0.0, 1.0, 0.0);

    // sea
    glColor3f(0.20f, 0.64f, 0.82f);
    glBegin(GL_QUADS);
    glVertex3f(-200, -1, 100);  glVertex3f(300, -1, 100);  glVertex3f(300, -1, D + 8);  glVertex3f(-200, -1, D + 8);
    glColor3f(0.85f, 0.76f, 0.55f);                                  // beach
    glVertex3f(-200, -0.9f, D + 8);  glVertex3f(300, -0.9f, D + 8);  glVertex3f(300, 0, D - 2);  glVertex3f(-200, 0, D - 2);
    glEnd();

    glBegin(GL_QUADS);
    for (int i = 0; i < W - 1; i++)
        for (int j = 0; j < D - 1; j++)
        {
            float h = hill[i][j];
            float t = clamp01(h / 34.0f);

            // each column turns green when the front passes it, peaks a little earlier
            float wet = smoothstep(0.0f, softness, front - i + h * 0.5f);
            Color c = mix(mix(dryLow, dryHigh, t), mix(wetLow, wetHigh, t), wet);
            float k = 0.9f + 0.1f * lattice(i, j);                   // brick to brick variation

            glColor3f(c.r * k, c.g * k, c.b * k);
            glVertex3f(i, h, j);  glVertex3f(i, h, j + 1);  glVertex3f(i + 1, h, j + 1);  glVertex3f(i + 1, h, j);
            float hf = hill[i][j + 1], hr = hill[i + 1][j];
            glColor3f(c.r * k * 0.80f, c.g * k * 0.80f, c.b * k * 0.80f);
            glVertex3f(i, h, j + 1);  glVertex3f(i + 1, h, j + 1);  glVertex3f(i + 1, hf, j + 1);  glVertex3f(i, hf, j + 1);
            glColor3f(c.r * k * 0.66f, c.g * k * 0.66f, c.b * k * 0.66f);
            glVertex3f(i + 1, h, j);  glVertex3f(i + 1, h, j + 1);  glVertex3f(i + 1, hr, j + 1);  glVertex3f(i + 1, hr, j);
        }
    glEnd();
}

void update(void) { }
` };

S.lighting = { title: 'Light, material, normals', code: `${std}${P.box}
GLUquadric* quad = NULL;
float sunAngle = 45.0f, ambient = 0.25f, diffuse = 0.8f, specular = 0.6f, shininess = 40.0f;
bool smoothShading = true, normalize_ = true;
int slices = 18;

int initialize(void)
{
    glClearColor(0.20f, 0.27f, 0.31f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_LIGHTING);
    glEnable(GL_LIGHT0);
    quad = gluNewQuadric();
    return 0;
}
${P.resize()}
void material(float r, float g, float b, float spec, float shine)
{
    GLfloat base[]  = { r, g, b, 1.0f };
    GLfloat gloss[] = { spec, spec, spec, 1.0f };
    glMaterialfv(GL_FRONT, GL_AMBIENT_AND_DIFFUSE, base);
    glMaterialfv(GL_FRONT, GL_SPECULAR, gloss);
    glMaterialf(GL_FRONT, GL_SHININESS, shine);
}

void render(void)
{
    ImGui::SliderFloat("Sun angle", &sunAngle, 0.0f, 180.0f);
    ImGui::SliderFloat("Ambient", &ambient, 0.0f, 1.0f);
    ImGui::SliderFloat("Diffuse", &diffuse, 0.0f, 1.0f);
    ImGui::SliderFloat("Specular", &specular, 0.0f, 1.0f);
    ImGui::SliderFloat("Shininess", &shininess, 1.0f, 128.0f);
    ImGui::SliderInt("Sphere slices", &slices, 4, 60);
    ImGui::Checkbox("GL_SMOOTH", &smoothShading);
    ImGui::Checkbox("GL_NORMALIZE", &normalize_);

    glShadeModel(smoothShading ? GL_SMOOTH : GL_FLAT);
    if (normalize_) glEnable(GL_NORMALIZE); else glDisable(GL_NORMALIZE);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 2.2, 8.5,  0.0, 0.4, 0.0,  0.0, 1.0, 0.0);

    float a = sunAngle * PI / 180.0f;
    GLfloat pos[]  = { cosf(a), sinf(a), 0.6f, 0.0f };     // w = 0: a direction, like the sun
    GLfloat amb[]  = { ambient, ambient, ambient, 1.0f };
    GLfloat dif[]  = { diffuse, diffuse * 0.96f, diffuse * 0.88f, 1.0f };
    GLfloat spc[]  = { specular, specular, specular, 1.0f };
    GLfloat none[] = { 0.0f, 0.0f, 0.0f, 1.0f };
    glLightfv(GL_LIGHT0, GL_POSITION, pos);
    glLightfv(GL_LIGHT0, GL_AMBIENT, amb);
    glLightfv(GL_LIGHT0, GL_DIFFUSE, dif);
    glLightfv(GL_LIGHT0, GL_SPECULAR, spc);
    glLightModelfv(GL_LIGHT_MODEL_AMBIENT, none);

    // Thembu's shell: hard and shiny
    material(0.62f, 0.34f, 0.18f, 1.0f, shininess);
    glPushMatrix();
    glTranslatef(-2.3f, 0.6f, 0.0f);
    glRotatef(getTime() * 20.0f, 0.0f, 1.0f, 0.0f);
    gluSphere(quad, 1.3f, slices, slices / 2 + 1);
    glPopMatrix();

    // a painted brick: no highlight. glScalef also scales the normals, so try GL_NORMALIZE off
    material(0.22f, 0.60f, 0.26f, 0.05f, 4.0f);
    glPushMatrix();
    glTranslatef(2.0f, 0.4f, 0.0f);
    glRotatef(getTime() * 20.0f, 0.0f, 1.0f, 0.0f);
    glScalef(2.2f, 2.2f, 2.2f);
    box(1.0f, 0.7f, 1.0f);
    glPopMatrix();

    material(0.45f, 0.42f, 0.38f, 0.0f, 1.0f);
    glPushMatrix();
    glTranslatef(0.0f, -1.2f, 0.0f);
    box(14.0f, 0.4f, 8.0f);
    glPopMatrix();
}

void update(void) { }
` };

P.stud = `
GLuint studTex = 0;

// Draws the Roblox stud into a 64x64 image: a rounded square ring, lit from the top left
void makeStudTexture(void)
{
    static unsigned char img[64][64][3];
    for (int y = 0; y < 64; y++)
        for (int x = 0; x < 64; x++)
        {
            float dx = fabsf(x - 31.5f), dy = fabsf(y - 31.5f);
            float ex = dx - 12.0f > 0.0f ? dx - 12.0f : 0.0f;
            float ey = dy - 12.0f > 0.0f ? dy - 12.0f : 0.0f;
            float d = sqrtf(ex * ex + ey * ey);           // distance from a 24x24 square
            int v = 225;
            if (d > 3.0f && d < 7.0f)
                v = (x - 31.5f) + (31.5f - y) > 0.0f ? 160 : 255;   // dark edge, bright edge
            if (x == 0 || y == 0) v = 190;                // seam between bricks
            img[y][x][0] = img[y][x][1] = img[y][x][2] = (unsigned char)v;
        }

    glGenTextures(1, &studTex);
    glBindTexture(GL_TEXTURE_2D, studTex);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
    gluBuild2DMipmaps(GL_TEXTURE_2D, GL_RGB, 64, 64, GL_RGB, GL_UNSIGNED_BYTE, img);
}
`;

S.texture = { title: 'Stud texture and mipmaps', code: `${std}${P.stud}
bool mipmaps = true, modulate = true, nearest = false;
float tiles = 40.0f;

int initialize(void)
{
    glClearColor(0.60f, 0.74f, 0.80f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    makeStudTexture();
    return 0;
}
${P.resize()}
void render(void)
{
    ImGui::Checkbox("Mipmaps", &mipmaps);
    ImGui::Checkbox("GL_NEAREST magnification", &nearest);
    ImGui::Checkbox("GL_MODULATE (off = GL_REPLACE)", &modulate);
    ImGui::SliderFloat("Tiles across the field", &tiles, 1.0f, 120.0f);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 3.0, 8.0,  0.0, 0.0, -6.0,  0.0, 1.0, 0.0);
    glTranslatef(0.0f, 0.0f, fmodf(getTime() * 1.5f, 100.0f / tiles));

    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, studTex);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, mipmaps ? GL_LINEAR_MIPMAP_LINEAR : GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, nearest ? GL_NEAREST : GL_LINEAR);
    glTexEnvi(GL_TEXTURE_ENV, GL_TEXTURE_ENV_MODE, modulate ? GL_MODULATE : GL_REPLACE);

    // one grey texture, many brick colours: glColor x texel
    float t = tiles / 4.0f;
    float green[4][3] = { { 0.25f, 0.70f, 0.28f }, { 0.75f, 0.80f, 0.25f }, { 0.45f, 0.30f, 0.18f }, { 0.18f, 0.55f, 0.30f } };
    glBegin(GL_QUADS);
    for (int i = 0; i < 4; i++)
    {
        float x0 = -50.0f + i * 25.0f, x1 = x0 + 25.0f;
        glColor3fv(green[i]);
        glTexCoord2f(0.0f, 0.0f);  glVertex3f(x0, 0.0f, 10.0f);
        glTexCoord2f(t, 0.0f);     glVertex3f(x1, 0.0f, 10.0f);
        glTexCoord2f(t, t * 4);    glVertex3f(x1, 0.0f, -90.0f);
        glTexCoord2f(0.0f, t * 4); glVertex3f(x0, 0.0f, -90.0f);
    }
    glEnd();
    glDisable(GL_TEXTURE_2D);
}

void update(void) { }
` };

S.sky = { title: 'Sky dome, sunset and clouds', code: `${std}${P.box}
typedef struct Color { float r, g, b; } Color;
Color mix(Color a, Color b, float t)
{
    Color c;
    c.r = a.r + (b.r - a.r) * t;  c.g = a.g + (b.g - a.g) * t;  c.b = a.b + (b.b - a.b) * t;
    return c;
}

float evening = 0.0f;        // 0 = monsoon day, 1 = Erid sunset
bool play = true;

int initialize(void)
{
    glEnable(GL_DEPTH_TEST);
    return 0;
}
${P.resize()}
void skyDome(float t)
{
    Color dayTop = { 0.25f, 0.52f, 0.72f }, dayLow = { 0.75f, 0.85f, 0.87f };
    Color eveTop = { 0.10f, 0.38f, 0.48f }, eveMid = { 0.35f, 0.62f, 0.62f }, eveLow = { 0.95f, 0.55f, 0.42f };

    glDepthMask(GL_FALSE);               // the sky never hides anything
    for (int i = 0; i < 12; i++)
    {
        glBegin(GL_QUAD_STRIP);
        for (int j = 0; j <= 24; j++)
            for (int k = 1; k >= 0; k--)
            {
                float e = (i + k) / 12.0f;                         // 0 horizon, 1 straight up
                float phi = e * PI / 2.0f, th = j * 2.0f * PI / 24.0f;
                Color day = mix(dayLow, dayTop, sqrtf(e));
                Color eve = e < 0.3f ? mix(eveLow, eveMid, e / 0.3f) : mix(eveMid, eveTop, (e - 0.3f) / 0.7f);
                Color c = mix(day, eve, t);
                glColor3f(c.r, c.g, c.b);
                glVertex3f(cosf(phi) * cosf(th) * 50.0f, sinf(phi) * 50.0f - 2.0f, cosf(phi) * sinf(th) * 50.0f);
            }
        glEnd();
    }
    glDepthMask(GL_TRUE);
}

void cloud(float x, float y, float z, float s, float t)
{
    glPushMatrix();
    glTranslatef(x, y, z);
    glScalef(s, s, s);
    for (int i = 0; i < 7; i++)
    {
        float lit = 0.82f + 0.03f * i;
        glColor3f(lit, lit - 0.22f * t, lit - 0.30f * t);
        glPushMatrix();
        glTranslatef((i % 4) * 1.5f - 2.2f, (i / 4) * 0.7f, (i % 3) * 0.6f);
        box(1.9f, 0.7f, 1.4f);
        glPopMatrix();
    }
    glPopMatrix();
}

void render(void)
{
    ImGui::Checkbox("Play", &play);
    ImGui::SliderFloat("Evening", &evening, 0.0f, 1.0f);
    if (play) evening = 0.5f - 0.5f * cosf(getTime() * 0.5f);

    // below the dome, continue with the horizon colour
    glClearColor(0.75f + 0.20f * evening, 0.85f - 0.30f * evening, 0.87f - 0.45f * evening, 1.0f);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();

    float yaw = sinf(getTime() * 0.15f) * 25.0f;
    glRotatef(-12.0f, 1.0f, 0.0f, 0.0f);
    glRotatef(yaw, 0.0f, 1.0f, 0.0f);
    skyDome(evening);                    // camera rotation only, no translation

    glTranslatef(0.0f, -3.0f, 0.0f);     // now the world
    for (int i = 0; i < 9; i++)
    {
        float x = -40.0f + fmodf(i * 13.0f + getTime() * 0.8f, 80.0f);
        cloud(x, 11.0f + (i % 3) * 4.0f, -30.0f - (i % 4) * 4.0f, 1.0f + (i % 3) * 0.4f, evening);
    }
    for (int i = 0; i < 22; i++)
    {
        float h = 3.0f + 4.0f * fabsf(sinf(i * 1.7f));
        float k = 0.75f + 0.25f * fabsf(cosf(i * 2.3f));
        glColor3f(0.42f * k, 0.36f * k + 0.1f * (1.0f - evening), 0.24f * k);
        glPushMatrix();
        glTranslatef(-34.0f + i * 3.2f, h / 2.0f, -26.0f);
        box(3.3f, h, 4.0f);
        glPopMatrix();
    }
}

void update(void) { }
` };
})(window);
