import { N, TAX, TYPES, PALETTE, GOAL } from './data.js';
import { Sim } from './sim.js';
import { LOOKS, loadImage } from './looks.js';
import { Sound } from './audio.js';

const $ = (s) => document.querySelector(s), ORDER = ['spirit', 'village', 'colony'], SAVE = 'town-1-save', RES = ['wood', 'stone', 'gold', 'food'];
const query = new URLSearchParams(location.search), sound = new Sound(), stage = $('#stage'), over = $('#over'), ov = over.getContext('2d');
const X_ICON = '<svg viewBox="0 0 16 16"><path d="M3 1l5 5 5-5 2 2-5 5 5 5-2 2-5-5-5 5-2-2 5-5-5-5z"/></svg>';

const game = {
  sim: null, look: null, r: null, views: {}, cam: { x: N / 2, y: N / 2, z: 64 }, speed: 1, last: 1, tool: null, rot: 0, moving: 0, sel: 0, mouse: { x: 0, y: 0, in: false }, floats: [], playing: false,
};
window.town = game; // for testing from the console
game.load = (sim) => { game.sim = sim; sim.events = []; game.sel = 0; closeSheet(); hud(); };

// ---- saving ----
const saved = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };
const save = () => { if (game.playing) localStorage.setItem(SAVE, JSON.stringify({ ...game.sim.save(), cam: game.cam })); };
function open(data, seed) {
  try { game.sim = data ? Sim.load(data) : new Sim(seed); } catch (e) { console.error('Saved town could not be read:', e); game.sim = new Sim(seed); data = null; }
  game.cam.x = data?.cam?.x ?? N / 2; game.cam.y = data?.cam?.y ?? N / 2; game.sel = 0; game.moving = 0; setTool(null); game.floats = []; hud(true);
}

// ---- looks ----
let loading = 0;
async function setLook(name) {
  if (!LOOKS[name] || name === game.look) return; const turn = ++loading, L = LOOKS[name];
  let v = game.views[name];
  if (!v) {
    const note = toast(`Loading ${L.title}`, '', 60000);
    try {
      const { Renderer } = await import(`./${name}.js`); const r = new Renderer($('#c-' + name)); r.cam = game.cam; await r.load((p) => { note.textContent = `Loading ${L.title} ${Math.round(p * 100)}%`; });
      const icons = {}; for (const t of PALETTE) icons[t] = r.icon(t).toDataURL();
      const got = await r.resIcons(), res = {}; for (const k in got) { res[k] = typeof got[k] === 'string' ? got[k] : fitted(got[k]); } const img = {}; for (const k in res) img[k] = await loadImage(res[k]);
      v = game.views[name] = { r, icons, res, img };
    } catch (e) { console.error(e); note.remove(); toast(`${L.title} could not be loaded: ${e.message}`, 'bad', 8000); return; }
    note.remove();
  }
  if (turn !== loading) return; // another look was picked while this one loaded
  await document.fonts.load(`16px ${name}`);
  game.look = name; game.r = v.r; game.view = v; localStorage.setItem('town-1-look', name); document.body.dataset.look = name; document.title = L.title;
  for (const c of stage.querySelectorAll('canvas:not(#over)')) c.classList.toggle('on', c.id === 'c-' + name);
  zoomTo(game.cam.z); size(); sound.use(name, L.sounds, L.volume); buildPalette(); buildRes(); hud(true); if (!$('#cover').hidden) sheet.now?.(); if (game.playing) toast(L.title, 'big');
}
// A picture trimmed to a square data URL, for the small resource icons.
function fitted(c) { const s = document.createElement('canvas'), m = Math.max(c.width, c.height), k = m > 96 ? 96 / m : 1; s.width = s.height = Math.round(m * k); s.getContext('2d').drawImage(c, (m - c.width) / 2 * k, (m - c.height) / 2 * k, c.width * k, c.height * k); return s.toDataURL(); }
const nextLook = () => setLook(ORDER[(ORDER.indexOf(game.look) + 1) % 3]);
const nameOf = (t) => LOOKS[game.look].names[t];

