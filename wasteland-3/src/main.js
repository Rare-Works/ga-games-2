import { LOOKS, ORDER, SCENE2D, SCENE3D, base } from './looks.js';
import { COLS, ROWS, ROW_H, center, fromWorld, hexDist } from './map.js';
import * as R from './rules.js';
import { View3D } from './view3d.js';
import { View2D } from './view2d.js';
import { Sound } from './audio.js';
import { Fx } from './fx.js';

const $ = id => document.getElementById(id), stage = $('stage'), top = $('top'), tg = top.getContext('2d');
const cam = { x: 9, z: 8.5, s: 64, zoom: 1, w: 1, h: 1, project(x, y, z) { return { x: this.w / 2 + (x - this.x) * this.s, y: this.h / 2 + (z - this.z) * this.s / 2 - y * this.s * 0.866 }; }, ground(sx, sy) { return { x: (sx - this.w / 2) / this.s + this.x, z: (sy - this.h / 2) / this.s * 2 + this.z }; } };
const sound = new Sound(), fx = new Fx(cam), views = {};
let g = R.newGame(), look = null, view = null, busy = true, aiming = false, run = 0, hover = null, mouse = null, shake = 0, started = false, log = [], glide = null, switching = 0;
const L = () => LOOKS[look], me = () => R.hero(g), pause = ms => new Promise(ok => setTimeout(ok, ms));
const say = f => { log.push(f); if (log.length > 120) log.shift(); drawLog(); };
const name = (u, l) => `<b class="${u.kind === 'hero' ? 'me' : 'foe'}">${l.names[u.id]}</b>`;

