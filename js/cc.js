/* cc.js - a small compiler that turns C, and the everyday part of C++, into JavaScript.
   C: functions, prototypes, globals, static locals, structs, typedef, enum, arrays, pointers,
   function pointers, malloc, casts, switch, loops, #define, #ifdef.
   C++: struct and class with methods and constructors, references, new and delete, auto,
   enum class, operator overloading, std::vector, range for, raw strings.
   Not supported: templates of your own, inheritance, exceptions, unions, goto. */
(function (G) {
'use strict';

class CError extends Error { constructor(msg, line) { super(msg); this.line = line || 0; } }

/* ---------- types ---------- */
const T = {
  void: { k: 'void', sz: 1 }, char: { k: 'int', sz: 1 }, uchar: { k: 'int', sz: 1, u: 1 },
  short: { k: 'int', sz: 2 }, ushort: { k: 'int', sz: 2, u: 1 },
  int: { k: 'int', sz: 4 }, uint: { k: 'int', sz: 4, u: 1 },
  float: { k: 'flt', sz: 4 }, double: { k: 'flt', sz: 8 }, opaque: { k: 'opaque', sz: 8 }
};
const ptr = to => ({ k: 'ptr', to, sz: 8 });
const NAMES = {
  void: T.void, GLvoid: T.void, char: T.char, GLbyte: T.char, CHAR: T.char, bool: T.uchar,
  GLubyte: T.uchar, BYTE: T.uchar, GLboolean: T.uchar, uint8_t: T.uchar,
  GLshort: T.short, GLushort: T.ushort, WORD: T.ushort,
  int: T.int, GLint: T.int, GLsizei: T.int, BOOL: T.int, LONG: T.int, INT: T.int, int32_t: T.int,
  GLuint: T.uint, GLenum: T.uint, GLbitfield: T.uint, UINT: T.uint, DWORD: T.uint, size_t: T.uint, uint32_t: T.uint, COLORREF: T.uint,
  float: T.float, GLfloat: T.float, GLclampf: T.float, FLOAT: T.float,
  double: T.double, GLdouble: T.double, GLclampd: T.double,
  GLUquadric: T.opaque, GLUquadricObj: T.opaque, FILE: T.opaque
};
const MODS = new Set(['class', 'auto', 'constexpr', 'std::vector', 'vector', 'unsigned', 'signed', 'short', 'long', 'const', 'static', 'extern', 'register', 'volatile', 'inline', 'struct', 'enum', 'typedef']);
const isNum = t => t.k === 'int' || t.k === 'flt';
const isPtr = t => t.k === 'ptr' || t.k === 'arr';
const tag = t => t.k === 'ref' ? tag(t.to) : t.k === 'struct' ? t.name : isNum(t) ? 'num' : t.k;
const elem = t => t.k === 'ptr' ? t.to : t.of;
const flat = t => t.k === 'arr' ? t.len * flat(t.of) : 1;
const base = t => t.k === 'arr' ? base(t.of) : t;
const sizeOf = t => t.k === 'arr' ? t.len * sizeOf(t.of) : t.sz;
const tname = t => t.k === 'ptr' ? tname(t.to) + '*' : t.k === 'arr' ? tname(t.of) + '[]' : t.k === 'struct' ? t.name : t.k === 'flt' ? (t.sz === 4 ? 'float' : 'double') : t.k === 'int' ? (t.u ? 'unsigned ' : '') + ({ 1: 'char', 2: 'short', 4: 'int' })[t.sz] : t.k;

/* ---------- lexer + preprocessor ---------- */
const OPS = ['<<=', '>>=', '...', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='];
function stripComments(s) {
  return s.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, m =>
    m[0] === '/' ? m.replace(/[^\n]/g, ' ') : m);
}
function unesc(s) {
  return s.replace(/\\(n|t|r|0|\\|'|"|x[0-9a-fA-F]+)/g, (m, c) =>
    c === 'n' ? '\n' : c === 't' ? '\t' : c === 'r' ? '\r' : c === '0' ? '\0' : c[0] === 'x' ? String.fromCharCode(parseInt(c.slice(1), 16)) : c);
}
function lexLine(s, line, out) {
  let i = 0; const n = s.length;
  while (i < n) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    let m;
    const r = s.slice(i);
    if ((m = /^L?"((?:\\.|[^"\\])*)"/.exec(r))) { out.push({ t: 'str', v: unesc(m[1]), line }); i += m[0].length; continue; }
    if ((m = /^'((?:\\.|[^'\\])+)'/.exec(r))) { out.push({ t: 'num', v: unesc(m[1]).charCodeAt(0), line, ty: T.int }); i += m[0].length; continue; }
    if ((m = /^[A-Za-z_]\w*(?:::\w+)*/.exec(r))) { out.push({ t: 'id', v: m[0], line }); i += m[0].length; continue; }
    if ((m = /^0[xX]([0-9a-fA-F]+)[uUlL]*/.exec(r))) { const v = parseInt(m[1], 16); out.push({ t: 'num', v, line, ty: v > 0x7fffffff ? T.uint : T.int }); i += m[0].length; continue; }
    if ((m = /^(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?/.exec(r))) {
      let j = i + m[0].length; const isF = /[.eE]/.test(m[0]);
      const suf = /^[fFuUlL]*/.exec(s.slice(j))[0]; j += suf.length;
      if (/^\w/.test(s.slice(j))) throw new CError(`"${m[0]}${suf}${s[j]}" is not a valid number`, line);
      const ff = isF || /f/i.test(suf);
      out.push({ t: 'num', v: parseFloat(m[0]), line, ty: ff ? (/f/i.test(suf) ? T.float : T.double) : /u/i.test(suf) ? T.uint : T.int });
      i = j; continue;
    }
    const o = OPS.find(o => r.startsWith(o)) || c;
    if (!/[-+*/%=<>!&|^~?:;,.(){}\[\]]/.test(o[0])) throw new CError(`Unexpected character "${c}"`, line);
    out.push({ t: 'op', v: o, line }); i += o.length;
  }
}
function preprocess(src) {
  const raws = []; src = src.replace(/\r\n?/g, '\n').replace(/\bR"(\w*)\(([\s\S]*?)\)\1"/g, (m, d, b) => `"\x01${raws.push(b) - 1}\x01"` + '\n'.repeat(b.split('\n').length - 1));
  const lines = stripComments(src).split('\n');
  const defs = new Map(), out = [], cond = [];
  const live = () => cond.every(c => c.on);
  for (let i = 0; i < lines.length; i++) {
    let s = lines[i]; const line = i + 1;
    while (/\\\s*$/.test(s) && i + 1 < lines.length) { s = s.replace(/\\\s*$/, ' ') + lines[++i]; }
    const d = /^\s*#\s*(\w+)\s*(.*)$/.exec(s);
    if (d) {
      const [, k, rest] = d;
      if (k === 'ifdef' || k === 'ifndef') cond.push({ on: defs.has(rest.trim()) === (k === 'ifdef') });
      else if (k === 'if') cond.push({ on: !/^0\b/.test(rest.trim()) });
      else if (k === 'else') { if (!cond.length) throw new CError('#else without #if', line); cond[cond.length - 1].on = !cond[cond.length - 1].on; }
      else if (k === 'endif') { if (!cond.length) throw new CError('#endif without #if', line); cond.pop(); }
      else if (live() && k === 'define') {
        const m = /^(\w+)(\(([^)]*)\))?\s*(.*)$/.exec(rest);
        if (!m) throw new CError('Bad #define', line);
        const body = []; lexLine(m[4], line, body);
        defs.set(m[1], { params: m[2] ? m[3].split(',').map(x => x.trim()).filter(Boolean) : null, body });
      } else if (live() && k === 'undef') defs.delete(rest.trim());
      continue;
    }
    if (live()) lexLine(s, line, out);
  }
  if (cond.length) throw new CError('Missing #endif', lines.length);
  const expand = (toks, hide, depth) => {
    if (depth > 30) return toks;
    const r = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i], m = t.t === 'id' && !hide.has(t.v) && defs.get(t.v);
      if (!m) { r.push(t); continue; }
      const h2 = new Set(hide); h2.add(t.v);
      if (!m.params) { r.push(...expand(m.body.map(b => ({ ...b, line: t.line })), h2, depth + 1)); continue; }
      if (!toks[i + 1] || toks[i + 1].v !== '(') { r.push(t); continue; }
      const args = [[]]; let d = 1, j = i + 2;
      for (; j < toks.length; j++) {
        const x = toks[j];
        if (x.t === 'op') {
          if (x.v === '(') d++;
          else if (x.v === ')') { if (!--d) break; }
          else if (x.v === ',' && d === 1) { args.push([]); continue; }
        }
        args[args.length - 1].push(x);
      }
      if (d) throw new CError(`Macro ${t.v} is missing a closing ")"`, t.line);
      const ex = args.map(a => expand(a, hide, depth + 1));
      const body = [];
      for (const b of m.body) { const p = b.t === 'id' ? m.params.indexOf(b.v) : -1; if (p >= 0) body.push(...(ex[p] || [])); else body.push({ ...b, line: t.line }); }
      r.push(...expand(body, h2, depth + 1)); i = j;
    }
    return r;
  };
  for (const t of out) if (t.t === 'str' && t.v[0] === '\x01') t.v = raws[+t.v.slice(1, -1)];
  const toks = expand(out, new Set(), 0);
  toks.push({ t: 'eof', v: 'end of file', line: lines.length });
  return toks;
}

/* ---------- parser / code generator ---------- */
const PREC = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);