function size() { const w = innerWidth, h = innerHeight, d = devicePixelRatio || 1; if (!w || !h) return; game.r?.resize(w, h, d); over.width = w * d; over.height = h * d; ov.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', size);

// ---- camera ----
function zoomTo(z) { const r = game.r; game.cam.z = Math.max(r.minZ, Math.min(r.maxZ, game.look === 'village' ? Math.round(z / 16) * 16 : z)); }
function zoom(dir, sx = innerWidth / 2, sy = innerHeight / 2) { const r = game.r, a = r.pick(sx, sy); zoomTo(game.look === 'village' ? game.cam.z + dir * 16 : game.cam.z * (dir > 0 ? 1.13 : 1 / 1.13)); r.aim?.(); const b = r.pick(sx, sy); shift(a.x - b.x, a.y - b.y); }
function shift(dx, dy) { game.cam.x = Math.max(0, Math.min(N, game.cam.x + dx)); game.cam.y = Math.max(0, Math.min(N, game.cam.y + dy)); game.r.aim?.(); }
function pan(px, py) { const r = game.r, w = innerWidth / 2, h = innerHeight / 2, a = r.pick(w, h), b = r.pick(w + px, h + py); shift(b.x - a.x, b.y - a.y); }

// ---- tools ----
function setTool(t, id = 0) { game.tool = t; game.moving = t === 'move' ? id : 0; if (t && t !== 'move') game.sel = 0; if (TYPES[t]?.group === 'road') game.rot = 0; stage.classList.toggle('build', !!t); paletteState(); card(t); panel(); }
function choose(t) { if (t !== 'remove' && !game.sim.unlocked(t)) { sound.play('error'); toast(`${nameOf(t)}: comes with ${TYPES[t].unlock} people`, 'bad'); return; } sound.play('click', 0.5); setTool(game.tool === t ? null : t); }
// The cells a building would take with the mouse in its middle.
function spot(type, rot) { const [w, h] = game.sim.size(type, rot), p = game.r.pick(game.mouse.x, game.mouse.y); return { type, rot, w, h, x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2) }; }
// The building under the mouse. A click on a roof lands on the ground behind it, so look a little lower on the screen too.
function under() { for (const k of [0, 0.6, 1.2]) { const p = game.r.pick(game.mouse.x, game.mouse.y + k * game.cam.z), x = Math.floor(p.x), y = Math.floor(p.y), b = x >= 0 && y >= 0 && x < N && y < N && game.sim.buildings.get(game.sim.at[y * N + x]); if (b && (!k || TYPES[b.type].group !== 'decor')) return b.id; } return 0; }
const cell = () => { const p = game.r.pick(game.mouse.x, game.mouse.y); return { x: Math.floor(p.x), y: Math.floor(p.y) }; };

function use() {
  const s = game.sim, t = game.tool;
  if (t === 'remove') { const c = cell(); if (s.at[c.y * N + c.x] === game.sel) game.sel = 0; s.remove(c.x, c.y); } else if (t === 'move') { const b = s.buildings.get(game.moving); if (!b) return setTool(null); const g = spot(b.type, game.rot); if (s.move(b.id, g.x, g.y, game.rot)) { game.sel = b.id; setTool(null); } } else if (t) { const g = spot(t, game.rot); s.place(t, g.x, g.y, game.rot); }
}
function rotate() { if (game.tool === 'remove') return; if (game.tool) { game.rot = (game.rot + 1) % 4; sound.play('click', 0.5); } else if (game.sel) game.sim.turn(game.sel); }

const drag = { on: null, x: 0, y: 0, moved: 0, cell: null };
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('pointerdown', (e) => {
  if (!game.playing || drag.on) return; stage.setPointerCapture(e.pointerId); game.mouse = { x: e.clientX, y: e.clientY, in: true }; Object.assign(drag, { x: e.clientX, y: e.clientY, moved: 0 });
  if (e.button === 0 && (game.tool === 'road' || game.tool === 'remove')) { drag.on = 'paint'; drag.cell = cell(); use(); } else drag.on = e.button === 0 ? 'left' : 'pan';
});
stage.addEventListener('pointermove', (e) => {
  game.mouse = { x: e.clientX, y: e.clientY, in: true }; if (!drag.on) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (drag.on === 'paint') { const c = cell(); let guard = 200; while ((c.x !== drag.cell.x || c.y !== drag.cell.y) && guard--) { const a = c.x - drag.cell.x, b = c.y - drag.cell.y; if (Math.abs(a) >= Math.abs(b)) drag.cell.x += Math.sign(a); else drag.cell.y += Math.sign(b); paintAt(drag.cell); } return; }
  drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved > 5) { stage.classList.add('drag'); const a = game.r.pick(drag.x, drag.y), b = game.r.pick(e.clientX, e.clientY); shift(a.x - b.x, a.y - b.y); } drag.x = e.clientX; drag.y = e.clientY;
});
function paintAt(c) { const s = game.sim; if (game.tool === 'remove') s.remove(c.x, c.y); else if (c.x >= 0 && c.y >= 0 && c.x < N && c.y < N && !s.road[c.y * N + c.x] && !s.at[c.y * N + c.x] && !s.water[c.y * N + c.x]) s.place('road', c.x, c.y, 0); }
stage.addEventListener('pointerup', () => {
  const was = drag.on; drag.on = null; stage.classList.remove('drag'); if (!was || was === 'paint' || drag.moved > 5) return;
  if (was === 'pan') { if (game.tool) setTool(null); else game.sel = 0; panel(); return; }
  if (game.tool) use(); else { const id = under(); game.sel = id; if (id) sound.play('click', 0.5); panel(); }
});
stage.addEventListener('pointercancel', () => { drag.on = null; stage.classList.remove('drag'); });
stage.addEventListener('pointerleave', () => { if (!drag.on) game.mouse.in = false; });
stage.addEventListener('wheel', (e) => { e.preventDefault(); if (game.r) zoom(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY); }, { passive: false });

