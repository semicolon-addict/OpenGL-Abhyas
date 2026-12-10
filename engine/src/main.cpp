// main.cpp - the Win32 window, the OpenGL context, Dear ImGui, and the loop that drives the Editor.
//   engine.exe                     the editor
//   engine.exe --test              runs the self tests, result in Log.txt
//   engine.exe --drive steps.txt   plays mouse and key steps from a file, see autopilot.h
//   engine.exe --small              a smaller window that does not take the focus
//   engine.exe --shot file.png     draws 90 frames, saves the window, quits (add --play to run the game)
#include "editor.h"
#include "autopilot.h"
#include "imgui_impl_win32.h"
#include "imgui_impl_opengl2.h"
#include <filesystem>

#pragma comment(lib, "user32.lib")
#pragma comment(lib, "gdi32.lib")
#pragma comment(lib, "opengl32.lib")
#pragma comment(lib, "shell32.lib")

extern IMGUI_IMPL_API LRESULT ImGui_ImplWin32_WndProcHandler(HWND, UINT, WPARAM, LPARAM);
bool runTests();

static HWND window;
static bool running = true, minimized = false;
static Autopilot autopilot;

static LRESULT CALLBACK onMessage(HWND hwnd, UINT message, WPARAM w, LPARAM l)
{
    bool input = (message >= WM_MOUSEFIRST && message <= WM_MOUSELAST) || message == WM_MOUSELEAVE || message == WM_KILLFOCUS || message == WM_SETFOCUS || (message >= WM_KEYFIRST && message <= WM_KEYLAST);
    if (autopilot.active && input) return 0;    // a recorded run must not mix with the real mouse
    if (ImGui::GetCurrentContext() && ImGui_ImplWin32_WndProcHandler(hwnd, message, w, l)) return 1;
    switch (message)
    {
    case WM_ERASEBKGND: return 1;
    case WM_SIZE:       minimized = w == SIZE_MINIMIZED; return 0;
    case WM_SYSCOMMAND: if ((w & 0xFFF0) == SC_KEYMENU) return 0; break;    // Alt is for the camera, not for the window menu
    case WM_CLOSE:      running = false; return 0;
    }
    return DefWindowProc(hwnd, message, w, l);
}

static void theme(float dpi)
{
    ImGui::StyleColorsDark();
    ImGuiStyle& s = ImGui::GetStyle();
    s.WindowRounding = 0; s.FrameRounding = 3; s.GrabRounding = 3; s.TabRounding = 3; s.PopupRounding = 4; s.ScrollbarRounding = 4;
    s.WindowBorderSize = 1; s.FramePadding = { 7, 4 }; s.ItemSpacing = { 7, 5 }; s.IndentSpacing = 15; s.ScrollbarSize = 12;
    auto set = [&](ImGuiCol i, int r, int g, int b, float a = 1) { s.Colors[i] = { r / 255.0f, g / 255.0f, b / 255.0f, a }; };
    set(ImGuiCol_Text, 212, 214, 218);           set(ImGuiCol_TextDisabled, 132, 136, 144);   set(ImGuiCol_WindowBg, 49, 51, 54);        set(ImGuiCol_ChildBg, 0, 0, 0, 0);
    set(ImGuiCol_PopupBg, 41, 43, 46);           set(ImGuiCol_Border, 30, 31, 33);            set(ImGuiCol_FrameBg, 36, 37, 40);         set(ImGuiCol_FrameBgHovered, 58, 61, 66);
    set(ImGuiCol_FrameBgActive, 66, 70, 76);     set(ImGuiCol_TitleBg, 38, 39, 42);           set(ImGuiCol_TitleBgActive, 38, 39, 42);   set(ImGuiCol_MenuBarBg, 35, 36, 39);
    set(ImGuiCol_Button, 72, 75, 80);            set(ImGuiCol_ButtonHovered, 92, 96, 103);    set(ImGuiCol_ButtonActive, 47, 104, 168);  set(ImGuiCol_Header, 47, 92, 143);
    set(ImGuiCol_HeaderHovered, 66, 70, 77);     set(ImGuiCol_HeaderActive, 47, 104, 168);    set(ImGuiCol_Tab, 41, 43, 46);             set(ImGuiCol_TabHovered, 74, 78, 85);
    set(ImGuiCol_TabSelected, 60, 63, 68);       set(ImGuiCol_CheckMark, 122, 180, 240);      set(ImGuiCol_SliderGrab, 110, 150, 200);   set(ImGuiCol_Separator, 34, 35, 38);
    set(ImGuiCol_PlotLines, 130, 200, 140);      set(ImGuiCol_PlotHistogram, 95, 150, 210);
    s.ScaleAllSizes(dpi);

    ImGuiIO& io = ImGui::GetIO();
    const char* font = "C:\\Windows\\Fonts\\segoeui.ttf";
    if (GetFileAttributesA(font) != INVALID_FILE_ATTRIBUTES) io.Fonts->AddFontFromFileTTF(font, floorf(17 * dpi));
}

