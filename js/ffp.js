/* ffp.js - OpenGL 1.x fixed function pipeline, re-created on top of WebGL.
   Vertices are gathered between glBegin/glEnd, moved to eye space on the CPU,
   and drawn in batches by one shader that does FFP lighting, texturing and fog. */
(function (G) {
'use strict';

const C = {
  GL_FALSE: 0, GL_TRUE: 1, FALSE: 0, TRUE: 1, true: 1, false: 0, M_PI: Math.PI,
  GL_POINTS: 0, GL_LINES: 1, GL_LINE_LOOP: 2, GL_LINE_STRIP: 3, GL_TRIANGLES: 4, GL_TRIANGLE_STRIP: 5, GL_TRIANGLE_FAN: 6, GL_QUADS: 7, GL_QUAD_STRIP: 8, GL_POLYGON: 9,
  GL_NEVER: 0x200, GL_LESS: 0x201, GL_EQUAL: 0x202, GL_LEQUAL: 0x203, GL_GREATER: 0x204, GL_NOTEQUAL: 0x205, GL_GEQUAL: 0x206, GL_ALWAYS: 0x207,
  GL_ZERO: 0, GL_ONE: 1, GL_SRC_COLOR: 0x300, GL_ONE_MINUS_SRC_COLOR: 0x301, GL_SRC_ALPHA: 0x302, GL_ONE_MINUS_SRC_ALPHA: 0x303, GL_DST_ALPHA: 0x304, GL_ONE_MINUS_DST_ALPHA: 0x305, GL_DST_COLOR: 0x306, GL_ONE_MINUS_DST_COLOR: 0x307, GL_SRC_ALPHA_SATURATE: 0x308,
  GL_FRONT: 0x404, GL_BACK: 0x405, GL_FRONT_AND_BACK: 0x408, GL_CW: 0x900, GL_CCW: 0x901,
  GL_CULL_FACE: 0xB44, GL_LIGHTING: 0xB50, GL_LIGHT_MODEL_LOCAL_VIEWER: 0xB51, GL_LIGHT_MODEL_TWO_SIDE: 0xB52, GL_LIGHT_MODEL_AMBIENT: 0xB53, GL_COLOR_MATERIAL: 0xB57,
  GL_FOG: 0xB60, GL_FOG_INDEX: 0xB61, GL_FOG_DENSITY: 0xB62, GL_FOG_START: 0xB63, GL_FOG_END: 0xB64, GL_FOG_MODE: 0xB65, GL_FOG_COLOR: 0xB66,
  GL_DEPTH_TEST: 0xB71, GL_STENCIL_TEST: 0xB90, GL_NORMALIZE: 0xBA1, GL_ALPHA_TEST: 0xBC0, GL_BLEND: 0xBE2, GL_SCISSOR_TEST: 0xC11, GL_DITHER: 0xBD0, GL_RESCALE_NORMAL: 0x803A,
  GL_POINT_SMOOTH: 0xB10, GL_LINE_SMOOTH: 0xB20, GL_POLYGON_SMOOTH: 0xB41, GL_LINE_STIPPLE: 0xB24, GL_MULTISAMPLE: 0x809D, GL_AUTO_NORMAL: 0xD80,
  GL_POLYGON_OFFSET_FILL: 0x8037, GL_POLYGON_OFFSET_LINE: 0x2A02,
  GL_TEXTURE_1D: 0xDE0, GL_TEXTURE_2D: 0xDE1, GL_TEXTURE_GEN_S: 0xC60, GL_TEXTURE_GEN_T: 0xC61, GL_TEXTURE_GEN_MODE: 0x2500, GL_SPHERE_MAP: 0x2402, GL_S: 0x2000, GL_T: 0x2001,
  GL_LIGHT0: 0x4000, GL_LIGHT1: 0x4001, GL_LIGHT2: 0x4002, GL_LIGHT3: 0x4003, GL_LIGHT4: 0x4004, GL_LIGHT5: 0x4005, GL_LIGHT6: 0x4006, GL_LIGHT7: 0x4007, GL_MAX_LIGHTS: 0xD31,
  GL_AMBIENT: 0x1200, GL_DIFFUSE: 0x1201, GL_SPECULAR: 0x1202, GL_POSITION: 0x1203, GL_SPOT_DIRECTION: 0x1204, GL_SPOT_EXPONENT: 0x1205, GL_SPOT_CUTOFF: 0x1206, GL_CONSTANT_ATTENUATION: 0x1207, GL_LINEAR_ATTENUATION: 0x1208, GL_QUADRATIC_ATTENUATION: 0x1209,
  GL_EMISSION: 0x1600, GL_SHININESS: 0x1601, GL_AMBIENT_AND_DIFFUSE: 0x1602,
  GL_CLIP_PLANE0: 0x3000, GL_CLIP_PLANE1: 0x3001, GL_CLIP_PLANE2: 0x3002, GL_CLIP_PLANE3: 0x3003,
  GL_MODELVIEW: 0x1700, GL_PROJECTION: 0x1701, GL_TEXTURE: 0x1702, GL_MODELVIEW_MATRIX: 0xBA6, GL_PROJECTION_MATRIX: 0xBA7, GL_TEXTURE_MATRIX: 0xBA8, GL_VIEWPORT: 0xBA2, GL_MATRIX_MODE: 0xBA0, GL_MODELVIEW_STACK_DEPTH: 0xBA3, GL_MAX_MODELVIEW_STACK_DEPTH: 0xD36, GL_MAX_TEXTURE_SIZE: 0xD33, GL_CURRENT_COLOR: 0xB00, GL_DEPTH_BITS: 0xD56, GL_STENCIL_BITS: 0xD57,
  GL_FLAT: 0x1D00, GL_SMOOTH: 0x1D01, GL_POINT: 0x1B00, GL_LINE: 0x1B01, GL_FILL: 0x1B02,
  GL_EXP: 0x800, GL_EXP2: 0x801, GL_LINEAR: 0x2601, GL_NEAREST: 0x2600, GL_NEAREST_MIPMAP_NEAREST: 0x2700, GL_LINEAR_MIPMAP_NEAREST: 0x2701, GL_NEAREST_MIPMAP_LINEAR: 0x2702, GL_LINEAR_MIPMAP_LINEAR: 0x2703,
  GL_TEXTURE_MAG_FILTER: 0x2800, GL_TEXTURE_MIN_FILTER: 0x2801, GL_TEXTURE_WRAP_S: 0x2802, GL_TEXTURE_WRAP_T: 0x2803, GL_REPEAT: 0x2901, GL_CLAMP: 0x2900, GL_CLAMP_TO_EDGE: 0x812F, GL_MIRRORED_REPEAT: 0x8370, GL_GENERATE_MIPMAP: 0x8191,
  GL_TEXTURE_ENV: 0x2300, GL_TEXTURE_ENV_MODE: 0x2200, GL_TEXTURE_ENV_COLOR: 0x2201, GL_MODULATE: 0x2100, GL_DECAL: 0x2101, GL_ADD: 0x104, GL_REPLACE: 0x1E01, GL_UNPACK_ALIGNMENT: 0xCF5, GL_PACK_ALIGNMENT: 0xD05,
  GL_RGB: 0x1907, GL_RGBA: 0x1908, GL_ALPHA: 0x1906, GL_LUMINANCE: 0x1909, GL_LUMINANCE_ALPHA: 0x190A, GL_RGB8: 0x8051, GL_RGBA8: 0x8058, GL_BGR_EXT: 0x80E0, GL_BGRA_EXT: 0x80E1, GL_BGR: 0x80E0, GL_BGRA: 0x80E1, GL_DEPTH_COMPONENT: 0x1902,
  GL_BYTE: 0x1400, GL_UNSIGNED_BYTE: 0x1401, GL_SHORT: 0x1402, GL_UNSIGNED_SHORT: 0x1403, GL_INT: 0x1404, GL_UNSIGNED_INT: 0x1405, GL_FLOAT: 0x1406, GL_DOUBLE: 0x140A,
  GL_KEEP: 0x1E00, GL_INCR: 0x1E02, GL_DECR: 0x1E03, GL_INVERT: 0x150A,
  GL_COLOR_BUFFER_BIT: 0x4000, GL_DEPTH_BUFFER_BIT: 0x100, GL_STENCIL_BUFFER_BIT: 0x400, GL_ACCUM_BUFFER_BIT: 0x200, GL_ENABLE_BIT: 0x2000, GL_LIGHTING_BIT: 0x40, GL_CURRENT_BIT: 1, GL_POLYGON_BIT: 8, GL_LINE_BIT: 4, GL_POINT_BIT: 2, GL_FOG_BIT: 0x80, GL_TEXTURE_BIT: 0x40000, GL_TRANSFORM_BIT: 0x1000, GL_VIEWPORT_BIT: 0x800, GL_ALL_ATTRIB_BITS: 0xFFFFF,
  GL_COMPILE: 0x1300, GL_COMPILE_AND_EXECUTE: 0x1301,
  GL_VERTEX_ARRAY: 0x8074, GL_NORMAL_ARRAY: 0x8075, GL_COLOR_ARRAY: 0x8076, GL_TEXTURE_COORD_ARRAY: 0x8078,
  GL_PERSPECTIVE_CORRECTION_HINT: 0xC50, GL_POINT_SMOOTH_HINT: 0xC51, GL_LINE_SMOOTH_HINT: 0xC52, GL_POLYGON_SMOOTH_HINT: 0xC53, GL_FOG_HINT: 0xC54, GL_DONT_CARE: 0x1100, GL_FASTEST: 0x1101, GL_NICEST: 0x1102,
  GL_VENDOR: 0x1F00, GL_RENDERER: 0x1F01, GL_VERSION: 0x1F02, GL_EXTENSIONS: 0x1F03, GL_NO_ERROR: 0, GL_INVALID_ENUM: 0x500, GL_INVALID_VALUE: 0x501, GL_INVALID_OPERATION: 0x502, GL_STACK_OVERFLOW: 0x503, GL_STACK_UNDERFLOW: 0x504,
  GLU_FILL: 100012, GLU_LINE: 100011, GLU_POINT: 100010, GLU_SILHOUETTE: 100013, GLU_SMOOTH: 100000, GLU_FLAT: 100001, GLU_NONE: 100002, GLU_OUTSIDE: 100020, GLU_INSIDE: 100021,
  VK_LEFT: 37, VK_UP: 38, VK_RIGHT: 39, VK_DOWN: 40, VK_SPACE: 32, VK_ESCAPE: 27, RAND_MAX: 32767
};
const NAME = {}; for (const k in C) if (k.startsWith('GL_') && C[k] > 255) NAME[C[k]] = NAME[C[k]] || k;
const nm = v => NAME[v] || '0x' + (v >>> 0).toString(16);

/* ---------- matrices: column-major, same layout as OpenGL ---------- */
const M = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) { const r = new Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; },
  tr: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  sc: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  rot(a, x, y, z) {
    const l = Math.hypot(x, y, z); if (!l) return M.id(); x /= l; y /= l; z /= l;
    const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), t = 1 - c;
    return [x * x * t + c, y * x * t + z * s, x * z * t - y * s, 0, x * y * t - z * s, y * y * t + c, y * z * t + x * s, 0, x * z * t + y * s, y * z * t - x * s, z * z * t + c, 0, 0, 0, 0, 1];
  },
  frustum: (l, r, b, t, n, f) => [2 * n / (r - l), 0, 0, 0, 0, 2 * n / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0],
  ortho: (l, r, b, t, n, f) => [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1],
  lookAt(ex, ey, ez, cx, cy, cz, ux, uy, uz) {
    let fx = cx - ex, fy = cy - ey, fz = cz - ez, l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
    let sx = fy * uz - fz * uy, sy = fz * ux - fx * uz, sz = fx * uy - fy * ux; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    const vx = sy * fz - sz * fy, vy = sz * fx - sx * fz, vz = sx * fy - sy * fx;
    return M.mul([sx, vx, -fx, 0, sy, vy, -fy, 0, sz, vz, -fz, 0, 0, 0, 0, 1], M.tr(-ex, -ey, -ez));
  },
  vec: (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w],
  nrm(m) { // inverse-transpose of the upper 3x3
    const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
    const A = e * i - f * h, B = f * g - d * i, D = d * h - e * g, det = a * A + b * B + c * D; if (!det) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const k = 1 / det; return [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, D * k, (b * g - a * h) * k, (a * e - b * d) * k];
  },
  inv(m) {
    const r = new Array(16), a = m, s = [];
    s[0] = a[0] * a[5] - a[4] * a[1]; s[1] = a[0] * a[6] - a[4] * a[2]; s[2] = a[0] * a[7] - a[4] * a[3]; s[3] = a[1] * a[6] - a[5] * a[2]; s[4] = a[1] * a[7] - a[5] * a[3]; s[5] = a[2] * a[7] - a[6] * a[3];
    const c5 = a[10] * a[15] - a[14] * a[11], c4 = a[9] * a[15] - a[13] * a[11], c3 = a[9] * a[14] - a[13] * a[10], c2 = a[8] * a[15] - a[12] * a[11], c1 = a[8] * a[14] - a[12] * a[10], c0 = a[8] * a[13] - a[12] * a[9];
    const d = s[0] * c5 - s[1] * c4 + s[2] * c3 + s[3] * c2 - s[4] * c1 + s[5] * c0; if (!d) return null; const i = 1 / d;
    r[0] = (a[5] * c5 - a[6] * c4 + a[7] * c3) * i; r[1] = (-a[1] * c5 + a[2] * c4 - a[3] * c3) * i; r[2] = (a[13] * s[5] - a[14] * s[4] + a[15] * s[3]) * i; r[3] = (-a[9] * s[5] + a[10] * s[4] - a[11] * s[3]) * i;
    r[4] = (-a[4] * c5 + a[6] * c2 - a[7] * c1) * i; r[5] = (a[0] * c5 - a[2] * c2 + a[3] * c1) * i; r[6] = (-a[12] * s[5] + a[14] * s[2] - a[15] * s[1]) * i; r[7] = (a[8] * s[5] - a[10] * s[2] + a[11] * s[1]) * i;
    r[8] = (a[4] * c4 - a[5] * c2 + a[7] * c0) * i; r[9] = (-a[0] * c4 + a[1] * c2 - a[3] * c0) * i; r[10] = (a[12] * s[4] - a[13] * s[2] + a[15] * s[0]) * i; r[11] = (-a[8] * s[4] + a[9] * s[2] - a[11] * s[0]) * i;
    r[12] = (-a[4] * c3 + a[5] * c1 - a[6] * c0) * i; r[13] = (a[0] * c3 - a[1] * c1 + a[2] * c0) * i; r[14] = (-a[12] * s[3] + a[13] * s[1] - a[14] * s[0]) * i; r[15] = (a[8] * s[3] - a[9] * s[1] + a[10] * s[0]) * i;
    return r;
  }
};

