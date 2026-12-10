// math3d.h - vectors, quaternions, matrices, rays and boxes.
// Right handed, Y up, a camera looks along -Z. Matrices are column-major, like OpenGL.
// Lessons: vectors, transforms, quaternion, picking, culling
#pragma once
#include <math.h>
#include <algorithm>

const float PI = 3.14159265358979f;
inline float radians(float d) { return d * PI / 180.0f; }
inline float degrees(float r) { return r * 180.0f / PI; }
inline float clamp(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
inline float mix(float a, float b, float t) { return a + (b - a) * t; }

struct Vec3
{
    float x = 0, y = 0, z = 0;
    Vec3() {}
    Vec3(float x, float y, float z) : x(x), y(y), z(z) {}
    float& operator[](int i) { return (&x)[i]; }
    float operator[](int i) const { return (&x)[i]; }
};
inline Vec3 operator+(Vec3 a, Vec3 b) { return { a.x + b.x, a.y + b.y, a.z + b.z }; }
inline Vec3 operator-(Vec3 a, Vec3 b) { return { a.x - b.x, a.y - b.y, a.z - b.z }; }
inline Vec3 operator*(Vec3 a, Vec3 b) { return { a.x * b.x, a.y * b.y, a.z * b.z }; }
inline Vec3 operator*(Vec3 a, float s) { return { a.x * s, a.y * s, a.z * s }; }
inline Vec3 operator-(Vec3 a) { return { -a.x, -a.y, -a.z }; }
inline Vec3& operator+=(Vec3& a, Vec3 b) { a = a + b; return a; }
inline Vec3& operator-=(Vec3& a, Vec3 b) { a = a - b; return a; }
inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) { return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; }
inline float length(Vec3 a) { return sqrtf(dot(a, a)); }
inline Vec3 normalize(Vec3 a) { float n = length(a); return n > 1e-6f ? a * (1.0f / n) : Vec3(0, 0, 0); }
inline Vec3 mix(Vec3 a, Vec3 b, float t) { return a + (b - a) * t; }

struct Vec4 { float x = 0, y = 0, z = 0, w = 0; };

