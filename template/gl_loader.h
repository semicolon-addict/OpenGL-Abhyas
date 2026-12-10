// gl_loader.h - modern OpenGL for Windows without any extra library.
// windows.h ships OpenGL 1.1 only. Everything newer lives in the graphics driver,
// and wglGetProcAddress gives us the address of each function once a context exists.
// Call loadGL() one time, right after wglMakeCurrent.
#pragma once
#include <windows.h>
#include <gl/GL.h>
#include <stddef.h>

typedef char      GLchar;
typedef ptrdiff_t GLsizeiptr;
typedef ptrdiff_t GLintptr;

// X(return type, name, parameters): one line per function, used three times below
#define GL_FUNCTIONS(X) \
    X(GLuint, glCreateShader, (GLenum type)) \
    X(void, glShaderSource, (GLuint shader, GLsizei count, const GLchar* const* text, const GLint* length)) \
    X(void, glCompileShader, (GLuint shader)) \
    X(void, glGetShaderiv, (GLuint shader, GLenum name, GLint* value)) \
    X(void, glGetShaderInfoLog, (GLuint shader, GLsizei size, GLsizei* length, GLchar* log)) \
    X(void, glDeleteShader, (GLuint shader)) \
    X(GLuint, glCreateProgram, (void)) \
    X(void, glAttachShader, (GLuint program, GLuint shader)) \
    X(void, glBindAttribLocation, (GLuint program, GLuint index, const GLchar* name)) \
    X(void, glLinkProgram, (GLuint program)) \
    X(void, glGetProgramiv, (GLuint program, GLenum name, GLint* value)) \
    X(void, glGetProgramInfoLog, (GLuint program, GLsizei size, GLsizei* length, GLchar* log)) \
    X(void, glUseProgram, (GLuint program)) \
    X(void, glDeleteProgram, (GLuint program)) \
    X(GLint, glGetUniformLocation, (GLuint program, const GLchar* name)) \
    X(GLint, glGetAttribLocation, (GLuint program, const GLchar* name)) \
    X(void, glUniform1i, (GLint at, GLint a)) \
    X(void, glUniform2i, (GLint at, GLint a, GLint b)) \
    X(void, glUniform1f, (GLint at, GLfloat a)) \
    X(void, glUniform2f, (GLint at, GLfloat a, GLfloat b)) \
    X(void, glUniform3f, (GLint at, GLfloat a, GLfloat b, GLfloat c)) \
    X(void, glUniform4f, (GLint at, GLfloat a, GLfloat b, GLfloat c, GLfloat d)) \
    X(void, glUniform1fv, (GLint at, GLsizei n, const GLfloat* v)) \
    X(void, glUniform2fv, (GLint at, GLsizei n, const GLfloat* v)) \
    X(void, glUniform3fv, (GLint at, GLsizei n, const GLfloat* v)) \
    X(void, glUniform4fv, (GLint at, GLsizei n, const GLfloat* v)) \
    X(void, glUniformMatrix3fv, (GLint at, GLsizei n, GLboolean transpose, const GLfloat* v)) \
    X(void, glUniformMatrix4fv, (GLint at, GLsizei n, GLboolean transpose, const GLfloat* v)) \
    X(void, glGenBuffers, (GLsizei n, GLuint* ids)) \
    X(void, glDeleteBuffers, (GLsizei n, const GLuint* ids)) \
    X(void, glBindBuffer, (GLenum target, GLuint id)) \
    X(void, glBufferData, (GLenum target, GLsizeiptr bytes, const void* data, GLenum usage)) \
    X(void, glBufferSubData, (GLenum target, GLintptr offset, GLsizeiptr bytes, const void* data)) \
    X(void, glGenVertexArrays, (GLsizei n, GLuint* ids)) \
    X(void, glDeleteVertexArrays, (GLsizei n, const GLuint* ids)) \
    X(void, glBindVertexArray, (GLuint id)) \
    X(void, glVertexAttribPointer, (GLuint index, GLint size, GLenum type, GLboolean normalized, GLsizei stride, const void* offset)) \
    X(void, glEnableVertexAttribArray, (GLuint index)) \
    X(void, glDisableVertexAttribArray, (GLuint index)) \
    X(void, glVertexAttribDivisor, (GLuint index, GLuint divisor)) \
    X(void, glDrawArraysInstanced, (GLenum mode, GLint first, GLsizei count, GLsizei instances)) \
    X(void, glDrawElementsInstanced, (GLenum mode, GLsizei count, GLenum type, const void* offset, GLsizei instances)) \
    X(void, glActiveTexture, (GLenum unit)) \
    X(void, glGenerateMipmap, (GLenum target)) \
    X(void, glGenFramebuffers, (GLsizei n, GLuint* ids)) \
    X(void, glDeleteFramebuffers, (GLsizei n, const GLuint* ids)) \
    X(void, glBindFramebuffer, (GLenum target, GLuint id)) \
    X(GLenum, glCheckFramebufferStatus, (GLenum target)) \
    X(void, glFramebufferTexture2D, (GLenum target, GLenum attachment, GLenum textureTarget, GLuint texture, GLint level)) \
    X(void, glGenRenderbuffers, (GLsizei n, GLuint* ids)) \
    X(void, glDeleteRenderbuffers, (GLsizei n, const GLuint* ids)) \
    X(void, glBindRenderbuffer, (GLenum target, GLuint id)) \
    X(void, glRenderbufferStorage, (GLenum target, GLenum format, GLsizei width, GLsizei height)) \
    X(void, glFramebufferRenderbuffer, (GLenum target, GLenum attachment, GLenum renderbufferTarget, GLuint id)) \
    X(void, glDrawBuffers, (GLsizei n, const GLenum* buffers)) \
    X(void, glBlendFuncSeparate, (GLenum srcRGB, GLenum dstRGB, GLenum srcA, GLenum dstA))