class Compiler {
  constructor(src, env) {
    this.toks = preprocess(src); this.p = 0; this.env = env;
    this.scopes = [new Map()]; this.types = new Map(); this.funcs = new Map();
    this.head = []; this.body = []; this.uid = 0; this.calls = []; this.mcalls = []; this.cls = null;
    // names whose address is taken with "&" live in a one-element array, so pointers to them are fast
    this.boxed = new Set();
    this.toks.forEach((t, i) => { const a = this.toks[i - 1], b = this.toks[i + 1]; if (t.t === 'op' && t.v === '&' && b && b.t === 'id' && !(a && (a.t === 'id' && a.v !== 'return' || a.t === 'num' || a.v === ')' || a.v === ']'))) this.boxed.add(b.v); });
  }
  get tk() { return this.toks[this.p]; }
  peek(n = 1) { return this.toks[Math.min(this.p + n, this.toks.length - 1)]; }
  err(m, line) { throw new CError(m, line || this.tk.line); }
  is(v) { const t = this.tk; return t.v === v && (t.t === 'op' || t.t === 'id'); }
  eat(v) { if (this.is(v)) { this.p++; return true; } return false; }
  need(v) {
    if (this.eat(v)) return;
    const prev = this.toks[this.p - 1];
    if (v === ';') this.err(`Missing ";" after "${prev ? prev.v : ''}"`, prev && prev.line);
    this.err(`Expected "${v}" but found "${this.tk.v}"`);
  }
  ident() { const t = this.tk; if (t.t !== 'id') this.err(`Expected a name but found "${t.v}"`); this.p++; return t.v; }
  lookup(n) { for (let i = this.scopes.length - 1; i >= 0; i--) { const s = this.scopes[i].get(n); if (s) return s; } }
  isType(t) { return t.t === 'id' && !(this.lookup(t.v)) && (MODS.has(t.v) || t.v in NAMES || this.types.has(t.v)); }

