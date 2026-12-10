/* tex.js - turns a small subset of LaTeX into MathML, which browsers draw natively.
   No fonts or libraries to download, so the site works offline. */
(function (G) {
'use strict';
const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω', Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω', Phi: 'Φ', ell: 'ℓ', infty: '∞', partial: '∂' };
const OPS = { sim: '~', cdot: '·', times: '×', le: '≤', ge: '≥', ne: '≠', approx: '≈', to: '→', Rightarrow: '⇒', rightarrow: '→', pm: '±', in: '∈', otimes: '⊗', odot: '⊙', circ: '°', dots: '…', lVert: '‖', rVert: '‖', lfloor: '⌊', rfloor: '⌋', leftarrow: '←', perp: '⊥', parallel: '∥', langle: '⟨', rangle: '⟩', mid: '|', div: '÷', bmod: 'mod', lceil: '⌈', rceil: '⌉', oplus: '⊕', lt: '<', gt: '>' };
const FN = new Set(['sin', 'ln', 'cos', 'tan', 'max', 'min', 'exp', 'log', 'arccos', 'arctan', 'floor', 'clamp', 'lerp', 'fade', 'mix']);
const BIG = { sum: '∑', prod: '∏', int: '∫' };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function lex(s) {
  const t = []; const re = /\\([a-zA-Z]+|.)|([0-9]+(?:\{,\}[0-9]+)*(?:\.[0-9]+)?)|([{}^_&])|(\s+)|([\s\S])/g; let m;
  while ((m = re.exec(s))) { if (m[4]) continue; t.push(m[1] !== undefined ? { c: m[1] } : m[2] ? { n: m[2].replace(/[{}]/g, '') } : m[3] ? { s: m[3] } : { x: m[5] }); }
  return t;
}
function parse(src) {
  const t = lex(src); let p = 0;
  const raw = () => { // text inside { } without maths rules
    let i = 0, start; // find the raw text again in the source by counting
    const a = []; p++; let d = 1; while (p < t.length) { const k = t[p++]; if (k.s === '{') d++; if (k.s === '}' && !--d) break; a.push(k.c ? '\\' + k.c : k.n || k.s || k.x); } return a; };
  const arg = () => { if (t[p] && t[p].s === '{') { p++; const r = row('}'); p++; return r; } return atom(); };
  function row(stop) { const out = []; while (p < t.length) { const k = t[p]; if (stop === '}' && k.s === '}') break; if (stop === 'right' && k.c === 'right') break; if (stop === 'cell' && (k.s === '&' || k.c === '\\' || k.c === 'end')) break; out.push(scripted()); } return out.length === 1 ? out[0] : `<mrow>${out.join('')}</mrow>`; }
  function scripted() {
    const big = t[p] && t[p].c && BIG[t[p].c]; let b = atom(), sub, sup;
    while (t[p] && (t[p].s === '_' || t[p].s === '^')) { const k = t[p++].s; const a = arg(); if (k === '_') sub = a; else sup = a; }
    if (!sub && !sup) return b; const [u, s, e] = big && big !== '∫' ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup'];
    return sub && sup ? `<${e}>${b}${sub}${sup}</${e}>` : sub ? `<${u}>${b}${sub}</${u}>` : `<${s}>${b}${sup}</${s}>`;
  }
  function atom() {
    const k = t[p++]; if (!k) return '<mrow></mrow>';
    if (k.n) return `<mn>${k.n}</mn>`;
    if (k.s === '{') { const r = row('}'); p++; return r; }
    if (k.s) return `<mo>${esc(k.s)}</mo>`;
    if (k.x) { if (/[a-zA-Z]/.test(k.x)) return `<mi>${k.x}</mi>`; if (k.x === '-') { const b = t[p - 2]; if (!b || (b.x && /[(\[,=]/.test(b.x)) || b.s === '{' || b.s === '&' || b.c === '\\') return '<mo form="prefix" lspace="0" rspace="0">−</mo>'; } if (k.x === '|') return '<mo stretchy="false" lspace="0.05em" rspace="0.05em">|</mo>'; const c = k.x === '-' ? '−' : k.x === '*' ? '∗' : k.x; return /[()\[\]|]/.test(c) ? `<mo stretchy="false">${c}</mo>` : c === "'" ? '<mo>′</mo>' : `<mo>${esc(c)}</mo>`; }
    const c = k.c;
    if (GREEK[c]) return `<mi>${GREEK[c]}</mi>`; if (BIG[c]) return `<mo>${BIG[c]}</mo>`;
    if (OPS[c]) return 'lVert rVert lfloor rfloor lceil rceil langle rangle'.includes(c) ? `<mo stretchy="false">${OPS[c]}</mo>` : c === 'infty' ? '<mi>∞</mi>' : `<mo>${esc(OPS[c])}</mo>`;
    if (FN.has(c)) { const b = t[p - 2], g = b && (b.n || b.s === '}' || (b.x && /[a-zA-Z0-9)\]]/.test(b.x)) || GREEK[b.c]), a = t[p] && !(t[p].x && /[(\[]/.test(t[p].x)) && !t[p].s; return `<mrow>${g ? '<mspace width="0.17em"></mspace>' : ''}<mi mathvariant="normal">${c}</mi>${a ? '<mspace width="0.17em"></mspace>' : ''}</mrow>`; }
    if (c === 'frac') { const a = arg(), b = arg(); return `<mfrac>${a}${b}</mfrac>`; }
    if (c === 'sqrt') return `<msqrt>${arg()}</msqrt>`;
    if (c === 'vec') return `<mover accent="true">${arg()}<mo stretchy="false">→</mo></mover>`;
    if (c === 'hat') return `<mover accent="true">${arg()}<mo stretchy="false">^</mo></mover>`;
    if (c === 'dot') return `<mover accent="true">${arg()}<mo>˙</mo></mover>`;
    if (c === 'mathbf') { const r = raw().join(''); return `<mi class="bf">${esc(r)}</mi>`; }
    if (c === 'text' || c === 'mathrm') { const q = src; void q; return `<mtext>${esc(raw().join('').replace(/~/g, ' '))}</mtext>`; }
    if (c === 'left') { const o = delim(); const r = row('right'); p++; const e = delim(); return `<mrow>${o}${r}${e}</mrow>`; }
    if (c === 'begin') { const env = raw().join(''); return table(env); }
    if (c === ',' || c === ';' || c === ':') return '<mspace width="0.25em"></mspace>'; if (c === 'qquad') return '<mspace width="2.4em"></mspace>'; if (c === 'quad') return '<mspace width="1.2em"></mspace>'; if (c === '!') return '';
    if (c === '&') return '<mo>&amp;</mo>'; if (c === '{' || c === '}') return `<mo>${c}</mo>`; if (c === '%') return '<mo>%</mo>'; if (c === '_') return '<mo>_</mo>';
    throw new Error('tex: unknown \\' + c + ' in ' + src);
  }
  function delim() { const k = t[p++]; const v = k.c === '{' ? '{' : k.c === '}' ? '}' : OPS[k.c] || k.x || k.s || ''; return v === '.' ? '' : `<mo stretchy="true">${v}</mo>`; }
  function table(env) {
    const rows = [[]];
    for (;;) {
      rows[rows.length - 1].push(row('cell')); const k = t[p++]; if (!k) break;
      if (k.c === 'end') { raw(); break; } if (k.c === '\\') rows.push([]);
    }
    if (rows.length > 1 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '<mrow></mrow>') rows.pop();
    const al = env === 'aligned' ? ' class="aligned"' : env === 'cases' ? ' class="cases"' : '';
    const tb = `<mtable${al}>${rows.map(r => `<mtr>${r.map(c => `<mtd>${c}</mtd>`).join('')}</mtr>`).join('')}</mtable>`;
    const d = { bmatrix: ['[', ']'], vmatrix: ['|', '|'], pmatrix: ['(', ')'], cases: ['{', ''] }[env] || ['', ''];
    return `<mrow>${d[0] ? `<mo stretchy="true">${d[0]}</mo>` : ''}${tb}${d[1] ? `<mo stretchy="true">${d[1]}</mo>` : ''}</mrow>`;
  }
  const out = []; while (p < t.length) out.push(scripted()); return out.join('');
}
/* lexing drops spaces, so \text{a b} must protect them first */
const prep = s => s.replace(/\\(text|mathrm)\{([^}]*)\}/g, (m, c, x) => `\\${c}{${x.replace(/ /g, '~')}}`);
function tex(s, block) { return `<math${block ? ' display="block"' : ''}><mrow>${parse(prep(s))}</mrow></math>`; }
/* $$...$$ becomes a display equation, $...$ an inline one */
function render(html) {
  return html.replace(/\$\$([\s\S]+?)\$\$/g, (m, x) => `<div class="eq">${tex(x, true)}</div>`).replace(/\$([^$\n]+?)\$/g, (m, x) => tex(x));
}
G.Tex = { tex, render };
})(typeof window !== 'undefined' ? window : globalThis);