// 1. the function pointers themselves. "inline" lets every .cpp file share one copy (C++17)
#define X(type, name, params) inline type (APIENTRY* name) params = nullptr;
GL_FUNCTIONS(X)
#undef X

// 2. ask the driver for each address. Returns the name of the first missing one, or nullptr when all are there
inline const char* loadGL()
{
#define X(type, name, params) \
    { \
        PROC p = wglGetProcAddress(#name); \
        if (p == nullptr || p == (PROC)1 || p == (PROC)2 || p == (PROC)3 || p == (PROC)-1) return #name; \
        name = reinterpret_cast<decltype(name)>(p); \
    }
    GL_FUNCTIONS(X)
#undef X
    return nullptr;
}

// 3. the numbers that gl/GL.h does not know
#define GL_VERTEX_SHADER            0x8B31
#define GL_FRAGMENT_SHADER          0x8B30
#define GL_COMPILE_STATUS           0x8B81
#define GL_LINK_STATUS              0x8B82
#define GL_ARRAY_BUFFER             0x8892
#define GL_ELEMENT_ARRAY_BUFFER     0x8893
#define GL_STATIC_DRAW              0x88E4
#define GL_DYNAMIC_DRAW             0x88E8
#define GL_STREAM_DRAW              0x88E0
#define GL_FRAMEBUFFER              0x8D40
#define GL_READ_FRAMEBUFFER         0x8CA8
#define GL_DRAW_FRAMEBUFFER         0x8CA9
#define GL_RENDERBUFFER             0x8D41
#define GL_FRAMEBUFFER_COMPLETE     0x8CD5
#define GL_COLOR_ATTACHMENT0        0x8CE0
#define GL_COLOR_ATTACHMENT1        0x8CE1
#define GL_COLOR_ATTACHMENT2        0x8CE2
#define GL_DEPTH_ATTACHMENT         0x8D00
#define GL_DEPTH_STENCIL_ATTACHMENT 0x821A
#define GL_DEPTH_COMPONENT16        0x81A5
#define GL_DEPTH_COMPONENT24        0x81A6
#define GL_DEPTH_COMPONENT32F       0x8CAC
#define GL_DEPTH24_STENCIL8         0x88F0
#define GL_RGBA16F                  0x881A
#define GL_RGB16F                   0x881B
#define GL_RGBA32F                  0x8814
#define GL_R8                       0x8229
#define GL_R16F                     0x822D
#define GL_R32F                     0x822E
#define GL_RG                       0x8227
#define GL_RG16F                    0x822F
#define GL_TEXTURE0                 0x84C0
#define GL_TEXTURE1                 0x84C1
#define GL_TEXTURE2                 0x84C2
#define GL_TEXTURE3                 0x84C3
#define GL_CLAMP_TO_EDGE            0x812F
#define GL_CLAMP_TO_BORDER          0x812D
#define GL_TEXTURE_BORDER_COLOR     0x1004
#define GL_TEXTURE_COMPARE_MODE     0x884C
#define GL_TEXTURE_COMPARE_FUNC     0x884D
#define GL_COMPARE_REF_TO_TEXTURE   0x884E
#define GL_PROGRAM_POINT_SIZE       0x8642
#define GL_MULTISAMPLE              0x809D
#define GL_CURRENT_PROGRAM          0x8B8D