  spec() {
    const f = {}; let ty = null, u = false, sg = false, lng = 0, sh = false; const line = this.tk.line;
    for (;;) {
      const t = this.tk; if (t.t !== 'id') break;
      if (t.v === 'constexpr') { f.const = 1; this.p++; } else if (t.v === 'const' || t.v === 'static' || t.v === 'extern' || t.v === 'typedef') { f[t.v] = 1; this.p++; }
      else if (t.v === 'register' || t.v === 'volatile' || t.v === 'inline') this.p++;
      else if (t.v === 'unsigned') { u = true; this.p++; }
      else if (t.v === 'signed') { sg = true; this.p++; }
      else if (t.v === 'long') { lng++; this.p++; }
      else if (t.v === 'short') { sh = true; this.p++; }
      else if (t.v === 'struct' || t.v === 'class') { this.p++; ty = this.struct(); }
      else if (!ty && t.v === 'auto') { this.p++; ty = { k: 'auto' }; }
      else if (!ty && /^(std::)?vector$/.test(t.v)) { this.p++; this.need('<'); let e = this.spec().ty; while (this.eat('*')) e = ptr(e); if (this.is('>>')) this.toks[this.p] = { ...this.tk, v: '>' }; else this.need('>'); ty = { k: 'vec', of: e, sz: 24 }; }
      else if (t.v === 'enum') { this.p++; ty = this.enum(); }
      else if (!ty && !u && !lng && !sh && this.types.has(t.v)) { ty = this.types.get(t.v); this.p++; }
      else if (!ty && t.v in NAMES) { ty = NAMES[t.v]; this.p++; }
      else break;
    }
    if (u) ty = !ty || ty === T.int ? (sh ? T.ushort : T.uint) : ty === T.char ? T.uchar : ty;
    else if (sh) ty = T.short;
    else if (!ty && (lng || sg)) ty = T.int;
    if (!ty) this.err(`"${this.tk.v}" is not a type I know`, line);
    f.ty = ty; return f;
  }
  struct() {
    let name = null; if (this.tk.t === 'id') name = this.ident();
    if (!this.is('{')) {
      if (this.is(':')) this.err('Inheritance is not supported in this sandbox. Put the base as a member instead');
      const s = this.types.get('struct ' + name); if (s) return s;
      if (this.is(';') || this.is('*') || this.tk.t === 'id') return this.newStruct(name); // used before it is defined
      this.err(`struct ${name} has not been defined`);
    }
    this.need('{'); const old = name && this.types.get('struct ' + name); if (old && old.done) this.err(`struct ${name} is defined twice`);
    const s = old || this.newStruct(name), later = [];
    while (!this.eat('}')) {
      if (this.tk.t === 'eof') this.err(`struct ${s.name} is never closed. Add a "}"`);
      if (/^(public|private|protected)$/.test(this.tk.v) && this.peek().v === ':') { this.p += 2; continue; }
      if (this.eat('~')) { this.ident(); this.need('('); this.need(')'); later.push({ m: s.dtor = { ret: T.void, params: [], js: `d_${s.id}`, name: '~' + s.name, def: 1 }, ps: [], at: this.skip() }); continue; }
      if (name && this.tk.v === name && this.peek().v === '(') {
        this.p++; const ps = this.params(), m = { ret: T.void, params: ps.map(p => p.ty), js: `k_${s.id}_${ps.length}`, name, line: this.tk.line };
        if (s.ctors[ps.length]) this.err(`${name} already has a constructor with ${ps.length} parameters`); s.ctors[ps.length] = m;
        if (this.eat(';')) continue; m.def = 1; later.push({ m, ps, at: this.skip() }); continue;
      }
      const b = this.spec(); let body = false;
      if (this.tk.v === 'operator' || this.peek().v === 'operator') this.err('Write operators outside the struct, as a function with two parameters');
      if (this.eat(';')) continue;
      do {
        const d = this.declarator(b.ty);
        if (this.is('(')) { const ps = this.params(); this.eat('const'); const m = s.methods[d.name] = { ret: d.ty, params: ps.map(p => p.ty), js: `m_${s.id}_${d.name}`, name: d.name, line: d.line }; if (this.is('{')) { m.def = 1; later.push({ m, ps, at: this.skip() }); body = true; } break; }
        if (d.ty === s) this.err(`${s.name} cannot contain itself. Use a pointer: ${s.name}* ${d.name}`, d.line); if (d.ty.k === 'struct' && !d.ty.done) this.err(`${d.ty.name} is not complete yet, so use a pointer to it here`, d.line);
        const f = { n: d.name, t: d.ty }; if (this.eat('=') || this.is('{')) f.init = this.initVal(d.ty); s.fields.push(f); s.sz += sizeOf(d.ty);
      } while (this.eat(','));
      if (body) this.eat(';'); else this.need(';');
    }
    s.done = 1; const z = s.fields.map(f => `${f.n}:${f.init || this.zero(f.t)}`).join(',');
    const c = s.fields.map(f => `${f.n}:${this.copy('s.' + f.n, f.t)}`).join(',');
    this.head.push(`const ${s.id}=()=>({${z}}),C${s.id}=s=>({${c}});`);
    for (const x of later) this.method(s, x.m, x.ps, x.at);
    return s;
  }
  newStruct(name) { const s = { k: 'struct', name: name || 'anon' + (++this.uid), id: 'S' + (++this.uid), fields: [], methods: {}, ctors: {}, sz: 0 }; if (name) { this.types.set('struct ' + name, s); this.types.set(name, s); } return s; }
  copy(c, t) { return t.k === 'struct' ? `C${t.id}(${c})` : t.k === 'arr' ? `$.dup(${c},${base(t).k === 'struct' ? 'C' + base(t).id : 'null'})` : t.k === 'vec' ? `$.dup(${c},${t.of.k === 'struct' ? 'C' + t.of.id : t.of.k === 'vec' ? `x=>${this.copy('x', t.of)}` : 'null'})` : c; }
  /* step over a function body (and a constructor's ": a(1), b(2)" list); it is compiled once the whole struct is known */
  skip() { const at = this.p; while (!this.is('{')) { if (this.tk.t === 'eof') this.err('Expected "{"'); this.p++; } let d = 0; do { if (this.is('{')) d++; if (this.is('}')) d--; if (this.tk.t === 'eof') this.err('This function body is never closed. Add a "}"', this.toks[at].line); this.p++; } while (d); return at; }
  method(s, m, ps, at) {
    const keep = [this.p, this.ret, this.cls, this.scopes]; this.p = at; this.ret = m.ret; this.cls = s; this.scopes = [this.scopes[0], new Map(s.fields.map(f => [f.n, { t: f.t, js: '$s.' + f.n, fld: s }])), new Map()];
    let pre = this.bindParams(ps, m.name);
    if (this.eat(':')) do { const n = this.ident(), f = s.fields.find(x => x.n === n); if (!f) this.err(`${s.name} has no member "${n}"`); const b = this.eat('(') ? ')' : (this.need('{'), '}'); const v = this.is(b) ? this.zero(f.t) : this.conv(this.assign(), f.t); this.need(b); pre += `$s.${n}=${v};`; } while (this.eat(','));
    const b = pre + this.block(); this.body.push(`function ${m.js}(${['$s', ...ps.map(p => p.js)].join(',')}){${b}${m.ret.k === 'void' || m.ret.k === 'ref' ? '' : `return ${this.zero(m.ret)};`}}`);
    [this.p, this.ret, this.cls, this.scopes] = keep;
  }
  bindParams(ps, fname) {
    let pre = ''; const sc = this.scopes[this.scopes.length - 1];
    for (const p of ps) {
      if (!p.name) this.err(`Give every parameter of ${fname}() a name`);
      if (p.ty.k === 'ref') { p.js = 'v_' + p.name; sc.set(p.name, { t: p.ty.to, js: `v_${p.name}.a[v_${p.name}.o]`, bx: 'v_' + p.name }); continue; }
      const bx = this.boxed.has(p.name) && p.ty.k !== 'struct' && p.ty.k !== 'vec'; if (bx) pre += `let v_${p.name}=${this.box(p.ty, 'p_' + p.name)};`;
      sc.set(p.name, bx ? { t: p.ty, js: `v_${p.name}.a[0]`, bx: 'v_' + p.name } : { t: p.ty, js: 'v_' + p.name }); p.js = (bx ? 'p_' : 'v_') + p.name;
    }
    return pre;
  }
  enum() {
    const cls = this.eat('class') || this.eat('struct'); let en = ''; if (this.tk.t === 'id') this.types.set(en = this.ident(), T.int); if (this.eat(':')) this.spec();
    if (this.eat('{')) {
      let v = 0;
      while (!this.eat('}')) {
        const n = (cls ? en + '::' : '') + this.ident(); if (this.eat('=')) v = this.constant(this.ternary());
        this.scopes[this.scopes.length - 1].set(n, { t: T.int, js: String(v), cv: v, konst: 1 }); v++;
        if (!this.eat(',')) { this.need('}'); break; }
      }
    }
    return T.int;
  }
  constant(e) {
    try { const v = new Function('$', 'return ' + e.c)(this.env.rt); if (typeof v === 'number' && isFinite(v)) return v; } catch (x) { }
    this.err('This must be a constant number (use a #define)');
  }
  declarator(ty) {
    while (this.eat('*')) { ty = ptr(ty); while (this.eat('const')); }
    if (this.eat('&')) ty = { k: 'ref', to: ty, sz: 8 }; if (this.is('&&')) this.err('Move references (&&) are not supported in this sandbox');
    const line = this.tk.line;
    if (this.is('(') && this.peek().v === '*') { // a pointer to a function: int (*name)(float, float)
      this.p += 2; const name = this.tk.t === 'id' ? this.ident() : null, dims = []; while (this.eat('[')) { if (this.eat(']')) { dims.push(null); continue; } dims.push(this.constant(this.ternary())); this.need(']'); } this.need(')');
      let t = { k: 'fn', ret: ty, params: this.params().map(p => p.ty), sz: 8 }; for (let i = dims.length - 1; i >= 0; i--) t = { k: 'arr', of: t, len: dims[i] }; return { name, ty: t, line };
    }
    let name = this.tk.t === 'id' ? this.ident() : null; if (name === 'operator') { name += this.tk.v; this.p++; if (name === 'operator[' || name === 'operator(') this.err('operator[] and operator() are not supported in this sandbox', line); }
    const dims = [];
    while (this.eat('[')) { if (this.eat(']')) { dims.push(null); continue; } dims.push(this.constant(this.ternary())); this.need(']'); }
    for (let i = dims.length - 1; i >= 0; i--) ty = { k: 'arr', of: ty, len: dims[i] };
    return { name, ty, line };
  }
  zero(t) {
    if (isNum(t)) return '0'; if (t.k === 'struct') return this.make(t); if (t.k === 'vec') return '$.vec()';
    if (t.k === 'arr') {
      const b = base(t), n = flat(t);
      const kd = b.k === 'flt' ? (b.sz === 4 ? 'f4' : 'f8') : b.k === 'int' ? (b.u ? 'u' : 'i') + b.sz : b.k === 'struct' ? (b.ctors[0] ? `()=>${this.make(b)}` : b.id) : b.k === 'vec' ? '()=>$.vec()' : 'null';
      return isNum(b) ? `$.arr('${kd}',${n})` : `$.arrO(${n},${kd})`;
    }
    return 'null';
  }
  make(t) { if (!t.done && this.cls !== t) this.err(`${t.name} is declared but its members are not known yet`); return t.ctors[0] ? `$.ctor(${t.id}(),${t.ctors[0].js})` : t.id + '()'; }
  construct(t, args, line) { const n = args.length, m = t.ctors[n]; if (!m) { if (!n) return t.id + '()'; this.err(Object.keys(t.ctors).length ? `${t.name} has no constructor with ${n} argument${n === 1 ? '' : 's'}` : `${t.name} has no constructor. Use braces: ${t.name}{ ... }`, line); } return `$.ctor(${t.id}(),${m.js}${args.map((a, i) => ',' + this.conv(a, m.params[i], `for argument ${i + 1} of ${t.name}()`)).join('')})`; }
  args(close = ')') { const a = []; if (!this.eat(close)) { do a.push(this.assign()); while (this.eat(',')); this.need(close); } return a; }
  /* a pointer to the thing e names */
  addr(e) {
    if (e.ix) return `$.sub(${e.ix.b},${e.ix.o})`; if (e.t.k === 'arr') return e.c; if (e.bx) return e.bx; if (e.t.k === 'struct' || e.t.k === 'vec') return `$.box(${e.c})`;
    if (e.own && (isNum(e.t) || e.t.k === 'ptr')) { const F = e.own.s.fields, i = F.findIndex(f => f.n === e.own.n); let h = i, j = i; while (h && F[h - 1].t === e.t) h--; while (F[j] && F[j].t === e.t) j++; /* the object is looked up now, not later: link = &(*link)->next */ return `$.flds(${e.own.c},${JSON.stringify(F.slice(h, j).map(f => f.n))},${i - h})`; }
    return `$.ref(()=>${e.c},$v=>{${e.c}=$v})`;
  }
  fcall(m, args, line, self) {
    const n = m.name || 'this function', P = m.params; if (P.length !== args.length) this.err(`${n}() takes ${P.length} argument${P.length === 1 ? '' : 's'}, but you passed ${args.length}`, line);
    const c = `${m.js}(${[...(self ? [self] : []), ...args.map((a, i) => this.conv(a, P[i], `for argument ${i + 1} of ${n}()`))].join(',')})`;
    return m.ret.k === 'ref' ? { c: `$.at(${c})[$.o]`, t: m.ret.to, lv: 1, line, viaRef: c } : { c, t: m.ret, line };
  }
  vecCall(e, n, line) {
    const a = this.args(), v = e.c, t = e.t.of, el = () => this.conv(a[0], t), I = T.int, u = T.uint, chk = k => { if (a.length !== k) this.err(`${n}() takes ${k} argument${k === 1 ? '' : 's'}, but you passed ${a.length}`, line); };
    switch (n) {
      case 'push_back': case 'emplace_back': if (n === 'emplace_back' && t.k === 'struct' && !(a.length === 1 && a[0].t === t)) return { c: `${v}.a.push(${this.construct(t, a, line)})`, t: T.void, line }; chk(1); return { c: `${v}.a.push(${el()})`, t: T.void, line };
      case 'pop_back': chk(0); return { c: `$.vpop(${v})`, t: T.void, line };
      case 'size': chk(0); return { c: `${v}.a.length`, t: u, line }; case 'empty': chk(0); return { c: `(${v}.a.length?0:1)`, t: I, line };
      case 'clear': chk(0); return { c: `(${v}.a.length=0)`, t: T.void, line }; case 'reserve': chk(1); return { c: '0', t: T.void, line };
      case 'resize': return { c: `$.vres(${v},${a[0].c},()=>${a[1] ? this.conv(a[1], t) : this.zero(t)})`, t: T.void, line };
      case 'back': chk(0); return this.index(e, { c: `${v}.a.length-1`, t: I }, line); case 'front': chk(0); return this.index(e, { c: '0', t: I }, line);
      case 'data': case 'begin': chk(0); return { c: `$.sub(${v},0)`, t: ptr(t), line }; case 'end': chk(0); return { c: `$.sub(${v},${v}.a.length)`, t: ptr(t), line };
      case 'erase': chk(1); return { c: `$.vdel(${v},${a[0].c})`, t: T.void, line };
    }
    this.err(`The sandbox's std::vector has no "${n}". It has push_back, pop_back, size, empty, clear, resize, reserve, back, front, data, begin, end and erase(begin() + i)`, line);
  }
  box(t, init) { return isNum(t) ? `$.one('${t.k === 'flt' ? 'f' + t.sz : (t.u ? 'u' : 'i') + t.sz}',${init})` : `$.box(${init})`; }
  /* convert expression e to type t */
  conv(e, t, what) {
    const f = e.t;
    if (f.k === 'brace') { const p = this.p; this.p = e.at; const u = t.k === 'ref' ? t.to : t, c = this.initVal(u); this.p = p; return t.k === 'ref' ? `$.box(${c})` : c; }
    if (t.k === 'void') return e.c;
    if (t.k === 'ref') { const u = t.to; if (e.lv && (f === u || f.k === u.k && f.sz === u.sz && !!f.u === !!u.u && f.k !== 'struct')) return e.viaRef || this.addr(e); return `$.box(${this.conv(e, u, what)})`; }
    if (t.k === 'vec') { if (f.k !== 'vec') this.err(`Cannot use ${tname(f)} as a std::vector${what ? ' ' + what : ''}`, e.line); return e.lv ? this.copy(e.c, t) : e.c; }
    if (t.k === 'fn') { if (e.lit === 0) return 'null'; if (f.k !== 'fn') this.err(`A function name is needed here${what ? ', ' + what : ''}`, e.line); if (f.params.length !== t.params.length) this.err(`This function takes ${f.params.length} parameters, but ${t.params.length} are expected here`, e.line); return e.c; }
    if (isNum(t)) {
      if (!isNum(f)) { if (isPtr(f) && t.k === 'int' && t.sz === 4 && e.boolok) return `(${e.c}?1:0)`; this.err(`Cannot use ${f.k === 'void' ? 'a void function' : 'a ' + tname(f)} as ${tname(t)}${what ? ' ' + what : ''}`, e.line); }
      if (t.k === 'flt') return e.c;
      if (f.k === 'int' && (f === t || (f.sz < t.sz && !(t.u && !f.u)) || (e.lit >= 0 && e.lit < 128))) return e.c;
      if (t.sz === 1) return t.u ? `(${e.c}&255)` : `(${e.c}<<24>>24)`;
      if (t.sz === 2) return t.u ? `(${e.c}&65535)` : `(${e.c}<<16>>16)`;
      return t.u ? `(${e.c}>>>0)` : `(${e.c}|0)`;
    }
    if (t.k === 'struct') {
      if (f.k !== 'struct' || f.id !== t.id) this.err(`Cannot assign ${tname(f)} to ${tname(t)}`, e.line);
      return e.lv ? `C${t.id}(${e.c})` : e.c;
    }
    if (t.k === 'ptr') {
      if (f.k === 'int' && e.lit === 0) return 'null';
      if (f.k === 'int' && t.to.k === 'void') return e.c; // (void*)offset, used by glVertexAttribPointer
      if (isPtr(f)) {
        const fe = elem(f);
        if (fe.k === 'void' && t.to.k !== 'void' && t.to.k !== 'opaque') {
          const b = t.to, z = this.zero({ k: 'arr', of: b, len: '#' }).replace('NaN', '#');
          const mk = isNum(b) ? `n=>$.arr('${/'(\w+)'/.exec(z)[1]}',n)` : `n=>$.arrO(n,${b.k === 'struct' ? b.id : 'null'})`;
          return `$.vp(${e.c},${b.sz},${mk})`;
        }
        return e.c;
      }
      if (f.k === 'opaque') return e.c;
      this.err(`Cannot use ${tname(f)} where a pointer (${tname(t)}) is needed${what ? ' ' + what : ''}`, e.line);
    }
    return e.c;
  }