// ---------- looks
const loadView = id => views[id] ||= (async () => { const v = new (LOOKS[id].view === '3d' ? View3D : View2D)(id, cam); await Promise.all([v.load(), sound.load(id), document.fonts.load(`20px look-${id}`)]); return v; })().catch(e => { delete views[id]; throw e; });
async function setLook(id) {
  if (id === look) return;
  const mine = ++switching; $('wait').hidden = false;
  let v; try { v = await loadView(id); } catch (e) { console.error(e); $('wait').textContent = 'This look could not be loaded: ' + e.message; return; }
  if (mine !== switching) return;
  const old = view; look = id; view = v; document.body.dataset.look = id;
  $('scene').replaceChildren(v.el); fx.clear(); old?.finish(); fx.use(id); view.finish(); view.sync(g); sound.use(id); closeAim(); resize();
  document.title = 'Scrapline: ' + L().title; $('wait').hidden = true; $('place').firstElementChild.textContent = L().title; $('place').lastElementChild.textContent = L().style;
  for (const b of $('looks').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  drawLog(); hud(); if (card) card();
}
ORDER.forEach((id, i) => { const b = document.createElement('button'); b.dataset.id = id; b.textContent = LOOKS[id].title; b.title = `Look ${i + 1} (${i + 1})`; b.onclick = () => { click(); setLook(id); }; $('looks').append(b); });

// ---------- bottom bar
function hud() {
  if (!look) return;
  const h = me(), l = L(), my = !busy && g.turn === 'hero' && !g.over, shot = g.weapon === 'shot';
  $('hp').textContent = `${h.hp} / ${h.maxHp}`; $('hpFill').style.width = h.hp / h.maxHp * 100 + '%'; $('hpFill').className = h.hp < h.maxHp * .3 ? 'low' : '';
  $('ap').innerHTML = Array.from({ length: h.maxAp }, (_, i) => `<i class="${i < h.ap ? 'on' : ''}"></i>`).join('');
  $('cond').textContent = [h.blind && 'Blinded', h.lame && 'Lame leg', h.badArm && 'Hurt arm', h.guard && `Guard +${h.guard}%`].filter(Boolean).join(', ');
  const w = $('weapon'), cost = R.attackCost(g.weapon, aiming);
  w.querySelector('img').src = `${base(look)}ui/icon-${shot ? 'ranged' : 'melee'}.svg`; w.querySelector('b').textContent = l.weapon[g.weapon];
  w.querySelector('small').textContent = shot ? `${h.ammo} of 6 loaded, ${h.spare} spare` : 'Next to you only'; w.querySelector('em').textContent = `${cost} AP${aiming ? ', aimed' : ''}`;
  $('heal').querySelector('img').src = `${base(look)}ui/icon-heal.svg`; $('heal').querySelector('span').textContent = `Heal x${h.heals}`; $('heal').title = `${l.weapon.heal}, 3 AP (H)`;
  $('aimBtn').setAttribute('aria-pressed', aiming);
  w.disabled = $('aimBtn').disabled = $('end').disabled = !my; $('reload').disabled = !my || h.ap < 2 || h.ammo >= 6 || !h.spare; $('heal').disabled = !my || h.ap < 3 || !h.heals || h.hp >= h.maxHp;
  $('turn').textContent = !started || g.over ? '' : g.turn === 'hero' ? `Round ${g.round}. Your turn` : `Round ${g.round}. ${l.names[g.turn]}`; $('turn').className = g.turn === 'hero' ? 'mine' : '';
}
function drawLog() { if (!look) return; const e = $('log'); e.innerHTML = log.map(f => `<p>${f(L())}</p>`).join(''); e.scrollTop = e.scrollHeight; }
const click = () => { sound.start(); sound.play('button', 0.5); };

// ---------- playing back what happened
const spot = u => { const p = center(u.c, u.r); return p; };
const tall = u => (LOOKS[look].view === '3d' ? SCENE3D[look] : SCENE2D).units[u.kind].h;
const mid = u => { const p = spot(u); return [p.x, tall(u) * 0.55, p.z]; };
function follow(u, force) { const p = spot(u), q = cam.project(p.x, 0.8, p.z), m = 110; if (force || q.x < m || q.x > cam.w - m || q.y < m + 50 || q.y > cam.h - m * .7) glide = bound({ x: p.x, z: p.z }); }
async function show(e) {
  const u = e.unit, big = u.kind === 'big';
  if (e.type === 'step') { follow(u); sound.step(big); const t = big ? 0.34 : 0.21; await view.walk(u.id, e.to, t, e.last); return; }
  if (e.type === 'reload') { say(l => `${name(u, l)} ${l.say.reload}.`); sound.play('reload', 0.9); await view.act(u.id, 'reload'); return; }
  if (e.type === 'heal') { say(l => `${name(u, l)} ${l.say.heal} and gets <b>${e.n}</b> health back.`); sound.play('heal'); const m = mid(u); fx.text(m[0], tall(u) + .2, m[2], '+' + e.n, L().ink.heal, true); await view.act(u.id, 'heal'); return; }
  if (e.type !== 'attack') return;
  const b = e.target, part = e.part ? ` (${e.part})` : ''; follow(u); if (big) sound.play('roar', 0.7);
  const face = R.facing(u, b); let impact;
  const land = async () => {
    const m = mid(b), up = tall(b) + 0.15, verb = l => e.kind === 'shot' ? l.say.shot : big ? l.say.bigMelee : u.kind === 'melee' ? l.say.foeMelee : l.say.melee;
    if (!e.hit) { fx.text(m[0], up, m[2], 'Miss', L().ink.miss); say(l => `${name(u, l)} ${verb(l)} ${name(b, l)}${part} and misses. <small>${e.pct}%</small>`); return; }
    sound.play('hit', 0.9); fx.hit(m[0], e.part === 'head' || e.part === 'eyes' ? up - .3 : e.part?.includes('leg') ? .35 : m[1], m[2], e.crit || big); if (e.crit || big) shake = 0.25;
    fx.text(m[0], up, m[2], (e.crit ? 'Critical ' : '') + e.dmg, b.kind === 'hero' ? L().ink.bad : L().ink.text, e.crit);
    const more = { blind: 'can hardly see now', stun: 'is stunned and loses half a turn', lame: 'is limping', arm: 'can hardly hold a weapon' }[e.effect];
    say(l => `${name(u, l)} ${verb(l)} ${name(b, l)}${part}: ${e.crit ? '<b>critical hit</b>, ' : ''}<b>${e.dmg}</b> damage. <small>${e.pct}%</small>${more ? ` ${l.names[b.id]} ${more}.` : ''}`);
    hud();
    if (e.killed) { sound.play('die'); if (b.kind === 'big') sound.play('roar', 0.8, 0.7); say(l => `${name(b, l)} ${l.say.die}`); await view.act(b.id, 'die', { face: R.facing(b, u) }); }
    else { if (b.kind === 'hero') sound.play('hurt', 0.8); await view.act(b.id, 'hit', { face: R.facing(b, u) }); }
  };
  if (e.kind === 'shot') {
    await view.act(u.id, 'shot', { face, at: look === 'hollowmere' ? 0.6 : 0.22, on: () => {
      sound.play('shot', 0.8); const p = spot(u), q = mid(b), d = Math.hypot(q[0] - p.x, q[2] - p.z), k = 0.5 / d, a = [p.x + (q[0] - p.x) * k, tall(u) * (look === 'gloop' ? .45 : .72), p.z + (q[2] - p.z) * k];
      const to = e.hit ? q : [q[0] + (q[0] - p.x) / d * 2.5 + .5, 0.4, q[2] + (q[2] - p.z) / d * 2.5]; fx.flash(a, to);
      impact = fx.shot(a, to, d / (look === 'saltpan' ? 38 : look === 'gloop' ? 13 : 17)).then(land);
    } });
  } else await view.act(u.id, 'melee', { face, at: 0.45, on: () => { sound.play('melee', 0.9, big ? .75 : 1); impact = land(); } });
  await impact;
}

// ---------- my turn
async function mine(f) { if (busy || g.over || g.turn !== 'hero' || !started) return; const id = run; busy = true; hud(); try { await f(); } finally { if (id === run) { busy = false; if (g.over) finish(); hud(); } } }
const WHY = { ap: 'Not enough action points.', empty: 'Click. The weapon is empty, reload it.', 'too far': 'Too far away for that. Step next to it.', 'no clear shot': 'No clear shot, a building is in the way.', full: 'It is already full.', 'no ammo left': 'Nothing left to load.', 'no heals': 'Nothing left to heal with.', healthy: 'You are not hurt.' };
const refuse = r => { sound.play('button', 0.4, 0.6); say(() => `<small>${WHY[r] || r}</small>`); };
const doWalk = path => mine(async () => { const id = run; let n = Math.min(path.length, Math.floor(me().ap / R.stepCost(me()))); if (!n) return refuse('ap'); for (let i = 0; i < n && id === run; i++) { const e = R.step(g, me(), path[i]); if (!e) { view.idle('hero'); break; } e.last = i === n - 1; hud(); await show(e); } });
const doAttack = (b, part) => mine(async () => { closeAim(); const e = R.attack(g, me(), b, g.weapon, part); if (e.type === 'no') return refuse(e.reason); hud(); await show(e); });
const doReload = () => mine(async () => { const e = R.reload(g, me()); if (e.type === 'no') return refuse(e.reason); hud(); await show(e); });
const doHeal = () => mine(async () => { const e = R.heal(g, me()); if (e.type === 'no') return refuse(e.reason); hud(); await show(e); });
function swap() { if (busy || g.turn !== 'hero' || g.over) return; g.weapon = g.weapon === 'shot' ? 'melee' : 'shot'; view.arm('hero', g.weapon); closeAim(); hud(); }
function toggleAim() { if (busy || g.over) return; aiming = !aiming; closeAim(); hud(); }
async function endTurn() {
  if (busy || g.turn !== 'hero' || g.over || !started) return;
  const id = run; busy = true; closeAim(); R.endTurn(me());
  for (const u of g.units.slice(1)) {
    if (u.hp <= 0 || g.over) continue;
    g.turn = u.id; if (R.startTurn(u)) say(l => `${name(u, l)} shakes off the blow and has half a turn.`);
    R.beginThink(u); hud(); let e, any = false;
    for (let n = 0; n < 40 && (e = R.think(g, u)) && e.type !== 'no'; n++) {
      any = true; if (e.type === 'step') { e.last = false; } else view.idle(u.id);
      await show(e); if (id !== run) return; if (g.over) break;
    }
    view.idle(u.id); R.endTurn(u); if (any) await pause(160); if (id !== run) return;
  }
  if (g.over) { busy = false; finish(); hud(); return; }
  g.round++; g.turn = 'hero'; const s = R.startTurn(me()); busy = false; if (s) say(l => `${name(me(), l)} is still dazed and has half a turn.`); follow(me()); hud();
}

// ---------- cards: start, help, credits, end
let card = null;
function open(f) { card = f; f(); $('card').hidden = false; }
function shut() { card = null; $('card').hidden = true; }
const controls = `<ul><li>Click the ground to walk: 1 action point a hex.</li><li>Point at an enemy to see your chance to hit, click to attack.</li><li>Turn on Aim (1 point more) to pick a body part. Legs slow them, arms and eyes spoil their aim, a head hit can stun.</li><li>Crates, wrecks and trees between you and a shooter make you harder to hit. So do points you save.</li><li>Drag or use the arrow keys to look around, scroll to zoom.</li></ul>`;
function intro() { $('card').innerHTML = `<h1>Scrapline</h1><p>${L().intro}</p>${controls}<div class="row"><button id="go">Start the fight</button></div><p class="hint">Three looks, one fight. Switch at the top at any time, or press 1, 2 or 3.</p>`; $('go').onclick = () => { click(); begin(); }; }
function help() { $('card').innerHTML = `<h2>How to play</h2>${controls}<p>Keys: Q swap weapon, A aim, R reload, H heal, Space end turn, 1 2 3 looks, M music, N sounds.</p><div class="row"><button id="back">Back</button></div>`; $('back').onclick = back; }
async function credits() {
  $('card').innerHTML = `<h2>Credits</h2><p>All art and sound is free work by these people. The game resizes, tints and lights it, and stretches the garage.</p><div class="credits">Loading</div><div class="row"><button id="back">Back</button></div>`; $('back').onclick = back;
  const [text, list] = await Promise.all([fetch('ASSET_CREDITS.md').then(r => r.text()), fetch('game-assets.json').then(r => r.json())]), box = $('card').querySelector('.credits'); if (!box) return; box.textContent = '';
  const line = t => { const p = document.createElement('p'); for (const [i, s] of t.split(/(https?:\/\/[^\s),]+)/).entries()) if (i % 2) { const a = document.createElement('a'); a.href = a.textContent = s; a.target = '_blank'; a.rel = 'noopener'; p.append(a); } else p.append(s); box.append(p); };
  text.slice(text.indexOf('## Credits the game must show')).split('\n').filter(l => l.startsWith('- ')).forEach(l => line(l.slice(2)));
  const free = new Set(); for (const a of Object.values(list.assets)) for (const x of [a, a.moves]) if (x?.license?.startsWith('CC0')) free.add(`"${x.pack || x.title}" by ${x.author} (${x.source}), CC0`);
  [...free].sort().forEach(line); line('3D drawing: three.js (https://threejs.org), MIT license');
}
let after = null;
function back() { click(); if (after) open(after); else shut(); }
const page = f => { click(); if (card === f) return back(); if (card !== help && card !== credits) after = card; open(f); };
function finish() { if (started) say(l => l.say[g.over]); open(end); }
function end() { const won = g.over === 'win'; $('card').innerHTML = `<h1>${won ? 'You win' : 'You are down'}</h1><p>${L().say[g.over]}</p><p>${won ? `All four are down after ${g.round} rounds, with ${me().hp} health left.` : `Round ${g.round}. ${R.foes(g).length} still standing.`}</p><div class="row"><button id="go">Fight again</button></div>`; $('go').onclick = () => { click(); restart(); }; }
function begin() { started = true; after = null; shut(); busy = false; say(l => `<i>${l.say.start}</i>`); glide = { x: 9.5, z: 10 }; hud(); }
function restart() { run++; g = R.newGame(); fx.clear(); view.finish(); view.sync(g); log = []; aiming = false; begin(); }

