/* editor.js - the code editor and the workbench (editor + screen + sliders + console) */
(function (G) {
'use strict';
const KW = new Set('class public private nullptr new delete auto this constexpr using namespace std::vector vector operator if else for while do switch case default break continue return struct typedef enum static const sizeof unsigned signed void int float double char bool short long true false NULL BOOL TRUE FALSE extern'.split(' '));
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const RE = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(^[ \t]*#[^\n]*)|(\b(?:0x[\da-fA-F]+|\d+\.?\d*(?:[eE][+-]?\d+)?)[fuUL]*|\.\d+f?)|([A-Za-z_]\w*(?:::\w+)*)/gm;
function highlight(src) {
  let out = '', i = 0;
  for (const m of src.matchAll(RE)) {
    out += esc(src.slice(i, m.index)); i = m.index + m[0].length; const t = esc(m[0]);
    if (m[1]) out += `<i class="c">${t}</i>`; else if (m[2]) out += `<i class="s">${t}</i>`; else if (m[3]) out += `<i class="p">${t.replace(/(\/\/.*)$/, '<i class="c">$1</i>')}</i>`; else if (m[4]) out += `<i class="n">${t}</i>`;
    else out += KW.has(m[5]) || /^GL(float|int|uint|ubyte|sizei|double|boolean|enum|UquadricObj|Uquadric)$/.test(m[5]) ? `<i class="k">${t}</i>` : /^(gl|glu|glut|wgl)[A-Z0-9]/.test(m[5]) || m[5].startsWith('ImGui') ? `<i class="g">${t}</i>` : /^(GL|GLU|VK)_/.test(m[5]) || m[5] === 'PI' ? `<i class="q">${t}</i>` : src[i] === '(' ? `<i class="f">${t}</i>` : t;
  }
  return out + esc(src.slice(i)) + '\n';
}

class Editor {
  constructor(host, { value = '', onchange, onrun, label = 'C code editor' } = {}) {
    this.onchange = onchange; this.onrun = onrun; this.err = 0;
    host.innerHTML = `<div class="ed"><div class="ed-gut" aria-hidden="true"></div><div class="ed-in"><pre class="ed-hl" aria-hidden="true"></pre><textarea class="ed-ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="${label}"></textarea></div><ul class="ed-ac" role="listbox" hidden></ul></div>`;
    this.root = host.firstChild; this.gut = host.querySelector('.ed-gut'); this.hl = host.querySelector('.ed-hl'); this.ta = host.querySelector('.ed-ta'); this.ac = host.querySelector('.ed-ac');
    const ta = this.ta;
    ta.addEventListener('input', () => { this.setError(0); this.paint(); this.suggest(); if (this.onchange) this.onchange(ta.value); });
    ta.addEventListener('scroll', () => this.sync()); ta.addEventListener('keydown', e => this.key(e)); ta.addEventListener('blur', () => setTimeout(() => { this.ac.hidden = true; }, 150));
    for (const ev of ['keyup', 'click']) ta.addEventListener(ev, e => { if (this.oncursor && !(e.key && /^(Control|Shift|Alt)$/.test(e.key))) this.oncursor(this.word()); if (ev === 'click') this.ac.hidden = true; });
    this.ac.addEventListener('mousedown', e => { e.preventDefault(); const li = e.target.closest('li'); if (li) this.accept(li.dataset.v); });
    this.set(value);
  }
  get value() { return this.ta.value; }
  set(v) { this.ta.value = v; this.ta.scrollTop = 0; this.ta.scrollLeft = 0; this.setError(0); this.paint(); }
  paint() {
    const v = this.ta.value; this.hl.innerHTML = highlight(v); const n = v.split('\n').length;
    if (n !== this.lines || this.err !== this.shownErr) { this.lines = n; this.shownErr = this.err; let s = ''; for (let i = 1; i <= n; i++) s += i === this.err ? `<b>${i}</b>\n` : i + '\n'; this.gut.innerHTML = s; }
    this.sync();
  }
  sync() { this.hl.style.transform = `translate(${-this.ta.scrollLeft}px,${-this.ta.scrollTop}px)`; this.gut.style.transform = `translateY(${-this.ta.scrollTop}px)`; }
  lh() { return parseFloat(getComputedStyle(this.ta).lineHeight); }
  setError(l, go) { if (this.err === l) return; this.err = l; this.paint(); const m = this.root.querySelector('.ed-err'); if (m) m.remove(); if (l) { const d = document.createElement('div'); d.className = 'ed-err'; d.style.top = (l - 1) * this.lh() + 12 + 'px'; this.hl.append(d); if (go) this.goto(l); } }
  goto(l) { this.ta.scrollTop = Math.max(0, (l - 6) * this.lh()); this.sync(); }
  word() { const v = this.ta.value, p = this.ta.selectionStart; let a = p, b = p; while (a && /[\w:]/.test(v[a - 1])) a--; while (b < v.length && /[\w:]/.test(v[b])) b++; return v.slice(a, b); }
  insert(t) { this.ta.focus(); if (!document.execCommand('insertText', false, t)) { this.ta.setRangeText(t, this.ta.selectionStart, this.ta.selectionEnd, 'end'); this.ta.dispatchEvent(new Event('input')); } }
  key(e) {
    const ta = this.ta, v = ta.value, s = ta.selectionStart, z = ta.selectionEnd;
    if (!this.ac.hidden) {
      const li = [...this.ac.children], i = li.findIndex(x => x.ariaSelected === 'true');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = (i + (e.key === 'ArrowDown' ? 1 : li.length - 1)) % li.length; li[i].ariaSelected = 'false'; li[j].ariaSelected = 'true'; li[j].scrollIntoView({ block: 'nearest' }); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); this.accept(li[i].dataset.v); return; } if (e.key === 'Escape') { this.ac.hidden = true; e.stopPropagation(); return; }
    }
    const ls = v.lastIndexOf('\n', s - 1) + 1;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (this.onrun) this.onrun(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key === '/') { e.preventDefault(); this.block(l => /^\s*\/\//.test(l) ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.trim() ? l.replace(/^(\s*)/, '$1// ') : l); return; }
    if (e.key === 'Escape') { this.escTab = true; return; } // Esc then Tab leaves the editor (keyboard users)
    if (e.key === 'Tab') { if (this.escTab) { this.escTab = false; return; } e.preventDefault(); if (s !== z && v.slice(s, z).includes('\n') || e.shiftKey) this.block(l => e.shiftKey ? l.replace(/^ {1,4}/, '') : l ? '    ' + l : l); else this.insert(' '.repeat(4 - (s - ls) % 4)); return; }
    this.escTab = false;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const ind = /^[ \t]*/.exec(v.slice(ls, s))[0], op = v[s - 1] === '{'; if (op && v[s] === '}') { this.insert('\n' + ind + '    \n' + ind); ta.selectionStart = ta.selectionEnd = s + ind.length + 5; } else this.insert('\n' + ind + (op ? '    ' : '')); return; }
    if (e.key === '}' && /^\s+$/.test(v.slice(ls, s)) && s === z) { e.preventDefault(); ta.selectionStart = Math.max(ls, s - 4); this.insert('}'); }
  }
  block(f) { const ta = this.ta, v = ta.value, a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1; let b = v.indexOf('\n', Math.max(ta.selectionEnd - (ta.selectionEnd > ta.selectionStart ? 1 : 0), a)); if (b < 0) b = v.length; const t = v.slice(a, b).split('\n').map(f).join('\n'); ta.selectionStart = a; ta.selectionEnd = b; this.insert(t); ta.selectionStart = a; ta.selectionEnd = a + t.length; }
  suggest() {
    const v = this.ta.value, p = this.ta.selectionStart; const m = /([A-Za-z_][\w:]*)$/.exec(v.slice(Math.max(0, p - 40), p)); this.ac.hidden = true; if (!m || m[1].length < 3 || /\w/.test(v[p] || '')) return;
    const q = m[1].toLowerCase(), pool = Editor.words || []; const own = new Set(v.match(/\b[A-Za-z_]\w{3,}\b/g) || []);
    const hit = [...new Set([...pool, ...own])].filter(w => w !== m[1] && w.toLowerCase().startsWith(q)).sort((a, b) => a.length - b.length).slice(0, 8); if (!hit.length) return;
    this.ac.innerHTML = hit.map((w, i) => `<li role="option" aria-selected="${!i}" data-v="${w}"><b>${w}</b>${G.GL_DOCS[w] ? `<span>${esc(G.GL_DOCS[w].sig.slice(w.length))}</span>` : ''}</li>`).join('');
    const before = v.slice(0, p), row = before.split('\n').length - 1, col = p - before.lastIndexOf('\n') - 1 - m[1].length, lh = this.lh(), cw = this.cw || (this.cw = (() => { const c = document.createElement('canvas').getContext('2d'); const st = getComputedStyle(this.ta); c.font = st.fontSize + ' ' + st.fontFamily; return c.measureText('0').width; })());
    this.ac.hidden = false; const top = (row + 1) * lh + 14 - this.ta.scrollTop; this.ac.style.top = (top + this.ac.offsetHeight > this.root.clientHeight ? top - lh - this.ac.offsetHeight - 4 : top) + 'px'; this.ac.style.left = Math.min(this.gut.offsetWidth + 12 + col * cw - this.ta.scrollLeft, Math.max(0, this.root.clientWidth - this.ac.offsetWidth - 8)) + 'px';
  }
  accept(w) { const p = this.ta.selectionStart, m = /([A-Za-z_][\w:]*)$/.exec(this.ta.value.slice(0, p)); this.ac.hidden = true; if (m) this.ta.selectionStart = p - m[1].length; this.insert(w); }
}

const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };

/* key: where edits are saved. original: the code "Reset" goes back to. */
class Workbench {
  constructor(host, { key, original, title, tall }) {
    this.key = key; this.original = original; this.host = host;
    host.innerHTML = `<section class="wb${tall ? ' wb-tall' : ''}" aria-label="${esc(title || 'Program')}">
      <header class="wb-bar"><button class="btn run" type="button" title="Ctrl + Enter">Run</button><button class="btn" data-a="pause" type="button">Pause</button><button class="btn" data-a="reset" type="button" title="Go back to the original program">Reset code</button>
        <span class="wb-title">${esc(title || '')}</span><span class="wb-stat" aria-live="off"></span>
        <button class="btn" data-a="full" type="button">Expand</button><button class="btn" data-a="copy" type="button">Copy</button><button class="btn" data-a="save" type="button" title="Save as scene.cpp for the Visual C++ template">Download .cpp</button></header>
      <div class="wb-main"><div class="wb-code"></div><div class="wb-side"><div class="wb-screen"><canvas aria-label="Program output"></canvas><button class="wb-play" type="button">Run the program</button></div><div class="wb-ctl"></div><div class="wb-out" role="log" aria-label="Console"></div></div></div>
      <footer class="wb-help">Put the cursor on a <code>gl</code> function to see what it does.</footer></section>`;
    this.root = host.firstChild; const $ = s => this.root.querySelector(s); this.canvas = $('canvas'); this.panel = $('.wb-ctl'); this.out = $('.wb-out'); this.stat = $('.wb-stat'); this.help = $('.wb-help'); this.playBtn = $('.wb-play');
    const saved = store.get(key); this.ed = new Editor($('.wb-code'), { value: saved === null ? original : saved, label: 'C code: ' + (title || ''), onrun: () => this.run(), onchange: v => { if (v === this.original) store.del(this.key); else store.set(this.key, v); this.mark(); } });
    this.ed.oncursor = w => { const d = G.GL_DOCS[w]; if (d) this.help.innerHTML = `<code>${esc(d.sig)}</code> ${esc(d.text)} <a href="#/lesson/${d.lesson}">Lesson</a>`; else if (/^(GL|GLU)_\w+$/.test(w) && w in G.FFP.C) this.help.innerHTML = `<code>${w}</code> is the constant 0x${G.FFP.C[w].toString(16).toUpperCase()}`; };
    $('.run').onclick = this.playBtn.onclick = () => this.run();
    this.root.addEventListener('click', e => { const a = e.target.dataset && e.target.dataset.a; if (a) this[a](e.target); });
    this.esc = e => { if (e.key === 'Escape' && this.root.classList.contains('wb-full')) this.full(); }; document.addEventListener('keydown', this.esc); this.mark(); this.skip();
  }
  /* open below the includes and helpers that every program shares */
  skip() { const v = this.ed.value, P = G.DSParts; let p = 0; for (const k of ['head', 'con', 'gl', 'lit', 'mat', 'vec', 'prog', 'view', 'box', 'cube', 'paint', 'light']) { const t = P[k]; let q = p; while (v[q] === '\n') q++; if (v.startsWith(t.replace(/^\n+/, ''), q)) p = q + t.replace(/^\n+/, '').length; } while (v[p] === '\n') p++; const l = v.slice(0, p).split('\n').length; this.ed.ta.scrollTop = l < 2 ? 0 : (l - 1) * this.ed.lh(); this.ed.sync(); }
  mark() { this.root.querySelector('[data-a=reset]').disabled = this.ed.value === this.original; }
  load(key, original, title) { this.key = key; this.original = original; const s = store.get(key); this.ed.set(s === null ? original : s); this.root.querySelector('.wb-title').textContent = title; this.mark(); this.skip(); this.run(); }
  log(k, m) { const d = document.createElement('div'); d.className = 'ln ln-' + k; d.textContent = m; this.out.append(d); this.out.scrollTop = 1e9; return d; }
  run() {
    this.out.textContent = ''; this.ed.setError(0); this.playBtn.hidden = true; this.root.querySelector('[data-a=pause]').textContent = 'Pause';
    if (!this.sb) { try { this.sb = new G.Sandbox(this.canvas, { panel: this.panel, log: (k, m) => this.log(k, m), error: e => this.error(e), stat: s => { this.stat.textContent = !s ? '' : `${Math.round(s.fps)} fps, ${s.ffp.stats.v.toLocaleString('en')} vertices, ${s.ffp.stats.d} draw calls`; } }); } catch (e) { this.error({ message: e.message, line: 0 }); return false; } }
    const con = /\bmain\s*\(/.test(this.ed.value) && !/\bvoid\s+(render|display)\s*\(/.test(this.ed.value); this.root.classList.toggle('wb-con', con);
    this.stat.textContent = ''; return this.sb.run(this.ed.value);
  }
  error({ message, line }) { if (line) this.ed.setError(line, true); const d = this.log('err', (line ? `Line ${line}: ` : '') + message); if (line) { d.tabIndex = 0; d.title = 'Go to this line'; d.onclick = () => this.ed.goto(line); } this.stat.textContent = 'stopped'; }
  pause(b) { if (!this.sb || !this.sb.running) return; this.sb.paused = !this.sb.paused; b.textContent = this.sb.paused ? 'Continue' : 'Pause'; }
  reset() { store.del(this.key); this.ed.set(this.original); this.mark(); this.run(); }
  copy(b) { const done = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1200); }; const old = () => { this.ed.ta.select(); document.execCommand('copy'); done(); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(this.ed.value).then(done, old); else old(); }
  save() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + this.ed.value.replace(/\n/g, '\r\n')], { type: 'text/plain' })); a.download = 'scene.cpp'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  full() { const on = this.root.classList.toggle('wb-full'); document.body.classList.toggle('noscroll', on); this.root.querySelector('[data-a=full]').textContent = on ? 'Close' : 'Expand'; this.ed.cw = 0; }
  destroy() { if (this.sb) this.sb.destroy(); document.removeEventListener('keydown', this.esc); document.body.classList.remove('noscroll'); }
}
G.DSEditor = Editor; G.Workbench = Workbench; G.DSStore = store; G.DSHighlight = highlight;
})(window);