  /* ---------- expressions: {c: code, t: type, lv: is lvalue} ---------- */
  expr() { let e = this.assign(); while (this.eat(',')) { const r = this.assign(); e = { c: `(${e.c},${r.c})`, t: r.t, line: e.line }; } return e; }
  assign() {
    if (this.is('{')) { const line = this.tk.line; return { at: this.skip(), t: { k: 'brace' }, c: '', line }; } // { 1, 2 } as an argument: its type comes from the parameter
    const l = this.ternary(), t = this.tk;
    if (t.t !== 'op' || !ASSIGN.has(t.v)) return l;
    this.p++;
    if (!l.lv) this.err(`The left side of "${t.v}" cannot be assigned to`, t.line);
    if (l.konst) this.err(`"${l.name}" is const, so it cannot change`, t.line);
    if (l.t.k === 'arr') this.err('You cannot assign to a whole array; assign to its elements', t.line);
    const r = t.v === '=' && this.is('{') ? { c: this.initVal(l.t), t: l.t, line: t.line } : this.assign();
    if (t.v === '=') {
      if (l.t.k === 'struct') return { c: `Object.assign(${l.c},${this.conv(r, l.t)})`, t: l.t, line: t.line };
      if (l.t.k === 'vec') return { c: `$.vset(${l.c},${this.conv(r, l.t)})`, t: l.t, line: t.line };
      return { c: `(${l.c}=${this.conv(r, l.t)})`, t: l.t, line: t.line };
    }
    const op = t.v.slice(0, -1);
    if (l.t.k === 'struct') { const x = this.oper(t.v, [l, r], t.line) || this.oper(op, [l, r], t.line); if (!x) this.err(`${l.t.name} has no operator${t.v}`, t.line); return x.t.k === 'void' || x.viaRef ? x : { c: `Object.assign(${l.c},${x.c})`, t: l.t, line: t.line }; }
    if (l.t.k === 'flt' && isNum(r.t) && '+-*/'.includes(op)) return { c: `(${l.c}${t.v}${r.c})`, t: l.t, line: t.line };
    return { c: `(${l.c}=${this.conv(this.bin(op, l, r, t.line), l.t)})`, t: l.t, line: t.line };
  }
  ternary() {
    const c = this.binary(1);
    if (!this.eat('?')) return c;
    const a = this.expr(); this.need(':'); const b = this.ternary();
    const t = isNum(a.t) && isNum(b.t) ? (a.t.k === 'flt' ? a.t : b.t.k === 'flt' ? b.t : a.t) : a.t;
    return { c: `(${c.c}?${a.t.k === 'struct' ? this.conv(a, t) : a.c}:${b.t.k === 'struct' ? this.conv(b, t) : b.c})`, t, line: c.line };
  }
  binary(min) {
    let l = this.unary();
    for (;;) {
      const t = this.tk, pr = t.t === 'op' && PREC[t.v];
      if (!pr || pr < min) return l;
      this.p++; const r = this.binary(pr + 1); l = this.bin(t.v, l, r, t.line);
    }
  }
  oper(op, args, line) { const f = this.funcs.get(`operator${op}|${args.map(a => tag(a.t)).join('|')}`); if (!f) return null; this.calls.push({ n: f.key, line }); return this.fcall(f, args, line); }
  bin(op, a, b, line) {
    const I = T.int;
    if (a.t.k === 'struct' || b.t.k === 'struct') { const x = this.oper(op, [a, b], line); if (x) return x; }
    if ((a.t.k === 'fn' || b.t.k === 'fn') && (op === '==' || op === '!=')) { const z = e => e.lit === 0 ? 'null' : e.c; return { c: `(${z(a)}${op}=${z(b)}?1:0)`, t: I, line }; }
    if (op === '&&' || op === '||') return { c: `(${a.c}${op}${b.c}?1:0)`, t: I, line };
    const cmp = PREC[op] === 6 || PREC[op] === 7;
    if (isPtr(a.t) || isPtr(b.t) || a.t.k === 'opaque') {
      if (op === '==' || op === '!=') return { c: `(${op === '!=' ? '!' : ''}$.pe(${a.c},${b.c})?1:0)`, t: I, line };
      if (isPtr(a.t) && isPtr(b.t) && op === '-') return { c: `((${a.c}).o-(${b.c}).o)`, t: I, line };
      const [p, n] = isPtr(a.t) ? [a, b] : [b, a];
      if ((op === '+' || op === '-') && n.t.k === 'int') { const st = flat(elem(p.t)); return { c: `$.sub(${p.c},${op === '-' ? '-' : ''}(${n.c})${st > 1 ? '*' + st : ''})`, t: ptr(elem(p.t)), line }; }
      this.err(`"${op}" does not work on a pointer here`, line);
    }
    if (!isNum(a.t) || !isNum(b.t)) this.err(`"${op}" does not work on ${tname(!isNum(a.t) ? a.t : b.t)} values. Write an operator${op} function for it, or use its members one by one`, line);
    if (cmp) return { c: `(${a.c}${op === '==' ? '===' : op === '!=' ? '!==' : op}${b.c}?1:0)`, t: I, line };
    const fl = a.t.k === 'flt' || b.t.k === 'flt';
    if (fl) {
      if (op === '%') this.err('"%" only works on integers. Use fmodf(a, b) for floats', line);
      if (!'+-*/'.includes(op)) this.err(`"${op}" only works on integers`, line);
      return { c: `(${a.c}${op}${b.c})`, t: a.t.sz === 8 || b.t.sz === 8 ? T.double : T.float, line };
    }
    const u = (a.t.u && a.t.sz === 4) || (b.t.u && b.t.sz === 4), t = u ? T.uint : I, w = c => u ? `(${c}>>>0)` : `(${c}|0)`;
    if (op === '*') return { c: u ? `(Math.imul(${a.c},${b.c})>>>0)` : `Math.imul(${a.c},${b.c})`, t, line };
    if (op === '/') return { c: `$.idiv(${a.c},${b.c})`, t, line };
    if (op === '%') return { c: `$.imod(${a.c},${b.c})`, t, line };
    if (op === '>>') return { c: `(${a.c}${a.t.u ? '>>>' : '>>'}${b.c})`, t: a.t.sz === 4 ? a.t : I, line };
    return { c: w(`${a.c}${op}${b.c}`), t, line };
  }
  unary() {
    const t = this.tk;
    if (t.t === 'op') {
      if (t.v === '-' || t.v === '+') {
        this.p++; const e = this.unary(); if (e.t.k === 'struct') { const x = this.oper(t.v, [e], t.line); if (x) return x; } if (!isNum(e.t)) this.err(`"${t.v}" needs a number`, t.line);
        return t.v === '+' ? e : { c: e.t.k === 'flt' ? `(-${e.c})` : `(-${e.c}|0)`, t: e.t.k === 'flt' ? e.t : T.int, line: t.line };
      }
      if (t.v === '!') { this.p++; const e = this.unary(); return { c: `(${e.c}?0:1)`, t: T.int, line: t.line }; }
      if (t.v === '~') { this.p++; const e = this.unary(); return { c: `(~${e.c})`, t: T.int, line: t.line }; }
      if (t.v === '++' || t.v === '--') {
        this.p++; const e = this.unary(); if (!e.lv) this.err(`"${t.v}" needs a variable`, t.line);
        return isPtr(e.t) ? { c: `(${e.c}=$.sub(${e.c},${t.v === '++' ? 1 : -1}))`, t: e.t, line: t.line } : { c: `(${t.v}${e.c})`, t: e.t, line: t.line };
      }
      if (t.v === '*') { this.p++; const e = this.unary(); if (!isPtr(e.t)) this.err('"*" needs a pointer', t.line); return this.index(e, { c: '0', t: T.int, lit: 0 }, t.line); }
      if (t.v === '&') {
        this.p++; const e = this.unary(); if (e.t.k === 'fn' && !e.lv) return e; if (!e.lv) this.err('"&" needs a variable', t.line);
        return { c: e.viaRef || this.addr(e), t: ptr(e.t.k === 'arr' ? base(e.t) : e.t), line: t.line };
      }
      if (t.v === '(' && this.isType(this.peek())) {
        this.p++; const s = this.spec(), d = this.declarator(s.ty); this.need(')');
        const e = this.unary(); return { c: this.conv(e, d.ty), t: d.ty, line: t.line };
      }
    }
    if (t.t === 'id' && t.v === 'new') {
      this.p++; let ty = this.spec().ty; while (this.eat('*')) ty = ptr(ty);
      if (this.eat('[')) { const n = this.expr(); this.need(']'); if (this.eat('(')) this.need(')'); if (this.eat('{')) this.need('}'); return { c: `$.heap(${this.zero({ k: 'arr', of: ty, len: 777001 }).replace('777001', n.c)})`, t: ptr(ty), line: t.line }; }
      const a = this.eat('(') ? this.args() : null; if (!a && this.is('{')) return { c: `$.heap($.box(${this.initVal(ty)}))`, t: ptr(ty), line: t.line };
      const v = ty.k === 'struct' ? this.construct(ty, a || [], t.line) : a && a[0] ? this.conv(a[0], ty) : this.zero(ty); return { c: `$.heap(${isNum(ty) ? this.box(ty, v) : `$.box(${v})`})`, t: ptr(ty), line: t.line };
    }
    if (t.t === 'id' && t.v === 'delete') { this.p++; if (this.eat('[')) this.need(']'); const e = this.unary(); if (!isPtr(e.t)) this.err('delete needs a pointer', t.line); const b = elem(e.t); return { c: `$.del(${e.c}${b.k === 'struct' && b.dtor ? ',' + b.dtor.js : ''})`, t: T.void, line: t.line }; }
    if (t.t === 'id' && t.v === 'sizeof') {
      this.p++; let ty;
      if (this.is('(') && this.isType(this.peek())) { this.p++; ty = this.declarator(this.spec().ty).ty; this.need(')'); } else ty = this.unary().t;
      const n = sizeOf(ty); return { c: String(n), t: T.uint, lit: n, line: t.line };
    }
    return this.postfix();
  }
  index(a, i, line) {
    if (a.t.k === 'vec') { const b = a.c, simple = /^[\w.$]+$/.test(b); return { c: simple ? `${b}.a[$.i(${b},${i.c})]` : `($t=${b}).a[$.i($t,${i.c})]`, t: a.t.of, lv: 1, line, ix: { b, o: i.c } }; }
    if (!isPtr(a.t)) this.err(`You can only use [ ] on arrays and pointers, not ${tname(a.t)}`, line);
    if (i.t.k !== 'int') this.err('An array index must be an int. Cast it: (int)x', line);
    const el = elem(a.t), st = flat(el);
    const b = a.ix2 ? a.ix2.b : a.c;
    const simple = /^[\w.$]+$/.test(b);
    let off = st > 1 ? `(${i.c})*${st}` : i.c; if (a.ix2) off = `${a.ix2.o}+${off}`;
    if (el.k === 'arr') { const r = { c: `$.sub(${b},${off})`, t: el, lv: 1, line }; if (simple) r.ix2 = { b, o: off }; return r; }
    if (el.k === 'void' || el.k === 'opaque') this.err('You cannot read through a void pointer', line);
    return { c: simple ? `${b}.a[$.i(${b},${off})]` : `($t=${b}).a[$.i($t,${off})]`, t: el, lv: 1, line, ix: { b, o: off } };
  }
  postfix() {
    let e = this.primary();
    for (;;) {
      const t = this.tk; if (t.t !== 'op') return e;
      if (t.v === '[') { this.p++; const i = this.expr(); this.need(']'); e = this.index(e, i, t.line); }
      else if (t.v === '(' && (e.t.k === 'fn' || e.t.k === 'ptr' && e.t.to.k === 'fn')) { this.p++; const f = e.t.k === 'fn' ? e.t : e.t.to; e = this.fcall({ ...f, js: `$.fp(${e.c})`, name: e.name }, this.args(), t.line); }
      else if (t.v === '.' || t.v === '->') {
        this.p++; const n = this.ident(); let s = e.t, c = e.c;
        if (t.v === '->') { if (!isPtr(s)) this.err(`Use "." instead of "->": this is not a pointer`, t.line); s = elem(s); c = `$.d(${c})`; }
        else if (isPtr(s)) this.err('Use "->" instead of ".": this is a pointer', t.line);
        if (s.k === 'vec' && this.eat('(')) { e = this.vecCall({ c, t: s, lv: 1 }, n, t.line); continue; }
        if (s.k === 'struct' && s.methods[n] && this.eat('(')) { const m = s.methods[n]; this.mcalls.push({ m, line: t.line, s }); e = this.fcall(m, this.args(), t.line, c); continue; }
        if (s.k !== 'struct') this.err(`"${n}" cannot be read from a ${tname(s)}`, t.line);
        const f = s.fields.find(f => f.n === n); if (!f) this.err(`${s.name} has no member "${n}". It has: ${[...s.fields.map(f => f.n), ...Object.keys(s.methods).map(x => x + '()')].join(', ')}`, t.line);
        e = { c: `${c}.${n}`, t: f.t, lv: 1, line: t.line, own: { c, s, n }, name: n };
      } else if (t.v === '++' || t.v === '--') {
        this.p++; if (!e.lv) this.err(`"${t.v}" needs a variable`, t.line);
        if (e.konst) this.err(`"${e.name}" is const, so it cannot change`, t.line);
        e = isPtr(e.t) ? { c: `$.first(${e.c},${e.c}=$.sub(${e.c},${t.v === '++' ? 1 : -1}))`, t: e.t, line: t.line } : { c: `(${e.c}${t.v})`, t: e.t, line: t.line };
      } else return e;
    }
  }
  primary() {
    const t = this.tk; this.p++;
    if (t.t === 'num') return { c: String(t.v), t: t.ty, lit: t.ty.k === 'int' ? t.v : undefined, line: t.line };
    if (t.t === 'str') { let s = t.v; while (this.tk.t === 'str') { s += this.tk.v; this.p++; } return { c: `$.str(${JSON.stringify(s)})`, t: ptr(T.char), line: t.line }; }
    if (t.t === 'op' && t.v === '(') { const e = this.expr(); this.need(')'); return e.lv ? e : { ...e, c: `(${e.c})` }; }
    if (t.t !== 'id') this.err(`Did not expect "${t.v}" here`, t.line);
    if (t.v === 'this' && this.cls) return { c: '$.box($s)', t: ptr(this.cls), line: t.line };
    const v = this.lookup(t.v), ty = !v && this.types.get(t.v);
    if (ty && ty.k === 'struct' && this.is('{')) return { c: this.initVal(ty), t: ty, line: t.line };
    if (ty && ty.k === 'struct' && this.eat('(')) return { c: this.construct(ty, this.args(), t.line), t: ty, line: t.line };
    if (ty && isNum(ty) || !v && t.v in NAMES && isNum(NAMES[t.v])) { const n = ty || NAMES[t.v]; if (this.eat('(')) { const e = this.expr(); this.need(')'); return { c: this.conv(e, n), t: n, line: t.line }; } }
    if (this.is('(') && !(v && (v.t.k === 'fn' || v.t.k === 'ptr' && v.t.to.k === 'fn'))) return this.call(t);
    if (!v && this.funcs.has(t.v)) { const f = this.funcs.get(t.v); this.calls.push({ n: t.v, line: t.line }); return { c: 'f_' + t.v, t: { k: 'fn', ret: f.ret, params: f.params, sz: 8 }, line: t.line, name: t.v }; }
    if (v) return v.konst && v.cv !== undefined ? { c: String(v.cv), t: v.t, lit: v.t.k === 'int' ? v.cv : undefined, line: t.line, name: t.v } : { c: v.js, t: v.t, lv: 1, line: t.line, konst: v.konst, name: t.v, bx: v.bx, own: v.fld ? { c: '$s', s: v.fld, n: t.v } : undefined };
    if (t.v in this.env.consts) { const n = this.env.consts[t.v]; return { c: String(n), t: Number.isInteger(n) ? T.int : T.double, lit: Number.isInteger(n) ? n : undefined, line: t.line }; }
    if (t.v === 'NULL' || t.v === 'nullptr') return { c: '0', t: T.int, lit: 0, line: t.line };
    this.err(`"${t.v}" has not been declared${this.hint(t.v)}`, t.line);
  }
  hint(n) {
    const all = [...Object.keys(this.env.consts), ...Object.keys(this.env.fns), ...this.funcs.keys()];
    for (const s of this.scopes) all.push(...s.keys());
    let best = null, bd = Math.max(2, n.length / 4 | 0) + 1;
    for (const a of all) {
      if (Math.abs(a.length - n.length) >= bd) continue;
      const d = a.toLowerCase() === n.toLowerCase() ? 0.5 : lev(a, n, bd); if (d < bd) { bd = d; best = a; }
    }
    return best ? `. Did you mean "${best}"?` : '';
  }
  call(t) {
    const n = t.v; this.need('('); const args = [];
    if (!this.eat(')')) { do args.push(this.assign()); while (this.eat(',')); this.need(')'); }
    const line = t.line, f = this.funcs.get(n);
    if (this.cls && this.cls.methods[n]) { const m = this.cls.methods[n]; this.mcalls.push({ m, line, s: this.cls }); return this.fcall(m, args, line, '$s'); }
    if (f) { this.calls.push({ n, line }); return this.fcall({ ...f, js: 'f_' + n, name: n }, args, line); }
    if (/^std::(min|max)$/.test(n) && args.length === 2) return { c: `Math.${n.slice(5)}(${args[0].c},${args[1].c})`, t: args[0].t.k === 'flt' ? args[0].t : args[1].t, line };
    if (n === 'std::swap' && args.length === 2) { const c = args[0].t.k === 'struct' ? 'C' + args[0].t.id : 'null'; return { c: `$.swap(${this.addr(args[0])},${this.addr(args[1])},${c})`, t: T.void, line }; }
    if (/^std::\w+$/.test(n) && n.slice(5) in this.env.fns) return this.call2(n.slice(5), args, line);
    if (PACK[n]) { const a = args[PACK[n]]; if (a && isPtr(a.t)) { const b = base(elem(a.t)); if (b.k === 'struct' || isNum(b)) a.c = `$.pack(${a.c},${this.layout(b)})`; } }
    if (n === 'memset' || n === 'memcpy' || n === 'ZeroMemory') {
      if (!args[0] || !isPtr(args[0].t)) this.err(`${n} needs a pointer first`, line);
      const b = base(elem(args[0].t)), z = b.k === 'void' ? 1 : b.sz;
      const a = args.map(x => x.c);
      return { c: n === 'memcpy' ? `$.memcpy(${a[0]},${a[1]},(${a[2]})/${z},${b.k === 'struct' ? 'C' + b.id : 'null'})` : n === 'memset' ? `$.memset(${a[0]},${a[1]},(${a[2]})/${z},${b.k === 'struct' ? b.id : 'null'})` : `$.memset(${a[0]},0,(${a[1]})/${z},${b.k === 'struct' ? b.id : 'null'})`, t: T.void, line };
    }
    return this.call2(n, args, line);
  }
  /* how a struct lies in memory, for calls that hand bytes to the GPU */
  layout(t) {
    if (isNum(t)) return `{n:${t.sz},k:'${t.k === 'flt' ? 'f' : t.u ? 'u' : 'i'}${t.sz}'}`; if (t.lay) return 'Y' + t.id; t.lay = 1; let o = 0; const w = [];
    const go = (u, c) => { if (u.k === 'struct') u.fields.forEach(f => go(f.t, c + '.' + f.n)); else if (u.k === 'arr') for (let i = 0, n = flat(u), b = base(u); i < n; i++) go(b, `${c}.a[${i}]`); else { if (isNum(u)) w.push(`d.${{ f4: 'setFloat32', f8: 'setFloat64', i1: 'setInt8', u1: 'setUint8', i2: 'setInt16', u2: 'setUint16', i4: 'setInt32', u4: 'setUint32' }[(u.k === 'flt' ? 'f' : u.u ? 'u' : 'i') + u.sz]}(o+${o},${c},true)`); o += u.sz; } };
    go(t, 's'); this.head.push(`const Y${t.id}={n:${o},w:(d,o,s)=>{${w.join(';')}}};`); return 'Y' + t.id;
  }
  call2(n, args, line) {
    const fn = this.env.fns[n];
    if (!fn) {
      if (/^(CreateWindow|RegisterClass|GetDC|wgl|Peek|Translate|Dispatch|ShowWindow|SwapBuffers|ChoosePixel|SetPixel)/.test(n)) this.err(`${n}() is Win32 window code. The sandbox already opens the window, so keep only initialize, resize, render and update here`, line);
      this.err(`${n}() has not been declared. If you wrote it further down, add a prototype above this line${this.hint(n)}`, line);
    }
    const ar = this.env.arity[n];
    if (ar !== undefined && ar !== args.length) this.err(`${n}() takes ${ar} argument${ar === 1 ? '' : 's'}, but you passed ${args.length}`, line);
    for (const a of args) if (a.t.k === 'void' || a.t.k === 'struct' || a.t.k === 'vec') this.err(`${n}() cannot take a ${tname(a.t)} value`, line);
    const pa = this.env.ptrArgs[n];
    if (pa) for (const i of pa) if (args[i] && !isPtr(args[i].t) && args[i].lit !== 0) this.err(`Argument ${i + 1} of ${n}() must be a pointer or array${args[i].lv ? ' (did you forget "&"?)' : ''}`, line);
    const r = this.env.ret[n], rt = { d: T.double, f: T.float, u: T.uint, i: T.int, q: ptr(T.opaque), 'v*': ptr(T.void), 'ub*': ptr(T.uchar), 'c*': ptr(T.char) }[r] || T.void;
    return { c: `$b${/^\w+$/.test(n) ? '.' + n : `[${JSON.stringify(n)}]`}(${args.map(a => a.lit === 0 && pa && pa.includes(args.indexOf(a)) ? 'null' : a.c).join(',')})`, t: rt, line };
  }