const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === ' ' && e.target.tagName === 'BUTTON') e.target.blur(); if (k === 'l' && !e.repeat) return nextLook();
  if (k === 'escape' && !game.playing && sheet.shut) return sheet.shut();
  if (!game.playing) return; if (k === ' ' || k.startsWith('arrow')) e.preventDefault(); keys.add(k); if (e.repeat) return;
  if (k === ' ') speed(game.speed ? 0 : game.last); else if (k === '1') speed(1); else if (k === '2') speed(3); else if (k === '3') speed(8); else if (k === 'r') rotate(); else if (k === 'x') choose('remove'); else if (k === 'm') flip('fx'); else if (k === 'h') sheetHelp(); else if (k === '+' || k === '=') zoom(1); else if (k === '-') zoom(-1);
  else if (k === 'escape') { if (game.tool) setTool(null); else { game.sel = 0; panel(); } } else if (k === 'delete' && game.sel) removeSel();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
function removeSel() { const b = game.sim.buildings.get(game.sel); game.sel = 0; if (b) game.sim.remove(b.x, b.y); panel(); }

// ---- panels ----
function speed(n) { game.speed = n; if (n) game.last = n; for (const b of document.querySelectorAll('[data-speed]')) b.classList.toggle('on', +b.dataset.speed === n); }
for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => { sound.play('click', 0.5); speed(+b.dataset.speed); };
function flip(k) { sound.flip(k); marks(); toast(`${k === 'fx' ? 'Sounds' : 'Music'} ${sound[k] ? 'on' : 'off'}`); }
const marks = () => { $('#bmusic').classList.toggle('off', !sound.music); $('#bfx').classList.toggle('off', !sound.fx); };
$('#looks').onclick = () => { sound.play('click', 0.5); nextLook(); }; $('#bmusic').onclick = () => flip('music'); $('#bfx').onclick = () => flip('fx'); $('#bhelp').onclick = () => sheetHelp();

