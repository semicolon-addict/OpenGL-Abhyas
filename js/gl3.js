/* gl3.js - modern OpenGL (3.3 style) for the sandbox: shaders, vertex arrays, buffers,
   instancing, several texture units and framebuffers. It sits beside the fixed function
   emulator in ffp.js, and both can be used in one program, like a compatibility context. */
(function (G) {
'use strict';
const FFP = G.FFP, C = FFP.C;
Object.assign(C, {
  GL_VERTEX_SHADER: 0x8B31, GL_FRAGMENT_SHADER: 0x8B30, GL_GEOMETRY_SHADER: 0x8DD9, GL_COMPILE_STATUS: 0x8B81, GL_LINK_STATUS: 0x8B82, GL_INFO_LOG_LENGTH: 0x8B84,
  GL_ARRAY_BUFFER: 0x8892, GL_ELEMENT_ARRAY_BUFFER: 0x8893, GL_UNIFORM_BUFFER: 0x8A11, GL_STATIC_DRAW: 0x88E4, GL_DYNAMIC_DRAW: 0x88E8, GL_STREAM_DRAW: 0x88E0,
  GL_FRAMEBUFFER: 0x8D40, GL_READ_FRAMEBUFFER: 0x8CA8, GL_DRAW_FRAMEBUFFER: 0x8CA9, GL_RENDERBUFFER: 0x8D41, GL_FRAMEBUFFER_COMPLETE: 0x8CD5, GL_COLOR_ATTACHMENT0: 0x8CE0, GL_COLOR_ATTACHMENT1: 0x8CE1, GL_COLOR_ATTACHMENT2: 0x8CE2, GL_DEPTH_ATTACHMENT: 0x8D00, GL_DEPTH_STENCIL_ATTACHMENT: 0x821A,
  GL_DEPTH_COMPONENT16: 0x81A5, GL_DEPTH_COMPONENT24: 0x81A6, GL_DEPTH_COMPONENT32F: 0x8CAC, GL_DEPTH24_STENCIL8: 0x88F0, GL_DEPTH_STENCIL: 0x84F9, GL_RGBA16F: 0x881A, GL_RGB16F: 0x881B, GL_RGBA32F: 0x8814, GL_R8: 0x8229, GL_RED: 0x1903, GL_RG: 0x8227, GL_R16F: 0x822D, GL_RG16F: 0x822F, GL_R32F: 0x822E, GL_SRGB8_ALPHA8: 0x8C43,
  GL_TEXTURE0: 0x84C0, GL_TEXTURE1: 0x84C1, GL_TEXTURE2: 0x84C2, GL_TEXTURE3: 0x84C3, GL_TEXTURE4: 0x84C4, GL_TEXTURE_COMPARE_MODE: 0x884C, GL_TEXTURE_COMPARE_FUNC: 0x884D, GL_COMPARE_REF_TO_TEXTURE: 0x884E, GL_CLAMP_TO_BORDER: 0x812D, GL_TEXTURE_BORDER_COLOR: 0x1004,
  GL_NONE: 0, GL_CURRENT_PROGRAM: 0x8B8D, GL_PROGRAM_POINT_SIZE: 0x8642, GL_MAX_TEXTURE_IMAGE_UNITS: 0x8872, GL_FRAMEBUFFER_BINDING: 0x8CA6, GL_FUNC_ADD: 0x8006
});
const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\n';
const SZ = { 0x1401: 1, 0x1400: 1, 0x1403: 2, 0x1402: 2, 0x1405: 4, 0x1404: 4, 0x1406: 4 };
const floats = (p, n) => { if (!p) return null; const r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = p.a[p.o + i]; return r; };
const bytes = (p, n) => { if (!p) return null; const a = p.a; if (!ArrayBuffer.isView(a)) return null; const o = a.byteOffset + p.o * a.BYTES_PER_ELEMENT; return new Uint8Array(a.buffer, o, Math.max(0, n === undefined ? a.buffer.byteLength - o : Math.min(n, a.byteOffset + a.byteLength - o))); };
const putStr = (p, n, s) => { const b = new TextEncoder().encode(s).subarray(0, Math.max(0, n - 1)); if (!p) return; p.a.set(b, p.o); p.a[p.o + b.length] = 0; };

FFP.gl3 = (F, api) => {
  const gl = F.gl, I = (n, f) => { api[n] = f; }, ok = !!gl.bindVertexArray, K = {};
  const need = () => { if (!ok) throw new Error('Shaders need WebGL 2, and this browser does not offer it.'); };
  K.reset = () => {
    if (K.obj) for (const [k, m] of Object.entries(K.obj)) for (const v of m.values()) if (v && v.h) gl['delete' + k](v.h);
    K.obj = { Shader: new Map(), Program: new Map(), Buffer: new Map(), VertexArray: new Map(), Framebuffer: new Map(), Renderbuffer: new Map() }; K.id = 1; K.prog = K.vao = K.ab = K.fbo = K.rb = 0; K.unit = 0; K.units = []; K.locs = []; K.on = false;
    if (ok) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); }
  };
  F.gl3 = K; K.reset();
  const get = (t, id, what) => { const o = K.obj[t].get(id); if (!o) { F.once(t + id + what, `${what}: there is no ${t.toLowerCase()} number ${id}. Did you create it, and is the variable set before this line?`); return null; } return o; };
  const make = (t, extra) => { need(); const id = K.id++; K.obj[t].set(id, { h: gl['create' + t](), ...extra }); return id; };
  const gen = (t, n, p) => { for (let i = 0; i < n; i++) p.a[p.o + i] = make(t); };
  const del = (t, n, p) => { F.flush(); for (let i = 0; i < n; i++) { const o = K.obj[t].get(p.a[p.o + i]); if (o) { gl['delete' + t](o.h); K.obj[t].delete(p.a[p.o + i]); } } };
  /* switch the real GL state between the user's shaders and the fixed function emulator */
  const user = () => { F.flush(); if (K.on) return; K.on = true; const p = K.obj.Program.get(K.prog), v = K.obj.VertexArray.get(K.vao), b = K.obj.Buffer.get(K.ab); gl.useProgram(p ? p.h : null); gl.bindVertexArray(v ? v.h : null); gl.bindBuffer(gl.ARRAY_BUFFER, b ? b.h : null); };
  K.leave = () => { if (!K.on) return; K.on = false; gl.useProgram(F.prog); if (ok) gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); };

  /* ---------- shaders ---------- */
  I('glCreateShader', t => { need(); if (t !== C.GL_VERTEX_SHADER && t !== C.GL_FRAGMENT_SHADER) { F.once('gs', 'The sandbox has vertex and fragment shaders only. Geometry and compute shaders need a real OpenGL build.'); t = C.GL_VERTEX_SHADER; } const id = K.id++; K.obj.Shader.set(id, { h: gl.createShader(t), t, log: '' }); return id; });
  I('glShaderSource', (s, n, src, len) => { const o = get('Shader', s, 'glShaderSource'); if (!o) return; let t = ''; for (let i = 0; i < n; i++) { const p = src.a[src.o + i]; t += F.H.text(p && p.a ? p : src); if (!(p && p.a)) break; } o.src = t; });
  I('glCompileShader', s => {
    const o = get('Shader', s, 'glCompileShader'); if (!o) return; let t = o.src || '', line = 1; const m = /^\s*#version[^\n]*\n/.exec(t); if (!m) F.once('ver', 'Start each shader with #version 330 core.'); else { line = m[0].split('\n').length; t = t.slice(m[0].length); }
    gl.shaderSource(o.h, HEAD + `#line ${line}\n` + t); gl.compileShader(o.h); o.ok = gl.getShaderParameter(o.h, gl.COMPILE_STATUS); o.log = o.ok ? '' : (gl.getShaderInfoLog(o.h) || 'The shader did not compile.').replace(/\0/g, '').trim();
    if (!o.ok) F.log('warn', `The ${o.t === C.GL_VERTEX_SHADER ? 'vertex' : 'fragment'} shader did not compile:\n${o.log.replace(/ERROR: 0:(\d+):/g, 'shader line $1:')}`);
  });
  I('glGetShaderiv', (s, q, p) => { const o = get('Shader', s, 'glGetShaderiv'); if (o) p.a[p.o] = q === C.GL_COMPILE_STATUS ? +o.ok : o.log.length + 1; }); I('glGetShaderInfoLog', (s, n, l, p) => { const o = get('Shader', s, 'glGetShaderInfoLog'); if (o) putStr(p, n, o.log); });
  I('glCreateProgram', () => make('Program', { log: '' })); I('glAttachShader', (p, s) => { const a = get('Program', p, 'glAttachShader'), b = get('Shader', s, 'glAttachShader'); if (a && b) gl.attachShader(a.h, b.h); });
  I('glBindAttribLocation', (p, i, n) => { const a = get('Program', p, 'glBindAttribLocation'); if (a) gl.bindAttribLocation(a.h, i, F.H.text(n)); });
  I('glLinkProgram', p => { const a = get('Program', p, 'glLinkProgram'); if (!a) return; gl.linkProgram(a.h); a.ok = gl.getProgramParameter(a.h, gl.LINK_STATUS); a.log = a.ok ? '' : (gl.getProgramInfoLog(a.h) || 'The program did not link.').replace(/\0/g, '').trim(); if (!a.ok) F.log('warn', 'The shader program did not link:\n' + a.log); });
  I('glGetProgramiv', (p, q, v) => { const a = get('Program', p, 'glGetProgramiv'); if (a) v.a[v.o] = q === C.GL_LINK_STATUS ? +a.ok : a.log.length + 1; }); I('glGetProgramInfoLog', (p, n, l, b) => { const a = get('Program', p, 'glGetProgramInfoLog'); if (a) putStr(b, n, a.log); });
  I('glUseProgram', p => { F.flush(); if (p && !get('Program', p, 'glUseProgram')) return; K.prog = p; if (K.on) { const o = K.obj.Program.get(p); gl.useProgram(o && o.ok ? o.h : null); } });
  I('glDeleteShader', s => { const o = K.obj.Shader.get(s); if (o) { gl.deleteShader(o.h); K.obj.Shader.delete(s); } }); I('glDeleteProgram', p => { F.flush(); const o = K.obj.Program.get(p); if (o) { gl.deleteProgram(o.h); K.obj.Program.delete(p); } });
  I('glGetUniformLocation', (p, n) => { const a = get('Program', p, 'glGetUniformLocation'); if (!a) return -1; const t = F.H.text(n); a.loc = a.loc || {}; if (a.loc[t] !== undefined) return a.loc[t]; const l = a.ok ? gl.getUniformLocation(a.h, t) : null; if (!l && a.ok) F.once('ul' + p + t, `The shader has no active uniform called "${t}", so setting it does nothing. Check the spelling, and that the shader uses it.`); return a.loc[t] = l ? K.locs.push({ l, p }) - 1 : -1; });
  I('glGetAttribLocation', (p, n) => { const a = get('Program', p, 'glGetAttribLocation'); return a ? gl.getAttribLocation(a.h, F.H.text(n)) : -1; });
  const uni = (n, f, arity) => { const w = (l, ...a) => { if (l < 0) return; const o = K.locs[l]; if (!K.prog) { F.once('up', `${n} was called with no shader in use. Call glUseProgram first.`); return; } if (!o || o.p !== K.prog) { F.once('uw' + n, `${n} got a location from another shader program. Call glUseProgram with the matching program first.`); return; } user(); f(o.l, ...a); }; Object.defineProperty(w, 'length', { value: arity }); I(n, w); };
  uni('glUniform1i', (l, a) => gl.uniform1i(l, a), 2); uni('glUniform1f', (l, a) => gl.uniform1f(l, a), 2); uni('glUniform2f', (l, a, b) => gl.uniform2f(l, a, b), 3); uni('glUniform3f', (l, a, b, c) => gl.uniform3f(l, a, b, c), 4); uni('glUniform4f', (l, a, b, c, d) => gl.uniform4f(l, a, b, c, d), 5); uni('glUniform2i', (l, a, b) => gl.uniform2i(l, a, b), 3);
  for (const k of [1, 2, 3, 4]) uni(`glUniform${k}fv`, (l, n, p) => gl[`uniform${k}fv`](l, vals(p, n * k)), 3);
  for (const k of [3, 4]) uni(`glUniformMatrix${k}fv`, (l, n, t, p) => { if (t) F.once('tp', `The sandbox ignores transpose = GL_TRUE in glUniformMatrix${k}fv. Store matrices column by column and pass GL_FALSE.`); gl[`uniformMatrix${k}fv`](l, false, vals(p, n * k * k)); }, 4);
  const vals = (p, n) => p.a instanceof Uint8Array ? new Float32Array(p.a.slice(p.o, p.o + n * 4).buffer) : floats(p, n);

  /* ---------- buffers and vertex arrays ---------- */
  I('glGenBuffers', (n, p) => gen('Buffer', n, p)); I('glDeleteBuffers', (n, p) => del('Buffer', n, p)); I('glGenVertexArrays', (n, p) => gen('VertexArray', n, p)); I('glDeleteVertexArrays', (n, p) => del('VertexArray', n, p));
  I('glBindVertexArray', v => { if (v && !get('VertexArray', v, 'glBindVertexArray')) return; user(); K.vao = v; gl.bindVertexArray(v ? K.obj.VertexArray.get(v).h : null); });
  I('glBindBuffer', (t, b) => { const o = b ? get('Buffer', b, 'glBindBuffer') : null; if (b && !o) return; user(); if (t === C.GL_ARRAY_BUFFER) K.ab = b; else if (t === C.GL_ELEMENT_ARRAY_BUFFER && !K.vao) F.once('eb', 'Bind a vertex array object before GL_ELEMENT_ARRAY_BUFFER: the index buffer is remembered inside it.'); gl.bindBuffer(t, o ? o.h : null); });
  const bound = t => { const o = t === C.GL_ARRAY_BUFFER ? K.ab : 1; if (!o) F.once('nb', 'glBufferData was called with no buffer bound.'); return o; };
  I('glBufferData', (t, n, p, u) => { user(); if (!bound(t)) return; const d = bytes(p, n); if (p && (!d || d.length < n)) F.once('bs', `glBufferData was told ${n} bytes, but the array holds ${d ? d.length : 0}. For a std::vector use v.size() * sizeof(type).`); if (d && d.length >= n) gl.bufferData(t, d, u); else { gl.bufferData(t, n, u); if (d) gl.bufferSubData(t, 0, d); } });
  I('glBufferSubData', (t, o, n, p) => { user(); if (!bound(t)) return; const d = bytes(p, n); if (d) gl.bufferSubData(t, o, d); });
  const va = n => { if (!K.vao) F.once('va', `${n} needs a vertex array object. Call glGenVertexArrays and glBindVertexArray first.`); user(); };
  I('glVertexAttribPointer', (i, n, t, norm, stride, off) => { va('glVertexAttribPointer'); if (!K.ab) { F.once('vab', 'glVertexAttribPointer reads from the buffer bound to GL_ARRAY_BUFFER, and none is bound.'); return; } if (typeof off === 'object' && off) { F.once('vof', 'The last argument of glVertexAttribPointer is an offset into the buffer: (void*)0.'); off = 0; } gl.vertexAttribPointer(i, n, t, !!norm, stride, off || 0); });
  I('glEnableVertexAttribArray', i => { va('glEnableVertexAttribArray'); gl.enableVertexAttribArray(i); }); I('glDisableVertexAttribArray', i => { va('glDisableVertexAttribArray'); gl.disableVertexAttribArray(i); }); I('glVertexAttribDivisor', (i, d) => { va('glVertexAttribDivisor'); gl.vertexAttribDivisor(i, d); });

  /* ---------- drawing ---------- */
  const ready = n => {
    const p = K.obj.Program.get(K.prog); if (!p || !p.ok) { F.once('np' + K.prog, `${n} draws nothing: the shader program is not linked.`); return false; } if (!K.vao) { F.once('nv', `${n} draws nothing: no vertex array object is bound.`); return false; }
    K.units[K.unit] = F.s.tex; user(); K.units.forEach((id, u) => { const t = F.tex.get(id); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t && t.tex || null); }); gl.activeTexture(gl.TEXTURE0); return true;
  };
  let drawn = 0; const check = n => { if (++drawn > 300 && drawn % 97) return; /* asking for errors waits for the graphics card, so after a while only ask now and then */ const e = gl.getError(); if (e) { F.error = e; F.once('de' + e, `${n} failed: ${e === 1282 ? 'the state does not allow it. Usual causes: a texture is read while it is being drawn into, an enabled attribute has no buffer, or the index buffer is too small' : 'GL error ' + e}.`); } };
  const prim = m => { if (m > 6) { F.once('qd', 'Modern OpenGL has no GL_QUADS. Use GL_TRIANGLES with six indices per quad.'); return 4; } return m; };
  const count = n => { F.stats.v += n; F.stats.d++; };
  const oldA = api.glDrawArrays, oldE = api.glDrawElements, off = p => typeof p === 'number' ? p : 0;
  I('glDrawArrays', (m, f, n) => { if (!K.prog) return oldA(m, f, n); if (ready('glDrawArrays')) { gl.drawArrays(prim(m), f, n); count(n); check('glDrawArrays'); } });
  I('glDrawElements', (m, n, t, p) => { if (!K.prog) return oldE(m, n, t, p); if (ready('glDrawElements')) { gl.drawElements(prim(m), n, t, off(p)); count(n); check('glDrawElements'); } });
  I('glDrawArraysInstanced', (m, f, n, k) => { if (ready('glDrawArraysInstanced')) { gl.drawArraysInstanced(prim(m), f, n, k); count(n * k); check('glDrawArraysInstanced'); } });
  I('glDrawElementsInstanced', (m, n, t, p, k) => { if (ready('glDrawElementsInstanced')) { gl.drawElementsInstanced(prim(m), n, t, off(p), k); count(n * k); check('glDrawElementsInstanced'); } });

  /* ---------- textures and framebuffers ---------- */
  I('glActiveTexture', u => { F.flush(); K.units[K.unit] = F.s.tex; K.unit = u - C.GL_TEXTURE0; F.s.tex = K.units[K.unit] || 0; });
  I('glGenerateMipmap', t => { F.flush(); const x = F.curTex(); gl.generateMipmap(gl.TEXTURE_2D); x.mip = 1; });
  const oldT = api.glTexImage2D, FM = { [C.GL_RGBA16F]: 'RGBA16F', [C.GL_RGB16F]: 'RGBA16F', [C.GL_RGBA32F]: 'RGBA32F', [C.GL_R16F]: 'R16F', [C.GL_RG16F]: 'RG16F', [C.GL_R32F]: 'R32F', [C.GL_R8]: 'R8', [C.GL_DEPTH_COMPONENT]: 'DEPTH_COMPONENT24', [C.GL_DEPTH_COMPONENT16]: 'DEPTH_COMPONENT16', [C.GL_DEPTH_COMPONENT24]: 'DEPTH_COMPONENT24', [C.GL_DEPTH_COMPONENT32F]: 'DEPTH_COMPONENT32F', [C.GL_DEPTH24_STENCIL8]: 'DEPTH24_STENCIL8' };
  I('glTexImage2D', (tg, lvl, ifmt, w, h, b, fmt, type, p) => {
    const f = FM[ifmt]; if (!f || !ok) return oldT(tg, lvl, ifmt, w, h, b, fmt, type, p); F.flush(); const t = F.curTex(), dep = f.startsWith('DEPTH'), n = fmt === C.GL_RED ? 1 : fmt === C.GL_RG ? 2 : fmt === C.GL_RGB ? 3 : 4;
    if (dep) { const ty = f === 'DEPTH24_STENCIL8' ? gl.UNSIGNED_INT_24_8 : type === C.GL_FLOAT ? gl.FLOAT : gl.UNSIGNED_INT; gl.texImage2D(gl.TEXTURE_2D, lvl, ty === gl.FLOAT ? gl.DEPTH_COMPONENT32F : gl[f === 'DEPTH_COMPONENT32F' ? 'DEPTH_COMPONENT24' : f], w, h, 0, f === 'DEPTH24_STENCIL8' ? gl.DEPTH_STENCIL : gl.DEPTH_COMPONENT, ty, null); }
    else if (type === C.GL_FLOAT && p) { let d = floats(p, w * h * n), q = fmt; if (n === 3) { const e = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { e.set(d.subarray(i * 3, i * 3 + 3), i * 4); e[i * 4 + 3] = 1; } d = e; q = C.GL_RGBA; } gl.texImage2D(gl.TEXTURE_2D, lvl, gl[f], w, h, 0, q, gl.FLOAT, d); }
    else { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, lvl, gl[f], w, h, 0, f === 'R8' ? gl.RED : f.startsWith('RGBA') ? gl.RGBA : fmt, f === 'R8' ? gl.UNSIGNED_BYTE : gl.FLOAT, f === 'R8' ? bytes(p) : null); }
    t.fmt = C.GL_RGBA; t.w = w; t.h = h; check('glTexImage2D');
  });
  const oldP = api.glTexParameteri; I('glTexParameteri', (t, p, v) => { if (v === C.GL_CLAMP_TO_BORDER) { F.once('cb', 'GL_CLAMP_TO_BORDER is not in WebGL. The sandbox uses GL_CLAMP_TO_EDGE.'); v = C.GL_CLAMP_TO_EDGE; } oldP(t, p, v); }); I('glTexParameterfv', (t, p, v) => { });
  I('glGenFramebuffers', (n, p) => gen('Framebuffer', n, p)); I('glDeleteFramebuffers', (n, p) => del('Framebuffer', n, p)); I('glGenRenderbuffers', (n, p) => gen('Renderbuffer', n, p)); I('glDeleteRenderbuffers', (n, p) => del('Renderbuffer', n, p));
  I('glBindFramebuffer', (t, f) => { const o = f ? get('Framebuffer', f, 'glBindFramebuffer') : null; if (f && !o) return; F.flush(); K.fbo = f; gl.bindFramebuffer(t, o ? o.h : null); });
  I('glBindRenderbuffer', (t, r) => { const o = r ? get('Renderbuffer', r, 'glBindRenderbuffer') : null; K.rb = r; gl.bindRenderbuffer(gl.RENDERBUFFER, o ? o.h : null); }); I('glRenderbufferStorage', (t, f, w, h) => gl.renderbufferStorage(gl.RENDERBUFFER, f === C.GL_DEPTH_COMPONENT ? gl.DEPTH_COMPONENT24 : f, w, h));
  I('glFramebufferTexture2D', (t, at, tt, tex, lvl) => { F.flush(); const x = F.tex.get(tex); if (!x || !x.tex) { F.once('ft', 'glFramebufferTexture2D: give the texture a size with glTexImage2D first.'); return; } gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, x.tex, lvl); });
  I('glFramebufferRenderbuffer', (t, at, rt, r) => { const o = get('Renderbuffer', r, 'glFramebufferRenderbuffer'); if (o) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, o.h); });
  I('glCheckFramebufferStatus', t => gl.checkFramebufferStatus(gl.FRAMEBUFFER)); I('glDrawBuffer', b => { F.flush(); gl.drawBuffers([b === C.GL_BACK ? gl.BACK : b]); }); I('glReadBuffer', b => { }); I('glDrawBuffers', (n, p) => { F.flush(); gl.drawBuffers(Array.from({ length: n }, (_, i) => p.a[p.o + i])); });
  I('glBlendFuncSeparate', (a, b, c, d) => { F.flush(); gl.blendFuncSeparate(a, b, c, d); });
  I('glGetString', p => F.H.str(p === C.GL_VENDOR ? 'Study sandbox' : p === C.GL_RENDERER ? 'WebGL' : p === C.GL_VERSION ? (ok ? '3.3 (emulated)' : '1.4 (emulated)') : ''));
  const begin = api.glBegin; I('glBegin', m => { if (K.prog) F.once('mix', 'glBegin was called while a shader program is in use. The sandbox draws it with fixed-function. Call glUseProgram(0) first.'); begin(m); });
};
})(typeof window !== 'undefined' ? window : globalThis);