  /* ---------- initialisers ---------- */
  initArr(t, b, out) {
    const el = t.of; let i = 0; this.need('{');
    while (!this.eat('}')) {
      if (t.len !== null && i >= t.len) this.err(`Too many values: this array holds ${t.len}`);
      const st = flat(el);
      if (el.k === 'arr') {
        if (this.is('{')) this.initArr(el, b + i * st, out);
        else { const be = base(el); for (let k = 0; k < st; k++) { out.push([b + i * st + k, this.initVal(be)]); if (k < st - 1) { if (!this.eat(',') || this.is('}')) break; } } }
      } else out.push([b + i, this.initVal(el)]);
      i++; if (!this.eat(',')) { this.need('}'); break; }
    }
    if (t.len === null) t.len = i;
  }
  initVal(t) {
    if (t.k === 'arr') { const o = []; if (this.tk.t === 'str') { const s = this.tk.v; this.p++; if (t.len === null) t.len = new TextEncoder().encode(s).length + 1; return `$.strArr(${JSON.stringify(s)},${t.len})`; } this.initArr(t, 0, o); return `$.ini(${this.zero(t)},[${o.map(x => `[${x[0]},${x[1]}]`).join(',')}])`; }
    if (t.k === 'vec' && this.is('{')) { this.need('{'); const o = []; while (!this.eat('}')) { o.push(this.initVal(t.of)); if (!this.eat(',')) { this.need('}'); break; } } return `$.vec([${o.join(',')}])`; }
    if (t.k === 'struct' && this.is('{') && Object.keys(t.ctors).length) { this.need('{'); return this.construct(t, this.args('}'), this.tk.line); }
    if (t.k === 'struct' && this.is('{')) {
      this.need('{'); const got = [];
      for (const f of t.fields) { if (this.is('}')) got.push(`${f.n}:${f.init || this.zero(f.t)}`); else { got.push(`${f.n}:${this.initVal(f.t)}`); if (!this.eat(',') && !this.is('}')) this.need('}'); } }
      if (!this.eat('}')) this.err(`Too many values for struct ${t.name}`);
      return `{${got.join(',')}}`.replace(/^/, '(') + ')';
    }
    if (this.is('{')) { this.need('{'); if (this.eat('}')) return this.zero(t); const v = this.initVal(t); this.eat(','); this.need('}'); return v; }
    return this.conv(this.assign(), t);
  }

