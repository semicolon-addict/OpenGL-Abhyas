// core.h - small things every module uses: the log, the frame arena, the profiler, a random number.
// Lessons: ring buffer (stackqueue), memory, profiler (loop)
#pragma once
#include <windows.h>
#include <stdio.h>
#include <stdint.h>
#include <stdarg.h>
#include <string>
#include <vector>

// ---------------------------------------------------------------- log: a ring buffer of the last 512 lines
enum class Level { Info, Warning, Error };

struct Log
{
    struct Line { Level level = Level::Info; std::string text; };
    static const int SIZE = 512;
    Line lines[SIZE];
    int first = 0, count = 0;
    FILE* file = nullptr;

    void add(Level level, const char* format, ...)
    {
        char text[1024];
        va_list args;
        va_start(args, format);
        vsnprintf(text, sizeof(text), format, args);
        va_end(args);

        lines[(first + count) % SIZE] = { level, text };
        if (count < SIZE) count++; else first = (first + 1) % SIZE;     // full: forget the oldest line
        if (file) { fprintf(file, "%s\n", text); fflush(file); }
    }
    const Line& at(int i) const { return lines[(first + i) % SIZE]; }
    void clear() { first = count = 0; }
};
inline Log logger;
#define logInfo(...)    logger.add(Level::Info, __VA_ARGS__)
#define logWarning(...) logger.add(Level::Warning, __VA_ARGS__)
#define logError(...)   logger.add(Level::Error, __VA_ARGS__)

// ---------------------------------------------------------------- arena: one block, handed out from front to back, freed all at once
struct Arena
{
    std::vector<char> block;
    size_t used = 0, peak = 0;
    explicit Arena(size_t bytes) : block(bytes) {}

    template <class T> T* take(size_t n)        // for plain data only: nothing runs a constructor or destructor
    {
        size_t at = (used + alignof(T) - 1) & ~(alignof(T) - 1);
        if (at + n * sizeof(T) > block.size()) { logError("The frame arena is full (%zu bytes)", block.size()); return nullptr; }
        used = at + n * sizeof(T);
        if (used > peak) peak = used;
        return reinterpret_cast<T*>(block.data() + at);
    }
    void reset() { used = 0; }
};
inline Arena frameArena(8 * 1024 * 1024);

// ---------------------------------------------------------------- profiler: { Timed t("Physics"); ... }
inline double seconds()
{
    static LARGE_INTEGER frequency = [] { LARGE_INTEGER f; QueryPerformanceFrequency(&f); return f; }();
    static LARGE_INTEGER start = [] { LARGE_INTEGER s; QueryPerformanceCounter(&s); return s; }();
    LARGE_INTEGER now;
    QueryPerformanceCounter(&now);
    return (double)(now.QuadPart - start.QuadPart) / (double)frequency.QuadPart;
}
struct Profiler
{
    struct Row { const char* name; float ms = 0, smooth = 0; };
    std::vector<Row> rows;
    float frames[180] = {};
    int head = 0;

    void add(const char* name, float ms)
    {
        for (Row& r : rows) if (r.name == name) { r.ms += ms; return; }
        rows.push_back({ name, ms, ms });
    }
    void endFrame(float frameMs)
    {
        frames[head] = frameMs;
        head = (head + 1) % 180;
        for (Row& r : rows) { r.smooth = r.smooth * 0.95f + r.ms * 0.05f; r.ms = 0; }
    }
};
inline Profiler profiler;

struct Timed        // the destructor runs at the closing brace, so a scope cannot forget to stop its clock
{
    const char* name;
    double start;
    explicit Timed(const char* name) : name(name), start(seconds()) {}
    ~Timed() { profiler.add(name, (float)((seconds() - start) * 1000.0)); }
};

// ---------------------------------------------------------------- random number from 0 to 1 (xorshift)
inline float random01()
{
    static uint32_t s = 2463534242u;
    s ^= s << 13; s ^= s >> 17; s ^= s << 5;
    return (s & 0xFFFFFF) / 16777216.0f;
}
