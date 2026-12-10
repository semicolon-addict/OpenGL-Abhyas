// autopilot.h - plays a text file of mouse and key steps into ImGui, to test the editor without a hand on the mouse.
//   engine.exe --drive steps.txt
// One step per line:  click X Y | right X Y | double X Y | drag X0 Y0 X1 Y1 | move X Y | hold KEY FRAMES | ctrl KEY | type TEXT | wait FRAMES | shot FILE
#pragma once
#include "imgui.h"
#include <string>
#include <vector>
#include <sstream>
#include <fstream>

struct Autopilot
{
    struct Event { enum { Mouse, Button, Key, Text, Shot, None } kind = None; float x = 0, y = 0; int code = 0; bool down = false; std::string text; };
    std::vector<Event> frames;              // one event per frame
    size_t at = 0;
    ImVec2 mouse = { -1, -1 };
    bool active = false;

    static ImGuiKey key(const std::string& s)
    {
        if (s.size() == 1 && s[0] >= 'A' && s[0] <= 'Z') return (ImGuiKey)(ImGuiKey_A + s[0] - 'A');
        if (s == "Space") return ImGuiKey_Space;
        if (s == "Del") return ImGuiKey_Delete;
        if (s == "Enter") return ImGuiKey_Enter;
        if (s == "Esc") return ImGuiKey_Escape;
        if (s == "F2") return ImGuiKey_F2;
        return s == "F5" ? ImGuiKey_F5 : ImGuiKey_F6;
    }
    void push(Event e) { frames.push_back(e); }
    void pause(int n) { for (int i = 0; i < n; i++) push({}); }
    void press(int b, float x, float y)
    {
        push({ Event::Mouse, x, y }); pause(1);
        push({ Event::Button, 0, 0, b, true }); push({ Event::Button, 0, 0, b, false }); pause(2);
    }
    bool load(const std::string& path)
    {
        std::ifstream f(path);
        std::string line, word, name;
        while (std::getline(f, line))
        {
            std::istringstream s(line);
            float x = 0, y = 0, u = 0, v = 0;
            int n = 0;
            if (!(s >> word)) continue;
            if (word == "click") { s >> x >> y; press(0, x, y); }
            else if (word == "right") { s >> x >> y; press(1, x, y); }
            else if (word == "double") { s >> x >> y; press(0, x, y); press(0, x, y); }
            else if (word == "move") { s >> x >> y; push({ Event::Mouse, x, y }); pause(2); }
            else if (word == "drag")
            {
                s >> x >> y >> u >> v;
                push({ Event::Mouse, x, y }); pause(1); push({ Event::Button, 0, 0, 0, true });
                for (int i = 1; i <= 20; i++) push({ Event::Mouse, x + (u - x) * i / 20, y + (v - y) * i / 20 });
                push({ Event::Button, 0, 0, 0, false }); pause(2);
            }
            else if (word == "hold") { s >> name >> n; push({ Event::Key, 0, 0, key(name), true }); pause(n); push({ Event::Key, 0, 0, key(name), false }); pause(1); }
            else if (word == "ctrl")
            {
                s >> name;
                push({ Event::Key, 0, 0, ImGuiMod_Ctrl, true }); push({ Event::Key, 0, 0, key(name), true }); push({ Event::Key, 0, 0, key(name), false }); push({ Event::Key, 0, 0, ImGuiMod_Ctrl, false }); pause(1);
            }
            else if (word == "type") { Event e; e.kind = Event::Text; e.text = line.substr(5); push(e); pause(1); }
            else if (word == "wait") { s >> n; pause(n); }
            else if (word == "shot") { Event e; e.kind = Event::Shot; s >> e.text; push(e); }
        }
        return active = !frames.empty();
    }
    // Call between the backend's NewFrame and ImGui::NewFrame. Returns a file name when this frame should be saved
    std::string next(bool& finished)
    {
        ImGuiIO& io = ImGui::GetIO();
        std::string shot;
        finished = at >= frames.size();
        if (!finished)
        {
            const Event& e = frames[at++];
            if (e.kind == Event::Mouse) mouse = { e.x, e.y };
            io.AddMousePosEvent(mouse.x, mouse.y);
            if (e.kind == Event::Button) io.AddMouseButtonEvent(e.code, e.down);
            if (e.kind == Event::Key) io.AddKeyEvent((ImGuiKey)e.code, e.down);
            if (e.kind == Event::Text) io.AddInputCharactersUTF8(e.text.c_str());
            if (e.kind == Event::Shot) shot = e.text;
        }
        return shot;
    }
};