const costHTML = (cost) => `<span class="cost">${RES.slice(0, 3).filter((k) => cost[k]).map((k) => `<span class="${game.sim.res[k] < cost[k] ? 'no' : ''}"><img src="${game.view.res[k]}" alt="${k}">${cost[k]}</span>`).join('')}</span>`;
function buildPalette() {
  const p = $('#palette'); p.innerHTML = ''; let group = '';
  for (const t of [...PALETTE, 'remove']) {
    const b = document.createElement('button'); b.dataset.type = t; const g = t === 'remove' ? t : TYPES[t].group; if (group && g !== group && !(g === 'work' && group === 'decor')) b.classList.add('gap'); group = g;
    if (t === 'remove') { b.classList.add('remove'); b.innerHTML = X_ICON; b.setAttribute('aria-label', 'Remove'); } else { b.innerHTML = `<img src="${game.view.icons[t]}" alt="">`; b.dataset.need = TYPES[t].unlock; b.setAttribute('aria-label', nameOf(t)); }
    b.onclick = () => { choose(t); b.blur(); }; b.onpointerenter = () => card(t); b.onfocus = () => card(t); b.onpointerleave = () => card(game.tool); p.append(b);
  }
  paletteState();
}
function paletteState() { if (!game.sim || !game.view) return; for (const b of $('#palette').children) { const t = b.dataset.type; b.classList.toggle('on', game.tool === t); if (t !== 'remove') { const open = game.sim.unlocked(t); b.classList.toggle('locked', !open); b.classList.toggle('poor', open && !game.sim.afford(TYPES[t].cost)); } } }
let carded = null;
function card(t) {
  carded = t; const c = $('#card'); if (!t || !game.view) { c.hidden = true; return; } c.hidden = false;
  if (t === 'remove') c.innerHTML = '<b>Remove</b><p>Click a building, road, tree or rock. Half of the price comes back.</p>';
  else if (t === 'move') c.innerHTML = '<b>Move</b><p>Click where it should stand. <em>R turns it, Esc stops.</em></p>';
  else { const T = TYPES[t], open = game.sim.unlocked(t); c.innerHTML = `<b>${nameOf(t)}</b>${costHTML(T.cost)}<p>${T.about}${T.jobs ? ` ${T.jobs} ${T.jobs === 1 ? 'job' : 'jobs'}.` : ''} ${open ? (game.tool === t ? `<em>${t === 'road' ? 'Hold and drag to draw.' : 'R turns it, Esc stops.'}</em>` : '') : `<em>Comes with ${T.unlock} people.</em>`}</p>`; }
}
function buildRes() {
  const R = $('#res'); R.innerHTML = [...RES, 'people', 'happy'].map((k) => `<div data-res="${k}"><img class="pic" src="${game.view.res[k]}" alt="${k}"><span><b></b><small></small></span></div>`).join('');
  for (const d of R.children) { d.onpointerenter = () => { tip.el = d; tips(); }; d.onpointerleave = () => { tip.el = null; $('#tip').hidden = true; }; }
}
const tip = { el: null };
function tips() {
  if (!tip.el) return; const k = tip.el.dataset.res, s = game.sim, st = s.stats, t = $('#tip'); t.hidden = false; const line = (a, b, c = '') => `<div class="line"><span>${a}</span><span class="${c}">${b}</span></div>`;
  const who = { wood: 'lumber', stone: 'quarry', gold: 'market' };
  t.innerHTML = k === 'happy' ? `<p>How the homes feel</p>${line('To start with', 46)}${s.why.map(([a, n]) => line(a, (n > 0 ? '+' : '') + n, n > 0 ? 'up' : 'down')).join('')}${line('Going to', Math.round(s.happyGoal ?? s.happy))}<p>Below 35 nobody new moves in. Below 22 people leave.</p>`
    : k === 'people' ? `${line('People', s.people)}${line('Room in homes', st.room)}${line('Jobs', st.jobs)}${line('Without work', st.idle)}`
      : k === 'food' ? `${line('Farms grow each minute', Math.round(st.grow * 60))}${line('People eat each minute', Math.round(st.eat * 60))}` : k === 'gold' ? `<p>From people's taxes, and from the ${nameOf('market').toLowerCase()} and ${nameOf('tavern').toLowerCase()}. Happy people pay more.</p>` : `<p>From the ${nameOf(who[k]).toLowerCase()}. Clearing ${k === 'wood' ? 'trees' : 'rocks'} gives a little too.</p>`;
  const b = tip.el.getBoundingClientRect(); t.style.left = Math.max(6, Math.min(innerWidth - 266, b.left)) + 'px'; t.style.top = b.bottom + 12 + 'px';
}

