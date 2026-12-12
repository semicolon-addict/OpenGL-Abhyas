// ds_study.h - the few helpers the study programs use, written for a real Windows build.
// Include it after windows.h, gl/GL.h and gl/GLU.h.
#pragma once
#include <stdio.h>
#include <string.h>

// ---------------------------------------------------------------- timer
// Seconds since the program started, from the high resolution counter.
inline float getTime(void)
{
    static LARGE_INTEGER frequency, start;
    static bool ready = false;
    LARGE_INTEGER now;

    if (!ready)
    {
        QueryPerformanceFrequency(&frequency);
        QueryPerformanceCounter(&start);
        ready = true;
    }
    QueryPerformanceCounter(&now);
    return (float)((double)(now.QuadPart - start.QuadPart) / (double)frequency.QuadPart);
}

// ---------------------------------------------------------------- keyboard
inline int keyDown(int key) { return (GetAsyncKeyState(key) & 0x8000) ? 1 : 0; }

// ---------------------------------------------------------------- mouse and window, in pixels from the top left
inline HWND studyWindow(void) { return WindowFromDC(wglGetCurrentDC()); }
inline POINT mousePoint(void) { POINT p = { 0, 0 }; GetCursorPos(&p); ScreenToClient(studyWindow(), &p); return p; }
inline int mouseX(void) { return mousePoint().x; }
inline int mouseY(void) { return mousePoint().y; }
inline int mouseDown(void) { return (GetAsyncKeyState(VK_LBUTTON) & 0x8000) && GetForegroundWindow() == studyWindow() ? 1 : 0; }
inline int winWidth(void) { RECT r; GetClientRect(studyWindow(), &r); return r.right > 0 ? r.right : 1; }
inline int winHeight(void) { RECT r; GetClientRect(studyWindow(), &r); return r.bottom > 0 ? r.bottom : 1; }

// Seconds between the last two frames, called once per frame
inline float getDelta(void)
{
    static float last = 0.0f;
    float now = getTime(), dt = now - last;
    last = now;
    return dt > 0.1f ? 0.1f : dt;
}

// ---------------------------------------------------------------- text -> texture
// Windows shapes the text, so Devanagari conjuncts and matras come out right.
// Draw into a bitmap, then keep the brightness as alpha.
inline int loadTextTexture(const char* utf8, int pixels, GLuint* texture, int* w, int* h)
{
    WCHAR text[512];
    MultiByteToWideChar(CP_UTF8, 0, utf8, -1, text, 512);

    HDC dc = CreateCompatibleDC(NULL);
    HFONT font = CreateFontW(-pixels, 0, 0, 0, FW_SEMIBOLD, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
                             OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, ANTIALIASED_QUALITY, DEFAULT_PITCH, L"Nirmala UI");
    HGDIOBJ oldFont = SelectObject(dc, font);

    SIZE size = { 1, 1 };
    GetTextExtentPoint32W(dc, text, lstrlenW(text), &size);
    *w = size.cx + pixels / 2;
    *h = (int)(pixels * 1.6f);

    BITMAPINFO info;
    memset(&info, 0, sizeof(info));
    info.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    info.bmiHeader.biWidth = *w;
    info.bmiHeader.biHeight = *h;          // positive: bottom row first, the order OpenGL wants
    info.bmiHeader.biPlanes = 1;
    info.bmiHeader.biBitCount = 32;

    unsigned char* bits = NULL;
    HBITMAP bitmap = CreateDIBSection(dc, &info, DIB_RGB_COLORS, (void**)&bits, NULL, 0);
    if (bitmap == NULL) { SelectObject(dc, oldFont); DeleteObject(font); DeleteDC(dc); return 0; }
    HGDIOBJ oldBitmap = SelectObject(dc, bitmap);

    RECT box = { pixels / 4, 0, *w, *h };
    SetTextColor(dc, RGB(255, 255, 255));
    SetBkMode(dc, TRANSPARENT);
    DrawTextW(dc, text, -1, &box, DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_NOPREFIX);
    GdiFlush();

    for (int i = 0; i < (*w) * (*h); i++)
    {
        bits[i * 4 + 3] = bits[i * 4];     // alpha = brightness
        bits[i * 4] = bits[i * 4 + 1] = bits[i * 4 + 2] = 255;
    }

    glGenTextures(1, texture);
    glBindTexture(GL_TEXTURE_2D, *texture);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, *w, *h, 0, GL_RGBA, GL_UNSIGNED_BYTE, bits);

    SelectObject(dc, oldBitmap);  DeleteObject(bitmap);
    SelectObject(dc, oldFont);    DeleteObject(font);
    DeleteDC(dc);
    return 1;
}

// ---------------------------------------------------------------- images
// Put stb_image.h next to this file to load pictures. Without it, stbi_load returns NULL.
#if defined(__has_include)
#  if __has_include("stb_image.h")
#    define STB_IMAGE_IMPLEMENTATION
#    include "stb_image.h"
#    define DS_HAS_STB
#  endif
#endif
#ifndef DS_HAS_STB
inline unsigned char* stbi_load(const char*, int*, int*, int*, int) { return NULL; }
inline void stbi_image_free(void*) { }
#endif

// ---------------------------------------------------------------- sliders
// Define DS_USE_IMGUI and link Dear ImGui to get the real panel (see your heightMap project).
// Otherwise these do nothing and every variable keeps its starting value.
#ifdef DS_USE_IMGUI
#  include "imgui.h"
#else
namespace ImGui
{
    inline bool SliderFloat(const char*, float*, float, float, const char* = "%.3f") { return false; }
    inline bool SliderInt(const char*, int*, int, int, const char* = "%d") { return false; }
    inline bool Checkbox(const char*, bool*) { return false; }
    inline bool ColorEdit3(const char*, float*, int = 0) { return false; }
    inline bool Button(const char*) { return false; }
    inline bool Begin(const char*) { return true; }
    inline void End() { }
    inline void Separator() { }
    inline void SameLine() { }
    inline void SeparatorText(const char*) { }
    inline void Text(const char*, ...) { }
    inline bool DragFloat(const char*, float*, float = 1.0f, float = 0.0f, float = 0.0f) { return false; }
    inline bool DragFloat3(const char*, float*, float = 1.0f) { return false; }
    inline bool SliderFloat3(const char*, float*, float, float) { return false; }
    inline bool Selectable(const char*, bool = false) { return false; }
    inline bool RadioButton(const char*, int*, int) { return false; }
    inline bool CollapsingHeader(const char*) { return true; }
    inline bool TreeNode(const char*) { return false; }
    inline void TreePop() { }
    inline void PushID(int) { }
    inline void PopID() { }
    inline void Indent() { }
    inline void Unindent() { }
    inline void SetNextItemWidth(float) { }
    inline void ProgressBar(float) { }
}
#endif
