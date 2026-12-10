@echo off
rem Builds bin\engine.exe. Run it from a "x64 Native Tools Command Prompt for VS", or double click:
rem it looks for Visual Studio by itself.
cd /d "%~dp0"
where cl.exe >nul 2>nul
if not errorlevel 1 goto ready
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -prerelease -products * -property installationPath 2^>nul`) do set "VS=%%i"
if not defined VS for %%v in (18 2022 2019) do for %%e in (Community Professional Enterprise BuildTools) do if not defined VS if exist "%ProgramFiles%\Microsoft Visual Studio\%%v\%%e\VC\Auxiliary\Build\vcvars64.bat" set "VS=%ProgramFiles%\Microsoft Visual Studio\%%v\%%e"
if not defined VS (
    echo Visual Studio with C++ was not found. Open "x64 Native Tools Command Prompt for VS" and run build.bat there.
    exit /b 1
)
call "%VS%\VC\Auxiliary\Build\vcvars64.bat" >nul 2>nul
:ready
if not exist bin mkdir bin
if not exist intermediate mkdir intermediate
set FLAGS=/nologo /c /EHsc /std:c++17 /O2 /utf-8 /MP /W3 /D_CRT_SECURE_NO_WARNINGS /DNOMINMAX /I external\imgui

rem Dear ImGui changes never, so it is compiled only the first time
if not exist intermediate\imgui.obj (
    cl.exe %FLAGS% external\imgui\imgui.cpp external\imgui\imgui_draw.cpp external\imgui\imgui_widgets.cpp external\imgui\imgui_tables.cpp external\imgui\imgui_impl_opengl2.cpp external\imgui\imgui_impl_win32.cpp /Fointermediate\
    if errorlevel 1 exit /b 1
)
cl.exe %FLAGS% src\*.cpp /Fointermediate\
if errorlevel 1 exit /b 1
link.exe /nologo intermediate\*.obj /SUBSYSTEM:WINDOWS /MANIFEST:EMBED /MANIFESTINPUT:src\engine.manifest /OUT:bin\engine.exe
if errorlevel 1 exit /b 1
echo Built bin\engine.exe
if /i not "%1"=="norun" start "" bin\engine.exe