function advice() {
  const s = game.sim, all = [...s.buildings.values()], has = (t) => all.some((b) => b.type === t), st = s.stats, n = (t) => nameOf(t).toLowerCase(); let roads = 0; for (const v of s.road) roads += v;
  if (roads < 4) return `Start with a ${n('road')}: pick it below and draw a line.`;
  if (!has('hut') && !has('house')) return `Now put a ${n('hut')} beside the road.`; const off = all.find((b) => !b.linked && TYPES[b.type].group !== 'decor'); if (off) return `The ${nameOf(off.type).toLowerCase()} marked with ! has no road beside it.`;
  if (!has('farm')) return `People need food. Build a ${n('farm')}.`; if (!has('lumber')) return `Build a ${n('lumber')} close to trees.`; if (!has('well')) return `Homes want water. Place a ${n('well')}.`; if (!has('quarry')) return `Build a ${n('quarry')} close to rocks.`;
  if (s.res.food < 25 && st.grow < st.eat) return `Food is running out. Build another ${n('farm')}.`; if (st.grow < st.eat * 0.95) return `People eat more than you grow. Build another ${n('farm')}.`;
  if (s.happy < 45 || (s.happyGoal < 60 && s.people > 20)) { if (s.unlocked('market') && !has('market')) return `Build a ${n('market')}. It earns gold and makes people happier.`; return 'People are not happy. Point at the happiness number to see why.'; }
  if (st.idle > 3) return `${st.idle} people have no work. Build a place to work.`;
  if (s.unlocked('market') && !has('market')) return `Build a ${n('market')} between the homes. It earns gold.`; if (s.people >= st.room) { const up = all.find((b) => TYPES[b.type].up && s.unlocked(TYPES[b.type].up)); return up ? 'All homes are full. Build more, or click a home to upgrade it.' : 'All homes are full. Build more.'; }
  if (st.jobs <= s.people - 2) return 'People only move in when there is work. Build a place to work.';
  if (s.unlocked('landmark') && !has('landmark')) return `Save up for the ${n('landmark')}.`; const nx = PALETTE.find((t) => !s.unlocked(t)); return nx ? `At ${TYPES[nx].unlock} people you can build the ${n(nx)}.` : s.won ? 'You did it. Keep building as long as you like.' : 'Keep growing.';
}
const put = (el, v) => { if (el.innerHTML !== v) el.innerHTML = v; };
function hud() {
  const s = game.sim; if (!s || !game.view) return; put($('#town'), LOOKS[game.look].title); put($('#rank'), s.rank);
  const st = s.stats, cell = (k, a, b, c = '') => { const d = $(`[data-res=${k}]`); if (!d) return; put(d.querySelector('b'), String(a)); const m = d.querySelector('small'); put(m, b); m.className = c; };
  const rate = {}; for (const b of s.buildings.values()) { const t = TYPES[b.type]; if (t.makes && b.staff && b.built >= 1) rate[t.makes] = (rate[t.makes] || 0) + t.amount / t.every * 60 * (b.staff / t.jobs) * (t.near ? b.near : 1); }
  rate.gold = (rate.gold || 0) + s.people * TAX * (0.4 + s.happy / 100) * 60; const food = Math.round((st.grow - st.eat) * 60); for (const k of ['wood', 'stone', 'gold']) cell(k, Math.floor(s.res[k]), `+${Math.round(rate[k] || 0)} a min`, rate[k] ? 'up' : ''); cell('food', Math.floor(s.res.food), `${food >= 0 ? '+' : ''}${food} a min`, food < 0 ? 'down' : 'up');
  cell('people', s.people, `room ${st.room}`); const d = (s.happyGoal ?? s.happy) - s.happy; cell('happy', Math.round(s.happy), d > 1.5 ? 'going up' : d < -1.5 ? 'going down' : 'steady', d > 1.5 ? 'up' : d < -1.5 ? 'down' : '');
  const h = s.hour; put($('#day'), `Day ${s.day}, ${String(Math.floor(h)).padStart(2, '0')}:00`); $('#dial').style.rotate = (h - 12) * 15 + 'deg';
  put($('#goallist'), s.goals().map((g) => `<li class="${g.done ? 'done' : ''}">${g.key === 'landmark' ? `Build the ${nameOf('landmark').toLowerCase()}` : g.text}<div class="bar"><i style="width:${Math.min(100, g.part * 100).toFixed(0)}%"></i></div></li>`).join('')); put($('#hint'), advice());
  paletteState(); tips(); panel(true); if (carded && TYPES[carded]) card(carded);
}
function status(b) {
  const T = TYPES[b.type]; if (b.built < 1) return `Being built, ${Math.round(b.built * 100)}%.`; if (T.group === 'decor') return T.about; if (!b.linked) return '<span class="down">No road beside it. Nobody can get here.</span>';
  if (T.homes) return `${b.folk} of ${T.homes} live here.`; if (!T.jobs) return T.about; let t = `${b.staff} of ${T.jobs} work here.`; if (T.near) t += b.nearN >= 7 ? ` Plenty of ${T.near}s around.` : ` <span class="down">Only ${b.nearN} ${T.near}${b.nearN === 1 ? '' : 's'} close by, so it is slow. 7 is best.</span>`; if (!b.staff) t = '<span class="down">Nobody works here. You need more people.</span>'; return t;
}
let panelFor = '';
function panel(quiet) {
  const p = $('#pick'), b = game.sel && game.sim?.buildings.get(game.sel); if (!b || !game.view) { p.hidden = true; panelFor = ''; return; } const T = TYPES[b.type], s = game.sim, key = [b.id, b.type, game.look].join();
  if (key !== panelFor || !quiet) {
    panelFor = key; p.hidden = false; const up = T.up;
    p.innerHTML = `<header><img src="${game.view.icons[b.type]}" alt=""><h2>${nameOf(b.type)}</h2><button id="pclose" aria-label="Close">x</button></header><p id="pstat"></p><div class="bar" id="pbar"><i></i></div><div class="row">${up ? '<button class="wide" id="pup"></button>' : ''}<button id="pturn">Turn</button><button id="pmove">Move</button><button class="wide" id="prem">Remove</button></div>`;
    $('#pclose').onclick = () => { game.sel = 0; panel(); }; $('#pturn').onclick = () => s.turn(b.id); $('#pmove').onclick = () => { sound.play('click', 0.5); game.rot = b.rot; setTool('move', b.id); }; $('#prem').onclick = removeSel; if (up) $('#pup').onclick = () => { s.upgrade(b.id); hud(); };
  }
  put($('#pstat'), status(b)); const bar = $('#pbar'); bar.hidden = !(b.built < 1 || T.makes); bar.firstChild.style.width = (b.built < 1 ? b.built : b.clock) * 100 + '%';
  const u = $('#pup'); if (u) { const ok = s.unlocked(T.up); put(u, ok ? `Upgrade ${costHTML(s.upCost(b))}` : `${nameOf(T.up)}: with ${TYPES[T.up].unlock} people`); u.disabled = !ok || b.built < 1; }
}
function toast(text, kind = '', ms = 2600) { const box = $('#toasts'); for (const o of box.children) if (o.textContent === text) o.remove(); while (box.children.length > 3) box.firstChild.remove(); const d = document.createElement('div'); d.textContent = text; d.className = kind; box.append(d); setTimeout(() => d.remove(), ms); return d; }

