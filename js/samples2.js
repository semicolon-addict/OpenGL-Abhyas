/* samples2.js - C programs for the IDE (atmosphere, animation, cinema) */
(function (G) {
const P = G.DSParts, S = G.DSSamples, std = P.head;

S.bubble = { title: "Thembu's glass suit and headlights", code: `${std}${P.box}${P.paint}${P.light}${P.thembu}
GLUquadric* quad = NULL;
float alpha = 0.28f;
bool drawGlassLast = true, depthWrite = false, glow = true;

int initialize(void)
{
    glClearColor(0.30f, 0.42f, 0.48f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    setupLight();
    quad = gluNewQuadric();
    return 0;
}
${P.resize()}
void glassDome(void)
{
    GLfloat shine[] = { 1.0f, 1.0f, 1.0f, 1.0f }, none[] = { 0.0f, 0.0f, 0.0f, 1.0f };

    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(depthWrite ? GL_TRUE : GL_FALSE);       // test depth, but leave no mark
    glEnable(GL_CULL_FACE);
    glMaterialfv(GL_FRONT_AND_BACK, GL_SPECULAR, shine);
    glMaterialf(GL_FRONT_AND_BACK, GL_SHININESS, 60.0f);
    glColor4f(0.55f, 0.85f, 0.95f, alpha);

    glPushMatrix();
    glTranslatef(0.0f, 1.9f, 0.0f);
    glScalef(1.0f, 0.72f, 1.0f);
    glCullFace(GL_FRONT);   gluSphere(quad, 1.9f, 32, 20);   // far side of the glass first
    glCullFace(GL_BACK);    gluSphere(quad, 1.9f, 32, 20);   // then the near side
    glPopMatrix();

    glMaterialfv(GL_FRONT_AND_BACK, GL_SPECULAR, none);
    glDisable(GL_CULL_FACE);
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
}

// additive glow: it can only add light, so draw order does not matter
void headlight(float x, float y, float z)
{
    glDisable(GL_LIGHTING);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE);
    glDepthMask(GL_FALSE);
    glPushMatrix();
    glTranslatef(x, y, z);
    float r = 1.5f + 0.15f * sinf(getTime() * 9.0f);
    glBegin(GL_TRIANGLE_FAN);
    glColor4f(1.0f, 0.85f, 0.30f, 0.95f);
    glVertex3f(0.0f, 0.0f, 0.0f);
    glColor4f(1.0f, 0.45f, 0.05f, 0.0f);                // fades to nothing at the rim
    for (int i = 0; i <= 32; i++)
        glVertex3f(cosf(i * PI / 16.0f) * r, sinf(i * PI / 16.0f) * r, 0.0f);
    glEnd();
    glPopMatrix();
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
    glEnable(GL_LIGHTING);
}

void render(void)
{
    GLfloat sun[] = { 0.4f, 1.0f, 0.7f, 0.0f };

    ImGui::SliderFloat("Glass alpha", &alpha, 0.0f, 1.0f);
    ImGui::Checkbox("Draw glass after solid things", &drawGlassLast);
    ImGui::Checkbox("Glass writes depth (wrong)", &depthWrite);
    ImGui::Checkbox("Additive headlights", &glow);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 4.0, 10.5,  0.0, 1.4, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);
    paint(0.27f, 0.58f, 0.28f);
    boxAt(0.0f, -0.6f, 0.0f, 18.0f, 0.5f, 16.0f);

    glPushMatrix();
    glRotatef(getTime() * 15.0f, 0.0f, 1.0f, 0.0f);
    if (!drawGlassLast) glassDome();
    drawThembu(0.0f, 0.0f);
    if (drawGlassLast) glassDome();
    glPopMatrix();

    if (glow) { headlight(-4.2f, 2.6f, -2.0f);  headlight(4.2f, 2.6f, -2.0f); }
}

void update(void) { }
` };

S.fog = { title: 'Monsoon fog', code: `${std}${P.box}${P.paint}${P.tree}
int mode = 1;                    // 0 linear, 1 exp, 2 exp2
float density = 0.035f, start = 5.0f, end = 60.0f;
float fogColor[4] = { 0.62f, 0.74f, 0.78f, 1.0f };
bool on = true;

int initialize(void)
{
    glEnable(GL_DEPTH_TEST);
    return 0;
}
${P.resize()}
void render(void)
{
    ImGui::Checkbox("GL_FOG", &on);
    ImGui::SliderInt("Mode: LINEAR, EXP, EXP2", &mode, 0, 2);
    ImGui::SliderFloat("Density (EXP modes)", &density, 0.0f, 0.15f);
    ImGui::SliderFloat("Start (LINEAR)", &start, 0.0f, 50.0f);
    ImGui::SliderFloat("End (LINEAR)", &end, 10.0f, 120.0f);
    ImGui::ColorEdit3("Fog colour", fogColor);

    if (on) glEnable(GL_FOG); else glDisable(GL_FOG);
    glFogi(GL_FOG_MODE, mode == 0 ? GL_LINEAR : (mode == 1 ? GL_EXP : GL_EXP2));
    glFogf(GL_FOG_DENSITY, density);
    glFogf(GL_FOG_START, start);
    glFogf(GL_FOG_END, end);
    glFogfv(GL_FOG_COLOR, fogColor);

    // the sky must match the fog, or you see cut-out silhouettes
    glClearColor(fogColor[0], fogColor[1], fogColor[2], 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 4.0, 10.0,  0.0, 2.5, -20.0,  0.0, 1.0, 0.0);

    float move = fmodf(getTime() * 3.0f, 10.0f);
    for (int i = 0; i < 14; i++)                 // many ground tiles
    {
        paint(0.24f + 0.04f * (i % 2), 0.60f + 0.05f * (i % 2), 0.26f);
        boxAt(0.0f, -0.25f, 10.0f - i * 10.0f, 90.0f, 0.5f, 10.0f);
    }
    for (int i = 0; i < 13; i++)
        for (int s = -1; s <= 1; s += 2)
        {
            glPushMatrix();
            glTranslatef(s * 6.0f, 0.0f, 10.0f - i * 10.0f + move);
            drawTree();
            glPopMatrix();
        }
    for (int ridge = 0; ridge < 3; ridge++)      // Sahyadri ridges, each one paler
        for (int i = 0; i < 26; i++)
        {
            float h = 6.0f + ridge * 5.0f + floorf(4.0f * sinf(i * 0.6f + ridge * 2.0f));
            paint(0.10f, 0.42f, 0.28f);
            boxAt(-62.0f + i * 5.0f, h / 2.0f, -45.0f - ridge * 22.0f, 5.0f, h, 5.0f);
        }
}

void update(void) { }
` };

S.rain = { title: 'Rain with splashes', code: `${std}${P.box}${P.paint}
#define DROPS 1400
#define SPLASHES 300

typedef struct Drop   { float x, y, z, speed; } Drop;
typedef struct Splash { float x, z, age; } Splash;

Drop drops[DROPS];
Splash splashes[SPLASHES];
int nextSplash = 0;
float wind = 2.5f, amount = 1.0f, lastTime = 0.0f;

float rnd(float a, float b) { return a + (b - a) * (rand() / (float)RAND_MAX); }

void spawn(Drop* d, int anyHeight)
{
    d->x = rnd(-16.0f, 16.0f);
    d->z = rnd(-22.0f, 7.0f);
    d->y = anyHeight ? rnd(0.0f, 14.0f) : 14.0f;
    d->speed = rnd(13.0f, 19.0f);
}

int initialize(void)
{
    glClearColor(0.20f, 0.30f, 0.38f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    for (int i = 0; i < DROPS; i++) spawn(&drops[i], 1);
    for (int i = 0; i < SPLASHES; i++) splashes[i].age = 99.0f;
    return 0;
}
${P.resize()}
void render(void)
{
    ImGui::SliderFloat("Wind", &wind, -10.0f, 10.0f);
    ImGui::SliderFloat("Amount", &amount, 0.0f, 1.0f);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 4.0, 11.0,  0.0, 2.6, 0.0,  0.0, 1.0, 0.0);

    for (int i = 0; i < 16; i++)
        for (int j = 0; j < 14; j++)
        {
            float k = 0.85f + 0.15f * sinf(i * 3.1f + j * 5.7f);
            paint(0.10f * k, 0.36f * k, 0.18f * k);
            boxAt(-15.0f + i * 2.0f, -0.25f, 6.0f - j * 2.0f, 2.0f, 0.5f, 2.0f);
        }

    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(GL_FALSE);

    // each drop is a short line drawn along its own velocity
    glLineWidth(1.5f);
    glBegin(GL_LINES);
    int live = (int)(DROPS * amount);
    for (int i = 0; i < live; i++)
    {
        Drop* d = &drops[i];
        glColor4f(0.80f, 0.90f, 1.0f, 0.05f);
        glVertex3f(d->x - wind * 0.035f, d->y + d->speed * 0.035f, d->z);   // tail
        glColor4f(0.85f, 0.94f, 1.0f, 0.65f);
        glVertex3f(d->x, d->y, d->z);                                       // head
    }
    glEnd();

    // splashes: rings that grow and fade for 0.35 s
    for (int i = 0; i < SPLASHES; i++)
    {
        Splash* s = &splashes[i];
        if (s->age > 0.35f) continue;
        float k = s->age / 0.35f;
        glColor4f(0.85f, 0.95f, 1.0f, 0.7f * (1.0f - k));
        glBegin(GL_LINE_LOOP);
        for (int a = 0; a < 10; a++)
            glVertex3f(s->x + cosf(a * PI / 5.0f) * 0.35f * k, 0.03f, s->z + sinf(a * PI / 5.0f) * 0.35f * k);
        glEnd();
    }
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
}

void update(void)
{
    float now = getTime(), dt = now - lastTime;
    lastTime = now;
    if (dt > 0.05f) dt = 0.05f;                  // never take a giant step after a pause

    for (int i = 0; i < DROPS; i++)
    {
        Drop* d = &drops[i];
        d->y -= d->speed * dt;
        d->x += wind * dt;
        if (d->y < 0.0f)
        {
            splashes[nextSplash].x = d->x;
            splashes[nextSplash].z = d->z;
            splashes[nextSplash].age = 0.0f;
            nextSplash = (nextSplash + 1) % SPLASHES;
            spawn(d, 0);                         // recycle, never malloc during the demo
        }
    }
    for (int i = 0; i < SPLASHES; i++) splashes[i].age += dt;
}
` };

S.dust = { title: 'Landing dust', code: `${std}${P.box}${P.paint}
#define MAXP 500
typedef struct Particle { float x, y, z, vx, vy, vz, age, life, size; } Particle;

Particle p[MAXP];
int order[MAXP];
GLuint puffTex = 0;
float lastTime = 0.0f, drag = 1.6f, lift = 0.9f, shipY = 9.0f;

float rnd(float a, float b) { return a + (b - a) * (rand() / (float)RAND_MAX); }

void makePuff(void)
{
    static unsigned char img[32][32];
    for (int y = 0; y < 32; y++)
        for (int x = 0; x < 32; x++)
        {
            float dx = (x - 15.5f) / 15.5f, dy = (y - 15.5f) / 15.5f;
            float a = 1.0f - sqrtf(dx * dx + dy * dy);
            img[y][x] = (unsigned char)(a > 0.0f ? a * a * 255.0f : 0.0f);
        }
    glGenTextures(1, &puffTex);
    glBindTexture(GL_TEXTURE_2D, puffTex);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_ALPHA, 32, 32, 0, GL_ALPHA, GL_UNSIGNED_BYTE, img);
}

int initialize(void)
{
    glClearColor(0.52f, 0.64f, 0.70f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    makePuff();
    for (int i = 0; i < MAXP; i++) { p[i].age = 1.0f; p[i].life = 0.0f; order[i] = i; }
    return 0;
}
${P.resize()}
void emit(int count)
{
    for (int i = 0; i < MAXP && count > 0; i++)
    {
        if (p[i].age < p[i].life) continue;      // still alive
        float a = rnd(0.0f, 2.0f * PI), s = rnd(3.0f, 8.0f);
        p[i].x = cosf(a) * 0.8f;  p[i].y = 0.2f;  p[i].z = sinf(a) * 0.8f;
        p[i].vx = cosf(a) * s;    p[i].vy = rnd(0.2f, 1.4f);  p[i].vz = sinf(a) * s;
        p[i].age = 0.0f;  p[i].life = rnd(1.4f, 3.0f);  p[i].size = rnd(0.5f, 1.1f);
        count--;
    }
}

void render(void)
{
    ImGui::SliderFloat("Air drag", &drag, 0.0f, 5.0f);
    ImGui::SliderFloat("Lift", &lift, -2.0f, 4.0f);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 4.5, 16.0,  0.0, 2.5, 0.0,  0.0, 1.0, 0.0);
    paint(0.30f, 0.66f, 0.30f);
    boxAt(0.0f, -0.25f, 0.0f, 60.0f, 0.5f, 40.0f);

    // the ship
    paint(0.88f, 0.88f, 0.84f);  boxAt(0.0f, shipY + 0.5f, 0.0f, 4.0f, 1.0f, 2.4f);
    paint(0.84f, 0.32f, 0.10f);  boxAt(0.0f, shipY + 1.0f, 0.0f, 4.4f, 0.4f, 2.6f);
    paint(0.20f, 0.25f, 0.32f);  boxAt(0.0f, shipY + 1.5f, 0.0f, 2.4f, 0.7f, 1.6f);
    for (int s = -1; s <= 1; s += 2) boxAt(s * 1.3f, shipY - 0.6f, 0.0f, 0.25f, 1.3f, 0.25f);

    // billboard axes: the first two rows of the modelview matrix
    GLfloat m[16];
    glGetFloatv(GL_MODELVIEW_MATRIX, m);
    float rx = m[0], ry = m[4], rz = m[8], ux = m[1], uy = m[5], uz = m[9];

    // far puffs first (insertion sort: nearly sorted from the last frame, so it is quick)
    for (int i = 1; i < MAXP; i++)
    {
        int k = order[i], j = i - 1;
        while (j >= 0 && p[order[j]].z > p[k].z) { order[j + 1] = order[j]; j--; }
        order[j + 1] = k;
    }

    glEnable(GL_TEXTURE_2D);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(GL_FALSE);
    glBegin(GL_QUADS);
    for (int i = 0; i < MAXP; i++)
    {
        Particle* q = &p[order[i]];
        if (q->age >= q->life) continue;
        float k = q->age / q->life;
        float s = q->size * (1.0f + 3.0f * k);                     // grows
        float a = 0.55f * (1.0f - k) * (k < 0.1f ? k * 10.0f : 1.0f);  // fades in, then out
        glColor4f(0.82f, 0.82f, 0.78f, a);
        glTexCoord2f(0, 0); glVertex3f(q->x - (rx + ux) * s, q->y - (ry + uy) * s, q->z - (rz + uz) * s);
        glTexCoord2f(1, 0); glVertex3f(q->x + (rx - ux) * s, q->y + (ry - uy) * s, q->z + (rz - uz) * s);
        glTexCoord2f(1, 1); glVertex3f(q->x + (rx + ux) * s, q->y + (ry + uy) * s, q->z + (rz + uz) * s);
        glTexCoord2f(0, 1); glVertex3f(q->x - (rx - ux) * s, q->y - (ry - uy) * s, q->z - (rz - uz) * s);
    }
    glEnd();
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
    glDisable(GL_TEXTURE_2D);
}

void update(void)
{
    float now = getTime(), dt = now - lastTime;
    lastTime = now;
    if (dt > 0.05f) dt = 0.05f;

    // the ship comes down over 4 s, waits, and repeats
    float t = fmodf(now, 8.0f);
    float k = t / 4.0f > 1.0f ? 1.0f : t / 4.0f;
    shipY = 1.3f + 9.0f * (1.0f - k) * (1.0f - k);
    if (shipY < 4.5f && t < 4.3f) emit(6);

    for (int i = 0; i < MAXP; i++)
    {
        p[i].age += dt;
        // semi-implicit Euler: velocity first, then position
        p[i].vx -= p[i].vx * drag * dt;
        p[i].vz -= p[i].vz * drag * dt;
        p[i].vy += (lift - p[i].vy * drag) * dt;
        p[i].x += p[i].vx * dt;
        p[i].y += p[i].vy * dt;
        p[i].z += p[i].vz * dt;
    }
}
` };

S.ocean = { title: 'Ocean of bricks', code: `${std}
#define N 60
float waveH = 0.5f, speed = 1.2f, chop = 1.0f;
bool bricks = true;

int initialize(void)
{
    GLfloat spec[] = { 0.9f, 0.95f, 1.0f, 1.0f }, amb[] = { 0.45f, 0.5f, 0.55f, 1.0f };
    glClearColor(0.62f, 0.82f, 0.90f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_LIGHTING);
    glEnable(GL_LIGHT0);
    glLightfv(GL_LIGHT0, GL_AMBIENT, amb);
    glMaterialfv(GL_FRONT_AND_BACK, GL_SPECULAR, spec);
    glMaterialf(GL_FRONT_AND_BACK, GL_SHININESS, 70.0f);
    glColorMaterial(GL_FRONT_AND_BACK, GL_AMBIENT_AND_DIFFUSE);
    glEnable(GL_COLOR_MATERIAL);
    return 0;
}
${P.resize()}
// direction x, direction z, wavelength, amplitude, speed
float waves[4][5] = {
    {  1.0f,  0.2f, 14.0f, 1.00f, 1.0f },
    {  0.6f,  0.8f,  8.0f, 0.55f, 1.4f },
    { -0.4f,  0.9f,  5.0f, 0.30f, 1.9f },
    {  0.9f, -0.5f,  3.0f, 0.16f, 2.6f }
};

// height and both slopes in one pass
void wave(float x, float z, float t, float* h, float* dx, float* dz)
{
    *h = 0.0f;  *dx = 0.0f;  *dz = 0.0f;
    for (int i = 0; i < 4; i++)
    {
        float k = 2.0f * PI / waves[i][2];
        float a = waves[i][3] * waveH * (i > 1 ? chop : 1.0f);
        float ph = k * (waves[i][0] * x + waves[i][1] * z) - t * waves[i][4] * speed;
        *h  += a * sinf(ph);
        *dx += a * k * waves[i][0] * cosf(ph);       // derivative of the line above
        *dz += a * k * waves[i][1] * cosf(ph);
    }
}

void render(void)
{
    GLfloat sun[] = { 0.3f, 0.6f, -0.8f, 0.0f };
    ImGui::SliderFloat("Wave height", &waveH, 0.0f, 1.5f);
    ImGui::SliderFloat("Speed", &speed, 0.0f, 4.0f);
    ImGui::SliderFloat("Small waves", &chop, 0.0f, 2.0f);
    ImGui::Checkbox("Brick water", &bricks);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 9.0, 34.0,  0.0, 0.0, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);

    float t = getTime(), h, dx, dz;
    if (bricks)
    {
        glBegin(GL_QUADS);
        for (int i = 0; i < N; i++)
            for (int j = 0; j < N; j++)
            {
                float x = (float)(i - N / 2), z = (float)(j - N / 2);
                wave(x, z, t, &h, &dx, &dz);
                float y = floorf(h * 3.0f) / 3.0f;           // snap to plates
                float foam = h > waveH * 1.25f ? 1.0f : 0.0f;
                glColor3f(0.10f + 0.8f * foam, 0.58f + 0.12f * h + 0.35f * foam, 0.80f + 0.18f * foam);
                glNormal3f(0.0f, 1.0f, 0.0f);
                glVertex3f(x, y, z);  glVertex3f(x, y, z + 1);  glVertex3f(x + 1, y, z + 1);  glVertex3f(x + 1, y, z);
                glNormal3f(0.0f, 0.0f, 1.0f);
                glVertex3f(x, y, z + 1);  glVertex3f(x, y - 2, z + 1);  glVertex3f(x + 1, y - 2, z + 1);  glVertex3f(x + 1, y, z + 1);
            }
        glEnd();
    }
    else
    {
        glColor3f(0.10f, 0.50f, 0.72f);
        for (int i = 0; i < N; i++)
        {
            glBegin(GL_QUAD_STRIP);
            for (int j = 0; j <= N; j++)
                for (int k = 0; k < 2; k++)
                {
                    float x = (float)(i + k - N / 2), z = (float)(j - N / 2);
                    wave(x, z, t, &h, &dx, &dz);
                    float len = sqrtf(dx * dx + 1.0f + dz * dz);
                    glNormal3f(-dx / len, 1.0f / len, -dz / len);
                    glVertex3f(x, h, z);
                }
            glEnd();
        }
    }
}

void update(void) { }
` };

S.waterfall = { title: 'Waterfall by scrolling UVs', code: `${std}${P.box}${P.paint}
GLuint fallTex = 0;
float speed = 0.9f;
bool second = true;

int initialize(void)
{
    static unsigned char img[64][64][4];
    glClearColor(0.16f, 0.24f, 0.28f, 1.0f);
    glEnable(GL_DEPTH_TEST);

    // random bright dashes that wrap around at the top and bottom
    srand(3);
    for (int y = 0; y < 64; y++)
        for (int x = 0; x < 64; x++)
        {
            img[y][x][0] = 70;  img[y][x][1] = 165;  img[y][x][2] = 225;  img[y][x][3] = 170;
        }
    for (int n = 0; n < 70; n++)
    {
        int x0 = rand() % 64, y0 = rand() % 64, w = 4 + rand() % 10, h = 2 + rand() % 5, v = 130 + rand() % 110;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                int yy = (y0 + y) % 64, xx = (x0 + x) % 64;
                img[yy][xx][0] = (unsigned char)v;  img[yy][xx][1] = (unsigned char)(v < 215 ? v + 40 : 255);
                img[yy][xx][2] = 255;  img[yy][xx][3] = 235;
            }
    }
    glGenTextures(1, &fallTex);
    glBindTexture(GL_TEXTURE_2D, fallTex);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);      // needed for scrolling
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, 64, 64, 0, GL_RGBA, GL_UNSIGNED_BYTE, img);
    return 0;
}
${P.resize()}
// the texture matrix moves the picture. The vertices never change.
void sheet(float z, float width, float v, float repeat)
{
    glMatrixMode(GL_TEXTURE);
    glPushMatrix();
    glTranslatef(z * 0.37f, v, 0.0f);
    glBegin(GL_QUADS);
    glTexCoord2f(0.0f, 0.0f);    glVertex3f(-width, 0.0f, z);
    glTexCoord2f(1.0f, 0.0f);    glVertex3f( width, 0.0f, z);
    glTexCoord2f(1.0f, repeat);  glVertex3f( width, 12.0f, z);
    glTexCoord2f(0.0f, repeat);  glVertex3f(-width, 12.0f, z);
    glEnd();
    glMatrixMode(GL_TEXTURE);
    glPopMatrix();
    glMatrixMode(GL_MODELVIEW);
}

void render(void)
{
    ImGui::SliderFloat("Fall speed", &speed, 0.0f, 3.0f);
    ImGui::Checkbox("Second, faster layer", &second);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(3.0, 5.0, 17.0,  0.0, 5.0, 0.0,  0.0, 1.0, 0.0);

    for (int i = 0; i < 12; i++)                                  // cliff
        for (int j = 0; j < 7; j++)
        {
            float k = 0.8f + 0.2f * sinf(i * 4.1f + j * 2.7f);
            paint(0.20f * k, 0.27f * k, 0.30f * k);
            boxAt(-11.0f + i * 2.0f, j * 2.0f, -1.2f - 0.4f * ((i * 7 + j * 3) % 3), 2.0f, 2.0f, 2.0f);
        }
    paint(0.18f, 0.50f, 0.24f);
    boxAt(0.0f, -0.4f, 5.0f, 24.0f, 0.5f, 10.0f);

    float t = getTime() * speed;
    glEnable(GL_TEXTURE_2D);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glColor4f(1.0f, 1.0f, 1.0f, 1.0f);
    glBindTexture(GL_TEXTURE_2D, fallTex);
    sheet(0.3f, 1.7f, t, 3.0f);
    if (second) { glColor4f(1.0f, 1.0f, 1.0f, 0.55f); sheet(0.7f, 1.3f, t * 1.6f, 2.0f); }
    glDisable(GL_TEXTURE_2D);

    // mist at the bottom
    glDepthMask(GL_FALSE);
    for (int i = 0; i < 9; i++)
    {
        float k = fmodf(getTime() * 0.5f + i / 9.0f, 1.0f), r = 0.6f + 2.4f * k;
        glBegin(GL_TRIANGLE_FAN);
        glColor4f(0.9f, 0.96f, 1.0f, 0.35f * (1.0f - k));
        float cx = sinf(i * 2.4f) * 1.6f, cy = 0.2f + k * 1.5f;
        glVertex3f(cx, cy, 1.5f);
        glColor4f(0.9f, 0.96f, 1.0f, 0.0f);
        for (int a = 0; a <= 16; a++) glVertex3f(cx + cosf(a * PI / 8.0f) * r, cy + sinf(a * PI / 8.0f) * r, 1.5f);
        glEnd();
    }
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
}

void update(void) { }
` };

S.shadow = { title: 'Planar shadow and puddle', code: `${std}${P.box}
int shadowPass = 0;

void paint(float r, float g, float b)
{
    if (shadowPass) glColor3f(0.55f, 0.58f, 0.66f);      // everything becomes one dark tint
    else            glColor3f(r, g, b);
}
${P.light}${P.thembu}
float sunAngle = 55.0f;
bool useStencil = true, showPuddle = true;

int initialize(void)
{
    glClearColor(0.55f, 0.66f, 0.70f, 1.0f);
    glClearStencil(0);
    glEnable(GL_DEPTH_TEST);
    setupLight();
    return 0;
}
${P.resize()}
// Squashes everything onto a plane, along the light. plane = { A, B, C, D }
void shadowMatrix(float plane[4], float light[4])
{
    float d = plane[0] * light[0] + plane[1] * light[1] + plane[2] * light[2] + plane[3] * light[3];
    GLfloat m[16];
    for (int col = 0; col < 4; col++)
        for (int row = 0; row < 4; row++)
            m[col * 4 + row] = (col == row ? d : 0.0f) - light[row] * plane[col];
    glMultMatrixf(m);
}

void thembu(void)
{
    glPushMatrix();
    glRotatef(getTime() * 20.0f, 0.0f, 1.0f, 0.0f);
    drawThembu(getTime() * 4.0f, 0.8f);
    glPopMatrix();
}

void puddle(void)
{
    glBegin(GL_POLYGON);
    glNormal3f(0.0f, 1.0f, 0.0f);
    for (int i = 0; i < 40; i++)
    {
        float a = -i * PI / 20.0f, r = 3.2f + 0.4f * sinf(a * 3.0f);
        glVertex3f(cosf(a) * r, 0.0f, 2.2f + sinf(a) * r * 0.75f);
    }
    glEnd();
}

void render(void)
{
    ImGui::SliderFloat("Sun angle", &sunAngle, 25.0f, 155.0f);
    ImGui::Checkbox("Stencil stops double darkening", &useStencil);
    ImGui::Checkbox("Reflecting puddle", &showPuddle);

    float a = sunAngle * PI / 180.0f;
    float light[4]  = { cosf(a), sinf(a), 0.45f, 0.0f };
    float ground[4] = { 0.0f, 1.0f, 0.0f, 0.65f };       // y + 0.65 = 0, a hair above the grass
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT | GL_STENCIL_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 5.0, 12.0,  0.0, 0.6, 0.5,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, light);

    // 1. ground (its top is at y = -0.66)
    paint(0.30f, 0.62f, 0.30f);
    boxAt(0.0f, -0.91f, 0.0f, 22.0f, 0.5f, 16.0f);

    // 2. shadow: black, see-through, each pixel only once
    glDisable(GL_LIGHTING);
    glEnable(GL_BLEND);
    glBlendFunc(GL_ZERO, GL_SRC_COLOR);                  // multiply the ground by the colour below
    if (useStencil)
    {
        glEnable(GL_STENCIL_TEST);
        glStencilFunc(GL_EQUAL, 0, 0xff);                // only where nothing was drawn yet
        glStencilOp(GL_KEEP, GL_KEEP, GL_INCR);          // and then mark the pixel
    }
    glEnable(GL_POLYGON_OFFSET_FILL);
    glPolygonOffset(-2.0f, -2.0f);
    glPushMatrix();
    shadowMatrix(ground, light);
    shadowPass = 1;
    thembu();
    shadowPass = 0;
    glPopMatrix();
    glDisable(GL_POLYGON_OFFSET_FILL);
    glDisable(GL_STENCIL_TEST);
    glDisable(GL_BLEND);
    glEnable(GL_LIGHTING);

    // 3. puddle: mark its shape, draw the world upside down inside it
    if (showPuddle)
    {
        glClear(GL_STENCIL_BUFFER_BIT);
        glEnable(GL_STENCIL_TEST);
        glStencilFunc(GL_ALWAYS, 1, 0xff);
        glStencilOp(GL_KEEP, GL_KEEP, GL_REPLACE);
        glPushMatrix();  glTranslatef(0.0f, -0.64f, 0.0f);
        glColor3f(0.40f, 0.52f, 0.58f);
        puddle();
        glPopMatrix();

        glStencilFunc(GL_EQUAL, 1, 0xff);
        glStencilOp(GL_KEEP, GL_KEEP, GL_KEEP);
        glClear(GL_DEPTH_BUFFER_BIT);                    // the mirror world has its own depth
        glPushMatrix();
        glTranslatef(0.0f, -1.28f, 0.0f);
        glScalef(1.0f, -1.0f, 1.0f);                     // mirror in y = -0.64
        glLightfv(GL_LIGHT0, GL_POSITION, light);
        thembu();
        glPopMatrix();
        glLightfv(GL_LIGHT0, GL_POSITION, light);

        // a thin film of water over the reflection
        glClear(GL_DEPTH_BUFFER_BIT);
        glDisable(GL_LIGHTING);
        glEnable(GL_BLEND);
        glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
        glColor4f(0.50f, 0.66f, 0.74f, 0.45f);
        glPushMatrix();  glTranslatef(0.0f, -0.64f, 0.0f);  puddle();  glPopMatrix();
        glDisable(GL_BLEND);
        glEnable(GL_LIGHTING);
        glDisable(GL_STENCIL_TEST);
    }

    // 4. the real Thembu, last
    thembu();
}

void update(void) { }
` };

S.easing = { title: 'Easing and keyframes', code: `${std}${P.box}
float clamp01(float t)   { return t < 0.0f ? 0.0f : (t > 1.0f ? 1.0f : t); }
float linear(float t)    { return t; }
float easeIn(float t)    { return t * t * t; }
float easeOut(float t)   { float u = 1.0f - t; return 1.0f - u * u * u; }
float easeInOut(float t) { return t < 0.5f ? 4.0f * t * t * t : 1.0f - powf(-2.0f * t + 2.0f, 3) / 2.0f; }
float bounce(float t)
{
    if (t < 1 / 2.75f)        return 7.5625f * t * t;
    if (t < 2 / 2.75f)        { t -= 1.5f / 2.75f;   return 7.5625f * t * t + 0.75f; }
    if (t < 2.5f / 2.75f)     { t -= 2.25f / 2.75f;  return 7.5625f * t * t + 0.9375f; }
    t -= 2.625f / 2.75f;      return 7.5625f * t * t + 0.984375f;
}
float ease(int kind, float t)
{
    switch (kind)
    {
    case 0: return linear(t);
    case 1: return easeIn(t);
    case 2: return easeOut(t);
    case 3: return easeInOut(t);
    default: return bounce(t);
    }
}

// ---- keyframes: the ship's height over the first 10 s of the landing ----
typedef struct Key { float time, value; int ease; } Key;
Key shipHeight[] = { { 0.0f, 8.0f, 3 }, { 1.5f, 5.0f, 3 }, { 2.2f, 5.0f, 0 }, { 4.0f, 0.0f, 2 }, { 6.0f, 0.0f, 0 } };
#define KEYS (int)(sizeof(shipHeight) / sizeof(Key))

float sample(Key* k, int n, float t)
{
    if (t <= k[0].time) return k[0].value;
    for (int i = 1; i < n; i++)
        if (t < k[i].time)
        {
            float u = (t - k[i - 1].time) / (k[i].time - k[i - 1].time);
            return k[i - 1].value + (k[i].value - k[i - 1].value) * ease(k[i].ease, u);
        }
    return k[n - 1].value;
}

float colors[5][3] = { { 0.45f, 0.50f, 0.52f }, { 0.83f, 0.33f, 0.12f }, { 0.16f, 0.52f, 0.26f }, { 0.12f, 0.42f, 0.66f }, { 0.60f, 0.40f, 0.10f } };

int initialize(void)
{
    glClearColor(0.93f, 0.95f, 0.94f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    printf("grey linear, orange ease-in, green ease-out, blue ease-in-out, brown bounce\\n");
    return 0;
}
${P.resize()}
void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(0.0, 0.0, 17.0,  0.0, 0.0, 0.0,  0.0, 1.0, 0.0);

    float t = clamp01(fmodf(getTime(), 3.0f) / 2.0f);      // 2 s of motion, 1 s of rest

    // five bricks race on five curves
    for (int k = 0; k < 5; k++)
    {
        glColor3fv(colors[k]);
        glPushMatrix();
        glTranslatef(-8.0f + 8.0f * ease(k, t), 4.5f - k * 2.2f, 0.0f);
        glRotatef(25.0f, 1.0f, 1.0f, 0.0f);
        box(0.9f, 0.9f, 0.9f);
        glPopMatrix();
    }

    // the same curves as graphs
    glLineWidth(3.0f);
    for (int k = 0; k < 5; k++)
    {
        glColor3fv(colors[k]);
        glBegin(GL_LINE_STRIP);
        for (int i = 0; i <= 40; i++)
            glVertex3f(2.2f + 4.0f * i / 40.0f, 0.5f + 5.0f * ease(k, i / 40.0f), 0.0f);
        glEnd();
    }
    glColor3f(0.1f, 0.1f, 0.1f);
    glLineWidth(1.0f);
    glBegin(GL_LINES);
    glVertex3f(2.2f + 4.0f * t, 0.5f, 0.0f);  glVertex3f(2.2f + 4.0f * t, 5.5f, 0.0f);
    glEnd();

    // the keyframed ship
    float y = sample(shipHeight, KEYS, fmodf(getTime(), 6.0f));
    glColor3f(0.83f, 0.33f, 0.12f);
    glPushMatrix();  glTranslatef(4.2f, -5.2f + y * 0.6f, 0.0f);  box(1.8f, 0.5f, 0.8f);  glPopMatrix();
    glColor3f(0.3f, 0.6f, 0.3f);
    glPushMatrix();  glTranslatef(4.2f, -5.8f, 0.0f);  box(5.0f, 0.4f, 1.0f);  glPopMatrix();
    ImGui::Text("t = %.2f   ship height = %.2f", t, y);
}

void update(void) { }
` };

P.catmull = `
typedef struct Vec3 { float x, y, z; } Vec3;

float cr(float a, float b, float c, float d, float t)
{
    return 0.5f * ((2.0f * b) + (-a + c) * t + (2.0f * a - 5.0f * b + 4.0f * c - d) * t * t + (-a + 3.0f * b - 3.0f * c + d) * t * t * t);
}

// passes through every point of the path. u runs from 0 to count - 1
Vec3 catmullRom(Vec3* p, int count, float u)
{
    int i = (int)u;
    if (i > count - 2) i = count - 2;
    if (i < 0) i = 0;
    float t = u - i;
    Vec3 a = p[i > 0 ? i - 1 : 0], b = p[i], c = p[i + 1], d = p[i + 2 < count ? i + 2 : count - 1], r;
    r.x = cr(a.x, b.x, c.x, d.x, t);
    r.y = cr(a.y, b.y, c.y, d.y, t);
    r.z = cr(a.z, b.z, c.z, d.z, t);
    return r;
}
`;

S.flight = { title: 'Ship on a curve, camera on another', code: `${std}${P.box}${P.paint}${P.light}${P.catmull}
Vec3 path[] = { { -14, 1, 4 }, { -8, 1.5f, 5 }, { -2, 5, 0 }, { 5, 8, -5 }, { 12, 6, -2 }, { 13, 3, 6 }, { 5, 2, 8 }, { -4, 4, 9 }, { -14, 1, 4 } };
#define COUNT (int)(sizeof(path) / sizeof(Vec3))

#define STEPS 200
float table[STEPS + 1];              // distance travelled after each small step
bool constantSpeed = true, chase = false, showPath = true;
float bankAmount = 1.0f;

int initialize(void)
{
    glClearColor(0.48f, 0.68f, 0.74f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    setupLight();

    // arc length table
    Vec3 last = path[0];
    table[0] = 0.0f;
    for (int i = 1; i <= STEPS; i++)
    {
        Vec3 q = catmullRom(path, COUNT, (COUNT - 1) * i / (float)STEPS);
        float dx = q.x - last.x, dy = q.y - last.y, dz = q.z - last.z;
        table[i] = table[i - 1] + sqrtf(dx * dx + dy * dy + dz * dz);
        last = q;
    }
    printf("path length: %.1f units\\n", table[STEPS]);
    return 0;
}
${P.resize()}
// distance -> curve parameter, so the ship does not speed up between far-apart points
float paramAt(float dist)
{
    int lo = 0, hi = STEPS;
    while (hi - lo > 1) { int mid = (lo + hi) / 2; if (table[mid] < dist) lo = mid; else hi = mid; }
    float span = table[hi] - table[lo];
    float f = span > 0.0f ? (dist - table[lo]) / span : 0.0f;
    return (lo + f) * (COUNT - 1) / STEPS;
}

void ship(void)
{
    paint(0.90f, 0.90f, 0.86f);  boxAt(0, 0, 0, 1.6f, 0.4f, 2.2f);
    paint(0.84f, 0.32f, 0.10f);  boxAt(0, 0.28f, 0, 1.9f, 0.2f, 2.4f);
    paint(0.18f, 0.24f, 0.32f);  boxAt(0, 0.55f, 0.1f, 1.0f, 0.4f, 1.2f);
    paint(1.00f, 0.85f, 0.10f);  boxAt(-0.8f, 0.1f, 1.2f, 0.4f, 0.4f, 0.2f);  boxAt(0.8f, 0.1f, 1.2f, 0.4f, 0.4f, 0.2f);
}

void render(void)
{
    GLfloat sun[] = { 0.4f, 1.0f, 0.5f, 0.0f };
    ImGui::Checkbox("Constant speed", &constantSpeed);
    ImGui::Checkbox("Chase camera", &chase);
    ImGui::Checkbox("Show the path", &showPath);
    ImGui::SliderFloat("Banking", &bankAmount, 0.0f, 3.0f);

    float lap = fmodf(getTime() / 12.0f, 1.0f);
    float u = constantSpeed ? paramAt(lap * table[STEPS]) : lap * (COUNT - 1);
    float u2 = u + 0.06f, u3 = u + 0.30f;
    Vec3 p = catmullRom(path, COUNT, u);
    Vec3 q = catmullRom(path, COUNT, u2 < COUNT - 1 ? u2 : u2 - (COUNT - 1));
    Vec3 s = catmullRom(path, COUNT, u3 < COUNT - 1 ? u3 : u3 - (COUNT - 1));

    // heading from the direction of travel, bank from how fast the heading changes
    float dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
    float yaw = atan2f(dx, dz) * 180.0f / PI;
    float pitch = -atan2f(dy, sqrtf(dx * dx + dz * dz)) * 180.0f / PI;
    float yaw2 = atan2f(s.x - q.x, s.z - q.z) * 180.0f / PI;
    float turn = yaw2 - yaw;
    if (turn > 180.0f) turn -= 360.0f;
    if (turn < -180.0f) turn += 360.0f;

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    if (chase)
    {
        float len = sqrtf(dx * dx + dy * dy + dz * dz);
        gluLookAt(p.x - dx / len * 6, p.y - dy / len * 6 + 2.0f, p.z - dz / len * 6,  p.x, p.y, p.z,  0, 1, 0);
    }
    else
        gluLookAt(0.0, 17.0, 30.0,  0.0, 2.0, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);

    for (int i = 0; i < 12; i++)
        for (int j = 0; j < 12; j++)
        {
            float h = 0.6f + 0.5f * sinf(i * 1.3f) * cosf(j * 1.7f);
            paint(0.55f + 0.1f * h, 0.42f + 0.06f * h, 0.28f);
            boxAt(-22.0f + i * 4.0f, h / 2.0f - 1.5f, -22.0f + j * 4.0f, 4.0f, h, 4.0f);
        }

    if (showPath)
    {
        glDisable(GL_LIGHTING);
        glLineWidth(2.0f);
        glColor3f(1.0f, 0.95f, 0.6f);
        glBegin(GL_LINE_STRIP);
        for (int i = 0; i <= 160; i++) { Vec3 v = catmullRom(path, COUNT, (COUNT - 1) * i / 160.0f); glVertex3f(v.x, v.y, v.z); }
        glEnd();
        glEnable(GL_POINT_SMOOTH);
        glPointSize(9.0f);
        glColor3f(0.84f, 0.32f, 0.10f);
        glBegin(GL_POINTS);
        for (int i = 0; i < COUNT; i++) glVertex3f(path[i].x, path[i].y, path[i].z);
        glEnd();
        glEnable(GL_LIGHTING);
    }

    glPushMatrix();
    glTranslatef(p.x, p.y, p.z);
    glRotatef(yaw, 0.0f, 1.0f, 0.0f);
    glRotatef(pitch, 1.0f, 0.0f, 0.0f);
    glRotatef(-turn * bankAmount, 0.0f, 0.0f, 1.0f);
    ship();
    glPopMatrix();
}

void update(void) { }
` };

S.walk = { title: 'Grace walks, Thembu plants his feet', code: `${std}${P.box}${P.paint}${P.light}${P.grace}
float speed = 1.0f, stride = 1.5f, bodyHeight = 1.9f;
bool showTargets = true;

int initialize(void)
{
    glClearColor(0.55f, 0.66f, 0.70f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    setupLight();
    return 0;
}
${P.resize()}
// Two-bone IK in the leg's own plane.
// reach: distance outwards, drop: distance down. Returns hip and knee angles in degrees.
void solveLeg(float reach, float drop, float upper, float lower, float* hip, float* knee)
{
    float d = sqrtf(reach * reach + drop * drop);
    if (d > upper + lower - 0.001f) d = upper + lower - 0.001f;      // too far: stretch the leg straight

    // law of cosines
    float cosHip  = (upper * upper + d * d - lower * lower) / (2.0f * upper * d);
    float cosKnee = (upper * upper + lower * lower - d * d) / (2.0f * upper * lower);
    *hip  = (acosf(cosHip) - atan2f(drop, reach)) * 180.0f / PI;     // above the straight line to the foot
    *knee = 180.0f - acosf(cosKnee) * 180.0f / PI;                   // how far the lower leg folds down
}

void legIK(int i, float phase)
{
    float angle = (i * 72.0f + 18.0f) * PI / 180.0f;
    float hipX = sinf(angle) * 0.9f, hipZ = cosf(angle) * 0.9f;

    // the foot is planted for 60% of the cycle, then swings forward in an arc
    float c = phase + i * 0.4f;
    c = c - floorf(c);
    float slide, up;
    if (c < 0.6f) { slide = 0.5f - c / 0.6f;               up = 0.0f; }
    else          { slide = -0.5f + (c - 0.6f) / 0.4f;     up = sinf((c - 0.6f) / 0.4f * PI) * 0.7f; }

    float footX = sinf(angle) * 2.5f + slide * stride;               // body moves along +x
    float footZ = cosf(angle) * 2.5f;

    float dx = footX - hipX, dz = footZ - hipZ;
    float reach = sqrtf(dx * dx + dz * dz), hip, knee;
    solveLeg(reach, bodyHeight - up, 1.6f, 1.9f, &hip, &knee);

    glPushMatrix();
    glTranslatef(hipX, bodyHeight, hipZ);
    glRotatef(atan2f(dx, dz) * 180.0f / PI, 0.0f, 1.0f, 0.0f);       // face the foot
    glRotatef(-hip, 1.0f, 0.0f, 0.0f);
    paint(0.55f, 0.30f, 0.17f);   boxAt(0.0f, 0.0f, 0.8f, 0.34f, 0.34f, 1.6f);
    glTranslatef(0.0f, 0.0f, 1.6f);
    paint(0.30f, 0.12f, 0.06f);   box(0.46f, 0.46f, 0.46f);
    glRotatef(knee, 1.0f, 0.0f, 0.0f);
    paint(0.48f, 0.62f, 0.64f);   boxAt(0.0f, 0.0f, 0.95f, 0.28f, 0.28f, 1.9f);
    glPopMatrix();

    if (showTargets)
    {
        paint(0.95f, 0.45f, 0.10f);
        boxAt(footX, up, footZ, 0.22f, 0.10f, 0.22f);
    }
}

void render(void)
{
    GLfloat sun[] = { 0.5f, 1.0f, 0.6f, 0.0f };
    ImGui::SliderFloat("Walk speed", &speed, 0.0f, 3.0f);
    ImGui::SliderFloat("Thembu stride", &stride, 0.0f, 2.5f);
    ImGui::SliderFloat("Thembu body height", &bodyHeight, 0.8f, 2.9f);
    ImGui::Checkbox("Show foot targets", &showTargets);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(1.0, 4.2, 13.0,  0.5, 1.4, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);

    // the ground slides back by exactly one stride per 0.6 of a cycle, so planted feet do not skate
    float phase = getTime() * speed, travel = phase * stride / 0.6f;
    for (int i = 0; i < 16; i++)
    {
        float x = -16.0f + i * 2.0f - fmodf(travel, 4.0f);
        paint(0.26f + 0.05f * (i % 2), 0.56f + 0.07f * (i % 2), 0.28f);
        boxAt(x, -0.25f, 0.0f, 2.0f, 0.5f, 12.0f);
    }

    glPushMatrix();
    glTranslatef(-2.6f, 0.0f, 0.0f);
    paint(0.62f, 0.36f, 0.20f);
    boxAt(0.0f, bodyHeight, 0.0f, 2.0f, 0.6f, 2.0f);
    paint(0.68f, 0.42f, 0.25f);
    boxAt(0.0f, bodyHeight + 0.45f, 0.0f, 1.5f, 0.4f, 1.5f);
    for (int i = 0; i < 5; i++) legIK(i, phase);
    glPopMatrix();

    // Grace: two opposite sine waves, and a bob at twice the rate
    glPushMatrix();
    float w = phase * 2.0f * PI;
    glTranslatef(4.2f, 0.05f * fabsf(cosf(w)), 0.5f);
    glRotatef(90.0f, 0.0f, 1.0f, 0.0f);
    drawGrace(32.0f * sinf(w) * (speed > 0.0f ? 1.0f : 0.0f));
    glPopMatrix();
}

void update(void) { }
` };

S.peacock = { title: 'Peacock fan and swaying paddy', code: `${std}${P.box}${P.paint}${P.light}
float open_ = 0.0f, wind = 1.0f;
int feathers = 23;
bool play = true;

int initialize(void)
{
    glClearColor(0.62f, 0.74f, 0.76f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    setupLight();
    return 0;
}
${P.resize()}
float smooth(float t) { t = t < 0 ? 0 : (t > 1 ? 1 : t); return t * t * (3 - 2 * t); }

void feather(float length)
{
    paint(0.20f, 0.45f, 0.12f);  boxAt(0.0f, length * 0.5f, 0.0f, 0.22f, length, 0.06f);
    paint(0.10f, 0.72f, 0.74f);  boxAt(0.0f, length + 0.18f, 0.02f, 0.42f, 0.42f, 0.08f);
    paint(0.06f, 0.06f, 0.55f);  boxAt(0.0f, length + 0.18f, 0.06f, 0.22f, 0.24f, 0.08f);
}

void peacock(float t)
{
    // fan: spread the feathers evenly over an arc, centred on straight up
    float arc = 10.0f + 160.0f * t;
    for (int i = 0; i < feathers; i++)
    {
        float k = feathers > 1 ? (float)i / (feathers - 1) - 0.5f : 0.0f;    // -0.5 .. 0.5
        glPushMatrix();
        glTranslatef(0.0f, 1.5f, -0.5f);
        glRotatef(-75.0f * (1.0f - t), 1.0f, 0.0f, 0.0f);                    // lies back when closed
        glRotatef(k * arc + sinf(getTime() * 14.0f + i) * 0.8f * t, 0.0f, 0.0f, 1.0f);
        glTranslatef(0.0f, 0.3f, i * 0.004f);                                // tiny step stops z-fighting
        feather(2.6f);
        glPopMatrix();
    }
    paint(0.05f, 0.28f, 0.75f);
    boxAt(0.0f, 1.4f, 0.1f, 0.8f, 0.7f, 1.2f);
    boxAt(0.0f, 2.2f, 0.7f, 0.36f, 1.2f, 0.36f);
    boxAt(0.0f, 2.95f, 0.8f, 0.44f, 0.44f, 0.5f);
    paint(0.85f, 0.75f, 0.50f);  boxAt(0.0f, 2.92f, 1.15f, 0.16f, 0.14f, 0.3f);
    paint(0.95f, 0.95f, 0.95f);  boxAt(-0.2f, 3.0f, 0.95f, 0.1f, 0.12f, 0.12f);  boxAt(0.2f, 3.0f, 0.95f, 0.1f, 0.12f, 0.12f);
    paint(0.05f, 0.28f, 0.75f);
    for (int i = -1; i <= 1; i++) { glPushMatrix(); glTranslatef(0, 3.15f, 0.75f); glRotatef(i * 22.0f, 0, 0, 1); boxAt(0, 0.25f, 0, 0.04f, 0.5f, 0.04f); glPopMatrix(); }
    paint(0.45f, 0.45f, 0.50f);  boxAt(-0.2f, 0.5f, 0.1f, 0.09f, 1.1f, 0.09f);  boxAt(0.2f, 0.5f, 0.1f, 0.09f, 1.1f, 0.09f);
}

void render(void)
{
    GLfloat sun[] = { 0.3f, 1.0f, 0.9f, 0.0f };
    ImGui::Checkbox("Play", &play);
    ImGui::SliderFloat("Fan open", &open_, 0.0f, 1.0f);
    ImGui::SliderInt("Feathers", &feathers, 1, 41);
    ImGui::SliderFloat("Wind", &wind, 0.0f, 3.0f);
    if (play) open_ = smooth(fmodf(getTime(), 7.0f) / 2.0f) - smooth(fmodf(getTime(), 7.0f) - 5.5f);

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(1.5, 2.8, 9.5,  0.0, 2.2, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);
    paint(0.72f, 0.74f, 0.24f);
    boxAt(0.0f, -0.3f, -4.0f, 40.0f, 0.5f, 26.0f);

    peacock(open_);

    // paddy: one sine wave travels through the field. x and z shift the phase.
    for (int i = 0; i < 26; i++)
        for (int j = 0; j < 12; j++)
        {
            float x = -13.0f + i * 1.05f, z = 4.0f - j * 1.6f;
            if (fabsf(x) < 1.6f && z > -2.5f && z < 2.5f) continue;
            float sway = wind * (9.0f * sinf(getTime() * 2.2f - x * 0.5f + z * 0.3f) + 3.0f * sinf(getTime() * 5.1f + i * 7.0f));
            paint(0.38f, 0.64f + 0.05f * ((i + j) % 3), 0.20f);
            glPushMatrix();
            glTranslatef(x, 0.0f, z);
            glRotatef(sway, 0.0f, 0.0f, 1.0f);           // the pivot is the root, not the middle
            boxAt(0.0f, 0.35f, 0.0f, 0.28f, 0.75f, 0.28f);
            glPopMatrix();
        }

    // one fallen feather: it swings left and right while it sinks
    float f = fmodf(getTime(), 6.0f) / 6.0f;
    glPushMatrix();
    glTranslatef(4.0f + sinf(f * 14.0f) * 1.3f, 5.5f * (1.0f - f), 1.0f);
    glRotatef(90.0f + cosf(f * 14.0f) * 35.0f, 0.0f, 0.0f, 1.0f);
    glScalef(0.6f, 0.6f, 0.6f);
    feather(2.0f);
    glPopMatrix();
}

void update(void) { }
` };

P.plateau = `
void drawPlateau(void)
{
    for (int i = 0; i < 14; i++)                          // grass tiles
        for (int j = 0; j < 12; j++)
        {
            float k = 0.86f + 0.14f * sinf(i * 3.7f + j * 5.1f);
            paint(0.22f * k, 0.60f * k, 0.25f * k);
            boxAt(-26.0f + i * 4.0f, -0.25f, 12.0f - j * 4.0f, 4.0f, 0.5f, 4.0f);
        }
    for (int i = 0; i < 70; i++)                          // Kaas flowers
    {
        float x = fmodf(i * 7.31f, 40.0f) - 20.0f, z = 9.0f - fmodf(i * 4.77f, 34.0f);
        if (i % 3 == 0) paint(0.92f, 0.94f, 0.98f); else if (i % 3 == 1) paint(0.52f, 0.20f, 0.72f); else paint(0.92f, 0.80f, 0.16f);
        boxAt(x, 0.1f, z, 0.35f, 0.2f, 0.35f);
    }
    for (int i = 0; i < 20; i++)                          // hills at the back
    {
        float h = 5.0f + 3.0f * sinf(i * 1.1f) + 2.0f * sinf(i * 2.7f);
        paint(0.14f, 0.40f, 0.26f);
        boxAt(-38.0f + i * 4.0f, h / 2.0f, -36.0f, 4.0f, h, 4.0f);
    }
}
`;

S.sonar = { title: "Thembu's sonar vision", code: `${std}${P.box}
int sonar = 1;                       // 1 while we look through Thembu's senses
int whitePass = 0;                   // 1 while the outline is drawn

// The one place colours pass through. Grey is a dot product with the eye's sensitivity.
void paint(float r, float g, float b)
{
    if (whitePass)
        glColor3f(1.0f, 1.0f, 1.0f);
    else if (sonar)
    {
        float y = 0.299f * r + 0.587f * g + 0.114f * b;
        y = (y - 0.35f) * 1.5f + 0.35f;              // more contrast
        glColor3f(y, y, y);
    }
    else
        glColor3f(r, g, b);
}
${P.grace}${P.plateau}
int winW = 800, winH = 600;
bool autoSwitch = true, outline = true, overlay = true;
float vignette = 0.85f;

int initialize(void)
{
    glEnable(GL_DEPTH_TEST);
    glClearStencil(0);
    return 0;
}

void resize(int width, int height)
{
    winW = width;  winH = height > 0 ? height : 1;
    glViewport(0, 0, winW, winH);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(45.0f, (float)winW / winH, 0.1f, 200.0f);
    glMatrixMode(GL_MODELVIEW);
}

// white outline: mark Grace in the stencil buffer, then draw thick lines only outside the mark
void graceWithOutline(void)
{
    glEnable(GL_STENCIL_TEST);
    glStencilFunc(GL_ALWAYS, 1, 0xff);
    glStencilOp(GL_KEEP, GL_KEEP, GL_REPLACE);
    drawGrace(0.0f);

    if (outline && sonar)
    {
        glStencilFunc(GL_NOTEQUAL, 1, 0xff);
        glStencilOp(GL_KEEP, GL_KEEP, GL_KEEP);
        glPolygonMode(GL_FRONT_AND_BACK, GL_LINE);
        glLineWidth(6.0f);
        whitePass = 1;
        drawGrace(0.0f);
        whitePass = 0;
        glPolygonMode(GL_FRONT_AND_BACK, GL_FILL);
    }
    glDisable(GL_STENCIL_TEST);
}

// Everything 2D goes on top, in a 0..1 coordinate system
void begin2D(void)
{
    glMatrixMode(GL_PROJECTION);  glPushMatrix();  glLoadIdentity();  glOrtho(0, 1, 0, 1, -1, 1);
    glMatrixMode(GL_MODELVIEW);   glPushMatrix();  glLoadIdentity();
    glDisable(GL_DEPTH_TEST);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
}
void end2D(void)
{
    glDisable(GL_BLEND);
    glEnable(GL_DEPTH_TEST);
    glMatrixMode(GL_PROJECTION);  glPopMatrix();
    glMatrixMode(GL_MODELVIEW);   glPopMatrix();
}

void drawVignette(float r, float g, float b, float strength)
{
    // a ring of quads: clear in the middle, solid at the rim
    glBegin(GL_QUAD_STRIP);
    for (int i = 0; i <= 48; i++)
    {
        float a = i * 2.0f * PI / 48.0f;
        glColor4f(r, g, b, 0.0f);      glVertex2f(0.5f + cosf(a) * 0.34f, 0.5f + sinf(a) * 0.34f);
        glColor4f(r, g, b, strength);  glVertex2f(0.5f + cosf(a) * 0.78f, 0.5f + sinf(a) * 0.78f);
    }
    glEnd();
}

void render(void)
{
    ImGui::Checkbox("Switch automatically", &autoSwitch);
    ImGui::Checkbox("Stencil outline", &outline);
    ImGui::Checkbox("2D overlay", &overlay);
    ImGui::SliderFloat("Vignette", &vignette, 0.0f, 1.0f);
    if (ImGui::Button("Toggle sonar")) { autoSwitch = false; sonar = !sonar; }
    if (autoSwitch) sonar = fmodf(getTime(), 5.0f) < 3.2f;

    if (sonar) glClearColor(0.42f, 0.42f, 0.42f, 1.0f); else glClearColor(0.62f, 0.75f, 0.80f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT | GL_STENCIL_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(sinf(getTime() * 0.3f) * 2.0f, 2.4f, 10.0f,  0.0, 1.8, 0.0,  0.0, 1.0, 0.0);
    drawPlateau();
    graceWithOutline();

    if (sonar && overlay)
    {
        begin2D();
        drawVignette(0.0f, 0.0f, 0.0f, vignette);

        // scan lines jump to new places 12 times a second
        int tick = (int)(getTime() * 12.0f);
        glLineWidth(2.0f);
        glBegin(GL_LINES);
        for (int i = 0; i < 6; i++)
        {
            float y = fmodf(sinf(tick * 12.99f + i * 78.2f) * 437.5f, 1.0f);
            if (y < 0.0f) y += 1.0f;
            float x = fmodf(i * 0.37f + tick * 0.11f, 0.4f);
            glColor4f(1.0f, 1.0f, 1.0f, 0.55f);
            glVertex2f(x, y);  glVertex2f(x + 0.6f, y);
        }
        glEnd();

        // the sound pulse: a ring that expands from the centre
        float k = fmodf(getTime(), 1.1f) / 1.1f;
        glLineWidth(3.0f);
        glColor4f(1.0f, 1.0f, 1.0f, 0.5f * (1.0f - k));
        glBegin(GL_LINE_LOOP);
        for (int i = 0; i < 60; i++)
            glVertex2f(0.5f + cosf(i * PI / 30.0f) * k * 0.6f * winH / winW, 0.5f + sinf(i * PI / 30.0f) * k * 0.6f);
        glEnd();
        end2D();
    }
}

void update(void) { }
` };

S.montage = { title: 'Crossfade, flash and memory frame', code: `${std}${P.box}${P.paint}${P.light}${P.thembu}${P.plateau}
int winW = 800, winH = 600;
GLuint screenTex = 0;
float t = 0.0f;
bool play = true;

int initialize(void)
{
    glEnable(GL_DEPTH_TEST);
    setupLight();
    glGenTextures(1, &screenTex);
    glBindTexture(GL_TEXTURE_2D, screenTex);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP);
    return 0;
}

void resize(int width, int height)
{
    winW = width;  winH = height > 0 ? height : 1;
    glViewport(0, 0, winW, winH);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(45.0f, (float)winW / winH, 0.1f, 200.0f);
    glMatrixMode(GL_MODELVIEW);
}

void sceneA(void)                     // Thembu on the plateau
{
    GLfloat sun[] = { 0.4f, 1.0f, 0.6f, 0.0f };
    glClearColor(0.60f, 0.74f, 0.80f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(4.0, 3.5, 11.0,  0.0, 1.5, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);
    drawPlateau();
    glTranslatef(0.0f, 0.65f, 0.0f);
    drawThembu(getTime() * 4.0f, 1.0f);
}

void sceneB(void)                     // terraces at sunset
{
    GLfloat sun[] = { -0.8f, 0.5f, 0.6f, 0.0f };
    glClearColor(0.70f, 0.52f, 0.78f, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    gluLookAt(sinf(getTime() * 0.2f) * 6.0f, 9.0f, 20.0f,  0.0, 2.0, 0.0,  0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);
    for (int i = 0; i < 9; i++)
        for (int j = 0; j < 14; j++)
        {
            paint(0.62f - i * 0.03f, 0.42f + 0.05f * ((i + j) % 2), 0.30f + i * 0.02f);
            boxAt(-19.5f + j * 3.0f, i * 0.5f - 1.0f, 8.0f - i * 3.0f, 3.0f, 1.0f, 3.0f);
        }
}

void begin2D(void)
{
    glMatrixMode(GL_PROJECTION);  glPushMatrix();  glLoadIdentity();  glOrtho(0, 1, 0, 1, -1, 1);
    glMatrixMode(GL_MODELVIEW);   glPushMatrix();  glLoadIdentity();
    glDisable(GL_DEPTH_TEST);  glDisable(GL_LIGHTING);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
}
void end2D(void)
{
    glDisable(GL_BLEND);
    glEnable(GL_DEPTH_TEST);  glEnable(GL_LIGHTING);
    glMatrixMode(GL_PROJECTION);  glPopMatrix();
    glMatrixMode(GL_MODELVIEW);   glPopMatrix();
}
void fullQuad(void)
{
    glBegin(GL_QUADS);
    glTexCoord2f(0, 0); glVertex2f(0, 0);  glTexCoord2f(1, 0); glVertex2f(1, 0);
    glTexCoord2f(1, 1); glVertex2f(1, 1);  glTexCoord2f(0, 1); glVertex2f(0, 1);
    glEnd();
}

void render(void)
{
    ImGui::Checkbox("Play", &play);
    ImGui::SliderFloat("Crossfade A to B", &t, 0.0f, 1.0f);
    if (play) t = 0.5f - 0.5f * cosf(getTime() * 0.9f);

    // 1. draw A and keep a copy of the screen
    if (t < 1.0f)
    {
        sceneA();
        glBindTexture(GL_TEXTURE_2D, screenTex);
        glCopyTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, 0, 0, winW, winH, 0);
    }
    // 2. draw B normally
    if (t > 0.0f) sceneB();

    // 3. lay the copy of A over B with alpha = 1 - t
    begin2D();
    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, screenTex);
    glColor4f(1.0f, 1.0f, 1.0f, 1.0f - t);
    if (t < 1.0f) fullQuad();
    glDisable(GL_TEXTURE_2D);

    // 4. white memory frame
    glBegin(GL_QUAD_STRIP);
    for (int i = 0; i <= 48; i++)
    {
        float a = i * 2.0f * PI / 48.0f;
        glColor4f(1, 1, 1, 0.0f);  glVertex2f(0.5f + cosf(a) * 0.36f, 0.5f + sinf(a) * 0.36f);
        glColor4f(1, 1, 1, 1.0f);  glVertex2f(0.5f + cosf(a) * 0.72f, 0.5f + sinf(a) * 0.72f);
    }
    glEnd();

    // 5. white flash every 7 s, like the jump to space at 0:33
    float f = fmodf(getTime(), 7.0f);
    if (f < 0.6f) { glColor4f(1, 1, 1, 1.0f - f / 0.6f); fullQuad(); }
    end2D();
}

void update(void) { }
` };

S.subtitles = { title: 'Marathi subtitles and credits', code: `${std}${P.box}
typedef struct Line { const char* marathi; const char* english; float from, to; } Line;

Line lines[2] = {
    { "सांगण्यापेक्षा दाखवलं तर?", "What if I show you, instead of telling?", 0.5f, 4.0f },
    { "", "Grace... what happened?", 4.8f, 7.5f }
};
const char* credits[5] = { "DS DEMO", "Grace & Thembu", "सरीवर सर", "Blend Group", "RTR 7" };

GLuint mrTex[2], enTex[2], crTex[5];
int mrW[2], mrH[2], enW[2], enH[2], crW[5], crH[5];
int winW = 800, winH = 600;

int initialize(void)
{
    glClearColor(0.0f, 0.0f, 0.0f, 1.0f);
    for (int i = 0; i < 2; i++)
    {
        // Windows draws the text (so joined letters are right) and we keep it as a texture
        loadTextTexture(lines[i].marathi, 44, &mrTex[i], &mrW[i], &mrH[i]);
        loadTextTexture(lines[i].english, 28, &enTex[i], &enW[i], &enH[i]);
    }
    for (int i = 0; i < 5; i++)
        loadTextTexture(credits[i], i == 0 ? 60 : 38, &crTex[i], &crW[i], &crH[i]);
    return 0;
}

void resize(int width, int height)
{
    winW = width;  winH = height > 0 ? height : 1;
    glViewport(0, 0, winW, winH);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    glOrtho(0, winW, 0, winH, -1, 1);            // 1 unit = 1 pixel
    glMatrixMode(GL_MODELVIEW);
}

void textAt(GLuint tex, float cx, float cy, float w, float h, float r, float g, float b, float a)
{
    glBindTexture(GL_TEXTURE_2D, tex);
    glColor4f(r, g, b, a);
    glBegin(GL_QUADS);
    glTexCoord2f(0, 0); glVertex2f(cx - w / 2, cy - h / 2);
    glTexCoord2f(1, 0); glVertex2f(cx + w / 2, cy - h / 2);
    glTexCoord2f(1, 1); glVertex2f(cx + w / 2, cy + h / 2);
    glTexCoord2f(0, 1); glVertex2f(cx - w / 2, cy + h / 2);
    glEnd();
}

void shadowText(GLuint tex, float cx, float cy, float w, float h, float a)
{
    textAt(tex, cx + 2, cy - 2, w, h, 0, 0, 0, a);       // dark copy underneath
    textAt(tex, cx, cy, w, h, 1.0f, 0.95f, 0.82f, a);
}

float fadeInOut(float t, float from, float to)
{
    float a = (t - from) / 0.35f, b = (to - t) / 0.35f, m = a < b ? a : b;
    return m < 0 ? 0 : (m > 1 ? 1 : m);
}

void render(void)
{
    float t = fmodf(getTime(), 16.0f), s = winH / 700.0f;
    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();

    if (t < 8.0f)                                // a plain dusk gradient behind the subtitles
    {
        glBegin(GL_QUADS);
        glColor3f(0.55f, 0.38f, 0.28f);  glVertex2f(0, 0);  glVertex2f(winW, 0);
        glColor3f(0.14f, 0.40f, 0.48f);  glVertex2f(winW, winH);  glVertex2f(0, winH);
        glEnd();
    }

    glEnable(GL_TEXTURE_2D);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    if (t < 8.0f)
    {
        for (int i = 0; i < 2; i++)
        {
            float a = fadeInOut(t, lines[i].from, lines[i].to);
            if (a <= 0.0f) continue;
            shadowText(mrTex[i], winW / 2.0f, winH * 0.20f, mrW[i] * s, mrH[i] * s, a);
            shadowText(enTex[i], winW / 2.0f, winH * 0.11f, enW[i] * s, enH[i] * s, a);
        }
    }
    else
        for (int i = 0; i < 5; i++)              // credits roll upwards
        {
            float y = -60.0f * s + (t - 8.0f) * 130.0f * s - i * 95.0f * s;
            textAt(crTex[i], winW / 2.0f, y, crW[i] * s, crH[i] * s, 1, 1, 1, 1);
        }
    glDisable(GL_BLEND);
    glDisable(GL_TEXTURE_2D);
}

void update(void) { }
` };

S.director = { title: 'The director: scenes on a timeline', code: `${std}${P.box}${P.paint}${P.light}
typedef struct Scene { const char* name; float start, end; int id; } Scene;

// times are from your storyboard, in seconds of the song
Scene scenes[] = {
    { "Erid: what is your Earth like?",   0.0f,  32.0f, 0 },
    { "Space",                           33.0f,  45.0f, 1 },
    { "Kaas plateau and landing",        45.0f,  72.0f, 2 },
    { "Sahyadri turns green",            72.0f,  96.0f, 3 },
    { "Sonar vision",                    96.0f, 101.0f, 4 },
    { "Rain",                           101.0f, 122.0f, 2 },
    { "Peacock and fields",             122.0f, 156.0f, 5 },
    { "Paddy to sunset",                156.0f, 196.0f, 5 },
    { "Waterfall and steps",            196.0f, 253.0f, 3 },
    { "Back on Erid",                   253.0f, 273.0f, 0 },
    { "Memory montage",                 273.0f, 298.0f, 6 },
    { "Credits",                        298.0f, 310.0f, 7 }
};
#define COUNT (int)(sizeof(scenes) / sizeof(Scene))

float songTime = 0.0f, rate = 8.0f, lastTime = 0.0f;
bool play = true;
int current = -1;
int winW = 800, winH = 600;

int initialize(void)
{
    glEnable(GL_DEPTH_TEST);
    setupLight();
    return 0;
}

void resize(int width, int height)
{
    winW = width;  winH = height > 0 ? height : 1;
    glViewport(0, 0, winW, winH);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(45.0f, (float)winW / winH, 0.1f, 200.0f);
    glMatrixMode(GL_MODELVIEW);
}

int findScene(float t)
{
    for (int i = COUNT - 1; i >= 0; i--) if (t >= scenes[i].start) return i;
    return 0;
}

// placeholder sets: replace each case with your own scene function
void drawScene(int id, float local)
{
    float c[8][3] = { { .62f, .42f, .28f }, { .02f, .02f, .05f }, { .45f, .62f, .70f }, { .35f, .62f, .50f }, { .35f, .35f, .35f }, { .62f, .74f, .40f }, { .92f, .92f, .92f }, { 0, 0, 0 } };
    glClearColor(c[id][0], c[id][1], c[id][2], 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    GLfloat sun[] = { 0.4f, 1.0f, 0.6f, 0.0f };
    gluLookAt(sinf(local * 0.15f) * 8.0f, 5.0f, 16.0f,  0, 1, 0,  0, 1, 0);
    glLightfv(GL_LIGHT0, GL_POSITION, sun);
    if (id == 7) return;
    srand(id * 31 + 5);                          // same seed, same set, every frame
    for (int i = 0; i < 60; i++)
    {
        float x = (rand() % 240) / 10.0f - 12.0f, z = (rand() % 240) / 10.0f - 14.0f, h = 0.6f + (rand() % 30) / 10.0f;
        paint(c[id][0] * 0.7f + 0.1f, c[id][1] * 0.8f + 0.12f, c[id][2] * 0.7f + 0.08f);
        boxAt(x, h / 2, z, 1.6f, h, 1.6f);
    }
}

void render(void)
{
    ImGui::Checkbox("Play", &play);
    if (ImGui::SliderFloat("Song time (s)", &songTime, 0.0f, 310.0f)) play = false;
    ImGui::SliderFloat("Speed", &rate, 0.5f, 30.0f);

    int i = findScene(songTime);
    if (i != current) { current = i; printf("%6.1f s  ->  %s\\n", songTime, scenes[i].name); }
    float local = songTime - scenes[i].start;        // each scene starts at its own zero
    drawScene(scenes[i].id, local);

    // fade through black at every cut
    float left = scenes[i].end - songTime, edge = local < left ? local : left, a = 1.0f - edge / 1.0f;
    glMatrixMode(GL_PROJECTION);  glPushMatrix();  glLoadIdentity();  glOrtho(0, 310, 0, 100, -1, 1);
    glMatrixMode(GL_MODELVIEW);   glLoadIdentity();
    glDisable(GL_DEPTH_TEST);  glDisable(GL_LIGHTING);
    if (a > 0.0f)
    {
        glEnable(GL_BLEND);  glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
        glColor4f(0, 0, 0, a > 1 ? 1 : a);
        glRectf(0, 0, 310, 100);
        glDisable(GL_BLEND);
    }
    for (int k = 0; k < COUNT; k++)                  // timeline bar
    {
        float s = k == i ? 1.0f : 0.55f;
        glColor3f((0.25f + 0.5f * (k % 2)) * s, (0.62f - 0.2f * (k % 2)) * s, (0.35f - 0.1f * (k % 2)) * s);
        glRectf(scenes[k].start, 2, scenes[k].end, 6);
    }
    glColor3f(1, 1, 1);
    glRectf(songTime - 0.6f, 1, songTime + 0.6f, 8);
    glEnable(GL_DEPTH_TEST);  glEnable(GL_LIGHTING);
    glMatrixMode(GL_PROJECTION);  glPopMatrix();
    glMatrixMode(GL_MODELVIEW);

    ImGui::Text("%s   (local %.1f s)", scenes[i].name, local);
}

void update(void)
{
    float now = getTime(), dt = now - lastTime;
    lastTime = now;
    if (play) songTime = fmodf(songTime + dt * rate, 310.0f);
}
` };

S.minidemo = { title: 'Mini demo: Grace & Thembu in the rain', code: `${std}${P.box}
int sonar = 0;
void paint(float r, float g, float b)
{
    if (sonar) { float y = 0.299f * r + 0.587f * g + 0.114f * b; y = y * 1.35f - 0.08f; glColor3f(y, y, y); }
    else glColor3f(r, g, b);
}
${P.light}${P.thembu}${P.grace}${P.plateau}
#define DROPS 900
float drop[DROPS][4];
GLuint world = 0, greyWorld = 0;
float lastTime = 0.0f;
int winW = 800, winH = 600;

float rnd(float a, float b) { return a + (b - a) * (rand() / (float)RAND_MAX); }
float smooth(float a, float b, float t) { t = (t - a) / (b - a); t = t < 0 ? 0 : (t > 1 ? 1 : t); return t * t * (3 - 2 * t); }

int initialize(void)
{
    glEnable(GL_DEPTH_TEST);
    setupLight();
    for (int i = 0; i < DROPS; i++) { drop[i][0] = rnd(-18, 18); drop[i][1] = rnd(0, 13); drop[i][2] = rnd(-22, 9); drop[i][3] = rnd(13, 19); }

    // the ground never changes, so compile it once in colour and once in grey
    world = glGenLists(2);
    greyWorld = world + 1;
    glNewList(world, GL_COMPILE);      drawPlateau();  glEndList();
    sonar = 1;
    glNewList(greyWorld, GL_COMPILE);  drawPlateau();  glEndList();
    sonar = 0;
    return 0;
}

void resize(int width, int height)
{
    winW = width;  winH = height > 0 ? height : 1;
    glViewport(0, 0, winW, winH);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(42.0f, (float)winW / winH, 0.1f, 200.0f);
    glMatrixMode(GL_MODELVIEW);
}

void render(void)
{
    float t = fmodf(getTime(), 24.0f);
    float rain = smooth(5.0f, 8.0f, t) - smooth(20.0f, 23.0f, t);      // how hard it rains
    sonar = (t > 10.0f && t < 13.0f);                                  // Thembu listens to the rain

    GLfloat fog[4] = { 0.62f - 0.40f * rain, 0.76f - 0.44f * rain, 0.82f - 0.40f * rain, 1.0f };
    if (sonar) fog[0] = fog[1] = fog[2] = 0.30f;
    glClearColor(fog[0], fog[1], fog[2], 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glEnable(GL_FOG);
    glFogi(GL_FOG_MODE, GL_EXP2);
    glFogf(GL_FOG_DENSITY, 0.012f + 0.016f * rain);
    glFogfv(GL_FOG_COLOR, fog);

    // camera eases from a wide shot to the pair
    float k = smooth(0.0f, 6.0f, t);
    glLoadIdentity();
    gluLookAt(12.0f - 8.0f * k, 7.0f - 3.6f * k, 22.0f - 10.0f * k,  0.0f, 1.6f, 0.0f,  0.0, 1.0, 0.0);

    GLfloat sun[] = { 0.4f, 1.0f, 0.6f, 0.0f };
    GLfloat dif[] = { 0.85f - 0.45f * rain, 0.82f - 0.40f * rain, 0.75f - 0.28f * rain, 1.0f };
    glLightfv(GL_LIGHT0, GL_POSITION, sun);
    glLightfv(GL_LIGHT0, GL_DIFFUSE, dif);

    glCallList(sonar ? greyWorld : world);

    float walk = 1.0f - smooth(5.0f, 6.0f, t);                         // they stop when the rain starts
    glPushMatrix();
    glTranslatef(-2.2f - 6.0f * (1.0f - smooth(0.0f, 5.5f, t)), 0.65f, 0.0f);
    glRotatef(60.0f, 0.0f, 1.0f, 0.0f);
    drawThembu(t * 7.0f, walk);
    glPopMatrix();

    glPushMatrix();
    glTranslatef(2.6f - 6.0f * (1.0f - smooth(0.0f, 5.5f, t)), 0.0f, 0.8f);
    float jump = rain > 0.9f && !sonar ? fabsf(sinf(t * 5.0f)) * 0.6f : 0.0f;
    glTranslatef(0.0f, jump, 0.0f);
    glRotatef(90.0f - 90.0f * smooth(5.0f, 6.5f, t), 0.0f, 1.0f, 0.0f);
    drawGrace(walk * 32.0f * sinf(t * 7.0f));
    glPopMatrix();

    // rain
    glDisable(GL_LIGHTING);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(GL_FALSE);
    glLineWidth(1.5f);
    glBegin(GL_LINES);
    for (int i = 0; i < (int)(DROPS * rain); i++)
    {
        glColor4f(0.85f, 0.93f, 1.0f, 0.0f);  glVertex3f(drop[i][0] - 0.1f, drop[i][1] + 0.7f, drop[i][2]);
        glColor4f(0.85f, 0.93f, 1.0f, 0.7f);  glVertex3f(drop[i][0], drop[i][1], drop[i][2]);
    }
    glEnd();
    glDepthMask(GL_TRUE);

    // screen overlay: sonar vignette, lightning, fade at the loop point
    glDisable(GL_FOG);
    glDisable(GL_DEPTH_TEST);
    glMatrixMode(GL_PROJECTION);  glPushMatrix();  glLoadIdentity();  glOrtho(0, 1, 0, 1, -1, 1);
    glMatrixMode(GL_MODELVIEW);   glLoadIdentity();
    if (sonar)
    {
        glBegin(GL_QUAD_STRIP);
        for (int i = 0; i <= 40; i++)
        {
            float a = i * PI / 20.0f;
            glColor4f(0, 0, 0, 0.0f);  glVertex2f(0.5f + cosf(a) * 0.32f, 0.5f + sinf(a) * 0.32f);
            glColor4f(0, 0, 0, 0.9f);  glVertex2f(0.5f + cosf(a) * 0.76f, 0.5f + sinf(a) * 0.76f);
        }
        glEnd();
    }
    float flash = t > 9.6f && t < 10.0f ? 1.0f - (t - 9.6f) / 0.4f : 0.0f;
    float black = 1.0f - smooth(0.0f, 1.0f, t) + smooth(23.0f, 24.0f, t);
    if (flash > 0.0f) { glColor4f(1, 1, 1, flash * 0.9f);  glRectf(0, 0, 1, 1); }
    if (black > 0.0f) { glColor4f(0, 0, 0, black);         glRectf(0, 0, 1, 1); }
    glMatrixMode(GL_PROJECTION);  glPopMatrix();
    glMatrixMode(GL_MODELVIEW);
    glDisable(GL_BLEND);
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_LIGHTING);
}

void update(void)
{
    float now = getTime(), dt = now - lastTime;
    lastTime = now;
    if (dt > 0.05f) dt = 0.05f;
    for (int i = 0; i < DROPS; i++)
    {
        drop[i][1] -= drop[i][3] * dt;
        drop[i][0] += 2.0f * dt;
        if (drop[i][1] < 0.0f) { drop[i][0] = rnd(-18, 18); drop[i][1] = 13.0f; }
    }
}
` };

S.blank = { title: 'Blank program', code: `${std}
int initialize(void)
{
    glClearColor(0.10f, 0.14f, 0.16f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    return 0;
}
${P.resize()}
void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    glTranslatef(0.0f, 0.0f, -5.0f);

    // your code here
}

void update(void) { }
` };
})(window);