// ---------- aiming at a body part
let target = null;
function openAim(b) {
  target = b; const p = $('aim'), h = me(); p.querySelector('h2').textContent = L().names[b.id]; p.querySelector('img').src = view.portrait(b.id);
  const btn = part => { const c = R.chance(g, h, b, g.weapon, part), e = document.createElement('button'); e.innerHTML = `<span>${part[0].toUpperCase() + part.slice(1)}</span><b>${c.why ? '-' : c.pct + '%'}</b>`; e.dataset.part = part; e.onclick = () => { click(); doAttack(b, part); }; e.disabled = !!c.why; return e; };
  $('aimL').replaceChildren(...['head', 'right arm', 'right leg'].map(btn)); $('aimR').replaceChildren(...['eyes', 'torso', 'left arm', 'left leg'].map(btn));
  const c = R.chance(g, h, b, g.weapon); p.querySelector('p').textContent = c.why ? WHY[c.why] : `${R.attackCost(g.weapon, true)} AP. You have ${h.ap}.${c.cover ? ` Cover takes off ${c.cover}%.` : ''}`; p.hidden = false;
}
function closeAim() { $('aim').hidden = true; target = null; }

// ---------- marks on the ground
const hexPath = (d, P, c, r, k = 0.94) => { const p = center(c, r); d.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, q = P.project(p.x + Math.cos(a) * 0.577 * k, 0, p.z + Math.sin(a) * 0.577 * k); i ? d.lineTo(q.x, q.y) : d.moveTo(q.x, q.y); } d.closePath(); };
function marks(d, P = cam) {
  const ink = L().ink, px = P.s / 64, ring = (c, r, col, w = 2, fill) => { hexPath(d, P, c, r); if (fill) { d.fillStyle = col; d.globalAlpha = fill; d.fill(); d.globalAlpha = 1; } d.lineWidth = (w + 2.5) * px; d.strokeStyle = 'rgba(20,10,20,.35)'; d.stroke(); d.lineWidth = w * px; d.strokeStyle = col; d.stroke(); };
  d.lineJoin = 'round';
  for (const u of R.foes(g)) ring(u.c, u.r, ink.foe, target === u || (hover?.unit === u) ? 4 : 2, target === u || hover?.unit === u ? 0.3 : 0.1);
  if (me().hp > 0) ring(me().c, me().r, ink.path, 2.5, 0.12);
  if (hover?.path && !busy && !g.over) {
    const n = Math.floor(me().ap / R.stepCost(me()));
    hover.path.forEach((p, i) => { const ok = i < n; d.globalAlpha = ok ? 1 : 0.45; ring(p.c, p.r, ok ? ink.path : ink.foe, i === hover.path.length - 1 ? 3 : 1.5, ok ? 0.16 : 0.06); d.globalAlpha = 1; });
  } else if (hover && !hover.unit && !busy && !g.over) ring(hover.c, hover.r, ink.foe, 1.5);
}
function tags(d) {
  const l = L(), font = `look-${look}`;
  for (const u of R.foes(g)) {
    const p = spot(u), b = view.units.get(u.id), q = cam.project(b.x, tall(u) + 0.22, b.z), w = u.kind === 'big' ? 54 : 38;
    d.fillStyle = 'rgba(10,8,14,.75)'; d.fillRect(q.x - w / 2 - 1, q.y - 1, w + 2, 6); d.fillStyle = l.ink.foe; d.fillRect(q.x - w / 2, q.y, w * u.hp / u.maxHp, 4);
  }
  if (!hover || busy || g.over || target) return;
  let lines = null, q;
  if (hover.unit) {
    const u = hover.unit, c = R.chance(g, me(), u, g.weapon), p = spot(u); q = cam.project(p.x, tall(u) + 0.35, p.z);
    lines = [[l.names[u.id], 17, l.ink.text], [c.why ? c.why[0].toUpperCase() + c.why.slice(1) : `${c.pct}% to hit`, c.why ? 17 : 24, c.why || c.pct < 30 ? l.ink.foe : l.ink.path], [`${u.hp} of ${u.maxHp} health${c.cover ? `, in cover` : ''}${u.blind ? ', blinded' : ''}${u.lame ? ', limping' : ''}${u.badArm ? ', hurt arm' : ''}${u.stun ? ', stunned' : ''}`, 14, l.ink.text]];
  } else if (hover.path) { const p = center(hover.c, hover.r), n = hover.path.length * R.stepCost(me()), ok = n <= me().ap; q = cam.project(p.x, 0.25, p.z); lines = [[`${n} AP`, 17, ok ? l.ink.path : l.ink.foe]]; }
  if (!lines) return;
  let W = 0; for (const [t, s] of lines) { d.font = `${s}px ${font}`; W = Math.max(W, d.measureText(t).width); }
  const H = lines.reduce((a, b) => a + b[1] * 1.22, 0) + 10; let y = q.y - H - 6; if (y < 66) y = Math.min(q.y + 90, cam.h - H - 4); const x = Math.max(W / 2 + 14, Math.min(cam.w - W / 2 - 14, q.x));
  d.fillStyle = 'rgba(12,9,16,.82)'; d.beginPath(); d.roundRect(x - W / 2 - 10, y, W + 20, H, look === 'gloop' ? 12 : 2); d.fill(); d.textAlign = 'center'; d.textBaseline = 'middle'; y += 5;
  for (const [t, s, c] of lines) { d.font = `${s}px ${font}`; d.fillStyle = c; d.fillText(t, x, y + s * 0.62); y += s * 1.22; } d.textBaseline = 'alphabetic';
}