int WINAPI WinMain(HINSTANCE instance, HINSTANCE, LPSTR, int)
{
    // Work from the engine folder, wherever the program was started from
    char path[MAX_PATH];
    GetModuleFileNameA(nullptr, path, MAX_PATH);
    std::filesystem::path home = std::filesystem::path(path).parent_path();
    if (!std::filesystem::exists(home / "assets")) home = home.parent_path();
    std::error_code error;
    std::filesystem::current_path(home, error);
    fopen_s(&logger.file, "Log.txt", "w");

    std::string shot, open;
    bool test = false, play = false, compact = false;
    for (int i = 1; i < __argc; i++)
    {
        std::string a = __argv[i];
        if (a == "--test") test = true;
        else if (a == "--play") play = true;
        else if (a == "--small") compact = true;
        else if (a == "--drive" && i + 1 < __argc) { if (!autopilot.load(__argv[++i])) logError("No steps in %s", __argv[i]); }
        else if (a == "--shot" && i + 1 < __argc) shot = __argv[++i];
        else open = a;
    }
    if (test) return runTests() ? 0 : 1;

    ImGui_ImplWin32_EnableDpiAwareness();
    WNDCLASSEXA wc = { sizeof(wc) };
    wc.style = CS_OWNDC | CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc = onMessage;
    wc.hInstance = instance;
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.lpszClassName = "StudyEngine";
    RegisterClassExA(&wc);
    window = CreateWindowExA(0, "StudyEngine", "Study Engine", WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, compact ? 1180 : 1600, compact ? 720 : 940, nullptr, nullptr, instance, nullptr);
    float dpi = ImGui_ImplWin32_GetDpiScaleForHwnd(window);

    HDC dc = GetDC(window);
    PIXELFORMATDESCRIPTOR pfd = { sizeof(pfd), 1 };
    pfd.dwFlags = PFD_DRAW_TO_WINDOW | PFD_SUPPORT_OPENGL | PFD_DOUBLEBUFFER;
    pfd.cColorBits = 32;
    pfd.cDepthBits = 24;
    SetPixelFormat(dc, ChoosePixelFormat(dc, &pfd), &pfd);
    HGLRC context = wglCreateContext(dc);       // the newest version that still has fixed function: ImGui's OpenGL 2 backend needs it
    if (!context || !wglMakeCurrent(dc, context)) { MessageBoxA(nullptr, "OpenGL could not start", "Study Engine", MB_ICONERROR); return 1; }
    if (const char* missing = loadGL())
    {
        MessageBoxA(nullptr, (std::string("This graphics driver has no ") + missing + ". The engine needs OpenGL 3.3.").c_str(), "Study Engine", MB_ICONERROR);
        return 1;
    }
    logInfo("OpenGL %s on %s", glGetString(GL_VERSION), glGetString(GL_RENDERER));
    if (auto vsync = (BOOL(WINAPI*)(int))wglGetProcAddress("wglSwapIntervalEXT")) vsync(1);

    ImGui::CreateContext();
    ImGui::GetIO().ConfigWindowsMoveFromTitleBarOnly = true;
    ImGui::GetIO().IniFilename = nullptr;
    theme(dpi);
    ImGui_ImplWin32_InitForOpenGL(window);
    ImGui_ImplOpenGL2_Init();

    static Editor editor;                       // large, so not on the stack
    if (!editor.start()) { MessageBoxA(nullptr, "The shaders did not compile. See Log.txt", "Study Engine", MB_ICONERROR); return 1; }
    if (!open.empty()) editor.openScene(open);

    ShowWindow(window, shot.empty() && !compact ? SW_SHOWMAXIMIZED : SW_SHOWNOACTIVATE);
    if (play) editor.play();
    double last = seconds();
    for (int frame = 0; running && !editor.wantQuit; frame++)
    {
        MSG message;
        while (PeekMessage(&message, nullptr, 0, 0, PM_REMOVE)) { TranslateMessage(&message); DispatchMessage(&message); }
        if (minimized) { Sleep(20); last = seconds(); continue; }

        double now = seconds();
        float dt = (float)(now - last);
        last = now;
        frameArena.reset();
        ImGui_ImplOpenGL2_NewFrame();
        ImGui_ImplWin32_NewFrame();
        std::string save = !shot.empty() && frame == 90 ? shot : "";
        if (autopilot.active && frame > 10) { bool finished; save = autopilot.next(finished); if (finished) running = false; }
        ImGui::NewFrame();
        if (!shot.empty() && frame == 2 && !play) { for (Entity e : editor.scene.inOrder()) if (editor.scene.name(e) == "Player") editor.selected = e; }
        editor.frame(shot.empty() && !autopilot.active ? dt : 1 / 60.0f)     /* the same run every time */;
        ImGui::Render();

        RECT r;
        GetClientRect(window, &r);
        glUseProgram(0);
        glViewport(0, 0, r.right, r.bottom);
        glClearColor(0.19f, 0.2f, 0.21f, 1);
        glClear(GL_COLOR_BUFFER_BIT);
        ImGui_ImplOpenGL2_RenderDrawData(ImGui::GetDrawData());
        GLenum wrong = glGetError();
        if (wrong && frame < 200) logError("OpenGL error 0x%04X in frame %d", wrong, frame);
        if (!save.empty())
        {
            std::vector<unsigned char> pixels((size_t)r.right * r.bottom * 4);
            glReadBuffer(GL_BACK);
            glReadPixels(0, 0, r.right, r.bottom, GL_RGBA, GL_UNSIGNED_BYTE, pixels.data());
            logInfo(saveImage(save, pixels, r.right, r.bottom) ? "Saved %s" : "Could not save %s", save.c_str());
            if (!autopilot.active) running = false;
        }
        SwapBuffers(dc);
        profiler.endFrame((float)((seconds() - now) * 1000));
        static float smooth = 60; static double shown = 0;
        smooth = smooth * 0.95f + 0.05f / std::max(dt, 0.0001f);
        if (now - shown > 0.5) { shown = now; SetWindowTextA(window, ("Study Engine - " + std::to_string((int)(smooth + 0.5f)) + " fps").c_str()); }
    }
    ImGui_ImplOpenGL2_Shutdown();
    ImGui_ImplWin32_Shutdown();
    ImGui::DestroyContext();
    wglMakeCurrent(nullptr, nullptr);
    wglDeleteContext(context);
    ReleaseDC(window, dc);
    DestroyWindow(window);
    return 0;
}
