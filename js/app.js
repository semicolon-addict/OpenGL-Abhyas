/* app.js - pages, navigation, search, notes and progress */
(function (G) {
'use strict';
const SITE = 'Engine Study', PARTS = G.DSPartsList, TRACKS = G.DSTracks, SC = G.DSScenes, S = G.DSSamples, store = G.DSStore, main = document.getElementById('main'), $ = id => document.getElementById(id);
const order = Object.fromEntries(PARTS.map((p, i) => [p.id, i])), L = G.DSLessons.slice().sort((a, b) => order[a.part] - order[b.part]); // stable: inside a part the file order stays
const byId = Object.fromEntries(L.map(l => [l.id, l])), inPart = id => L.filter(l => l.part === id), inTrack = t => L.filter(l => t.parts.includes(l.part));
L.forEach((l, i) => { l.n = i + 1; });
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), mm = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const plain = h => h.replace(/<[^>]+>/g, ' '), name = l => l.short || l.title, frame = n => `assets/frames/f${String(n).padStart(3, '0')}.jpg`, link = i => `<a href="#/lesson/${i}">${name(byId[i])}</a>`;
/* reading at 150 words a minute, plus eight minutes for the program and the questions */
L.forEach(l => { l.min = Math.round(plain(l.idea + l.maths + l.code + l.tryit + (l.engine || '')).split(/\s+/).length / 150) + 8; });
const ls = (k, d) => { try { return JSON.parse(store.get(k)) || d; } catch (e) { return d; } };
let done, live = [], scene = 5;
const readDone = () => { const d = ls('ds-done', []); done = new Set((Array.isArray(d) ? d : []).filter(x => byId[x])); }; readDone();
const chips = ids => `<ul class="chips">${ids.map(i => `<li><a class="${done.has(i) ? 'done' : ''}" href="#/lesson/${i}">${name(byId[i])}</a></li>`).join('')}</ul>`;
const next = list => list.find(l => !done.has(l.id));

/* ---------- sidebar and search ---------- */
let idx = null;
const index = () => idx || (idx = L.map(l => ({ l, a: (l.title + ' ' + name(l)).toLowerCase(), b: (l.algos + ' ' + l.use).toLowerCase(), c: plain(l.lede + l.idea + l.code + (l.engine || '') + l.bugs.flat().join(' ')).toLowerCase() })));
function found(q) { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return index().map(x => ({ l: x.l, s: w.reduce((s, k) => { const p = x.a.includes(k) ? 9 : x.b.includes(k) ? 4 : x.c.includes(k) ? 1 : -99; return s + p; }, 0) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 14).map(x => x.l); }
const row = l => `<li class="${done.has(l.id) ? 'done' : ''}"><a href="#/lesson/${l.id}"><span class="stud"></span><span>${name(l)}</span></a></li>`;
function sidebar() {
  const q = $('q').value.trim(), h = location.hash || '#/', here = byId[h.split('/')[2]], cur = here && h.startsWith('#/lesson') ? here.part : null;
  if (q) { const f = found(q); $('nav').innerHTML = f.length ? `<h2>${f.length} found</h2><ol>${f.map(row).join('')}</ol>` : `<p class="none">No lesson has "${esc(q)}".</p>`; }
  else $('nav').innerHTML = `<div class="toplinks"><a href="#/">Home</a><a href="#/engine">The engine</a><a href="#/ide">IDE</a><a href="#/reference">Function reference</a><a href="#/project">Project: Grace &amp; Thembu</a></div>` +
    TRACKS.map(t => `<h2 class="trk">${t.name}</h2>` + t.parts.map(p => { const a = inPart(p), d = a.filter(l => done.has(l.id)).length; return `<details class="part"${p === cur || store.get('ds-open-' + p) ? ' open' : ''} data-p="${p}"><summary>${PARTS[order[p]].name}<span>${d}/${a.length}</span></summary><ol>${a.map(row).join('')}</ol></details>`; }).join('')).join('');
  document.querySelectorAll('#nav a').forEach(a => { if (a.getAttribute('href') === h) a.setAttribute('aria-current', 'page'); });
  document.querySelectorAll('#nav .part').forEach(d => { d.querySelector('summary').onclick = () => { if (d.open) store.del('ds-open-' + d.dataset.p); else store.set('ds-open-' + d.dataset.p, '1'); }; });
  $('count').textContent = done.size ? `${done.size} of ${L.length} lessons finished` : `${L.length} lessons, from arrays to an engine`;
}

/* ---------- home ---------- */
function home() {
  document.title = SITE; const last = byId[store.get('ds-last')], go = last && !done.has(last.id) ? last : next(last ? L.slice(last.n) : L) || next(L);
  const track = t => { const a = inTrack(t), d = a.filter(l => done.has(l.id)).length, n = next(a); return `<section class="track" id="t-${t.id}"><header><h2>${t.name}</h2><p>${t.text}</p><p class="meter">${d} of ${a.length} finished, about ${Math.round(a.filter(l => !done.has(l.id)).reduce((s, l) => s + l.min, 0) / 60)} hours left${n ? `. Next: ${link(n.id)}` : ''}</p></header>
    <div class="wall">${t.parts.map(p => `<h3>${PARTS[order[p]].name}</h3><ul>${inPart(p).map(l => `<li class="${done.has(l.id) ? 'done' : ''}"><a href="#/lesson/${l.id}" title="${esc(l.algos)}"><b>${name(l)}</b><span>${l.min} min</span></a></li>`).join('')}</ul>`).join('')}</div></section>`; };
  main.innerHTML = `<div class="wrap"><div class="hero"><div><h1 class="title">Learn the parts. Build the engine.</h1>
    <p class="lede">${L.length} lessons on data structures, graphics and game engines. Each one has the maths, a moving diagram and a C++ program that runs on the page. Together they explain a small engine with a Unity-like editor, and its source code is yours.</p>
    <p class="acts">${go ? `<a class="btn main" href="#/lesson/${go.id}">${done.size || last ? 'Continue' : 'Start'}: ${name(go)} <small>${go.min} min</small></a>` : ''}<a class="btn" href="#/engine">See the engine</a></p></div>
    <a class="heropic" href="#/engine"><img src="assets/engine/editor.jpg" alt="The engine's editor with Hierarchy, Scene, Inspector, Project and Profiler" width="1600" height="876"></a></div>
    ${TRACKS.map(track).join('')}
    <section class="sect"><h2>Learn by goal</h2><div class="goals">${G.DSGoals.map(g => `<div><h3>${g[0]}</h3><p>${g[1]}</p>${chips(g[2])}</div>`).join('')}</div></section>
    <section class="sect" id="move"><h2>Use it on two computers</h2><p>Finished lessons, notes and your programs are stored in this browser only. Save them to a file here and load the file on the other computer. Loading adds to what is there. If both have the same note or program, the one from the file wins.</p>
    <p class="acts"><button class="btn" id="exp" type="button">Save my progress</button><button class="btn" id="imp" type="button">Load progress</button><input id="file" type="file" accept=".json,application/json" hidden><span id="msg" role="status"></span></p></section></div>`;
  $('exp').onclick = () => { const d = {}; for (const k of keys()) d[k] = store.get(k); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'engine-study', data: d }, null, 1)], { type: 'application/json' })); a.download = 'engine-study-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); $('msg').textContent = 'Saved in your Downloads folder.'; };
  $('imp').onclick = () => $('file').click();
  $('file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.app !== 'engine-study' || typeof j.data !== 'object') throw 0; merge(j.data); home(); sidebar(); $('msg').textContent = `Loaded. ${done.size} lessons are finished.`; } catch (x) { $('msg').textContent = 'This is not a progress file from this site. Nothing was changed.'; } };
}
const KEEP = /^ds-(done|mine|last|note-.+|code-.+|my-.+)$/;
function keys() { const r = []; try { for (let i = 0; i < localStorage.length; i++) if (KEEP.test(localStorage.key(i))) r.push(localStorage.key(i)); } catch (e) { } return r; }
function merge(d) { for (const k in d) { if (!KEEP.test(k) || typeof d[k] !== 'string') continue; if (k === 'ds-done' || k === 'ds-mine') { const a = JSON.parse(d[k]); if (Array.isArray(a)) store.set(k, JSON.stringify([...new Set([...ls(k, []), ...a.filter(x => typeof x === 'string')])])); } else store.set(k, d[k]); } readDone(); }