// ---- sheets over the game ----
function sheet(html, wire) { const c = $('#cover'); c.hidden = false; $('#sheet').innerHTML = html; sheet.now = sheet.shut = null; wire(); return c; }
const closeSheet = () => { $('#cover').hidden = true; sheet.now = null; game.playing = true; };
const lookCards = () => `<div class="cards">${ORDER.map((k) => `<button data-look="${k}" class="${k === game.look ? 'on' : ''}"><b>${LOOKS[k].title}</b><span>${LOOKS[k].tag}</span></button>`).join('')}</div>`;
const wireCards = () => { for (const b of document.querySelectorAll('#sheet [data-look]')) b.onclick = () => { sound.play('click', 0.5); setLook(b.dataset.look); }; };
function sheetStart() {
  const old = saved(); game.playing = false;
  const paint = () => { sheet(`<h1>${LOOKS[game.look].title}</h1><p>${LOOKS[game.look].mood}</p><p>Grow a few huts into a real town: ${GOAL.people} people, happiness ${GOAL.happy}, and the ${nameOf('landmark').toLowerCase()}.</p>${lookCards()}<p>Pick any look. You can switch while you play with L, and your town stays the same.</p><div class="acts">${old ? '<button class="main" id="go">Carry on</button><button id="fresh">New town</button>' : '<button class="main" id="go">Start building</button>'}</div>`, () => { wireCards(); $('#go').onclick = () => begin(old, 7); const f = $('#fresh'); if (f) f.onclick = () => begin(null, 1 + Math.floor(Math.random() * 9999)); }); sheet.now = paint; };
  paint();
}
function begin(data, seed) { sound.start(); if (game.sim.seed !== seed || data || game.sim.version > 1) open(data, seed); closeSheet(); speed(1); setTimeout(() => sound.play('click', 0.5), 150); save(); hud(); }
async function sheetHelp() {
  const back = game.speed; speed(0); game.playing = false; let credits = []; try { const t = await (await fetch('ASSET_CREDITS.md')).text(); credits = t.split('\n').filter((l) => l.startsWith('| ') && !/^\| (Asset|---)/.test(l)).map((l) => l.split('|').map((x) => x.trim())).filter((c) => c[4]).map((c) => [c[1].split('/')[0], `${c[3]}, by ${c[4]} (${c[5]})`, c[6]]); } catch (e) { console.error(e); }
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const paint = () => { const list = new Map(credits.filter((c) => c[0] === game.look).map((c) => [c[1], c[2]])); sheet(`<h1>How to play</h1><p>Homes need a road, food and work. People then move in by themselves. Keep them happy with water, a market and pretty streets.</p><dl class="keys"><dt>Left click</dt><dd>Build, or pick a building to turn, move, upgrade or remove it</dd><dt>Drag</dt><dd>Move the view (right button works while building)</dd><dt>Wheel, + and -</dt><dd>Zoom</dd><dt>W A S D, arrows</dt><dd>Move the view</dd><dt>Q and E</dt><dd>Turn the view (Juniper Station)</dd><dt>R, X, Esc</dt><dd>Turn, remove, stop</dd><dt>Space, 1, 2, 3</dt><dd>Pause, normal, fast, very fast</dd><dt>L, M, H</dt><dd>Next look, sounds, this page</dd></dl>${lookCards()}<p>Art and sound in this look:</p><div class="credits">${[...list].map(([t, url]) => `<p>${esc(t)} ${/^https:/.test(url) ? `<a href="${encodeURI(url)}" target="_blank" rel="noopener">source</a>` : ''}</p>`).join('')}</div><div class="acts"><button class="main" id="go">Back to the town</button><button id="fresh">New town</button></div>`, () => { wireCards(); $('#go').onclick = sheet.shut = () => { closeSheet(); if (back) speed(back); }; const f = $('#fresh'); f.onclick = () => { if (!f.dataset.sure) { f.dataset.sure = 1; f.textContent = 'Sure? This town will be gone'; return; } begin(null, 1 + Math.floor(Math.random() * 9999)); }; }); sheet.now = paint; };
  paint();
}
function sheetWin() { const s = game.sim; speed(0); sound.play('win', 0.8); sheet(`<h1>${LOOKS[game.look].title} is a real town</h1><p>${s.people} people live here, happiness is ${Math.round(s.happy)}, and the ${nameOf('landmark').toLowerCase()} stands. It took you ${s.day} days.</p><p>You can keep building as long as you like.</p><div class="acts"><button class="main" id="go">Keep building</button></div>`, () => { $('#go').onclick = sheet.shut = () => { closeSheet(); speed(1); }; }); game.playing = false; }

