// game.h - what runs while the Play button is down: physics, scripts and particles.
// Lessons: loop, collision, spatial, scripts
#pragma once
#include "scene.h"
#include "renderer.h"

struct Input                                // filled by the editor, only while the Game tab has the keyboard
{
    float x = 0, y = 0;                     // WASD or the arrows, -1 to 1
    bool jump = false;
};
struct Contact { Entity a, b; Vec3 normal; float depth = 0; bool trigger = false; };    // normal points from a to b

struct Game
{
    static constexpr float STEP = 1.0f / 60.0f;
    Input input;
    std::vector<Contact> contacts;          // of the last step
    float owed = 0;                         // real time that has not been simulated yet
    float time = 0;
    int pairsTested = 0, steps = 0;

    void begin() { contacts.clear(); owed = time = 0; steps = 0; }
    void update(Scene& scene, Renderer& renderer, float dt);    // any dt in, whole steps out
    void step(Scene& scene, Renderer& renderer);

private:
    void physics(Scene& scene);
    void scripts(Scene& scene, Renderer& renderer);
};
void updateParticles(Scene& scene, std::vector<Particle>& particles, float dt);
void burst(std::vector<Particle>& particles, Vec3 at, Vec3 color, int count);