// ---------- mouse and keys
function pick(sx, sy) {
  let best = null; for (const u of R.foes(g)) { const p = spot(u), h = tall(u), a = cam.project(p.x, h, p.z), b = cam.project(p.x, 0, p.z), w = cam.s * (u.kind === 'big' ? 0.62 : 0.4); if (sx > a.x - w && sx < a.x + w && sy > a.y - 4 && sy < b.y + cam.s * 0.2 && (!best || u.r > best.r)) best = u; }
  if (best) return { unit: best, c: best.c, r: best.r };
  const w = cam.ground(sx, sy), h = fromWorld(w.x, w.z); if (!h) return null; const u = R.unitAt(g, h.c, h.r); if (u && u.kind !== 'hero') return { ...h, unit: u };
  return { ...h, path: started && !busy && g.turn === 'hero' ? R.reach(g, me()).path(h.c, h.r) : null };
}
let drag = null;
const pos = e => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
top.onpointerdown = e => { sound.start(); const [x, y] = pos(e); drag = { x, y, cx: cam.x, cz: cam.z, far: false }; top.setPointerCapture(e.pointerId); };
top.onpointermove = e => { const [x, y] = mouse = pos(e); if (drag) { if (Math.hypot(x - drag.x, y - drag.y) > 7) drag.far = true; if (drag.far) { glide = null; Object.assign(cam, bound({ x: drag.cx - (x - drag.x) / cam.s, z: drag.cz - (y - drag.y) / cam.s * 2 })); } } };
top.onpointerup = e => { const d = drag; drag = null; if (!d || d.far || e.button) return; mouse = pos(e); hover = pick(...mouse); if (busy || !hover || !started) return; if (hover.unit) { if (aiming) { sound.play('button', .5); openAim(hover.unit); } else doAttack(hover.unit); } else if (hover.path?.length) { closeAim(); doWalk(hover.path); } };
top.onpointerleave = () => { if (!drag) mouse = null; };
top.onwheel = e => { e.preventDefault(); cam.zoom = Math.max(0.7, Math.min(1.9, cam.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); resize(); };
top.oncontextmenu = e => { e.preventDefault(); swap(); };
const bind = (id, f) => { $(id).onclick = () => { click(); f(); $(id).blur(); }; };
bind('weapon', swap); bind('aimBtn', toggleAim); bind('reload', doReload); bind('heal', doHeal); bind('end', endTurn); bind('aimClose', closeAim);
$('helpBtn').onclick = () => page(help); $('creditsBtn').onclick = () => page(credits);
bind('music', () => { sound.music = !sound.music; sound.tune(); $('music').textContent = sound.music ? 'Music on' : 'Music off'; });
bind('sfx', () => { sound.sfx = !sound.sfx; $('sfx').textContent = sound.sfx ? 'Sound on' : 'Sound off'; });
const KEYS = { q: 'weapon', a: 'aimBtn', r: 'reload', h: 'heal', ' ': 'end', m: 'music', n: 'sfx' }, held = new Set();
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k.startsWith('arrow')) { if (document.activeElement !== $('log')) { held.add(k); e.preventDefault(); } return; } if (e.repeat) return;
  if (ORDER[k - 1]) { click(); setLook(ORDER[k - 1]); } else if (k === 'escape') { if (!$('aim').hidden) closeAim(); else if (card === help || card === credits) back(); }
  else if (KEYS[k] && (!card || 'mn'.includes(k))) { e.preventDefault(); if (!$(KEYS[k]).disabled) $(KEYS[k]).click(); }
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());