  /* ---------- declarations & statements ---------- */
  params() {
    const ps = []; this.need('('); if (this.eat(')')) return ps;
    if (this.is('void') && this.peek().v === ')') { this.p += 2; return ps; }
    do { const s = this.spec(), d = this.declarator(s.ty); ps.push({ name: d.name, ty: d.ty.k === 'arr' ? ptr(d.ty.of) : d.ty }); } while (this.eat(','));
    this.need(')'); return ps;
  }
  decl(top) {
    if (this.tk.v === 'using') { while (!this.eat(';')) { if (this.tk.t === 'eof') this.err('Missing ";"'); this.p++; } return ''; }
    if (this.tk.v === 'template') this.err('Templates of your own are not supported in this sandbox. Write the type out here, and make it a template in Visual C++ later');
    const s = this.spec();
    if (this.eat(';')) return '';
    let out = '';
    do {
      const d = this.declarator(s.ty); if (!d.name) this.err(`Expected a name but found "${this.tk.v}"`);
      if (s.typedef) { this.types.set(d.name, d.ty); continue; }
      if (top && d.name.includes('::') && this.is('(')) {
        const [cn, mn] = d.name.split('::'), cs = this.types.get(cn), m = cs && cs.methods && cs.methods[mn]; if (!m) this.err(`${cn} has no method "${mn}". Declare it inside the struct first`, d.line);
        if (m.def) this.err(`${d.name}() is defined twice`, d.line); m.def = 1; const ps = this.params(); this.eat('const'); this.method(cs, m, ps, this.skip()); return '';
      }
      if (this.is('(') && d.ty.k === 'struct' && !top && Object.keys(d.ty.ctors).length) { this.p++; const v = this.construct(d.ty, this.args(), d.line); this.scopes[this.scopes.length - 1].set(d.name, { t: d.ty, js: 'v_' + d.name }); out += `let v_${d.name}=${v};`; continue; }
      if (this.is('(') && d.ty.k === 'vec' && !top) { this.p++; const a = this.args(); this.scopes[this.scopes.length - 1].set(d.name, { t: d.ty, js: 'v_' + d.name }); out += `let v_${d.name}=$.vres($.vec(),${a[0].c},()=>${a[1] ? this.conv(a[1], d.ty.of) : this.zero(d.ty.of)});`; continue; }
      if (this.is('(')) {
        const ps = this.params(), op = d.name.startsWith('operator'); if (op) d.name += '|' + ps.map(p => tag(p.ty)).join('|'); const old = this.funcs.get(d.name), js = op ? (old ? old.js : `o_${++this.uid}`) : 'f_' + d.name;
        const f = old || { ret: d.ty, params: ps.map(p => p.ty), line: d.line, js, key: d.name, name: d.name.split('|')[0] };
        if (old && old.params.length !== ps.length) this.err(`${d.name}() was declared with ${old.params.length} parameters but is defined with ${ps.length}`, d.line);
        if (d.name in this.env.fns) this.err(`${d.name}() already exists in the library. Pick another name`, d.line);
        this.funcs.set(d.name, f);
        if (this.is('{')) {
          if (!top) this.err('A function cannot be defined inside another function. Check for a missing "}" above', d.line);
          if (f.def) this.err(`${d.name}() is defined twice`, d.line);
          f.def = 1; this.ret = d.ty; this.scopes.push(new Map()); const pre = this.bindParams(ps, d.name);
          const b = pre + this.block(); this.scopes.pop();
          this.body.push(`function ${js}(${ps.map(p => p.js).join(',')}){${b}${d.ty.k === 'void' || d.ty.k === 'ref' ? '' : `return ${this.zero(d.ty)};`}}`);
          return '';
        }
        continue;
      }
      if (d.ty.k === 'void') this.err(`"${d.name}" cannot have type void`, d.line);
      const sc = this.scopes[this.scopes.length - 1];
      if (sc.has(d.name)) { if (!s.extern && !top) this.err(`"${d.name}" is already declared in this block`, d.line); }
      if (s.extern) { continue; }
      if (d.ty.k === 'ref') { if (!this.eat('=')) this.err(`The reference "${d.name}" needs a value: it must name something from the start`, d.line); const e = this.assign(); if (d.ty.to.k === 'auto') d.ty = { ...d.ty, to: e.t }; sc.set(d.name, { t: d.ty.to, js: `v_${d.name}.a[v_${d.name}.o]`, bx: 'v_' + d.name }); out += `let v_${d.name}=${this.conv(e, d.ty)};`; continue; }
      if (d.ty.k === 'auto' || d.ty.k === 'ptr' && d.ty.to.k === 'auto') { if (!this.is('=')) this.err(`"auto ${d.name}" needs a value, so the type can be read from it`, d.line); const p0 = this.p; this.p++; const e = this.assign(); this.p = p0; d.ty = e.t.k === 'arr' ? ptr(e.t.of) : e.t; if (d.ty.k === 'void') this.err(`This gives no value, so "${d.name}" has no type`, d.line); }
      let init = null, cv;
      if (this.eat('=')) {
        const p0 = this.p; init = this.initVal(d.ty);
        if (s.const && isNum(d.ty)) { try { const v = new Function('$', 'return ' + init)(this.env.rt); if (typeof v === 'number' && isFinite(v)) cv = v; } catch (e) { } }
      }
      else if (this.is('{')) init = this.initVal(d.ty);
      let x = d.ty; while (x.k === 'arr') { if (x.len === null) this.err(`Give "${d.name}" a size, like ${d.name}[10]`, d.line); x = x.of; }
      const g = s.static && !top, js = g ? `s${++this.uid}_${d.name}` : 'v_' + d.name;
      const bx = this.boxed.has(d.name) && cv === undefined && (isNum(d.ty) || d.ty.k === 'ptr');
      sc.set(d.name, { t: d.ty, js: bx ? js + '.a[0]' : js, bx: bx ? js : null, konst: s.const && d.ty.k !== 'ptr', cv });
      const v0 = init === null ? this.zero(d.ty) : init, code = `let ${js}=${bx ? this.box(d.ty, v0) : v0};`;
      if (g) this.body.push(code); else if (top) this.body.push(`$L=${d.line};` + code); else out += code;
    } while (this.eat(','));
    this.need(';'); return out;
  }
  block() {
    const open = this.tk.line; this.need('{'); this.scopes.push(new Map()); let s = '';
    while (!this.eat('}')) { if (this.tk.t === 'eof') this.err(`The "{" on line ${open} is never closed. Add a "}"`, open); s += this.stmt(); }
    this.scopes.pop(); return s;
  }
  stmt() {
    const t = this.tk, L = `$L=${t.line};`;
    if (t.t === 'op') { if (t.v === '{') return `{${this.block()}}`; if (t.v === ';') { this.p++; return ''; } }
    if (t.t === 'id') {
      const guard = `if(++$n>4e7)$.hang();`;
      switch (t.v) {
        case 'if': {
          this.p++; this.need('('); const c = this.expr(); this.need(')');
          let s = `${L}if(${c.c}){${this.stmt()}}`; if (this.eat('else')) s += `else{${this.stmt()}}`; return s;
        }
        case 'while': { this.p++; this.need('('); const c = this.expr(); this.need(')'); return `${L}while(${c.c}){${guard}${this.stmt()}}`; }
        case 'do': { this.p++; const b = this.stmt(); if (!this.eat('while')) this.err('"do { }" needs a "while (...);" after it'); this.need('('); const c = this.expr(); this.need(')'); this.need(';'); return `${L}do{${guard}${b}}while(${c.c});`; }
        case 'for': {
          this.p++; this.need('('); this.scopes.push(new Map()); let i = '', c = '', n = '';
          {
            let q = this.p, d = 0, rf = 0; for (; this.toks[q].t !== 'eof'; q++) { const w = this.toks[q]; if (w.t !== 'op') continue; if (w.v === '(') d++; else if (w.v === ')') { if (!d--) break; } else if (w.v === ';' || w.v === '?') break; else if (w.v === ':' && !d) { rf = 1; break; } }
            if (rf) { // for (auto& x : list)
              const s = this.spec(), d = this.declarator(s.ty); this.need(':'); const e = this.expr(); this.need(')'); if (e.t.k !== 'vec' && e.t.k !== 'arr') this.err('This loop needs a std::vector or an array after the ":"', t.line);
              const el = e.t.of, id = ++this.uid, isR = d.ty.k === 'ref', ty = isR ? (d.ty.to.k === 'auto' ? el : d.ty.to) : d.ty.k === 'auto' || d.ty.k === 'ptr' && d.ty.to.k === 'auto' ? el : d.ty, at = { c: `r${id}.a[k${id}]`, t: el, lv: 1, line: t.line }, jn = 'v_' + d.name, bx = !isR && this.boxed.has(d.name) && (isNum(ty) || ty.k === 'ptr');
              this.scopes[this.scopes.length - 1].set(d.name, isR ? { t: ty, js: `${jn}.a[${jn}.o]`, bx: jn } : { t: ty, js: bx ? jn + '.a[0]' : jn, bx: bx ? jn : null });
              const v = isR ? `new $.Ptr(r${id}.a,k${id})` : bx ? this.box(ty, this.conv(at, ty)) : this.conv(at, ty), b = this.stmt(); this.scopes.pop();
              return `${L}{const r${id}=${e.c};for(let k${id}=r${id}.o;k${id}<r${id}.a.length;k${id}++){${guard}let ${jn}=${v};${b}}}`;
            }
          }
          if (!this.eat(';')) { if (this.isType(this.tk)) i = this.decl(false); else { i = this.expr().c + ';'; this.need(';'); } }
          if (!this.is(';')) c = this.expr().c; this.need(';'); if (!this.is(')')) n = this.expr().c; this.need(')');
          const b = this.stmt(); this.scopes.pop(); return `${L}{${i}for(;${c};${n}){${guard}${b}}}`;
        }
        case 'switch': {
          this.p++; this.need('('); const c = this.expr(); this.need(')'); this.need('{'); this.scopes.push(new Map()); let s = `${L}switch(${c.c}){`;
          while (!this.eat('}')) {
            if (this.tk.t === 'eof') this.err('This switch is never closed. Add a "}"', t.line);
            if (this.eat('case')) { const v = this.ternary(); this.need(':'); s += `case ${this.constant(v)}:`; }
            else if (this.eat('default')) { this.need(':'); s += 'default:'; } else s += this.stmt();
          }
          this.scopes.pop(); return s + '}';
        }
        case 'break': case 'continue': this.p++; this.need(';'); return t.v + ';';
        case 'return': {
          this.p++; if (this.eat(';')) return `${L}return;`;
          if (this.ret.k === 'void') this.err('This function returns void, so "return" cannot have a value', t.line);
          const e = this.is('{') ? { c: this.initVal(this.ret), t: this.ret, line: t.line } : this.expr(); this.need(';'); if (this.ret.k === 'ref' && !e.lv) this.err('This function returns a reference, so it needs a variable that lives on after the function', t.line); return `${L}return ${this.conv(e, this.ret)};`;
        }
        case 'goto': this.err('goto is not supported in this sandbox');
        case 'else': this.err('"else" without an "if" before it');
      }
      if (this.isType(t) && !((this.peek().v === '(' && this.peek(2).v !== '*' || this.peek().v === '{') && !MODS.has(t.v))) return L + this.decl(false);
    }
    const e = this.expr(); this.need(';'); return L + e.c + ';';
  }
  compile() {
    while (this.tk.t !== 'eof') {
      if (this.eat(';')) continue;
      if (this.tk.v === '}') this.err('There is an extra "}" here');
      if (this.tk.v === 'namespace') this.err('namespace blocks are not supported in this sandbox');
      if (!this.isType(this.tk) && this.tk.v !== 'using' && this.tk.v !== 'template') this.err(this.tk.t === 'id' && this.peek().t === 'id' ? `"${this.tk.v}" is not a type I know${/^(HWND|HDC|HGLRC|LRESULT|WNDCLASS|MSG|HINSTANCE|WINDOWPLACEMENT)/.test(this.tk.v) ? '. Win32 window code is not needed here: the sandbox opens the window for you' : ''}` : `Code must be inside a function, but found "${this.tk.v}"`);
      this.decl(true);
    }
    for (const c of this.mcalls) if (!c.m.def) this.err(`${c.s.name}::${c.m.name}() is declared but never written`, c.line);
    for (const c of this.calls) if (!this.funcs.get(c.n).def) this.err(`${c.n.split('|')[0]}() is declared but never written`, c.line);
    const ex = [...this.funcs].filter(f => f[1].def && !f[0].includes('|')).map(f => `${f[0]}:f_${f[0]}`).join(',');
    return { js: `'use strict';let $L=0,$n=0,$t;${this.head.join('')}${this.body.join('\n')}\nreturn{fn:{${ex}},line:()=>$L,reset:()=>{$n=0}};`, funcs: this.funcs };
  }
}
function lev(a, b, max) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; let m = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); m = Math.min(m, q[j]); } if (m >= max) return 99; p = q; }
  return p[b.length];
}