const VS = `
attribute vec4 a_p; attribute vec3 a_n; attribute vec4 a_c; attribute vec2 a_t;
precision highp int; uniform mat4 u_P, u_MV, u_T; uniform mat3 u_N;
uniform int u_lit, u_norm, u_two, u_cm, u_local, u_gen; uniform float u_ps;
uniform vec4 u_ma, u_md, u_ms, u_me, u_ga; uniform float u_sh;
uniform float u_on[8]; uniform vec4 u_lp[8], u_la[8], u_ld[8], u_ls[8], u_sd[8]; uniform vec4 u_lk[8];
varying vec4 v_c, v_b, v_e; varying vec2 v_t;
vec4 shade(vec3 N, vec3 E) {
  vec4 ma = (u_cm == 1 || u_cm == 3) ? a_c : u_ma, md = (u_cm == 1 || u_cm == 2) ? a_c : u_md, me = u_cm == 4 ? a_c : u_me, ms = u_cm == 5 ? a_c : u_ms;
  vec3 c = me.rgb + ma.rgb * u_ga.rgb;
  for (int i = 0; i < 8; i++) {
    if (u_on[i] < .5) continue;
    vec3 L; float att = 1.;
    if (u_lp[i].w == 0.) L = normalize(u_lp[i].xyz);
    else { vec3 d = u_lp[i].xyz / u_lp[i].w - E; float D = length(d); L = d / max(D, 1e-6); att = 1. / (u_lk[i].x + u_lk[i].y * D + u_lk[i].z * D * D); }
    if (u_sd[i].w > -1.) { float s = dot(-L, normalize(u_sd[i].xyz)); att *= s < u_sd[i].w ? 0. : pow(max(s, 0.), u_lk[i].w); }
    float nl = max(dot(N, L), 0.);
    vec3 r = ma.rgb * u_la[i].rgb + nl * md.rgb * u_ld[i].rgb;
    if (nl > 0.) { vec3 V = u_local == 1 ? normalize(-E) : vec3(0., 0., 1.); float nh = max(dot(N, normalize(L + V)), 0.); r += (u_sh == 0. ? 1. : pow(nh, u_sh)) * ms.rgb * u_ls[i].rgb; }
    c += att * r;
  }
  return vec4(clamp(c, 0., 1.), md.a);
}
void main() {
  vec4 e = u_MV * a_p; v_e = e; gl_Position = u_P * e; gl_PointSize = u_ps;
  vec3 n = u_N * a_n; if (u_norm == 1 && dot(n, n) > 0.) n = normalize(n);
  vec3 E = e.xyz / (e.w == 0. ? 1. : e.w);
  v_c = u_lit == 1 ? shade(n, E) : a_c; v_b = (u_lit == 1 && u_two == 1) ? shade(-n, E) : v_c;
  if (u_gen == 1) { vec3 r = reflect(normalize(E), n); float m = 2. * sqrt(r.x * r.x + r.y * r.y + (r.z + 1.) * (r.z + 1.)); v_t = (u_T * vec4(r.x / m + .5, r.y / m + .5, 0., 1.)).xy; }
  else v_t = (u_T * vec4(a_t, 0., 1.)).xy;
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float; precision highp int;
#else
precision mediump float; precision highp int;
#endif
varying vec4 v_c, v_b, v_e; varying vec2 v_t;
uniform sampler2D u_s; uniform int u_tex, u_env, u_fmt, u_fog, u_at, u_two, u_round; uniform float u_ar; uniform vec4 u_fc, u_ec; uniform vec3 u_fp;
uniform vec4 u_cp[4]; uniform float u_cpon[4];
void main() {
  for (int i = 0; i < 4; i++) if (u_cpon[i] > .5 && dot(u_cp[i], v_e) < 0.) discard;
  vec4 c = (u_two == 1 && !gl_FrontFacing) ? v_b : v_c;
  if (u_round == 1) { vec2 d = gl_PointCoord - .5; if (dot(d, d) > .25) discard; }
  if (u_tex == 1) {
    vec4 t = texture2D(u_s, v_t);
    if (u_env == 0) c = u_fmt == 1 ? vec4(c.rgb, c.a * t.a) : c * t;
    else if (u_env == 1) c = vec4(mix(c.rgb, t.rgb, t.a), c.a);
    else if (u_env == 2) c = u_fmt == 1 ? vec4(c.rgb, t.a) : u_fmt == 2 ? vec4(t.rgb, c.a) : t;
    else if (u_env == 3) c = vec4(min(c.rgb + t.rgb, 1.), c.a * t.a);
    else c = vec4(mix(c.rgb, u_ec.rgb, t.rgb), c.a * t.a);
  }
  if (u_at > 0) { float a = c.a; bool ok = u_at == 1 ? false : u_at == 2 ? a < u_ar : u_at == 3 ? abs(a - u_ar) < .002 : u_at == 4 ? a <= u_ar : u_at == 5 ? a > u_ar : u_at == 6 ? abs(a - u_ar) >= .002 : u_at == 7 ? a >= u_ar : true; if (!ok) discard; }
  if (u_fog > 0) {
    float z = abs(v_e.z / (v_e.w == 0. ? 1. : v_e.w)), f;
    if (u_fog == 1) f = (u_fp.z - z) / (u_fp.z - u_fp.y); else if (u_fog == 2) f = exp(-u_fp.x * z); else f = exp(-u_fp.x * u_fp.x * z * z);
    c.rgb = mix(u_fc.rgb, c.rgb, clamp(f, 0., 1.));
  }
  gl_FragColor = c;
}`;

