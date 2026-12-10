// main.cpp - the window around your scene.
// Save a program from the study site as scene.cpp in this folder, then run build.bat.
// F toggles full screen, Esc quits.

#include <windows.h>
#include "gl_loader.h"        // modern OpenGL, used by the shader lessons
#include "scene.cpp"        // gives us initialize, resize, render and update

#pragma comment(lib, "user32.lib")
#pragma comment(lib, "gdi32.lib")
#pragma comment(lib, "opengl32.lib")
#pragma comment(lib, "glu32.lib")

static HWND  g_hwnd = NULL;
static HDC   g_hdc = NULL;
static HGLRC g_hrc = NULL;
static BOOL  g_active = FALSE;
static WINDOWPLACEMENT g_placement = { sizeof(WINDOWPLACEMENT) };

static void toggleFullscreen(void)
{
    DWORD style = (DWORD)GetWindowLong(g_hwnd, GWL_STYLE);
    if (style & WS_OVERLAPPEDWINDOW)
    {
        MONITORINFO mi = { sizeof(MONITORINFO) };
        if (GetWindowPlacement(g_hwnd, &g_placement) && GetMonitorInfo(MonitorFromWindow(g_hwnd, MONITOR_DEFAULTTOPRIMARY), &mi))
        {
            SetWindowLong(g_hwnd, GWL_STYLE, style & ~WS_OVERLAPPEDWINDOW);
            SetWindowPos(g_hwnd, HWND_TOP, mi.rcMonitor.left, mi.rcMonitor.top,
                         mi.rcMonitor.right - mi.rcMonitor.left, mi.rcMonitor.bottom - mi.rcMonitor.top,
                         SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
        }
    }
    else
    {
        SetWindowLong(g_hwnd, GWL_STYLE, style | WS_OVERLAPPEDWINDOW);
        SetWindowPlacement(g_hwnd, &g_placement);
        SetWindowPos(g_hwnd, NULL, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
    }
}

static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam)
{
    switch (msg)
    {
    case WM_SETFOCUS:   g_active = TRUE;   break;
    case WM_KILLFOCUS:  g_active = FALSE;  break;
    case WM_ERASEBKGND: return 1;                       // OpenGL paints the whole window
    case WM_SIZE:       if (g_hrc) resize(LOWORD(lParam), HIWORD(lParam));  break;
    case WM_KEYDOWN:
        if (wParam == VK_ESCAPE) DestroyWindow(hwnd);
        if (wParam == 'F') toggleFullscreen();
        break;
    case WM_CLOSE:      DestroyWindow(hwnd);  return 0;
    case WM_DESTROY:    PostQuitMessage(0);   return 0;
    }
    return DefWindowProc(hwnd, msg, wParam, lParam);
}

static BOOL createContext(void)
{
    PIXELFORMATDESCRIPTOR pfd;
    memset(&pfd, 0, sizeof(pfd));
    pfd.nSize = sizeof(pfd);
    pfd.nVersion = 1;
    pfd.dwFlags = PFD_DRAW_TO_WINDOW | PFD_SUPPORT_OPENGL | PFD_DOUBLEBUFFER;
    pfd.iPixelType = PFD_TYPE_RGBA;
    pfd.cColorBits = 32;
    pfd.cDepthBits = 24;
    pfd.cStencilBits = 8;                               // outline, shadow and puddle need this

    g_hdc = GetDC(g_hwnd);
    int format = ChoosePixelFormat(g_hdc, &pfd);
    if (format == 0 || !SetPixelFormat(g_hdc, format, &pfd)) return FALSE;
    g_hrc = wglCreateContext(g_hdc);
    return g_hrc != NULL && wglMakeCurrent(g_hdc, g_hrc);
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE, LPSTR, int show)
{
    WNDCLASSEXA wc;
    memset(&wc, 0, sizeof(wc));
    wc.cbSize = sizeof(wc);
    wc.style = CS_HREDRAW | CS_VREDRAW | CS_OWNDC;
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInstance;
    wc.hCursor = LoadCursor(NULL, IDC_ARROW);
    wc.lpszClassName = "DSDemoStudy";
    RegisterClassExA(&wc);

    g_hwnd = CreateWindowExA(WS_EX_APPWINDOW, "DSDemoStudy", "Engine Study", WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN | WS_CLIPSIBLINGS,
                             CW_USEDEFAULT, CW_USEDEFAULT, 1280, 720, NULL, NULL, hInstance, NULL);
    if (g_hwnd == NULL || !createContext()) { MessageBoxA(NULL, "OpenGL start-up failed", "Study", MB_OK | MB_ICONERROR); return 1; }
    if (const char* missing = loadGL()) OutputDebugStringA(missing);    // an old driver: the fixed-function lessons still work
    if (initialize() < 0)
    {
        MessageBoxA(NULL, "OpenGL start-up failed", "Engine Study", MB_OK | MB_ICONERROR);
        return 1;
    }

    ShowWindow(g_hwnd, show);
    SetForegroundWindow(g_hwnd);
    SetFocus(g_hwnd);
    RECT rc;
    GetClientRect(g_hwnd, &rc);
    resize(rc.right, rc.bottom);                        // warm-up resize

    MSG msg;
    memset(&msg, 0, sizeof(msg));
    for (;;)                                            // game loop
    {
        while (PeekMessage(&msg, NULL, 0, 0, PM_REMOVE))
        {
            if (msg.message == WM_QUIT) goto done;
            TranslateMessage(&msg);
            DispatchMessage(&msg);
        }
        if (g_active)
        {
            render();
            update();
            SwapBuffers(g_hdc);
        }
        else
            Sleep(10);
    }
done:
    wglMakeCurrent(NULL, NULL);
    if (g_hrc) wglDeleteContext(g_hrc);
    return (int)msg.wParam;
}