/* ---------- runtime support ---------- */
const PACK = { glBufferData: 2, glBufferSubData: 3, glUniform1fv: 2, glUniform2fv: 2, glUniform3fv: 2, glUniform4fv: 2, glUniformMatrix3fv: 3, glUniformMatrix4fv: 3 };
class Ptr { constructor(a, o) { this.a = a; this.o = o; } }
const KIND = { f4: Float32Array, f8: Float64Array, i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, i4: Int32Array, u4: Uint32Array };
const enc = new TextEncoder(), dec = new TextDecoder(), strs = new Map();
const die = m => { throw new CError(m); };
const FLD = new Map();
const rt = {
  Ptr,
  arr: (k, n) => new Ptr(new KIND[k](n), 0),
  arrO: (n, f) => { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = f ? f() : null; return new Ptr(a, 0); },
  ini: (p, v) => { for (const [i, x] of v) p.a[i] = x; return p; },
  dup: (p, c) => new Ptr(c ? p.a.map(c) : p.a.slice(), p.o),
  str: s => { let p = strs.get(s); if (!p) { const b = enc.encode(s), a = new Uint8Array(b.length + 1); a.set(b); p = new Ptr(a, 0); strs.set(s, p); } return p; },
  strArr: (s, n) => { const a = new Int8Array(n); a.set(enc.encode(s).subarray(0, n)); return new Ptr(a, 0); },
  text: p => { if (!p) return '(null)'; if (typeof p === 'string') return p; let e = p.o; while (e < p.a.length && p.a[e]) e++; return dec.decode(Uint8Array.from(p.a.slice(p.o, e))); },
  vec: a => new Ptr(a || [], 0), vpop: v => { if (!v.a.length) die('pop_back() on an empty vector'); v.a.length--; }, vset: (v, w) => { v.a = w.a; return v; },
  vres: (v, n, f) => { while (v.a.length > n) v.a.pop(); while (v.a.length < n) v.a.push(f()); return v; }, vdel: (v, p) => { if (p.a !== v.a || p.o < 0 || p.o >= v.a.length) die('erase() needs a position inside this vector, like v.begin() + i'); v.a.splice(p.o, 1); },
  ctor: (s, f, ...a) => { f(s, ...a); return s; }, fp: f => f || die('This function pointer is NULL'), o: 0, at: p => { if (!p) die('This reference points to nothing'); rt.o = p.o; return p.a; },
  heapN: [0, 0], heap: p => { rt.heapN[0]++; p.a.hp = 1; return p; },
  del: (p, d) => { if (!p) return; if (p.a.dead) die('This memory was already freed. Freeing it twice breaks a real program'); if (!p.a.hp) die('This pointer does not come from new or malloc, so it cannot be freed'); if (d) for (const s of p.a) d(s); rt.heapN[1]++; p.a.dead = 1; if (Array.isArray(p.a)) p.a.length = 0; },
  swap: (a, b, c) => { const x = a.a[a.o], y = b.a[b.o]; if (c) { const t = c(x); Object.assign(x, y); Object.assign(y, t); } else { a.a[a.o] = y; b.a[b.o] = x; } },
  flds: (s, n, i) => { const k = n.join(); let C = FLD.get(k); if (!C) { C = class { constructor(s) { this.s = s; } get length() { return n.length; } }; n.forEach((f, j) => Object.defineProperty(C.prototype, j, { get() { return this.s[f]; }, set(v) { this.s[f] = v; } })); FLD.set(k, C); } return new Ptr(new C(s), i); },
  pack: (p, y) => { if (!p || typeof p === 'number') return p; const a = p.a; if (!y.w) { if (ArrayBuffer.isView(a)) return p; const r = new KIND[y.k](a.length - p.o); for (let i = 0; i < r.length; i++) r[i] = a[p.o + i]; return new Ptr(r, 0); } const n = a.length - p.o, b = new Uint8Array(n * y.n), d = new DataView(b.buffer); for (let i = 0; i < n; i++) y.w(d, i * y.n, a[p.o + i]); return new Ptr(b, 0); },
  i: (p, i) => { if (!p) die('This pointer is NULL. Did you forget malloc, or did loading fail?'); const k = p.o + i; if (!(k >= 0 && k < p.a.length)) die(p.a.dead ? 'This memory was already freed, so it must not be used (use after free)' : !p.a.length ? `Index ${i} was used, but there is nothing in this array or vector yet` : `Array index ${i} is out of bounds. Valid indices here are ${-p.o || 0} to ${p.a.length - 1 - p.o}`); return k; },
  d: p => { if (!p) die('This pointer is NULL, so "->" has nothing to read'); if (!(p.o >= 0 && p.o < p.a.length)) die(p.a.dead ? 'This memory was already freed, so it must not be used (use after free)' : 'This pointer points outside its array'); return p.a[p.o]; },
  sub: (p, n) => { if (!p) die('This pointer is NULL'); return new Ptr(p.a, p.o + n); },
  box: s => new Ptr([s], 0),
  one: (k, v) => { const a = new KIND[k](1); a[0] = v; return new Ptr(a, 0); },
  ref: (g, s) => new Ptr({ length: 1, get 0() { return g(); }, set 0(v) { s(v); } }, 0),
  pe: (a, b) => { a = a || null; b = b || null; return a === b || !!(a && b && a.a && (a.a === b.a && a.o === b.o || typeof a.a[a.o] === 'object' && a.a[a.o] !== null && !(a.a[a.o] instanceof Ptr) && a.a[a.o] === b.a[b.o])); },
  first: a => a,
  idiv: (a, b) => { if (b === 0) die('Integer division by zero'); return Math.trunc(a / b); },
  imod: (a, b) => { if (b === 0) die('Integer "%" by zero'); return a % b; },
  vp: (p, sz, mk) => { if (!p || !p.raw) return p; rt.heapN[0]++; const q = mk(Math.floor(p.raw / sz)); q.a.hp = 1; return q; },
  memset: (p, v, n, f) => { if (!p) die('memset on a NULL pointer'); for (let i = 0; i < n && p.o + i < p.a.length; i++) p.a[p.o + i] = f ? f() : v; },
  memcpy: (d, s, n, c) => { if (!d || !s) die('memcpy with a NULL pointer'); if (p_over(d, n) || p_over(s, n)) die('memcpy copies past the end of an array'); for (let i = 0; i < n; i++) d.a[d.o + i] = c ? c(s.a[s.o + i]) : s.a[s.o + i]; },
  hang: () => die('This loop ran more than 40 million times in one frame, so I stopped it. Check the loop condition'),
  fmt: (f, args) => {
    let i = 0; return rt.text(f).replace(/%([-+0 ]*)(\d+)?(?:\.(\d+))?(?:ll|l|h|z)?([a-zA-Z%])/g, (m, fl, w, pr, c) => {
      if (c === '%') return '%'; const v = args[i++]; let s;
      if (v === undefined) return m;
      if (c === 'd' || c === 'i' || c === 'u') s = String(Math.trunc(v)); else if (c === 'f') s = Number(v).toFixed(pr === undefined ? 6 : +pr);
      else if (c === 'g') s = String(+Number(v).toPrecision(6)); else if (c === 's') s = rt.text(v); else if (c === 'c') s = String.fromCharCode(v); else if (c === 'x') s = (v >>> 0).toString(16); else if (c === 'X') s = (v >>> 0).toString(16).toUpperCase(); else s = String(v);
      if (fl.includes('+') && v >= 0 && 'dif'.includes(c)) s = '+' + s;
      return w ? (fl.includes('-') ? s.padEnd(+w) : s.padStart(+w, fl.includes('0') ? '0' : ' ')) : s;
    });
  }
};
function p_over(p, n) { return p.o < 0 || p.o + n > p.a.length + 1e-6; }

G.CC = { CError, Ptr, rt, compile(src, env) { env.rt = rt; return new Compiler(src, env).compile(); } };
})(typeof window !== 'undefined' ? window : globalThis);