// ---- what happened in the town ----
const near = (e) => { const p = game.r.project(e.x, e.y); return p.x > 0 && p.y > 0 && p.x < innerWidth && p.y < innerHeight; };
function events() {
  const s = game.sim, list = s.events; s.events = [];
  for (const e of list) {
    const k = e.kind;
    if (k === 'place') { sound.play('place', 0.6, 0.06); if (e.type !== 'road' && game.r.puffs) game.r.puffs.burst(e.x, e.y, 1.6, 9); if (e.type !== 'road' && TYPES[e.type].cost.gold) sound.play('coin', 0.25, 0.2); } else if (k === 'turn') sound.play('place', 0.45);
    else if (k === 'error') { sound.play('error', 0.5, 0.25); toast(e.text, 'bad'); } else if (k === 'remove') { sound.play('remove', 0.55, 0.08); game.r.puffs?.burst(e.x, e.y, 1.2, 7); } else if (k === 'built') { game.r.puffs?.burst(e.x, e.y, 2, 12); if (near(e)) sound.play('build', 0.55, 0.3); }
    else if (k === 'gain') { if (near(e)) { if (game.floats.length < 24) game.floats.push({ ...e, t: 0 }); if (e.what === 'gold') sound.play('coin', 0.3, 0.6); } } else if (k === 'unlock') { sound.play('unlock', 0.6, 1); toast(`New: ${nameOf(e.type)}`); } else if (k === 'rank') toast(`${LOOKS[game.look].title} is now a ${e.name.toLowerCase()}`, 'big', 4500); else if (k === 'win') { save(); sheetWin(); }
  }
}