// ---------- picture
function bound(p) { return { x: Math.max(2, Math.min(COLS - 2, p.x)), z: Math.max(2, Math.min(ROWS * ROW_H - 1.5, p.z)) }; }
function resize() { const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); cam.w = w; cam.h = h; cam.s = Math.max(40, Math.min(w / 17, h / 7.6)) * cam.zoom; top.width = w * dpr; top.height = h * dpr; top.dpr = dpr; view?.resize(w, h, dpr); }
new ResizeObserver(resize).observe(stage);
let last = performance.now();
function frame() {
  const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (view && cam.w > 1) {
    const kx = (held.has('arrowright') - held.has('arrowleft')) * dt * 9, kz = (held.has('arrowdown') - held.has('arrowup')) * dt * 16; if (kx || kz) { glide = null; Object.assign(cam, bound({ x: cam.x + kx, z: cam.z + kz })); }
    if (glide) { const k = Math.min(1, dt * 5); cam.x += (glide.x - cam.x) * k; cam.z += (glide.z - cam.z) * k; if (Math.hypot(glide.x - cam.x, glide.z - cam.z) < 0.02) glide = null; }
    hover = mouse && !drag?.far && !card ? pick(...mouse) : null; top.style.cursor = drag?.far ? 'grabbing' : hover?.unit ? 'crosshair' : 'default';
    const x = cam.x, z = cam.z; if (shake > 0) { shake -= dt; cam.x += (Math.random() - .5) * .16 * shake / .25; cam.z += (Math.random() - .5) * .3 * shake / .25; }
    view.render(dt, marks); tg.setTransform(top.dpr, 0, 0, top.dpr, 0, 0); tg.clearRect(0, 0, cam.w, cam.h); if (started) tags(tg); fx.render(tg, dt, cam.w, cam.h); cam.x = x; cam.z = z;
  }
}
const loop = () => { frame(); requestAnimationFrame(loop); };
setInterval(() => { if (performance.now() - last > 90) frame(); }, 45); // a browser that holds back pictures must not hold back the fight
window.game = { get g() { return g; }, get view() { return view; }, get busy() { return busy; }, cam, sound, fx, R, views, hud };
await setLook(ORDER.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'saltpan'); open(intro); loop();
for (const id of ORDER) loadView(id).catch(e => console.error(e));