/* ---------- animated computation flow ---------- */
class Flow {
  constructor(host, id) {
    const f = this.f = G.DSFlows[id]; this.t = 0; this.play = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    host.innerHTML = `<div class="flow"><canvas width="1120" height="560" role="img" aria-label="${esc(f.alt)}"></canvas><div class="flow-bar"><button class="btn" type="button">${this.play ? 'Pause' : 'Play'}</button><input type="range" min="0" max="1000" value="0" aria-label="Position in the animation">${G.DSPortable ? '' : `<a href="assets/gifs/${id}.gif" download>GIF</a>`}</div><ol>${f.steps.map(s => `<li><button type="button">${s[1]}</button></li>`).join('')}</ol></div>`;
    this.c = host.querySelector('canvas').getContext('2d'); this.c.scale(2, 2) /* drawn at 560 x 280 units */; this.r = host.querySelector('input'); this.li = host.querySelectorAll('li'); const b = host.querySelector('.btn');
    b.onclick = () => { this.play = !this.play; b.textContent = this.play ? 'Pause' : 'Play'; }; this.r.oninput = () => { this.play = false; b.textContent = 'Play'; this.t = this.r.value / 1000 * f.dur; this.draw(); };
    this.li.forEach((l, i) => { l.firstChild.onclick = () => { this.play = false; b.textContent = 'Play'; const nx = f.steps[i + 1] ? f.steps[i + 1][0] : f.dur; this.t = f.steps[i][0] + (nx - f.steps[i][0]) * .75; this.draw(); }; });
    this.vis = true; this.io = new IntersectionObserver(e => { this.vis = e[e.length - 1].isIntersecting; }); this.io.observe(host); this.draw(); this.last = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
  }
  tick(n) { this.raf = requestAnimationFrame(this.tick); const d = Math.min((n - this.last) / 1000, .1); this.last = n; if (this.play && this.vis) { this.t = (this.t + d) % this.f.dur; this.draw(); } }
  draw() { G.DSDrawFlow(this.c, this.f, this.t); this.r.value = this.t / this.f.dur * 1000; let k = 0; this.f.steps.forEach((s, i) => { if (this.t >= s[0]) k = i; }); this.li.forEach((l, i) => l.classList.toggle('on', i === k)); }
  destroy() { cancelAnimationFrame(this.raf); this.io.disconnect(); }
}

