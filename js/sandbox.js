/* sandbox.js - runs a compiled C program: opens the "window", calls
   initialize, resize, render and update, and supplies the small library around them. */
(function (G) {
'use strict';
const { CError, Ptr, rt } = G.CC, K = G.FFP.C;

const RET = {};
for (const n of 'sin cos tan asin acos atan atan2 sqrt pow exp log log10 fabs floor ceil fmod round hypot sinf cosf tanf asinf acosf atanf atan2f sqrtf powf expf logf fabsf floorf ceilf fmodf roundf hypotf fminf fmaxf fmin fmax getTime getDelta atof'.split(' ')) RET[n] = 'd';
for (const n of 'rand abs max min keyDown mouseX mouseY mouseDown strlen strcmp strncmp printf fprintf sprintf glGetError glIsEnabled glIsList atoi gluProject loadTextTexture ImGui::SliderFloat ImGui::SliderInt ImGui::Button ImGui::Checkbox ImGui::ColorEdit3 ImGui::Begin winWidth winHeight'.split(' ')) RET[n] = 'i';
for (const n of 'glGetUniformLocation glGetAttribLocation ImGui::RadioButton ImGui::Selectable ImGui::CollapsingHeader ImGui::TreeNode ImGui::DragFloat ImGui::DragFloat3 ImGui::SliderFloat3'.split(' ')) RET[n] = 'i';
RET.glCreateShader = RET.glCreateProgram = RET.glCheckFramebufferStatus = RET.glGenLists = RET.time = RET.clock = 'u'; RET.gluNewQuadric = RET.fopen = 'q'; RET.malloc = RET.calloc = 'v*'; RET.stbi_load = 'ub*'; RET.glGetString = RET.gluErrorString = 'c*';
const PTRS = { glLightfv: [2], glMaterialfv: [2], glFogfv: [1], glLoadMatrixf: [0], glMultMatrixf: [0], glVertex3fv: [0], glColor3fv: [0], glColor4fv: [0], glNormal3fv: [0], glGenTextures: [1], glDeleteTextures: [1], glTexImage2D: [8], glReadPixels: [6], glGetFloatv: [1], glGetIntegerv: [1], glClipPlane: [1], glLightModelfv: [1], 'ImGui::SliderFloat': [1], 'ImGui::SliderInt': [1], 'ImGui::Checkbox': [1], 'ImGui::ColorEdit3': [1], loadTextTexture: [0, 2, 3, 4], free: [0], qsort: [0], strcpy: [0, 1], strcat: [0, 1], stbi_load: [0, 1, 2, 3], sprintf: [0, 1], printf: [0], gluSphere: [0], gluCylinder: [0], gluDisk: [0], glGetShaderiv: [2], glGetProgramiv: [2], glGenBuffers: [1], glGenVertexArrays: [1], glGenFramebuffers: [1], glGenRenderbuffers: [1], glUniformMatrix4fv: [3], glUniformMatrix3fv: [3], glUniform3fv: [2], glUniform4fv: [2], glShaderSource: [2], glDrawBuffers: [1], 'ImGui::DragFloat': [1], 'ImGui::DragFloat3': [1], 'ImGui::SliderFloat3': [1], 'ImGui::RadioButton': [1] };
const VAR = new Set(['printf', 'fprintf', 'sprintf', 'ImGui::Text', 'ImGui::SliderFloat', 'ImGui::SliderInt', 'ImGui::Begin', 'ImGui::Button', 'ImGui::SameLine', 'ImGui::ColorEdit3', 'ImGui::DragFloat', 'ImGui::DragFloat3', 'ImGui::SliderFloat3', 'ImGui::Selectable', 'ImGui::CollapsingHeader', 'ImGui::TreeNode', 'ImGui::ProgressBar', 'ImGui::PushID', 'ImGui::SetNextItemWidth', 'ImGui::Indent', 'ImGui::Unindent', 'ImGui::TextColored']);

function library(sb) {
  let seed = 1; const t = rt.text, L = {};
  for (const n of 'sin cos tan asin acos atan atan2 sqrt pow exp log log10 floor ceil round hypot'.split(' ')) { L[n] = Math[n]; L[n + 'f'] = Math[n]; }
  Object.assign(L, {
    fabs: Math.abs, fabsf: Math.abs, abs: Math.abs, fmod: (a, b) => a % b, fmodf: (a, b) => a % b, fminf: (a, b) => Math.min(a, b), fmaxf: (a, b) => Math.max(a, b), fmin: (a, b) => Math.min(a, b), fmax: (a, b) => Math.max(a, b),
    srand: s => { seed = s >>> 0; }, rand: () => { seed = (Math.imul(seed, 214013) + 2531011) >>> 0; return (seed >>> 16) & 0x7fff; }, // same sequence as the Visual C++ rand()
    time: p => Math.floor(Date.now() / 1000), malloc: n => ({ raw: n }), calloc: (a, b) => ({ raw: a * b }), free: p => rt.del(p), exit: c => { throw new CError('exit() was called'); },
    qsort: (p, n, size, f) => { const a = p.a, b = Array.from({ length: n }, (_, i) => a[p.o + i]).sort((x, y) => f(new Ptr([x], 0), new Ptr([y], 0))); for (let i = 0; i < n; i++) a[p.o + i] = b[i]; },
    strncmp: (a, b, n) => { a = t(a).slice(0, n); b = t(b).slice(0, n); return a < b ? -1 : a > b ? 1 : 0; }, strcat: (d, s) => { const n = t(d).length, b = new TextEncoder().encode(t(s)); if (d.o + n + b.length >= d.a.length) throw new CError('strcat wrote past the end of the buffer'); d.a.set(b, d.o + n); d.a[d.o + n + b.length] = 0; return d; },
    strcpy: (d, s) => { const b = new TextEncoder().encode(t(s)); if (d.o + b.length >= d.a.length) throw new CError('strcpy wrote past the end of the buffer'); d.a.set(b, d.o); d.a[d.o + b.length] = 0; }, puts: s => { sb.print(t(s) + '\n'); },
    strlen: p => t(p).length, strcmp: (a, b) => { a = t(a); b = t(b); return a < b ? -1 : a > b ? 1 : 0; }, atoi: p => parseInt(t(p)) || 0, atof: p => parseFloat(t(p)) || 0,
    printf: (f, ...a) => { sb.print(rt.fmt(f, a)); return 0; }, fprintf: (h, f, ...a) => { sb.print(rt.fmt(f, a)); return 0; }, fopen: (a, b) => ({}), fclose: h => { }, fflush: h => { },
    sprintf: (d, f, ...a) => { const b = new TextEncoder().encode(rt.fmt(f, a)); if (d.o + b.length >= d.a.length) throw new CError('sprintf wrote past the end of the buffer'); d.a.set(b, d.o); d.a[d.o + b.length] = 0; return b.length; },
    getTime: () => sb.time, getDelta: () => sb.dt, keyDown: k => sb.keys.has(k) ? 1 : 0, mouseX: () => sb.mx, mouseY: () => sb.my, mouseDown: () => sb.mb, winWidth: () => sb.W, winHeight: () => sb.H,
    stbi_load: (f, w, h, c, want) => { const n = t(f).split(/[\\/]/).pop(), im = G.DS_IMAGES && G.DS_IMAGES[n]; if (!im) { sb.log('warn', `stbi_load: "${n}" is not in the sandbox, so it returned NULL. Available: ${Object.keys(G.DS_IMAGES || {}).join(', ')}`); return null; } w.a[w.o] = im.w; h.a[h.o] = im.h; if (c) c.a[c.o] = im.n; const d = im.bytes(), o = want || im.n, r = new Uint8Array(im.w * im.h * o); for (let i = 0; i < im.w * im.h; i++) for (let q = 0; q < o; q++) r[i * o + q] = q === 3 ? 255 : d[i * im.n + Math.min(q, im.n - 1)]; return new Ptr(r, 0); },
    stbi_image_free: p => { }, stbi_set_flip_vertically_on_load: f => { },
    loadTextTexture: (s, px, id, w, h) => {
      const cv = document.createElement('canvas'); let x = cv.getContext('2d'); const font = `600 ${px}px "Nirmala UI","Noto Sans Devanagari","Segoe UI",sans-serif`, txt = t(s); x.font = font;
      cv.width = Math.ceil(x.measureText(txt).width + px * .5) || 1; cv.height = Math.ceil(px * 1.6); x = cv.getContext('2d'); x.font = font; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(txt, px * .25, cv.height / 2);
      const d = x.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height, a = new Uint8Array(W * H * 4);
      for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const o = (y * W + i) * 4; a[o] = a[o + 1] = a[o + 2] = 255; a[o + 3] = d[((H - 1 - y) * W + i) * 4 + 3]; }
      const g = sb.ffp.api; g.glGenTextures(1, id); g.glBindTexture(K.GL_TEXTURE_2D, id.a[id.o]); g.glPixelStorei(K.GL_UNPACK_ALIGNMENT, 1); g.glTexParameteri(K.GL_TEXTURE_2D, K.GL_TEXTURE_MIN_FILTER, K.GL_LINEAR); g.glTexParameteri(K.GL_TEXTURE_2D, K.GL_TEXTURE_MAG_FILTER, K.GL_LINEAR); g.glTexParameteri(K.GL_TEXTURE_2D, K.GL_TEXTURE_WRAP_S, K.GL_CLAMP); g.glTexParameteri(K.GL_TEXTURE_2D, K.GL_TEXTURE_WRAP_T, K.GL_CLAMP);
      g.glTexImage2D(K.GL_TEXTURE_2D, 0, K.GL_RGBA, W, H, 0, K.GL_RGBA, K.GL_UNSIGNED_BYTE, new Ptr(a, 0)); w.a[w.o] = W; h.a[h.o] = H; return 1;
    },
    'ImGui::Begin': l => { sb.ui('title', t(l)); return 1; }, 'ImGui::End': () => { }, 'ImGui::Separator': () => { sb.ui('sep', ''); }, 'ImGui::SeparatorText': l => { sb.ui('title', t(l)); }, 'ImGui::SetNextItemWidth': () => { }, 'ImGui::Indent': () => { sb.ind++; }, 'ImGui::Unindent': () => { sb.ind--; },
    'ImGui::PushID': i => { sb.ids.push(typeof i === 'number' ? i : t(i)); }, 'ImGui::PopID': () => { sb.ids.pop(); }, 'ImGui::TreePop': () => { sb.ind--; },
    'ImGui::CollapsingHeader': l => sb.ui('head', t(l)), 'ImGui::TreeNode': l => { const o = sb.ui('head', t(l)); if (o) sb.ind++; return o; }, 'ImGui::Selectable': (l, on) => sb.ui('sel', t(l), on ? 1 : 0), 'ImGui::RadioButton': (l, p, v) => { if (sb.ui('sel', t(l), p.a[p.o] === v ? 1 : 0)) { p.a[p.o] = v; return 1; } return 0; },
    'ImGui::DragFloat': (l, p, sp, a, b) => sb.ui('drag', t(l), p, 1, sp || .1), 'ImGui::DragFloat3': (l, p, sp) => sb.ui('drag', t(l), p, 3, sp || .1), 'ImGui::SliderFloat3': (l, p) => sb.ui('drag', t(l), p, 3, .1), 'ImGui::ProgressBar': v => { sb.ui('bar', 'bar', v); }, 'ImGui::SameLine': () => { }, 'ImGui::Text': (f, ...a) => sb.ui('text', rt.fmt(f, a)),
    'ImGui::SliderFloat': (l, p, a, b, f) => sb.ui('float', t(l), p, a, b), 'ImGui::SliderInt': (l, p, a, b) => sb.ui('int', t(l), p, a, b), 'ImGui::Checkbox': (l, p) => sb.ui('check', t(l), p), 'ImGui::Button': l => sb.ui('button', t(l)), 'ImGui::ColorEdit3': (l, p) => sb.ui('color', t(l), p)
  });
  // plain C++ min/max style helpers are left to the user on purpose
  delete L.max; delete L.min;
  return L;
}

let cached; // the compiler needs names and arity only, so one description is shared
function describe(fns) { const ar = {}; for (const n in fns) if (!VAR.has(n)) ar[n] = fns[n].length; return { consts: { ...K, ghdc: 0, gpFile: 0, stdout: 0, stderr: 0 }, fns, arity: ar, ret: RET, ptrArgs: PTRS }; }

class Sandbox {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.panel = opts.panel; this.onlog = opts.log || (() => { }); this.onerror = opts.error || (() => { }); this.onstat = opts.stat;
    this.keys = new Set(); this.mx = this.my = this.mb = 0; this.time = 0; this.dt = 0; this.paused = false; this.visible = true; this.speed = 1; this.lines = 0;
    this.ffp = new G.FFP(canvas, (k, m) => this.log(k, m), rt); this.lib = library(this);
    const pos = e => { const r = canvas.getBoundingClientRect(); this.mx = Math.round((e.clientX - r.left) / r.width * this.W); this.my = Math.round((e.clientY - r.top) / r.height * this.H); };
    canvas.tabIndex = 0;
    canvas.addEventListener('pointermove', pos); canvas.addEventListener('pointerdown', e => { pos(e); this.mb = 1; canvas.focus({ preventScroll: true }); }); addEventListener('pointerup', this._up = () => { this.mb = 0; });
    canvas.addEventListener('keydown', e => { if (e.key === 'Tab' || e.ctrlKey || e.metaKey) return; const c = e.key.length === 1 ? e.key.toUpperCase().charCodeAt(0) : e.keyCode; this.keys.add(c); if (this.prog && this.prog.fn.keyboard) this.guard(() => this.prog.fn.keyboard(c)); if ([32, 37, 38, 39, 40].includes(e.keyCode)) e.preventDefault(); });
    canvas.addEventListener('keyup', e => { this.keys.delete(e.key.length === 1 ? e.key.toUpperCase().charCodeAt(0) : e.keyCode); }); canvas.addEventListener('blur', () => this.keys.clear());
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(canvas);
    this.io = new IntersectionObserver(e => { this.visible = e[e.length - 1].isIntersecting; }, { rootMargin: '60px' }); this.io.observe(canvas);
    this.fit(); this.tick = this.tick.bind(this);
  }
  get W() { return this.canvas.width; } get H() { return this.canvas.height; }
  fit() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(2, Math.round(r.width * d)) || 640, h = Math.max(2, Math.round(r.height * d)) || 360;
    if (w === this.canvas.width && h === this.canvas.height) return; this.canvas.width = w; this.canvas.height = h;
    if (this.prog) this.resized();
  }
  resized() { const f = this.prog.fn.resize || this.prog.fn.reshape; if (f) this.guard(() => f(this.W, this.H)); else this.ffp.api.glViewport(0, 0, this.W, this.H); }
  log(k, m) { if (this.lines++ < (this.max || 300)) this.onlog(k, m); else if (this.lines === (this.max || 300) + 2) this.onlog('warn', 'Too many messages, so the rest are hidden. Avoid printf inside render().'); }
  print(s) { this.buf = (this.buf || '') + s; const p = this.buf.split('\n'); this.buf = p.pop(); p.forEach(l => this.log('out', l)); }
  env() { return describe({ ...this.ffp.api, ...this.lib }); }
  fail(e) {
    this.running = false; cancelAnimationFrame(this.raf); let line = e.line || 0, m = e.message;
    if (!(e instanceof CError)) m = e instanceof RangeError && /stack/i.test(m) ? 'A function keeps calling itself without stopping' : 'Internal problem: ' + m;
    if (!line && this.prog) line = this.prog.line();
    this.onerror({ message: m, line });
  }
  guard(f) { try { if (this.prog) this.prog.reset(); f(); return true; } catch (e) { this.fail(e); return false; } }
  run(src) {
    this.stop(); this.prog = null; this.lines = 0; this.buf = ''; this.ffp.seen.clear(); this.ffp.nset = 0; this.ctl = new Map(); if (this.panel) this.panel.textContent = '';
    let out; const env = this.env();
    try { out = G.CC.compile(src, env); } catch (e) { this.fail(e); return false; }
    const f = out.funcs, has = n => f.get(n) && f.get(n).def; this.draw = has('render') ? 'render' : has('display') ? 'display' : null; rt.heapN[0] = rt.heapN[1] = 0;
    if (!this.draw && has('main')) { // a console program: run it once, from start to end
      this.max = 3000; try { this.prog = new Function('$', '$b', out.js)(rt, env.fns); } catch (e) { this.fail(e); return false; }
      let rc = 0; if (!this.guard(() => { rc = this.prog.fn.main(); })) return false; if (this.buf) this.print('\n'); const [a, d] = rt.heapN;
      this.log('done', `Finished, returned ${rc | 0}.` + (a ? ` Heap: ${a} allocated, ${d} freed${a > d ? `, ${a - d} leaked` : ''}.` : '')); if (this.onstat) this.onstat(null); return true;
    }
    this.max = 300; if (!this.draw) { this.fail(new CError('There is no render() function. Write render() for a drawing program, or main() for a console program')); return false; }
    this.ffp.lists.clear(); this.ffp.nextList = 1; this.ffp.gl.bindTexture(this.ffp.gl.TEXTURE_2D, null); this.ffp.fresh();
    this.time = 0; this.frames = 0; this.paused = false;
    try { this.prog = new Function('$', '$b', out.js)(rt, env.fns); } catch (e) { this.fail(e); return false; }
    const ini = this.prog.fn.initialize || this.prog.fn.init; let rc = 0;
    if (ini && !this.guard(() => { rc = ini(); })) return false;
    if (typeof rc === 'number' && rc < 0) { this.fail(new CError(`initialize() returned ${rc}, which means it failed`)); return false; }
    this.resized(); if (!this.prog) return false;
    this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); return true;
  }
  frame(dt) {
    this.dt = dt; this.time += dt; this.seenCtl = new Set(); this.ids = []; this.ind = 0; this.ffp.stats.v = this.ffp.stats.d = 0;
    const p = this.prog.fn; if (!this.guard(() => { p[this.draw](); this.ffp.flush(); if (p.update) p.update(); })) return false;
    if (this.ffp.mode >= 0) { this.fail(new CError('A glBegin was never closed. Add glEnd()')); return false; }
    if (this.ffp.mv.length > 8 && this.frames > 20) this.ffp.once('leak', `The modelview stack is ${this.ffp.mv.length} deep after a frame. A glPushMatrix is missing its glPopMatrix.`);
    for (const [k, c] of this.ctl) { const h = !this.seenCtl.has(k); if (c.el.hidden !== h) c.el.hidden = h; } this.frames++; return true;
  }
  tick(now) {
    if (!this.running) return; this.raf = requestAnimationFrame(this.tick); const dt = Math.min((now - this.last) / 1000, .05); this.last = now;
    if (!this.visible || this.paused) return; const t0 = performance.now(); if (!this.frame(dt * this.speed)) return;
    this.ms = (this.ms || 0) * .92 + (performance.now() - t0) * .08; this.fps = (this.fps || 60) * .94 + .06 / Math.max(dt, .001); if (this.onstat && this.frames % 15 === 0) this.onstat(this);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  destroy() { this.stop(); this.ro.disconnect(); this.io.disconnect(); removeEventListener('pointerup', this._up); this.ffp.destroy(); }

  /* a tiny stand-in for Dear ImGui: controls are created the first time they are asked for */
  ui(kind, label, p, a, b) {
    if (!this.panel || !this.seenCtl) return 0; let key = this.ids.join('/') + '|' + kind + (kind === 'text' ? '' : label); if (kind === 'text' || kind === 'sep' || this.seenCtl.has(key)) { let i = 0; while (this.seenCtl.has(key + '#' + i)) i++; key += '#' + i; } this.seenCtl.add(key); label = label.replace(/##.*$/, '');
    let c = this.ctl.get(key); const r = v => kind === 'int' ? Math.round(v) : v;
    if (!c) {
      const el = document.createElement(/^(text|title|sep|bar|sel|head|drag)$/.test(kind) ? 'div' : 'label'); el.className = 'ctl ctl-' + kind; c = { el, hit: 0 }; this.ctl.set(key, c);
      if (kind === 'button' || kind === 'sel' || kind === 'head') { el.innerHTML = '<button type="button"></button>'; el.firstChild.textContent = label; el.firstChild.onclick = () => { c.hit = 1; }; if (kind === 'head') c.open = 1; }
      else if (kind === 'bar') el.innerHTML = '<progress max="1"></progress>'; else if (kind === 'title') el.textContent = label; else if (kind === 'sep') { }
      else if (kind === 'check') { el.innerHTML = '<input type="checkbox"><span></span>'; el.lastChild.textContent = label; c.in = el.firstChild; c.in.onchange = () => { c.v = c.in.checked ? 1 : 0; }; }
      else if (kind === 'color') { el.innerHTML = '<span></span><input type="color">'; el.firstChild.textContent = label; c.in = el.lastChild; c.in.oninput = () => { const h = c.in.value; c.v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }; }
      else if (kind === 'drag') { el.innerHTML = '<span></span>' + '<input type="number">'.repeat(a); el.firstChild.textContent = label; c.in = [...el.querySelectorAll('input')]; c.v = []; c.shown = []; c.in.forEach((n, i) => { n.step = b; n.setAttribute('aria-label', label + ' ' + 'xyz'[i]); n.oninput = () => { if (n.value !== '') c.v[i] = +n.value; }; }); }
      else if (kind !== 'text') { el.innerHTML = '<span></span><input type="range"><output></output>'; el.firstChild.textContent = label; c.in = el.children[1]; c.out = el.lastChild; c.in.min = a; c.in.max = b; c.in.step = kind === 'int' ? 1 : (b - a) / 400; c.in.oninput = () => { c.v = +c.in.value; }; }
      // keep the order the program asks for, even when a control first appears later
      const prev = this.lastEl && this.lastEl.parentNode === this.panel && this.seenCtl.size > 1 ? this.lastEl.nextSibling : this.panel.firstChild; this.panel.insertBefore(el, prev);
    }
    this.lastEl = c.el; if (c.ind !== this.ind) { c.ind = this.ind; c.el.style.marginLeft = this.ind > 0 ? this.ind * 16 + 'px' : ''; }
    if (kind === 'text') { if (c.el.textContent !== label) c.el.textContent = label; return 0; } if (kind === 'title' || kind === 'sep') return 0; if (kind === 'bar') { c.el.firstChild.value = p; return 0; }
    if (kind === 'button') { const h = c.hit; c.hit = 0; return h; }
    if (kind === 'sel') { if (c.shown !== p) { c.shown = p; c.el.firstChild.setAttribute('aria-pressed', !!p); } const h = c.hit; c.hit = 0; return h; }
    if (kind === 'head') { if (c.hit) { c.open = c.open ? 0 : 1; c.hit = 0; } c.el.firstChild.setAttribute('aria-expanded', !!c.open); return c.open; }
    let ch = 0; if (kind === 'drag') { c.in.forEach((n, i) => { if (c.v[i] !== undefined) { p.a[p.o + i] = c.v[i]; c.v[i] = undefined; ch = 1; c.shown[i] = p.a[p.o + i]; } else { const v = p.a[p.o + i]; if (c.shown[i] !== v && document.activeElement !== n) { c.shown[i] = v; n.value = +v.toFixed(3); } } }); return ch; }
    if (c.v !== undefined) { if (kind === 'color') c.v.forEach((x, i) => { p.a[p.o + i] = x; }); else p.a[p.o] = r(c.v); c.v = undefined; ch = 1; }
    const v = kind === 'color' ? '#' + [0, 1, 2].map(i => Math.round(Math.min(1, Math.max(0, p.a[p.o + i])) * 255).toString(16).padStart(2, '0')).join('') : p.a[p.o];
    if (c.shown !== v) { c.shown = v; if (kind === 'check') c.in.checked = !!v; else if (kind === 'color') c.in.value = v; else { c.in.value = v; c.out.textContent = kind === 'int' ? v : (+v).toFixed(b - a < 2 ? 3 : 2); } }
    return ch;
  }
}
G.Sandbox = Sandbox; G.Sandbox.describe = describe; G.Sandbox.library = library; G.Sandbox.PTRS = PTRS;
})(typeof window !== 'undefined' ? window : globalThis);