// ---------------------------------------------------------------- quaternion: a rotation in four numbers
struct Quat
{
    float x = 0, y = 0, z = 0, w = 1;
    static Quat axisAngle(Vec3 axis, float angle)
    {
        Vec3 a = normalize(axis) * sinf(angle * 0.5f);
        Quat q; q.x = a.x; q.y = a.y; q.z = a.z; q.w = cosf(angle * 0.5f);
        return q;
    }
};
inline Quat operator*(Quat a, Quat b)       // first b, then a, the same order as matrices
{
    Quat q;
    q.x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y;
    q.y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x;
    q.z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w;
    q.w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
    return q;
}
inline Quat normalize(Quat q)
{
    float n = sqrtf(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
    if (n < 1e-6f) return Quat();
    q.x /= n; q.y /= n; q.z /= n; q.w /= n;
    return q;
}
inline Quat conjugate(Quat q) { q.x = -q.x; q.y = -q.y; q.z = -q.z; return q; }
inline Vec3 rotate(Quat q, Vec3 v)
{
    Vec3 u(q.x, q.y, q.z), t = cross(u, v) * 2.0f;
    return v + t * q.w + cross(u, t);
}
inline Quat slerp(Quat a, Quat b, float t)
{
    float d = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
    if (d < 0) { b.x = -b.x; b.y = -b.y; b.z = -b.z; b.w = -b.w; d = -d; }     // take the short way round
    float ka = 1.0f - t, kb = t;
    if (d < 0.9995f)
    {
        float angle = acosf(d), s = sinf(angle);
        ka = sinf((1.0f - t) * angle) / s;
        kb = sinf(t * angle) / s;
    }
    Quat q;
    q.x = a.x * ka + b.x * kb; q.y = a.y * ka + b.y * kb; q.z = a.z * ka + b.z * kb; q.w = a.w * ka + b.w * kb;
    return normalize(q);
}
// Degrees around X, Y and Z, applied in the order Z, X, Y (what Unity shows in its Inspector)
inline Quat fromEuler(Vec3 d)
{
    return Quat::axisAngle({ 0, 1, 0 }, radians(d.y)) * Quat::axisAngle({ 1, 0, 0 }, radians(d.x)) * Quat::axisAngle({ 0, 0, 1 }, radians(d.z));
}
inline Vec3 toEuler(Quat q)
{
    float m12 = 2 * (q.y * q.z - q.w * q.x);
    float x = asinf(clamp(-m12, -1.0f, 1.0f));
    if (fabsf(m12) > 0.9999f)               // looking straight up or down: Y and Z turn the same way (gimbal lock)
        return { degrees(x), degrees(atan2f(-2 * (q.x * q.z - q.w * q.y), 1 - 2 * (q.y * q.y + q.z * q.z))), 0 };
    float y = atan2f(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
    float z = atan2f(2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z));
    return { degrees(x), degrees(y), degrees(z) };
}
inline Quat lookRotation(Vec3 forward)      // turns -Z towards "forward"
{
    Vec3 f = normalize(forward);
    return Quat::axisAngle({ 0, 1, 0 }, atan2f(-f.x, -f.z)) * Quat::axisAngle({ 1, 0, 0 }, asinf(clamp(f.y, -1.0f, 1.0f)));
}

// ---------------------------------------------------------------- 4 x 4 matrix
struct Mat4
{
    float m[16] = { 1, 0, 0, 0,  0, 1, 0, 0,  0, 0, 1, 0,  0, 0, 0, 1 };
    Vec3 column(int c) const { return { m[c * 4], m[c * 4 + 1], m[c * 4 + 2] }; }
};
inline Mat4 operator*(const Mat4& a, const Mat4& b)
{
    Mat4 r;
    for (int c = 0; c < 4; c++)
        for (int i = 0; i < 4; i++)
            r.m[c * 4 + i] = a.m[i] * b.m[c * 4] + a.m[4 + i] * b.m[c * 4 + 1] + a.m[8 + i] * b.m[c * 4 + 2] + a.m[12 + i] * b.m[c * 4 + 3];
    return r;
}
inline Vec4 operator*(const Mat4& a, Vec4 v)
{
    Vec4 r;
    r.x = a.m[0] * v.x + a.m[4] * v.y + a.m[8] * v.z + a.m[12] * v.w;
    r.y = a.m[1] * v.x + a.m[5] * v.y + a.m[9] * v.z + a.m[13] * v.w;
    r.z = a.m[2] * v.x + a.m[6] * v.y + a.m[10] * v.z + a.m[14] * v.w;
    r.w = a.m[3] * v.x + a.m[7] * v.y + a.m[11] * v.z + a.m[15] * v.w;
    return r;
}
inline Vec3 transformPoint(const Mat4& a, Vec3 p) { Vec4 r = a * Vec4{ p.x, p.y, p.z, 1 }; return { r.x, r.y, r.z }; }
inline Vec3 transformVector(const Mat4& a, Vec3 p) { Vec4 r = a * Vec4{ p.x, p.y, p.z, 0 }; return { r.x, r.y, r.z }; }

inline Mat4 compose(Vec3 position, Quat q, Vec3 scale)      // translate * rotate * scale
{
    Mat4 r;
    Vec3 x = rotate(q, { scale.x, 0, 0 }), y = rotate(q, { 0, scale.y, 0 }), z = rotate(q, { 0, 0, scale.z });
    r.m[0] = x.x; r.m[1] = x.y; r.m[2] = x.z;
    r.m[4] = y.x; r.m[5] = y.y; r.m[6] = y.z;
    r.m[8] = z.x; r.m[9] = z.y; r.m[10] = z.z;
    r.m[12] = position.x; r.m[13] = position.y; r.m[14] = position.z;
    return r;
}
inline Mat4 perspective(float fovDegrees, float aspect, float zn, float zf)
{
    Mat4 r;
    float f = 1.0f / tanf(radians(fovDegrees) * 0.5f);
    r.m[0] = f / aspect; r.m[5] = f; r.m[10] = (zf + zn) / (zn - zf); r.m[11] = -1; r.m[14] = 2 * zf * zn / (zn - zf); r.m[15] = 0;
    return r;
}
inline Mat4 orthographic(float half, float zn, float zf)
{
    Mat4 r;
    r.m[0] = r.m[5] = 1.0f / half; r.m[10] = -2 / (zf - zn); r.m[14] = -(zf + zn) / (zf - zn);
    return r;
}
inline Mat4 lookAt(Vec3 eye, Vec3 target, Vec3 up)
{
    Vec3 f = normalize(target - eye), s = normalize(cross(f, up)), u = cross(s, f);
    Mat4 r;
    r.m[0] = s.x; r.m[4] = s.y; r.m[8] = s.z;  r.m[12] = -dot(s, eye);
    r.m[1] = u.x; r.m[5] = u.y; r.m[9] = u.z;  r.m[13] = -dot(u, eye);
    r.m[2] = -f.x; r.m[6] = -f.y; r.m[10] = -f.z; r.m[14] = dot(f, eye);
    return r;
}
inline Mat4 inverse(const Mat4& a)          // Gauss-Jordan elimination with row swaps
{
    float w[4][8];
    for (int r = 0; r < 4; r++)
        for (int c = 0; c < 8; c++) w[r][c] = c < 4 ? a.m[c * 4 + r] : (c - 4 == r ? 1.0f : 0.0f);
    for (int i = 0; i < 4; i++)
    {
        int best = i;
        for (int r = i + 1; r < 4; r++) if (fabsf(w[r][i]) > fabsf(w[best][i])) best = r;
        for (int c = 0; c < 8; c++) std::swap(w[i][c], w[best][c]);
        float p = w[i][i];
        if (fabsf(p) < 1e-12f) return Mat4();
        for (int c = 0; c < 8; c++) w[i][c] /= p;
        for (int r = 0; r < 4; r++)
            if (r != i) { float k = w[r][i]; for (int c = 0; c < 8; c++) w[r][c] -= k * w[i][c]; }
    }
    Mat4 out;
    for (int r = 0; r < 4; r++) for (int c = 0; c < 4; c++) out.m[c * 4 + r] = w[r][c + 4];
    return out;
}
inline void decompose(const Mat4& a, Vec3& position, Quat& q, Vec3& scale)
{
    position = a.column(3);
    Vec3 x = a.column(0), y = a.column(1), z = a.column(2);
    scale = { length(x), length(y), length(z) };
    if (dot(cross(x, y), z) < 0) scale.x = -scale.x;        // mirrored
    x = x * (scale.x != 0 ? 1 / scale.x : 0); y = y * (scale.y != 0 ? 1 / scale.y : 0); z = z * (scale.z != 0 ? 1 / scale.z : 0);
    float t = x.x + y.y + z.z;
    if (t > 0)                  { float s = sqrtf(t + 1) * 2;               q.w = s / 4; q.x = (y.z - z.y) / s; q.y = (z.x - x.z) / s; q.z = (x.y - y.x) / s; }
    else if (x.x > y.y && x.x > z.z) { float s = sqrtf(1 + x.x - y.y - z.z) * 2; q.w = (y.z - z.y) / s; q.x = s / 4; q.y = (y.x + x.y) / s; q.z = (z.x + x.z) / s; }
    else if (y.y > z.z)         { float s = sqrtf(1 + y.y - x.x - z.z) * 2; q.w = (z.x - x.z) / s; q.x = (y.x + x.y) / s; q.y = s / 4; q.z = (z.y + y.z) / s; }
    else                        { float s = sqrtf(1 + z.z - x.x - y.y) * 2; q.w = (x.y - y.x) / s; q.x = (z.x + x.z) / s; q.y = (z.y + y.z) / s; q.z = s / 4; }
    q = normalize(q);
}

// ---------------------------------------------------------------- shapes
struct Ray { Vec3 origin, direction; };

struct Box                                  // axis aligned: just two corners
{
    Vec3 low = { 1e30f, 1e30f, 1e30f }, high = { -1e30f, -1e30f, -1e30f };
    void add(Vec3 p) { for (int i = 0; i < 3; i++) { low[i] = std::min(low[i], p[i]); high[i] = std::max(high[i], p[i]); } }
    Vec3 center() const { return (low + high) * 0.5f; }
    Vec3 half() const { return (high - low) * 0.5f; }
};
inline Box transformBox(const Mat4& m, const Box& b)
{
    Box r;
    for (int i = 0; i < 8; i++)
        r.add(transformPoint(m, { i & 1 ? b.high.x : b.low.x, i & 2 ? b.high.y : b.low.y, i & 4 ? b.high.z : b.low.z }));
    return r;
}
// Slab test. Returns the distance along the ray, or -1 for a miss
inline float rayBox(const Ray& ray, const Box& b)
{
    float t0 = 0, t1 = 1e30f;
    for (int i = 0; i < 3; i++)
    {
        if (fabsf(ray.direction[i]) < 1e-8f) { if (ray.origin[i] < b.low[i] || ray.origin[i] > b.high[i]) return -1; continue; }
        float a = (b.low[i] - ray.origin[i]) / ray.direction[i], c = (b.high[i] - ray.origin[i]) / ray.direction[i];
        t0 = std::max(t0, std::min(a, c));
        t1 = std::min(t1, std::max(a, c));
    }
    return t0 <= t1 ? t0 : -1;
}
inline float rayPlane(const Ray& ray, Vec3 point, Vec3 normal)
{
    float d = dot(ray.direction, normal);
    return fabsf(d) < 1e-6f ? -1 : dot(point - ray.origin, normal) / d;
}

// The six planes of what a camera sees, read straight from the view-projection matrix (Gribb and Hartmann)
struct Frustum
{
    Vec4 plane[6];
    explicit Frustum(const Mat4& vp)
    {
        for (int i = 0; i < 6; i++)
        {
            int row = i / 2; float s = i % 2 ? -1.0f : 1.0f;
            Vec4 p = { vp.m[3] + s * vp.m[row], vp.m[7] + s * vp.m[4 + row], vp.m[11] + s * vp.m[8 + row], vp.m[15] + s * vp.m[12 + row] };
            float n = sqrtf(p.x * p.x + p.y * p.y + p.z * p.z);
            plane[i] = { p.x / n, p.y / n, p.z / n, p.w / n };
        }
    }
    bool sees(const Box& b) const
    {
        Vec3 c = b.center(), h = b.half();
        for (const Vec4& p : plane)
        {
            float reach = fabsf(p.x) * h.x + fabsf(p.y) * h.y + fabsf(p.z) * h.z;
            if (p.x * c.x + p.y * c.y + p.z * c.z + p.w < -reach) return false;     // completely behind one plane
        }
        return true;
    }
};