/* ---------- lesson ---------- */
function body(h) { return G.Tex.render(h.replace(/<c>([\s\S]*?)<\/c>/g, (m, c) => `<pre class="snip">${G.DSHighlight(c.replace(/^\n|\s+$/g, '')).replace(/\$/g, '&#36;')}</pre>`)); }
const FFP = new Set(['base', 'world', 'air', 'move', 'cinema']);
function lesson(id) {
  const l = byId[id]; if (!l) return home(); store.set('ds-last', id);
  const order_ = l.quiz.map((q, k) => { const n = q[1].length, o = q[1].map((_, j) => (j + l.n * 2 + k) % n); return (l.n + k) % 2 ? o.reverse() : o; }); // so the right answer is not always in the same place
  document.title = `${l.title} | ${SITE}`; const i = l.n - 1, pv = L[i - 1], nx = L[i + 1], own = inPart(l.part), sec = [['s-idea', 'Idea'], ['s-maths', 'Maths'], ['s-flow', 'Diagram'], ['s-code', 'Code'], ['s-try', 'Try it'], ['s-bugs', 'Bugs'], ['s-engine', 'Engine'], ['s-quiz', 'Check']];
  main.innerHTML = `<article class="wrap"><p class="where">${PARTS[order[l.part]].name}, lesson ${own.indexOf(l) + 1} of ${own.length}. About ${l.min} minutes.</p><h1 class="title">${l.title}</h1><p class="lede">${l.lede}</p>
    <p class="jump">${sec.map(s => `<button type="button" data-s="${s[0]}">${s[1]}</button>`).join('')}</p>
    ${l.shots.length ? `<div class="shots">${l.shots.map(s => `<figure><img src="${frame(s[0])}" alt="${esc(s[2] || s[1])}" width="960" height="540" loading="lazy"><figcaption>${s[1]}</figcaption></figure>`).join('')}</div>` : ''}
    <div class="text"><h2 id="s-idea">The idea</h2>${body(l.idea)}<h2 id="s-maths">The maths</h2>${body(l.maths)}</div>
    <div class="text"><h2 id="s-flow">How it is computed</h2></div><div id="flow"></div>
    <div class="text"><h2 id="s-code">${FFP.has(l.part) ? 'In fixed-function code' : 'In code'}</h2>${body(l.code)}</div>
    <div class="text"><h2 id="s-try">Try it</h2>${body(l.tryit)}</div><div id="bench"></div>
    <div class="text"><h2 id="s-bugs">When it goes wrong</h2></div><ul class="bugs">${l.bugs.map(b => `<li><b>${b[0]}</b>${body(b[1])}</li>`).join('')}</ul>
    <div class="text"><h2 id="s-engine">In the engine</h2>${body(l.engine || G.DSModern[id])}</div>
    ${l.demo ? `<details class="mine"><summary>In the project Grace &amp; Thembu</summary><div class="text">${body(l.demo)}</div></details>` : ''}
    <section class="quiz"><div class="text"><h2 id="s-quiz">Check yourself</h2></div>${l.quiz.map((q, k) => `<fieldset data-k="${k}"><legend>${body(q[0])}</legend>${order_[k].map(j => `<label><input type="radio" name="q${k}" value="${j}"><span>${body(q[1][j])}</span></label>`).join('')}<p class="ans" role="status" hidden></p></fieldset>`).join('')}</section>
    <div class="text"><h3>Practice</h3></div>${l.practice.map(p => `<details><summary>${body(p[0])}</summary><div>${body(p[1])}</div></details>`).join('')}
    <div class="text"><h3><label for="note">My notes</label></h3></div><textarea id="note" rows="3" placeholder="Saved in this browser while you type"></textarea>
    <div class="next"><button class="btn ${done.has(id) ? '' : 'main'}" id="fin" type="button">${done.has(id) ? 'Mark as not finished' : 'Mark as finished'}</button>${pv ? `<a class="btn" href="#/lesson/${pv.id}">Back: ${name(pv)}</a>` : ''}${nx ? `<a class="btn" href="#/lesson/${nx.id}">Next: ${name(nx)}</a>` : `<a class="btn" href="#/engine">Next: the engine</a>`}</div></article>`;
  main.querySelector('.jump').onclick = e => { const s = e.target.dataset.s; if (s) $(s).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  live.push(new Flow($('flow'), id));
  const wb = new G.Workbench($('bench'), { key: 'ds-code-' + l.sample, original: S[l.sample].code, title: S[l.sample].title }); live.push(wb);
  // start the program when it scrolls into view, so a long page stays light
  const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); if (!wb.sb) wb.run(); } }, { rootMargin: '200px' }); io.observe(wb.root); live.push({ destroy: () => io.disconnect() });
  const note = $('note'), fit = () => { note.style.height = 'auto'; note.style.height = Math.min(500, note.scrollHeight + 2) + 'px'; }; note.value = store.get('ds-note-' + id) || ''; fit(); note.oninput = () => { if (note.value) store.set('ds-note-' + id, note.value); else store.del('ds-note-' + id); fit(); };
  main.querySelector('.quiz').onchange = e => { const f = e.target.closest('fieldset'), q = l.quiz[f.dataset.k], a = f.querySelector('.ans'), ok = +e.target.value === q[2]; a.hidden = false; a.className = 'ans ' + (ok ? 'ok' : 'no'); a.innerHTML = (ok ? 'Right. ' : `Not quite. The answer is: ${body(q[1][q[2]]).replace(/\.$/, '')}. `) + body(q[3]); };
  $('fin').onclick = e => { if (done.has(id)) done.delete(id); else done.add(id); store.set('ds-done', JSON.stringify([...done])); sidebar(); const d = done.has(id); e.target.textContent = d ? 'Mark as not finished' : 'Mark as finished'; e.target.classList.toggle('main', !d); };
}