function overlay(dt, v) {
  ov.clearRect(0, 0, innerWidth, innerHeight); const r = game.r, s = game.sim, font = game.look; ov.textAlign = 'left'; ov.textBaseline = 'middle';
  // the outline goes on top, so a tall roof in front never hides where you are building
  for (const m of v.marks) { ov.beginPath(); for (const [x, y] of [[m.x, m.y], [m.x + m.w, m.y], [m.x + m.w, m.y + m.h], [m.x, m.y + m.h]]) { const p = r.project(x, y); ov.lineTo(p.x, p.y); } ov.closePath(); ov.lineWidth = 4; ov.strokeStyle = 'rgba(0,0,0,.35)'; ov.stroke(); ov.lineWidth = 2; ov.strokeStyle = m.ok ? '#eaffc8' : '#ff8f80'; ov.stroke(); }
  for (const b of s.buildings.values()) if (!b.linked && TYPES[b.type].group !== 'decor' && b.id !== game.moving) { const p = r.project(b.x + b.w / 2, b.y + b.h / 2, 1.5), y = p.y - 6 + Math.sin(performance.now() / 260) * 3; ov.fillStyle = '#c8322a'; ov.beginPath(); ov.arc(p.x, y, 13, 0, 7); ov.fill(); ov.fillStyle = '#fff'; ov.font = `20px ${font}, sans-serif`; ov.textAlign = 'center'; ov.fillText('!', p.x, y + 1); ov.textAlign = 'left'; }
  game.floats = game.floats.filter((f) => (f.t += dt) < 1.8); ov.imageSmoothingEnabled = font !== 'village';
  for (const f of game.floats) { const p = r.project(f.x, f.y, 1 + f.t * 0.7), a = Math.min(1, (1.8 - f.t) * 2), i = game.view.img[f.what]; ov.globalAlpha = a; ov.drawImage(i, p.x - 24, p.y - 12, 24, 24); ov.font = `18px ${font}, sans-serif`; ov.lineWidth = 4; ov.lineJoin = 'round'; ov.strokeStyle = 'rgba(20,16,24,.75)'; ov.strokeText('+' + f.n, p.x + 4, p.y); ov.fillStyle = '#fff'; ov.fillText('+' + f.n, p.x + 4, p.y); } ov.globalAlpha = 1;
}

// ---- the loop ----
let before = 0, tick = 0, keep = 0;
function view() {
  const s = game.sim, v = { ghost: null, marks: [], hide: 0, tool: game.tool, selected: game.sel }, t = game.tool; if (!game.playing) return v;
  if (game.sel && !t) { const b = s.buildings.get(game.sel); if (b) v.marks.push({ x: b.x, y: b.y, w: b.w, h: b.h, ok: true }); else game.sel = 0; } if (!t || !game.mouse.in) return v;
  if (t === 'remove') { const c = cell(), b = s.buildings.get(s.at[c.y * N + c.x]); if (c.x >= 0 && c.y >= 0 && c.x < N && c.y < N) v.marks.push(b ? { x: b.x, y: b.y, w: b.w, h: b.h, ok: false } : { ...c, w: 1, h: 1, ok: false }); return v; }
  const mv = t === 'move' && s.buildings.get(game.moving), g = spot(mv ? mv.type : t, game.rot), ok = !s.blocked(g.type, g.x, g.y, game.rot, game.moving) && (mv || s.afford(TYPES[g.type].cost)); v.ghost = g; v.hide = game.moving; v.marks.push({ x: g.x, y: g.y, w: g.w, h: g.h, ok }); return v;
}
game.frame = (dt) => {
  if (!game.r || !game.sim) return; const s = game.sim;
  if (game.playing) { let go = dt * game.speed; while (go > 0.0001) { const d = Math.min(0.05, go); s.step(d); go -= d; } events(); let mx = 0, my = 0; if (keys.has('a') || keys.has('arrowleft')) mx--; if (keys.has('d') || keys.has('arrowright')) mx++; if (keys.has('w') || keys.has('arrowup')) my--; if (keys.has('s') || keys.has('arrowdown')) my++; if (mx || my) pan(mx * dt * 620, my * dt * 620); game.r.turning = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0); }
  const v = view(); game.r.draw(s, v, dt * (game.playing && !game.speed ? 0 : 1)); overlay(dt, v); sound.step(dt, s.night);
  if ((tick += dt) > 0.2) { tick = 0; hud(); } if ((keep += dt) > 8) { keep = 0; save(); }
};
function loop(now) { const dt = Math.min(0.1, (now - before) / 1000 || 0); before = now; try { game.frame(dt); } catch (e) { if (game.broke !== e.message) { game.broke = e.message; console.error(e); } } requestAnimationFrame(loop); }
addEventListener('visibilitychange', () => { if (document.hidden) { sound.hush(); save(); } }); addEventListener('pagehide', save);

open(saved(), 7); marks(); speed(1); requestAnimationFrame(loop);
await setLook(LOOKS[query.get('look')] ? query.get('look') : LOOKS[localStorage.getItem('town-1-look')] ? localStorage.getItem('town-1-look') : 'spirit'); if (!game.look) await setLook('village');
sheetStart();
