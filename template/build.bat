@echo off
rem Run this from a "x64 Native Tools Command Prompt for VS".
if not exist scene.cpp (
    echo Save a program from the study site as scene.cpp in this folder first.
    exit /b 1
)
rem A program with main() is a console program. Everything else needs the window in main.cpp.
findstr /R /C:"^int main(" scene.cpp >nul
if not errorlevel 1 (
    cl.exe /nologo /EHsc /std:c++17 /utf-8 /D_CRT_SECURE_NO_WARNINGS scene.cpp /Fe:program.exe
) else (
    cl.exe /nologo /EHsc /std:c++17 /utf-8 /D_CRT_SECURE_NO_WARNINGS main.cpp /Fe:program.exe /link /SUBSYSTEM:WINDOWS
)
if errorlevel 1 exit /b 1
program.exe