/* ---------- the engine ---------- */
function engine() {
  document.title = `The engine | ${SITE}`; const at = G.DSPortable ? 'On your own computer, in' : 'In';
  const frameSteps = [['Input', 'scripts'], ['Scripts', 'scripts'], ['Physics', 'collision'], ['World matrices', 'scenegraph'], ['Culling', 'culling'], ['Shadow map', 'shadowmap'], ['Scene picture', 'pbr'], ['Bloom', 'framebuffer'], ['Editor windows', 'editorui']];
  main.innerHTML = `<div class="wrap"><h1 class="title">The engine</h1><p class="lede">A small game engine in about 3,900 lines of C++, with an editor in Dear ImGui. Every lesson on this site explains a piece of it.</p>
    <figure class="big"><img src="assets/engine/editor.jpg" alt="Editor: Hierarchy left, Scene in the middle with a selected object and its move arrows, Inspector right, Project and Profiler below" width="1600" height="876"><figcaption>The editor. Select in the Scene or the Hierarchy, change in the Inspector, test with Play.</figcaption></figure>
    <div class="pair">${G.DSPortable ? '' : `<figure><img src="assets/engine/play.gif" alt="The player walks and jumps to coins while an enemy follows" width="560" height="303" loading="lazy"><figcaption>Play mode: collect the coins, escape the chaser.</figcaption></figure>`}<figure><img src="assets/engine/physics.jpg" alt="Many boxes and balls in a pile" width="1600" height="876" loading="lazy"><figcaption>physics.scene: 61 objects, stacked and thrown.</figcaption></figure></div>
    <section class="sect text"><h2>Start it</h2><p>${at} <code>E:\\DS-DEMO-STUDY\\engine</code>, start <code>bin\\engine.exe</code>. To build it yourself, start <code>build.bat</code>. It finds Visual Studio on its own, builds in under a minute and starts the program. It uses the files from your ImGui setup without any changes.</p>
    <div class="tw"><table><tbody><tr><th>Look around</th><td>Right mouse button and W A S D, wheel to move closer, F to look at the selected object</td></tr><tr><th>Change</th><td>W move, E rotate, R scale. Hold Ctrl to snap</td></tr><tr><th>Edit</th><td>Ctrl + Z undo, Ctrl + Y redo, Ctrl + D duplicate, Del delete, Ctrl + S save</td></tr><tr><th>Play</th><td>Play button, then W A S D and space. Stop brings the scene back as it was</td></tr></tbody></table></div></section>
    <section class="sect"><h2>One frame</h2><p>This happens 60 times a second, from left to right.</p><ol class="line">${frameSteps.map(s => `<li><a href="#/lesson/${s[1]}">${s[0]}</a></li>`).join('')}</ol></section>
    <section class="sect"><h2>Which file does what</h2><p>Read the files in this order. The lessons explain what is in them.</p><div class="tw"><table><thead><tr><th>File</th><th>What it does</th><th>Lessons</th></tr></thead><tbody>${G.DSMap.map(m => `<tr><td><code>${m[0]}</code></td><td>${m[1]}</td><td>${m[2].map(link).join(', ')}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="sect text steps"><h2>Make it yours</h2><p>Ten extensions, from one evening to several weeks. Copy the engine folder before you begin.</p><ol>${G.DSSteps.map(s => `<li><h3>${s[0]}</h3>${body(s[2])}<p>Lessons: ${s[1].map(link).join(', ')}</p></li>`).join('')}</ol></section>
    <section class="sect text"><h2>What it does not do</h2><p>It is made for learning. Bodies do not tip over, there is no sound, no skeletal animation and no docking, and it runs only on Windows. The list above tells you how to add most of that.</p></section></div>`;
}

/* ---------- the demo project ---------- */
function project() {
  document.title = `Grace & Thembu | ${SITE}`;
  main.innerHTML = `<div class="wrap"><h1 class="title">Grace &amp; Thembu</h1>
    <p class="lede">Your DS Demo storyboard as an example of a whole project. Pick a scene to see which techniques it needs.</p>
    <section class="film" aria-label="Demo timeline"><div class="film-top"><img id="fimg" alt=""><div class="film-info" id="finfo" aria-live="polite"></div></div>
    <div class="strip">${SC.map((s, i) => `<button type="button" data-i="${i}" style="flex-grow:${s.to - s.from};background-image:url(${G.DSAsset ? G.DSAsset(frame(s.f)) : frame(s.f)})" aria-label="${mm(s.from)} ${s.name}" title="${mm(s.from)} ${s.name}"></button>`).join('')}</div></section>
    <section class="sect text"><h2>A good order to build it in</h2><ol>${G.DSPlan.map(p => `<li>${p}</li>`).join('')}</ol><p><a href="#/ide/minidemo">Run the mini demo</a> to see most of these working together.</p></section></div>`;
  const pick = i => { scene = i; const s = SC[i]; const im = $('fimg'); im.src = G.DSAsset ? G.DSAsset(frame(s.f)) : frame(s.f); im.alt = s.alt; $('finfo').innerHTML = `<time>${mm(s.from)} to ${mm(s.to)}</time><h2>${s.name}</h2><p>${s.text}</p>${chips(s.uses)}`; main.querySelectorAll('.strip button').forEach((b, j) => b.setAttribute('aria-pressed', j === i)); };
  main.querySelector('.strip').onclick = e => { if (e.target.dataset.i) pick(+e.target.dataset.i); };
  main.querySelector('.strip').onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const j = (scene + d + SC.length) % SC.length; pick(j); main.querySelectorAll('.strip button')[j].focus(); } };
  pick(scene);
}

/* ---------- IDE page ---------- */
function ide(id) {
  document.title = `IDE | ${SITE}`; const mine = () => ls('ds-mine', []); if (id) store.set('ds-prog', id);
  let cur = id || store.get('ds-prog'); if (!S[cur] && !mine().includes(cur)) cur = 'editorui';
  const opts = () => `<optgroup label="My programs">${mine().map(n => `<option value="my:${esc(n)}">${esc(n)}</option>`).join('')}<option value="+">New program...</option></optgroup>` + PARTS.map(p => `<optgroup label="${p.name}">${inPart(p.id).flatMap(l => [l.sample, ...(l.more || [])]).map(s => `<option value="${s}">${S[s].title}</option>`).join('')}</optgroup>`).join('') + `<optgroup label="Project"><option value="minidemo">${S.minidemo.title}</option></optgroup>`;
  main.innerHTML = `<div class="wrap" style="max-width:1600px"><h1 class="title" style="font-size:34px">IDE</h1><p class="text" style="margin:8px 0 0">Write C or C++ and press Run or Ctrl + Enter. With <code>initialize</code>, <code>resize</code>, <code>render</code> and <code>update</code> you get a picture, with <code>int main()</code> a console. Your changes are saved in this browser.</p>
    <div class="pick"><label for="prog">Program</label><select id="prog"></select><button class="btn" id="dup" type="button">Save as my program</button><button class="btn" id="del" type="button">Delete</button><span id="ask" hidden><input id="nm" placeholder="Name of the program" aria-label="Name of the program" maxlength="40"> <button class="btn main" id="okb" type="button">Create</button> <button class="btn" id="nob" type="button">Cancel</button></span></div><div id="bench"></div></div>`;
  const sel = $('prog'), ask = $('ask'), nm = $('nm'), del = $('del'); let pending = null, val;
  const info = v => v.startsWith('my:') ? ['ds-my-' + v.slice(3), S.blank.code, v.slice(3)] : ['ds-code-' + v, S[v].code, S[v].title];
  const refresh = v => { val = v; sel.innerHTML = opts(); sel.value = v; del.hidden = !v.startsWith('my:'); };
  refresh(S[cur] ? cur : 'my:' + cur); const [k, o, t] = info(val); const wb = new G.Workbench($('bench'), { key: k, original: o, title: t, tall: true }); live.push(wb); wb.run();
  const open = v => { refresh(v); wb.load(...info(v)); store.set('ds-prog', v.replace(/^my:/, '')); try { history.replaceState(null, '', '#/ide/' + encodeURIComponent(v.replace(/^my:/, ''))); } catch (e) { } };
  const prompt_ = code => { pending = code; ask.hidden = false; nm.value = ''; nm.focus(); };
  sel.onchange = () => { if (sel.value === '+') { sel.value = val; prompt_(S.blank.code); } else open(sel.value); };
  $('dup').onclick = () => prompt_(wb.ed.value); $('nob').onclick = () => { ask.hidden = true; };
  const make = () => { let n = nm.value.trim().replace(/[:#/\\]/g, ' '); if (!n) { nm.focus(); return; } const base = n; let i = 2; while (mine().includes(n) || S[n]) n = base + ' ' + i++; store.set('ds-mine', JSON.stringify([...mine(), n])); store.set('ds-my-' + n, pending); ask.hidden = true; open('my:' + n); };
  $('okb').onclick = make; nm.onkeydown = e => { if (e.key === 'Enter') make(); if (e.key === 'Escape') ask.hidden = true; };
  let armed = 0; del.onclick = () => { if (!armed) { armed = setTimeout(() => { armed = 0; del.textContent = 'Delete'; }, 3000); del.textContent = 'Press again to delete'; return; } clearTimeout(armed); armed = 0; del.textContent = 'Delete'; const n = val.slice(3); store.set('ds-mine', JSON.stringify(mine().filter(x => x !== n))); store.del('ds-my-' + n); open('editorui'); };
}

function reference() {
  document.title = `Function reference | ${SITE}`; const D = G.GL_DOCS;
  main.innerHTML = `<div class="wrap"><h1 class="title">Function reference</h1><p class="lede">OpenGL, from glBegin to framebuffers, and Dear ImGui. Each function has the lesson that explains it.</p><input class="find" type="search" placeholder="Search, for example blend or glFog" aria-label="Search functions"><div class="tw"><table><thead><tr><th>Function</th><th>What it does</th><th>Lesson</th></tr></thead><tbody>${Object.values(D).map(d => `<tr data-q="${esc((d.sig + ' ' + d.text).toLowerCase())}"><td><code>${esc(d.sig)}</code></td><td>${esc(d.text)}</td><td>${link(d.lesson)}</td></tr>`).join('')}</tbody></table></div><p id="none" hidden>Nothing matches. Try a shorter word.</p></div>`;
  main.querySelector('.find').oninput = e => { const q = e.target.value.trim().toLowerCase(); let n = 0; main.querySelectorAll('tbody tr').forEach(r => { const on = r.dataset.q.includes(q); r.hidden = !on; n += on; }); $('none').hidden = n > 0; };
}

function route() {
  live.forEach(x => x.destroy()); live = []; document.body.classList.remove('open'); const [, page, id] = (location.hash || '#/').split('/');
  $('q').value = ''; let arg = ''; try { arg = decodeURIComponent(id || ''); } catch (e) { }
  ({ lesson, ide, reference, engine, project }[page] || home)(arg); sidebar(); scrollTo(0, 0);
  if (G.DSAsset) main.querySelectorAll('img').forEach(i => { const s = i.getAttribute('src'); if (s && s.startsWith('assets/')) i.src = G.DSAsset(s); });
}
G.DSEditor.words = [...new Set([...Object.keys(G.GL_DOCS), ...Object.keys(G.FFP.C), 'ImGui::SliderInt', 'ImGui::End', 'ImGui::SameLine', 'ImGui::Separator', 'ImGui::TreePop', 'ImGui::PopID', 'sinf', 'cosf', 'sqrtf', 'fabsf', 'floorf', 'fmodf', 'powf', 'atan2f', 'expf', 'printf', 'GLfloat', 'GLuint', 'GLUquadric', 'std::vector', 'std::string', 'std::min', 'std::max', 'std::sort', 'std::swap', 'push_back', 'pop_back', 'nullptr'])];
const th = t => { document.documentElement.dataset.theme = t; $('theme').textContent = t === 'dark' ? 'Light theme' : 'Dark theme'; };
th(store.get('ds-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('ds-theme', t); th(t); live.forEach(x => x.f && x.draw()); };
$('menu').onclick = e => { const o = document.body.classList.toggle('open'); e.target.setAttribute('aria-expanded', o); e.target.textContent = o ? 'Close' : 'Lessons'; };
$('q').oninput = sidebar;
$('q').onkeydown = e => { if (e.key === 'Enter') { const a = document.querySelector('#nav ol a'); if (a && $('q').value.trim()) location.hash = a.getAttribute('href'); } if (e.key === 'Escape') { $('q').value = ''; sidebar(); } };
addEventListener('keydown', e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); $('q').focus(); } });
addEventListener('hashchange', () => { $('menu').textContent = 'Lessons'; $('menu').setAttribute('aria-expanded', 'false'); route(); });
route();
})(window);