const ST = 13; // floats per vertex: pos4 normal3 colour4 uv2
class FFP {
  constructor(canvas, log, H) {
    this.canvas = canvas; this.log = log || (() => { }); this.seen = new Set(); this.H = H;
    const opt = { alpha: false, stencil: true, antialias: true, depth: true, preserveDrawingBuffer: true };
    const gl = this.gl = canvas.getContext('webgl2', opt) || canvas.getContext('webgl', opt);
    if (!gl) throw new Error('This browser has WebGL turned off, so the sandbox cannot draw.');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    ['a_p', 'a_n', 'a_c', 'a_t'].forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); this.u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(p, i).name; this.u[q.replace('[0]', '')] = gl.getUniformLocation(p, q); }
    this.vbo = gl.createBuffer(); this.bat = new Float32Array(ST * 12000); this.bn = 0; this.bk = '';
    this.imm = new Float32Array(ST * 4096); this.n = 0; this.mode = -1; this.lists = new Map(); this.nextList = 1; this.stats = { v: 0, d: 0 };
    this.fresh();
    this.api = this.build(); if (G.FFP.gl3) G.FFP.gl3(this, this.api);
  }
  fresh() {
    this.mv = [M.id()]; this.pj = [M.id()]; this.tx = [M.id()]; this.mm = C.GL_MODELVIEW; this.attr = []; this.compiling = null; this.error = 0;
    this.tex = new Map([[0, { id: 0 }]]);
    const L = i => ({ on: 0, amb: [0, 0, 0, 1], dif: i ? [0, 0, 0, 1] : [1, 1, 1, 1], spc: i ? [0, 0, 0, 1] : [1, 1, 1, 1], pos: [0, 0, 1, 0], dir: [0, 0, -1], exp: 0, cut: 180, k: [1, 0, 0] });
    this.s = {
      col: [1, 1, 1, 1], nor: [0, 0, 1], uv: [0, 0], en: {}, lights: [0, 1, 2, 3, 4, 5, 6, 7].map(L), ga: [.2, .2, .2, 1], local: 0, two: 0, cm: 1,
      mat: { amb: [.2, .2, .2, 1], dif: [.8, .8, .8, 1], spc: [0, 0, 0, 1], emi: [0, 0, 0, 1], sh: 0 },
      fog: { mode: C.GL_EXP, d: 1, s: 0, e: 1, c: [0, 0, 0, 0] }, shade: C.GL_SMOOTH, poly: C.GL_FILL, lw: 1, ps: 1, tex: 0, env: C.GL_MODULATE, envc: [0, 0, 0, 0],
      af: C.GL_ALWAYS, ar: 0, clip: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], clear: [0, 0, 0, 0], cdepth: 1, cst: 0,
      bs: 1, bd: 0, df: C.GL_LESS, dm: 1, cmask: [1, 1, 1, 1], cf: C.GL_BACK, ff: C.GL_CCW, sf: [C.GL_ALWAYS, 0, 0xffffffff], so: [C.GL_KEEP, C.GL_KEEP, C.GL_KEEP], smask: 0xffffffff, po: [0, 0], vp: [0, 0, this.canvas.width, this.canvas.height], sci: [0, 0, this.canvas.width, this.canvas.height], gen: 0
    };
    this.va = {}; this.bn = 0; this.n = 0; this.mode = -1; if (this.gl3) { this.gl3.leave(); this.gl3.reset(); } this.applyAll();
  }
  applyAll() {
    const gl = this.gl, s = this.s, e = s.en, f = (c, o) => o ? gl.enable(c) : gl.disable(c);
    for (const c of [C.GL_DEPTH_TEST, C.GL_STENCIL_TEST, C.GL_BLEND, C.GL_SCISSOR_TEST, C.GL_CULL_FACE, C.GL_POLYGON_OFFSET_FILL]) f(c, e[c]);
    gl.blendFunc(s.bs, s.bd); gl.depthFunc(s.df); gl.depthMask(!!s.dm); gl.colorMask(...s.cmask.map(Boolean)); gl.cullFace(s.cf); gl.frontFace(s.ff);
    gl.stencilFunc(...s.sf); gl.stencilOp(...s.so); gl.stencilMask(s.smask); gl.polygonOffset(...s.po); gl.viewport(...s.vp); gl.scissor(...s.sci);
  }
  once(k, m) { if (!this.seen.has(k)) { this.seen.add(k); this.log('warn', m); } }
  destroy() { const x = this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  top() { return this.mm === C.GL_MODELVIEW ? this.mv : this.mm === C.GL_PROJECTION ? this.pj : this.tx; }

  /* ---------- geometry ---------- */
  vert(x, y, z, w) {
    if (this.mode < 0) { this.once('vout', 'glVertex was called outside glBegin/glEnd, so it draws nothing.'); return; }
    if ((this.n + 1) * ST > this.imm.length) { const b = new Float32Array(this.imm.length * 2); b.set(this.imm); this.imm = b; }
    const a = this.imm, s = this.s; let o = this.n++ * ST;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = w; a[o + 4] = s.nor[0]; a[o + 5] = s.nor[1]; a[o + 6] = s.nor[2];
    const c = this.compiling && !this.compiling.colSet ? SENT : s.col; a[o + 7] = c[0]; a[o + 8] = c[1]; a[o + 9] = c[2]; a[o + 10] = c[3]; a[o + 11] = s.uv[0]; a[o + 12] = s.uv[1];
  }
  end() {
    if (this.mode < 0) { this.once('eout', 'glEnd was called without a matching glBegin.'); return; }
    const ch = { mode: this.mode, n: this.n, d: this.imm, sent: this.compiling && !this.compiling.colSet };
    this.mode = -1;
    const k = ch.mode, n = ch.n;
    if (k === 7 && n % 4) this.once('q4', `GL_QUADS needs vertices in groups of 4, but you gave ${n}. The leftover ones are ignored.`);
    if (k === 4 && n % 3) this.once('t3', `GL_TRIANGLES needs vertices in groups of 3, but you gave ${n}. The leftover ones are ignored.`);
    if (this.compiling) { ch.d = this.imm.slice(0, n * ST); this.compiling.ops.push(ch); if (this.compiling.mode === C.GL_COMPILE) { this.n = 0; return; } }
    this.draw(ch); this.n = 0;
  }
  need(k, verts) { if (this.bk !== k || (this.bn + verts) * ST > this.bat.length) { this.flush(); this.bk = k; if (verts * ST > this.bat.length) this.bat = new Float32Array(verts * ST * 2); } }
  draw(ch) {
    const n = ch.n, k = ch.mode, s = this.s; if (!n) return;
    if (s.en[C.GL_LIGHTING] && k > 3 && ch.d[4] === 0 && ch.d[5] === 0 && ch.d[6] === 1 && !this.nset) this.once('non', 'GL_LIGHTING is on but you have not called glNormal3f, so every face is lit as if it points at +Z.');
    if (ch.vbo || (ch.d !== this.imm && n > 1200 && k > 3 && !ch.sent && s.poly === C.GL_FILL && s.shade === C.GL_SMOOTH)) return this.drawStatic(ch);
    const mv = this.mv[this.mv.length - 1], N = this.nm && this.nmOf === mv ? this.nm : (this.nmOf = mv, this.nm = M.nrm(mv));
    const src = ch.d, need = n * ST; if (!this.tmp || this.tmp.length < need) this.tmp = new Float32Array(need * 2);
    const t = this.tmp, col = s.col;
    for (let i = 0, o = 0; i < n; i++, o += ST) {
      const x = src[o], y = src[o + 1], z = src[o + 2], w = src[o + 3], a = src[o + 4], b = src[o + 5], c = src[o + 6];
      t[o] = mv[0] * x + mv[4] * y + mv[8] * z + mv[12] * w; t[o + 1] = mv[1] * x + mv[5] * y + mv[9] * z + mv[13] * w; t[o + 2] = mv[2] * x + mv[6] * y + mv[10] * z + mv[14] * w; t[o + 3] = mv[3] * x + mv[7] * y + mv[11] * z + mv[15] * w;
      t[o + 4] = N[0] * a + N[3] * b + N[6] * c; t[o + 5] = N[1] * a + N[4] * b + N[7] * c; t[o + 6] = N[2] * a + N[5] * b + N[8] * c;
      if (ch.sent && src[o + 7] < 0) { t[o + 7] = col[0]; t[o + 8] = col[1]; t[o + 9] = col[2]; t[o + 10] = col[3]; } else { t[o + 7] = src[o + 7]; t[o + 8] = src[o + 8]; t[o + 9] = src[o + 9]; t[o + 10] = src[o + 10]; }
      t[o + 11] = src[o + 11]; t[o + 12] = src[o + 12];
    }
    const lines = []; let pts = k === 0;
    if (k === 1) for (let i = 0; i + 1 < n; i += 2) lines.push(i, i + 1);
    else if (k === 2 || k === 3) { for (let i = 0; i + 1 < n; i++) lines.push(i, i + 1); if (k === 2 && n > 2) lines.push(n - 1, 0); }
    else if (k > 3 && s.poly === C.GL_LINE) {
      const poly = (...v) => { for (let i = 0; i < v.length; i++) lines.push(v[i], v[(i + 1) % v.length]); };
      if (k === 4) for (let i = 0; i + 2 < n; i += 3) poly(i, i + 1, i + 2); else if (k === 5) for (let i = 0; i + 2 < n; i++) poly(i, i + 1, i + 2);
      else if (k === 6) for (let i = 1; i + 1 < n; i++) poly(0, i, i + 1); else if (k === 7) for (let i = 0; i + 3 < n; i += 4) poly(i, i + 1, i + 2, i + 3);
      else if (k === 8) for (let i = 0; i + 3 < n; i += 2) poly(i, i + 1, i + 3, i + 2); else poly(...Array(n).keys());
    } else if (k > 3 && s.poly === C.GL_POINT) pts = true;
    if (pts) { this.need('P', n); this.bat.set(t.subarray(0, need), this.bn * ST); this.bn += n; return; }
    if (lines.length || k < 4) return this.lines(t, lines);
    const flat = s.shade === C.GL_FLAT; this.need('T', n * 3); const B = this.bat; let w = this.bn * ST;
    const put = (i, pv) => { const o = i * ST; for (let q = 0; q < ST; q++) B[w + q] = t[o + q]; if (flat) { const p = pv * ST; for (let q = 4; q < 11; q++) B[w + q] = t[p + q]; } w += ST; };
    const tri = (a, b, c, p) => { put(a, p); put(b, p); put(c, p); };
    if (k === 4) for (let i = 0; i + 2 < n; i += 3) tri(i, i + 1, i + 2, i + 2);
    else if (k === 5) for (let i = 0; i + 2 < n; i++) i & 1 ? tri(i + 1, i, i + 2, i + 2) : tri(i, i + 1, i + 2, i + 2);
    else if (k === 6 || k === 9) for (let i = 1; i + 1 < n; i++) tri(0, i, i + 1, k === 9 ? 0 : i + 1);
    else if (k === 7) for (let i = 0; i + 3 < n; i += 4) { tri(i, i + 1, i + 2, i + 3); tri(i, i + 2, i + 3, i + 3); }
    else if (k === 8) for (let i = 0; i + 3 < n; i += 2) { tri(i, i + 1, i + 3, i + 3); tri(i, i + 3, i + 2, i + 3); }
    this.bn = w / ST;
  }
  lines(t, L) {
    if (!L.length) return; const lw = this.s.lw, P = this.pj[this.pj.length - 1], vp = this.s.vp;
    if (lw <= 1.01) { this.need('L', L.length); for (const i of L) this.bat.set(t.subarray(i * ST, i * ST + ST), this.bn++ * ST); return; }
    // wide lines: build a quad per segment in eye space, sized in pixels
    this.need('W', L.length * 3); const B = this.bat, persp = P[11] !== 0, sx = Math.abs(P[0]) * vp[2] / 2 || 1, sy = Math.abs(P[5]) * vp[3] / 2 || 1;
    for (let q = 0; q < L.length; q += 2) {
      let a = t.slice(L[q] * ST, L[q] * ST + ST), b = t.slice(L[q + 1] * ST, L[q + 1] * ST + ST);
      if (persp) { const zn = -0.02; if (a[2] > zn && b[2] > zn) continue; const cut = (u, v) => { const f = (zn - v[2]) / (u[2] - v[2]); for (let i = 0; i < 4; i++) u[i] = v[i] + (u[i] - v[i]) * f; }; if (a[2] > zn) cut(a, b); else if (b[2] > zn) cut(b, a); }
      const da = persp ? -a[2] : 1, db = persp ? -b[2] : 1;
      let dx = (b[0] / db - a[0] / da) * sx, dy = (b[1] / db - a[1] / da) * sy; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const ox = -dy * lw / 2 / sx, oy = dx * lw / 2 / sy;
      const put = (v, d, g) => { let o = this.bn++ * ST; B.set(v, o); B[o] += ox * d * g * v[3]; B[o + 1] += oy * d * g * v[3]; };
      put(a, da, 1); put(a, da, -1); put(b, db, 1); put(b, db, 1); put(a, da, -1); put(b, db, -1);
    }
  }
  drawStatic(ch) {
    this.flush(); const gl = this.gl; if (this.gl3) this.gl3.leave();
    if (!ch.vbo) {
      const k = ch.mode, n = ch.n, ix = [];
      if (k === 4) for (let i = 0; i + 2 < n; i += 3) ix.push(i, i + 1, i + 2); else if (k === 5) for (let i = 0; i + 2 < n; i++) i & 1 ? ix.push(i + 1, i, i + 2) : ix.push(i, i + 1, i + 2);
      else if (k === 6 || k === 9) for (let i = 1; i + 1 < n; i++) ix.push(0, i, i + 1); else if (k === 7) for (let i = 0; i + 3 < n; i += 4) ix.push(i, i + 1, i + 2, i, i + 2, i + 3); else for (let i = 0; i + 3 < n; i += 2) ix.push(i, i + 1, i + 3, i, i + 3, i + 2);
      const d = new Float32Array(ix.length * ST); ix.forEach((i, j) => d.set(ch.d.subarray(i * ST, i * ST + ST), j * ST));
      ch.vbo = gl.createBuffer(); ch.vn = ix.length; gl.bindBuffer(gl.ARRAY_BUFFER, ch.vbo); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    }
    const mv = this.mv[this.mv.length - 1]; this.uniforms(mv, M.nrm(mv)); this.attrs(ch.vbo); gl.drawArrays(gl.TRIANGLES, 0, ch.vn); this.stats.v += ch.vn; this.stats.d++;
  }
  attrs(b) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b); let o = 0;[4, 3, 4, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, ST * 4, o * 4); o += n; }); }
  uniforms(mv, N, noLit) {
    const gl = this.gl, u = this.u, s = this.s, e = s.en, i = (n, v) => gl.uniform1i(u[n], v), f4 = (n, v) => gl.uniform4fv(u[n], v);
    gl.uniformMatrix4fv(u.u_P, false, this.pj[this.pj.length - 1]); gl.uniformMatrix4fv(u.u_MV, false, mv); gl.uniformMatrix4fv(u.u_T, false, this.tx[this.tx.length - 1]); gl.uniformMatrix3fv(u.u_N, false, N);
    const lit = e[C.GL_LIGHTING] ? 1 : 0; i('u_lit', lit); i('u_norm', e[C.GL_NORMALIZE] || e[C.GL_RESCALE_NORMAL] ? 1 : 0); i('u_two', s.two && lit ? 1 : 0); i('u_local', s.local); i('u_gen', e[C.GL_TEXTURE_GEN_S] && e[C.GL_TEXTURE_GEN_T] ? 1 : 0); gl.uniform1f(u.u_ps, s.ps);
    if (lit) {
      i('u_cm', e[C.GL_COLOR_MATERIAL] ? s.cm : 0); f4('u_ma', s.mat.amb); f4('u_md', s.mat.dif); f4('u_ms', s.mat.spc); f4('u_me', s.mat.emi); f4('u_ga', s.ga); gl.uniform1f(u.u_sh, s.mat.sh);
      const on = [], lp = [], la = [], ld = [], ls = [], sd = [], lk = [];
      for (const l of s.lights) { on.push(l.on); lp.push(...l.pos); la.push(...l.amb); ld.push(...l.dif); ls.push(...l.spc); sd.push(...l.dir, l.cut >= 180 ? -2 : Math.cos(l.cut * Math.PI / 180)); lk.push(...l.k, l.exp); }
      gl.uniform1fv(u.u_on, on); f4('u_lp', lp); f4('u_la', la); f4('u_ld', ld); f4('u_ls', ls); f4('u_sd', sd); f4('u_lk', lk);
    }
    const t = this.tex.get(s.tex); let tex = e[C.GL_TEXTURE_2D] && t ? 1 : 0;
    if (tex && (!t.tex || (t.min >= 0x2700 && !t.mip))) { tex = 0; if (t.tex) this.once('mip' + s.tex, `Texture ${s.tex} has no mipmaps but its GL_TEXTURE_MIN_FILTER still needs them, so OpenGL ignores the texture. Set GL_TEXTURE_MIN_FILTER to GL_LINEAR, or use gluBuild2DMipmaps.`); }
    i('u_tex', tex); if (tex) { gl.bindTexture(gl.TEXTURE_2D, t.tex); i('u_env', s.env === C.GL_MODULATE ? 0 : s.env === C.GL_DECAL ? 1 : s.env === C.GL_REPLACE ? 2 : s.env === C.GL_ADD ? 3 : 4); i('u_fmt', t.fmt === C.GL_ALPHA ? 1 : t.fmt === C.GL_RGB || t.fmt === C.GL_LUMINANCE ? 2 : 0); f4('u_ec', s.envc); }
    i('u_fog', e[C.GL_FOG] ? (s.fog.mode === C.GL_LINEAR ? 1 : s.fog.mode === C.GL_EXP ? 2 : 3) : 0); gl.uniform3f(u.u_fp, s.fog.d, s.fog.s, s.fog.e); f4('u_fc', s.fog.c);
    i('u_at', e[C.GL_ALPHA_TEST] ? s.af - 0x200 + 1 : 0); gl.uniform1f(u.u_ar, s.ar); i('u_round', this.bk === 'P' && this.bn && e[C.GL_POINT_SMOOTH] ? 1 : 0);
    f4('u_cp', s.clip.flat()); gl.uniform1fv(u.u_cpon, [0, 1, 2, 3].map(q => e[C.GL_CLIP_PLANE0 + q] ? 1 : 0));
  }
  flush() {
    if (!this.bn) return; const gl = this.gl, k = this.bk, n = this.bn; if (this.gl3) this.gl3.leave();
    this.uniforms(ID, ID3); this.attrs(this.vbo); gl.bufferData(gl.ARRAY_BUFFER, this.bat.subarray(0, n * ST), gl.DYNAMIC_DRAW);
    const cull = this.s.en[C.GL_CULL_FACE]; if (k === 'W' && cull) gl.disable(gl.CULL_FACE);
    gl.drawArrays(k === 'P' ? gl.POINTS : k === 'L' ? gl.LINES : gl.TRIANGLES, 0, n);
    if (k === 'W' && cull) gl.enable(gl.CULL_FACE); this.bn = 0; this.stats.v += n; this.stats.d++;
  }

  /* ---------- the gl* functions ---------- */
  build() {
    const F = this, gl = this.gl, api = {}, A = p => p ? (p.a ? (p.o ? p.a.subarray ? p.a.subarray(p.o) : p.a.slice(p.o) : p.a) : p) : null;
    const inB = n => { if (F.mode >= 0) { F.error = C.GL_INVALID_OPERATION; F.once('ib' + n, `${n} was called between glBegin and glEnd. OpenGL ignores it there. Move it before glBegin.`); return true; } return false; };
    // S: a state call. Flushes pending geometry first, and is recorded in display lists.
    const S = (name, fn) => { api[name] = wrap(fn, (...a) => { if (inB(name)) return; const c = F.compiling; if (c) { a = a.map(v => v && v.a ? { a: v.a.slice(), o: v.o } : v); c.ops.push([fn, a]); if (c.mode === C.GL_COMPILE) return; } F.flush(); return fn(...a); }); };
    // X: a matrix call. No flush needed for modelview because batches are already in eye space.
    const X = (name, fn) => { fn.x = 1; api[name] = wrap(fn, (...a) => { if (inB(name)) return; const c = F.compiling; if (c) { a = a.map(v => v && v.a ? { a: v.a.slice(), o: v.o } : v); c.ops.push([fn, a]); if (c.mode === C.GL_COMPILE) return; } if (F.mm !== C.GL_MODELVIEW) F.flush(); return fn(...a); }); };
    const I = (name, fn) => { api[name] = fn; };
    const wrap = (fn, w) => { Object.defineProperty(w, 'length', { value: fn.length }); return w; };
    const mul = m => { const s = F.top(); s[s.length - 1] = M.mul(s[s.length - 1], m); };
    const set = m => { const s = F.top(); s[s.length - 1] = m; };

    X('glMatrixMode', m => { F.flush(); if (![0x1700, 0x1701, 0x1702].includes(m)) { F.once('mm', 'glMatrixMode needs GL_MODELVIEW, GL_PROJECTION or GL_TEXTURE.'); return; } F.mm = m; });
    X('glLoadIdentity', () => set(M.id())); X('glLoadMatrixf', p => set(Array.from(A(p)).slice(0, 16))); X('glMultMatrixf', p => mul(Array.from(A(p)).slice(0, 16))); X('glLoadMatrixd', p => set(Array.from(A(p)).slice(0, 16))); X('glMultMatrixd', p => mul(Array.from(A(p)).slice(0, 16)));
    for (const s of ['f', 'd']) { X('glTranslate' + s, (x, y, z) => mul(M.tr(x, y, z))); X('glScale' + s, (x, y, z) => mul(M.sc(x, y, z))); X('glRotate' + s, (a, x, y, z) => mul(M.rot(a, x, y, z))); }
    X('glPushMatrix', () => { const s = F.top(); if (s.length >= (s === F.mv ? 32 : 4)) { F.error = C.GL_STACK_OVERFLOW; F.once('so', `GL_STACK_OVERFLOW: more than ${s === F.mv ? 32 : 4} glPushMatrix calls without glPopMatrix.`); return; } s.push(s[s.length - 1]); });
    X('glPopMatrix', () => { const s = F.top(); if (s.length < 2) { F.error = C.GL_STACK_UNDERFLOW; F.once('su', 'GL_STACK_UNDERFLOW: glPopMatrix without a matching glPushMatrix.'); return; } s.pop(); });
    X('glOrtho', (l, r, b, t, n, f) => mul(M.ortho(l, r, b, t, n, f))); X('glFrustum', (l, r, b, t, n, f) => mul(M.frustum(l, r, b, t, n, f))); X('gluOrtho2D', (l, r, b, t) => mul(M.ortho(l, r, b, t, -1, 1)));
    X('gluPerspective', (fy, as, n, f) => { if (n <= 0) F.once('near', 'gluPerspective needs zNear greater than 0.'); const t = n * Math.tan(fy * Math.PI / 360); if (F.mm !== C.GL_PROJECTION) F.once('pmv', 'gluPerspective was called while the matrix mode is GL_MODELVIEW. It belongs on GL_PROJECTION.'); mul(M.frustum(-t * as, t * as, -t, t, n, f)); });
    X('gluLookAt', (ex, ey, ez, cx, cy, cz, ux, uy, uz) => { if (F.mm === C.GL_PROJECTION) F.once('lap', 'gluLookAt was called on GL_PROJECTION. It belongs on GL_MODELVIEW, or lighting and fog will be wrong.'); mul(M.lookAt(ex, ey, ez, cx, cy, cz, ux, uy, uz)); });

    I('glBegin', m => { if (F.mode >= 0) { F.once('bb', 'glBegin was called twice without glEnd.'); return; } if (m < 0 || m > 9) { F.once('bm', 'glBegin needs a primitive such as GL_QUADS.'); return; } F.mode = m; F.n = 0; }); I('glEnd', () => F.end());
    const V = (n, fn) => I(n, fn);
    for (const s of ['f', 'd', 'i']) { V('glVertex2' + s, (x, y) => F.vert(x, y, 0, 1)); V('glVertex3' + s, (x, y, z) => F.vert(x, y, z, 1)); V('glVertex4' + s, (x, y, z, w) => F.vert(x, y, z, w)); V('glTexCoord2' + s, (u, v) => { F.s.uv = [u, v]; }); }
    for (const s of ['f', 'd']) { V('glVertex3' + s + 'v', p => { const a = p.a, o = p.o; F.vert(a[o], a[o + 1], a[o + 2], 1); }); V('glVertex2' + s + 'v', p => F.vert(p.a[p.o], p.a[p.o + 1], 0, 1)); V('glVertex4' + s + 'v', p => F.vert(p.a[p.o], p.a[p.o + 1], p.a[p.o + 2], p.a[p.o + 3])); V('glTexCoord2' + s + 'v', p => { F.s.uv = [p.a[p.o], p.a[p.o + 1]]; }); }
    const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const doC = c => { F.s.col = c; }, color = c => { const q = F.compiling; if (q) { q.colSet = true; if (F.mode < 0) q.ops.push([doC, [c]]); if (q.mode === C.GL_COMPILE && F.mode < 0) { F.s.col = c; return; } } F.s.col = c; };
    for (const s of ['f', 'd']) { V('glColor3' + s, (r, g, b) => color([cl(r), cl(g), cl(b), 1])); V('glColor4' + s, (r, g, b, a) => color([cl(r), cl(g), cl(b), cl(a)])); V('glColor3' + s + 'v', p => { const a = p.a, o = p.o; color([cl(a[o]), cl(a[o + 1]), cl(a[o + 2]), 1]); }); V('glColor4' + s + 'v', p => { const a = p.a, o = p.o; color([cl(a[o]), cl(a[o + 1]), cl(a[o + 2]), cl(a[o + 3])]); }); }
    V('glColor3ub', (r, g, b) => color([r / 255, g / 255, b / 255, 1])); V('glColor4ub', (r, g, b, a) => color([r / 255, g / 255, b / 255, a / 255])); V('glColor3ubv', p => color([p.a[p.o] / 255, p.a[p.o + 1] / 255, p.a[p.o + 2] / 255, 1]));
    for (const s of ['f', 'd', 'i']) V('glNormal3' + s, (x, y, z) => { F.nset = 1; F.s.nor = [x, y, z]; }); V('glNormal3fv', p => { F.nset = 1; F.s.nor = [p.a[p.o], p.a[p.o + 1], p.a[p.o + 2]]; });
    I('glRectf', (a, b, c, d) => { api.glBegin(7); api.glVertex2f(a, b); api.glVertex2f(c, b); api.glVertex2f(c, d); api.glVertex2f(a, d); api.glEnd(); });

    const GLC = new Set([C.GL_DEPTH_TEST, C.GL_STENCIL_TEST, C.GL_BLEND, C.GL_SCISSOR_TEST, C.GL_CULL_FACE, C.GL_POLYGON_OFFSET_FILL]);
    const en = (c, v) => { F.s.en[c] = v; if (GLC.has(c)) v ? gl.enable(c) : gl.disable(c); if (c >= C.GL_LIGHT0 && c <= C.GL_LIGHT7) F.s.lights[c - C.GL_LIGHT0].on = v; if (c === C.GL_LINE_STIPPLE && v) F.once('ls', 'Line stipple is not emulated: lines are drawn solid here.'); };
    S('glEnable', c => en(c, 1)); S('glDisable', c => en(c, 0)); I('glIsEnabled', c => F.s.en[c] ? 1 : 0);
    S('glBlendFunc', (a, b) => { F.s.bs = a; F.s.bd = b; gl.blendFunc(a, b); }); S('glDepthFunc', f => { F.s.df = f; gl.depthFunc(f); }); S('glDepthMask', m => { F.s.dm = m ? 1 : 0; gl.depthMask(!!m); });
    S('glColorMask', (r, g, b, a) => { F.s.cmask = [r, g, b, a]; gl.colorMask(!!r, !!g, !!b, !!a); }); S('glCullFace', f => { F.s.cf = f; gl.cullFace(f); }); S('glFrontFace', f => { F.s.ff = f; gl.frontFace(f); });
    S('glStencilFunc', (f, r, m) => { F.s.sf = [f, r, m >>> 0]; gl.stencilFunc(f, r, m >>> 0); }); S('glStencilOp', (a, b, c) => { F.s.so = [a, b, c]; gl.stencilOp(a, b, c); }); S('glStencilMask', m => { F.s.smask = m >>> 0; gl.stencilMask(m >>> 0); }); S('glClearStencil', v => { F.s.cst = v; });
    S('glPolygonOffset', (a, b) => { F.s.po = [a, b]; gl.polygonOffset(a, b); }); S('glScissor', (x, y, w, h) => { F.s.sci = [x, y, w, h]; gl.scissor(x, y, w, h); }); S('glViewport', (x, y, w, h) => { F.s.vp = [x, y, w, h]; gl.viewport(x, y, w, h); });
    S('glShadeModel', m => { F.s.shade = m; }); S('glPolygonMode', (f, m) => { F.s.poly = m; }); S('glLineWidth', w => { F.s.lw = w; }); S('glPointSize', p => { F.s.ps = p; }); S('glLineStipple', (f, p) => { }); S('glHint', (a, b) => { });
    S('glAlphaFunc', (f, r) => { F.s.af = f; F.s.ar = r; });
    S('glClearColor', (r, g, b, a) => { F.s.clear = [r, g, b, a]; }); S('glClearDepth', d => { F.s.cdepth = d; });
    S('glClear', m => { const s = F.s; gl.clearColor(...s.clear); gl.clearDepth(s.cdepth); gl.clearStencil(s.cst); if (m & C.GL_ACCUM_BUFFER_BIT) F.once('acc', 'The accumulation buffer is not emulated.'); gl.clear(m & 0x4500); });
    I('glFlush', () => F.flush()); I('glFinish', () => F.flush()); I('glGetError', () => { const e = F.error; F.error = 0; return e; });

    S('glFogf', (p, v) => fog(p, [v])); S('glFogi', (p, v) => fog(p, [v])); S('glFogfv', (p, v) => fog(p, A(v)));
    const fog = (p, v) => { const f = F.s.fog; if (p === C.GL_FOG_MODE) f.mode = v[0]; else if (p === C.GL_FOG_DENSITY) f.d = v[0]; else if (p === C.GL_FOG_START) f.s = v[0]; else if (p === C.GL_FOG_END) f.e = v[0]; else if (p === C.GL_FOG_COLOR) f.c = [v[0], v[1], v[2], 1]; };
    const light = (l, p, v) => {
      const L = F.s.lights[l - C.GL_LIGHT0]; if (!L) { F.once('lx', 'The light must be GL_LIGHT0 to GL_LIGHT7.'); return; } const mv = F.mv[F.mv.length - 1], v4 = () => [v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]];
      if (p === C.GL_AMBIENT) L.amb = v4(); else if (p === C.GL_DIFFUSE) L.dif = v4(); else if (p === C.GL_SPECULAR) L.spc = v4(); else if (p === C.GL_POSITION) L.pos = M.vec(mv, v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]); else if (p === C.GL_SPOT_DIRECTION) L.dir = M.vec(mv, v[0], v[1], v[2], 0).slice(0, 3);
      else if (p === C.GL_SPOT_EXPONENT) L.exp = v[0]; else if (p === C.GL_SPOT_CUTOFF) L.cut = v[0]; else if (p === C.GL_CONSTANT_ATTENUATION) L.k = [v[0], L.k[1], L.k[2]]; else if (p === C.GL_LINEAR_ATTENUATION) L.k = [L.k[0], v[0], L.k[2]]; else if (p === C.GL_QUADRATIC_ATTENUATION) L.k = [L.k[0], L.k[1], v[0]];
    };
    S('glLightfv', (l, p, v) => light(l, p, A(v))); S('glLightf', (l, p, v) => light(l, p, [v])); S('glLighti', (l, p, v) => light(l, p, [v]));
    const mat = (f, p, v) => { const m = F.s.mat, v4 = () => [v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]]; if (p === C.GL_AMBIENT || p === C.GL_AMBIENT_AND_DIFFUSE) m.amb = v4(); if (p === C.GL_DIFFUSE || p === C.GL_AMBIENT_AND_DIFFUSE) m.dif = v4(); if (p === C.GL_SPECULAR) m.spc = v4(); if (p === C.GL_EMISSION) m.emi = v4(); if (p === C.GL_SHININESS) { if (v[0] > 128) F.once('shi', 'GL_SHININESS must be 0 to 128.'); m.sh = Math.min(v[0], 128); } };
    S('glMaterialfv', (f, p, v) => mat(f, p, A(v))); S('glMaterialf', (f, p, v) => mat(f, p, [v])); S('glMateriali', (f, p, v) => mat(f, p, [v]));
    S('glColorMaterial', (f, m) => { F.s.cm = m === C.GL_AMBIENT_AND_DIFFUSE ? 1 : m === C.GL_DIFFUSE ? 2 : m === C.GL_AMBIENT ? 3 : m === C.GL_EMISSION ? 4 : 5; });
    const lm = (p, v) => { if (p === C.GL_LIGHT_MODEL_AMBIENT) F.s.ga = [v[0], v[1], v[2], 1]; else if (p === C.GL_LIGHT_MODEL_TWO_SIDE) F.s.two = v[0] ? 1 : 0; else if (p === C.GL_LIGHT_MODEL_LOCAL_VIEWER) F.s.local = v[0] ? 1 : 0; };
    S('glLightModelfv', (p, v) => lm(p, A(v))); S('glLightModeli', (p, v) => lm(p, [v])); S('glLightModelf', (p, v) => lm(p, [v]));
    S('glClipPlane', (p, e) => { const v = A(e), i = M.inv(F.mv[F.mv.length - 1]); if (i && p - C.GL_CLIP_PLANE0 < 4) { const r = [0, 1, 2, 3].map(c => v[0] * i[c * 4] + v[1] * i[c * 4 + 1] + v[2] * i[c * 4 + 2] + v[3] * i[c * 4 + 3]); F.s.clip = F.s.clip.slice(); F.s.clip[p - C.GL_CLIP_PLANE0] = r; } });

    I('glGenTextures', (n, p) => { for (let i = 0; i < n; i++) { const id = Math.max(...F.tex.keys()) + 1; F.tex.set(id, { id, min: 0x2702 }); p.a[p.o + i] = id; } }); I('glDeleteTextures', (n, p) => { F.flush(); for (let i = 0; i < n; i++) { const t = F.tex.get(p.a[p.o + i]); if (t && t.id) { if (t.tex) gl.deleteTexture(t.tex); F.tex.delete(t.id); } } });
    S('glBindTexture', (t, id) => { if (!F.tex.has(id)) F.tex.set(id, { id, min: 0x2702 }); F.s.tex = id; });
    const cur = () => { const t = F.tex.get(F.s.tex); if (!t.tex) { t.tex = gl.createTexture(); t.min = t.min || 0x2702; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, t.min); } else gl.bindTexture(gl.TEXTURE_2D, t.tex); return t; };
    F.curTex = cur;
    const bpp = f => f === C.GL_RGB || f === 0x80E0 ? 3 : f === C.GL_RGBA || f === 0x80E1 ? 4 : f === C.GL_LUMINANCE_ALPHA ? 2 : 1;
    let align = 4;
    const upload = (w, h, fmt, type, p, lvl) => {
      const t = cur(), n = bpp(fmt); let d = p ? A(p) : null, f = fmt;
      if (type !== C.GL_UNSIGNED_BYTE) { F.once('tt', 'Textures here must use GL_UNSIGNED_BYTE.'); return t; }
      if (d) {
        const row = Math.ceil(w * n / align) * align, want = row * (h - 1) + w * n;
        if (d.length < want) { F.once('ts', `The pixel array is too small: ${w}x${h} needs ${want} bytes, you have ${d.length}.` + (row !== w * n ? ' Call glPixelStorei(GL_UNPACK_ALIGNMENT, 1) before uploading this width.' : '')); return t; }
        d = new Uint8Array(d.buffer ? d.buffer : d, d.byteOffset || 0, d.length);
        if (fmt === 0x80E0 || fmt === 0x80E1) { d = d.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * row + x * n, q = d[o]; d[o] = d[o + 2]; d[o + 2] = q; } f = n === 3 ? C.GL_RGB : C.GL_RGBA; }
      }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, align); gl.texImage2D(gl.TEXTURE_2D, lvl, f, w, h, 0, f, gl.UNSIGNED_BYTE, d); t.fmt = f; t.w = w; t.h = h; return t;
    };
    S('glTexImage2D', (tg, lvl, ifmt, w, h, b, fmt, type, p) => { const t = upload(w, h, fmt, type, p, lvl); if (t.gen) { gl.generateMipmap(gl.TEXTURE_2D); t.mip = 1; } });
    S('gluBuild2DMipmaps', (tg, ifmt, w, h, fmt, type, p) => { const t = upload(w, h, fmt, type, p, 0); gl.generateMipmap(gl.TEXTURE_2D); t.mip = 1; });
    S('glTexSubImage2D', (tg, lvl, x, y, w, h, fmt, type, p) => { cur(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, align); gl.texSubImage2D(gl.TEXTURE_2D, lvl, x, y, w, h, fmt, gl.UNSIGNED_BYTE, new Uint8Array(A(p))); });
    S('glCopyTexImage2D', (tg, lvl, ifmt, x, y, w, h, b) => { const t = cur(); gl.copyTexImage2D(gl.TEXTURE_2D, lvl, gl.RGB, x, y, w, h, 0); t.fmt = C.GL_RGB; t.w = w; t.h = h; });
    S('glCopyTexSubImage2D', (tg, lvl, xo, yo, x, y, w, h) => { const t = cur(); if (!t.w) { F.once('csub', 'glCopyTexSubImage2D needs a texture that already has a size. Call glTexImage2D(..., NULL) first.'); return; } gl.copyTexSubImage2D(gl.TEXTURE_2D, lvl, xo, yo, x, y, w, h); });
    const tp = (g, p, v) => { const t = cur(); if (p === C.GL_GENERATE_MIPMAP) { t.gen = v; return; } if (p === C.GL_TEXTURE_MIN_FILTER) t.min = v; if (v === C.GL_CLAMP) v = C.GL_CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, p, v); };
    S('glTexParameteri', tp); S('glTexParameterf', (g, p, v) => tp(g, p, v));
    S('glTexEnvi', (g, p, v) => { F.s.env = v; }); S('glTexEnvf', (g, p, v) => { F.s.env = v; }); S('glTexEnvfv', (g, p, v) => { F.s.envc = Array.from(A(v)).slice(0, 4); }); S('glTexGeni', (c, p, v) => { if (v !== C.GL_SPHERE_MAP) F.once('tg', 'Only GL_SPHERE_MAP texture generation is emulated.'); });
    S('glPixelStorei', (p, v) => { if (p === C.GL_UNPACK_ALIGNMENT) align = v; });
    I('glReadPixels', (x, y, w, h, fmt, type, p) => { F.flush(); if (![C.GL_RGB, C.GL_RGBA].includes(fmt) || type !== C.GL_UNSIGNED_BYTE) { F.once('rp', 'glReadPixels here supports GL_RGB or GL_RGBA with GL_UNSIGNED_BYTE.'); return; } const b = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); const n = bpp(fmt); for (let i = 0; i < w * h; i++) for (let c = 0; c < n; c++) p.a[p.o + i * n + c] = b[i * 4 + c]; });

    const clone = s => ({ ...s, en: { ...s.en }, lights: s.lights.map(l => ({ ...l })), mat: { ...s.mat }, fog: { ...s.fog } });
    S('glPushAttrib', m => { F.attr.push([clone(F.s), F.mm]); }); S('glPopAttrib', () => { const a = F.attr.pop(); if (!a) { F.once('pa', 'glPopAttrib without glPushAttrib.'); return; } F.s = a[0]; F.mm = a[1]; F.applyAll(); });

    I('glGenLists', n => { const f = F.nextList; F.nextList += n; return f; });
    I('glNewList', (id, mode) => { if (F.compiling) { F.once('nl', 'glNewList inside another glNewList.'); return; } F.flush(); F.compiling = { id, mode, ops: [], colSet: false, keep: F.s.col }; });
    I('glEndList', () => { const c = F.compiling; if (!c) { F.once('el', 'glEndList without glNewList.'); return; } F.lists.set(c.id, c); if (c.mode === C.GL_COMPILE) F.s.col = c.keep; F.compiling = null; });
    const call = id => { const l = F.lists.get(id); if (!l) { F.once('cl' + id, `Display list ${id} does not exist, so glCallList draws nothing.`); return; } for (const o of l.ops) { if (o.length === 2) { if (o[0] !== doC && (!o[0].x || F.mm !== C.GL_MODELVIEW)) F.flush(); o[0](...o[1]); } else F.draw(o); } };
    call.x = 1;
    I('glCallList', id => { if (F.compiling) { F.compiling.ops.push([call, [id]]); if (F.compiling.mode === C.GL_COMPILE) return; } call(id); });
    I('glDeleteLists', (id, n) => { for (let i = 0; i < n; i++) { const l = F.lists.get(id + i); if (l) for (const o of l.ops) if (o.vbo) gl.deleteBuffer(o.vbo); F.lists.delete(id + i); } }); I('glIsList', id => F.lists.has(id) ? 1 : 0);

    I('glEnableClientState', a => { (F.va[a] = F.va[a] || {}).on = 1; }); I('glDisableClientState', a => { (F.va[a] = F.va[a] || {}).on = 0; });
    const SZ = { 0x1406: 4, 0x140A: 8, 0x1401: 1, 0x1400: 1, 0x1402: 2, 0x1403: 2, 0x1404: 4, 0x1405: 4 };
    const pt = (a, n, type, st, p) => { const o = F.va[a] = F.va[a] || {}; o.n = n; o.p = p; o.st = st ? st / SZ[type] : n; o.ub = type === C.GL_UNSIGNED_BYTE; };
    I('glVertexPointer', (n, t, s, p) => pt(C.GL_VERTEX_ARRAY, n, t, s, p)); I('glColorPointer', (n, t, s, p) => pt(C.GL_COLOR_ARRAY, n, t, s, p)); I('glTexCoordPointer', (n, t, s, p) => pt(C.GL_TEXTURE_COORD_ARRAY, n, t, s, p)); I('glNormalPointer', (t, s, p) => pt(C.GL_NORMAL_ARRAY, 3, t, s, p));
    const ae = i => {
      const g = a => { const o = F.va[a]; return o && o.on && o.p ? [o, o.p.o + i * o.st] : null; }; let q;
      if ((q = g(C.GL_NORMAL_ARRAY))) { const a = q[0].p.a, o = q[1]; api.glNormal3f(a[o], a[o + 1], a[o + 2]); }
      if ((q = g(C.GL_COLOR_ARRAY))) { const a = q[0].p.a, o = q[1], k = q[0].ub ? 1 / 255 : 1; api.glColor4f(a[o] * k, a[o + 1] * k, a[o + 2] * k, q[0].n === 4 ? a[o + 3] * k : 1); }
      if ((q = g(C.GL_TEXTURE_COORD_ARRAY))) { const a = q[0].p.a, o = q[1]; F.s.uv = [a[o], a[o + 1]]; }
      if ((q = g(C.GL_VERTEX_ARRAY))) { const a = q[0].p.a, o = q[1]; if (!(o >= 0 && o + q[0].n <= a.length)) throw new G.CC.CError(`Vertex array index ${i} is past the end of the vertex array`); F.vert(a[o], a[o + 1], q[0].n > 2 ? a[o + 2] : 0, 1); }
      else F.once('nva', 'GL_VERTEX_ARRAY is not enabled, so no vertices are drawn. Call glEnableClientState(GL_VERTEX_ARRAY).');
    };
    I('glArrayElement', ae); I('glDrawArrays', (m, f, n) => { api.glBegin(m); for (let i = 0; i < n; i++) ae(f + i); api.glEnd(); }); I('glDrawElements', (m, n, t, p) => { api.glBegin(m); for (let i = 0; i < n; i++) ae(p.a[p.o + i]); api.glEnd(); });

    const getv = (p, v) => { const w = p === C.GL_MODELVIEW_MATRIX ? F.mv[F.mv.length - 1] : p === C.GL_PROJECTION_MATRIX ? F.pj[F.pj.length - 1] : p === C.GL_TEXTURE_MATRIX ? F.tx[F.tx.length - 1] : p === C.GL_VIEWPORT ? F.s.vp : p === C.GL_CURRENT_COLOR ? F.s.col : [p === C.GL_MAX_LIGHTS ? 8 : p === C.GL_MODELVIEW_STACK_DEPTH ? F.mv.length : p === C.GL_MAX_MODELVIEW_STACK_DEPTH ? 32 : p === C.GL_MATRIX_MODE ? F.mm : p === C.GL_MAX_TEXTURE_SIZE ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : p === C.GL_DEPTH_BITS ? gl.getParameter(gl.DEPTH_BITS) : p === C.GL_STENCIL_BITS ? gl.getParameter(gl.STENCIL_BITS) : 0]; w.forEach((x, i) => { v.a[v.o + i] = x; }); };
    for (const n of ['glGetFloatv', 'glGetIntegerv', 'glGetDoublev']) I(n, getv);
    I('glGetString', p => F.H.str(p === C.GL_VENDOR ? 'DS Demo Study' : p === C.GL_RENDERER ? 'FFP emulator on WebGL' : p === C.GL_VERSION ? '1.4 (emulated)' : ''));

    /* ---------- GLU and GLUT shapes ---------- */
    I('gluNewQuadric', () => ({ tex: 0, nor: C.GLU_SMOOTH, st: C.GLU_FILL, inv: 1 })); I('gluDeleteQuadric', q => { }); I('gluQuadricTexture', (q, t) => { q.tex = t; }); I('gluQuadricNormals', (q, n) => { q.nor = n; }); I('gluQuadricDrawStyle', (q, s) => { q.st = s; }); I('gluQuadricOrientation', (q, o) => { q.inv = o === C.GLU_INSIDE ? -1 : 1; });
    const qd = fn => (q, ...a) => { if (!q) { F.once('nq', 'The quadric is NULL. Call gluNewQuadric() in initialize().'); return; } if (q.st !== C.GLU_FILL && !F.compiling) { const o = F.s.poly; F.flush(); F.s.poly = q.st === C.GLU_POINT ? C.GL_POINT : C.GL_LINE; fn(q, ...a); F.flush(); F.s.poly = o; } else fn(q, ...a); };
    const sph = (q, r, sl, st) => { const N = q.inv; for (let i = 0; i < st; i++) { const a = Math.PI * i / st, b = Math.PI * (i + 1) / st; api.glBegin(8); for (let j = 0; j <= sl; j++) { const t = 2 * Math.PI * j / sl, c = -Math.sin(t), s = Math.cos(t); for (const p of N > 0 ? [a, b] : [b, a]) { const x = c * Math.sin(p), y = s * Math.sin(p), z = Math.cos(p); api.glNormal3f(x * N, y * N, z * N); if (q.tex) F.s.uv = [1 - j / sl, 1 - p / Math.PI]; F.vert(x * r, y * r, z * r, 1); } } api.glEnd(); } };
    const S4 = qd(sph); I('gluSphere', (q, r, sl, st) => S4(q, r, sl, st));
    const C6 = qd((q, b, t, h, sl, st) => { const nz = (b - t) / (h || 1), l = Math.hypot(1, nz), N = q.inv; for (let i = 0; i < st; i++) { api.glBegin(8); for (let j = 0; j <= sl; j++) { const a = 2 * Math.PI * j / sl, x = Math.sin(a), y = Math.cos(a); for (const k of N > 0 ? [i + 1, i] : [i, i + 1]) { const f = k / st, r = b + (t - b) * f; api.glNormal3f(x / l * N, y / l * N, nz / l * N); if (q.tex) F.s.uv = [1 - j / sl, f]; F.vert(x * r, y * r, h * f, 1); } } api.glEnd(); } });
    I('gluCylinder', (q, b, t, h, sl, st) => C6(q, b, t, h, sl, st));
    const D7 = qd((q, ri, ro, sl, lo, sa, sw) => { const N = q.inv; api.glNormal3f(0, 0, N); for (let i = 0; i < lo; i++) { api.glBegin(8); for (let j = 0; j <= sl; j++) { const a = (sa + sw * j / sl) * Math.PI / 180, x = Math.sin(a), y = Math.cos(a); for (const k of N > 0 ? [i, i + 1] : [i + 1, i]) { const r = ri + (ro - ri) * k / lo; if (q.tex) F.s.uv = [.5 + x * r / ro / 2, .5 + y * r / ro / 2]; F.vert(x * r, y * r, 0, 1); } } api.glEnd(); } });
    I('gluDisk', (q, i, o, s, l) => D7(q, i, o, s, l, 0, 360)); I('gluPartialDisk', (q, i, o, s, l, a, b) => D7(q, i, o, s, l, a, b));
    const FACES = [[0, 0, 1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], [0, 0, -1, 1, -1, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1], [1, 0, 0, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1, 1, 1], [-1, 0, 0, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1, 1, -1], [0, 1, 0, -1, 1, 1, 1, 1, 1, 1, 1, -1, -1, 1, -1], [0, -1, 0, -1, -1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1]];
    const cube = (s, w) => { s /= 2; if (!w) api.glBegin(7); for (const f of FACES) { if (w) api.glBegin(2); api.glNormal3f(f[0], f[1], f[2]); for (let i = 3; i < 15; i += 3) F.vert(f[i] * s, f[i + 1] * s, f[i + 2] * s, 1); if (w) api.glEnd(); } if (!w) api.glEnd(); };
    const Q = { tex: 0, nor: 1, st: C.GLU_FILL, inv: 1 }, QL = { ...Q, st: C.GLU_LINE };
    I('glutSolidCube', s => cube(s)); I('glutWireCube', s => cube(s, 1)); I('glutSolidSphere', (r, a, b) => api.gluSphere(Q, r, a, b)); I('glutWireSphere', (r, a, b) => api.gluSphere(QL, r, a, b)); I('glutSolidCone', (b, h, a, s) => { api.gluCylinder(Q, b, 0, h, a, s); });
    I('glutSolidTorus', (ri, ro, ns, nr) => { for (let i = 0; i < nr; i++) { api.glBegin(8); for (let j = 0; j <= ns; j++) for (const k of [i + 1, i]) { const a = 2 * Math.PI * k / nr, b = 2 * Math.PI * j / ns, c = Math.cos(b); api.glNormal3f(Math.cos(a) * c, Math.sin(a) * c, Math.sin(b)); F.vert(Math.cos(a) * (ro + ri * c), Math.sin(a) * (ro + ri * c), ri * Math.sin(b), 1); } api.glEnd(); } });
    I('gluProject', (x, y, z, m, p, v, a, b, c) => { const q = A(p), w = A(v); let e = M.vec(A(m), x, y, z, 1); e = M.vec(q, ...e); if (!e[3]) return 0; a.a[a.o] = w[0] + w[2] * (e[0] / e[3] + 1) / 2; b.a[b.o] = w[1] + w[3] * (e[1] / e[3] + 1) / 2; c.a[c.o] = (e[2] / e[3] + 1) / 2; return 1; });
    I('gluErrorString', e => F.H.str(e ? nm(e) : 'no error'));
    I('SwapBuffers', h => { }); I('glutSwapBuffers', () => { });
    return api;
  }
}
const SENT = [-1, -1, -1, -1], ID = M.id(), ID3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
G.FFP = FFP; G.FFP.C = C; G.FFP.M = M;
})(typeof window !== 'undefined' ? window : globalThis);
