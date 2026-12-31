// Ties it together: the rules, the drawing of the chosen look, the mouse and keys, and the panels.
import { ITEMS, ALL, BY, CATS, LOOKS, NEIGHBORS, HY1, DOOR, def, nameOf } from './data.js';
import { Sim, SAVE_KEY, WISHES, dims, inside, roomAt } from './sim.js';
import { lists, icon } from './assets.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), sound = new Sound(), el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
for (const i of document.querySelectorAll('.ic')) setIcon(i, i.dataset.i); function setIcon(e, n) { e.dataset.i = n; e.style.setProperty('--i', `url(assets/ui/i-${n}.svg)`); }
const ic = n => `<i class="ic" data-i="${n}" style="--i:url(assets/ui/i-${n}.svg)"></i>`;
let R = null, loading = false, cat = 'bed', path = null, goal = null, mouse = { x: 0, y: 0, on: false }, drag = null, near = null, stepIn = 0; const keys = new Set(), floats = [];
const view = { mode: 'walk', player: null, hand: null, hover: null, room: -1 };

const events = {
  earn: e => { float(`+${e.n}`, e.x, e.y); sound.play('s-coin', 1, .95 + Math.random() * .12); }, weed: () => sound.play('s-pluck'), shake: a => { sound.play('s-rustle'); if (R) R.shake = { i: a.i, t: .7 }; }, thump: () => sound.play('s-putsoft', .5), fruit: () => sound.play('s-pick', .7),
  lamp: () => sound.play('s-lamp'), arrive: n => { toast(`${who(n.id)} is coming to visit.`); sound.play('s-door-open', .6); }, left: n => toast(`${who(n.id)} went home.`), say: n => { sound.play('s-talk', 1, { a: .95, b: 1.12, c: .82 }[n.id]); }, talk: n => { n.hi = 1; }, happy: n => { n.hi = 1; },
  quest: () => stats(), wish: q => { if (q.ready) { toast('That should do it! Tell a visitor, or press the wish card.'); sound.play('s-star', .7); } stats(); }, thanks: () => { sound.play('s-star'); stats(); }, stars: s => { sound.play('s-star'); toast(`Your home now has ${s.stars} stars!`); }, changed: () => { stats(); cards(); },
};
const sim = new Sim((k, d) => { if (window.game) events[k]?.(d); }), S = () => sim.S, L = () => sim.look, who = id => ({ a: 0, b: 1, c: 2 })[id] !== undefined ? NB(id).names[L()] : id;
function NB(id) { return NEIGHBORS.find(n => n.id === id); }
view.player = sim.player = { x: S().player.x, y: S().player.y, dir: [0, -1], moving: false }; sim.unstick(view.player);

// ---- looks ----
async function setLook(i) {
  if (loading) return; loading = true; drop(); sim.look = i; document.body.dataset.look = i; $('cover').classList.remove('gone'); $('bar').firstChild.style.width = 0; $('covertext').textContent = LOOKS[i].sub; await lists(i); await new Promise(r => setTimeout(r, 60));
  if (R) { R.dispose(); R = null; } $('lookname').textContent = LOOKS[i].title; const C = LOOKS[i].kind === 'iso' ? (await import('./iso.js')).Iso : (await import('./three.js')).Three; const n = new C(sim, $('view'), i, LOOKS[i].id);
  try { await n.load(LOOKS[i].kind === 'iso' ? ITEMS.map(x => x.id) : [...S().items.map(x => x.id)], f => { $('bar').firstChild.style.width = f * 100 + '%'; }); } catch (e) { console.error(e); $('covertext').textContent = 'This look could not be opened: ' + e.message; loading = false; return; }
  n.resize(); n.cam && LOOKS[i].kind === 'iso' && n.pan(0, 0); R = n; sim.index(); sim.rate(); sound.music(i); sim.save(); stats(); cards(true); looks(); loading = false; $('cover').classList.add('gone');
}
function looks() { $('looks').replaceChildren(...LOOKS.map((l, i) => { const b = el('button', 'look' + (i === L() ? ' on' : ''), `<b>${l.title}</b><small>${l.sub}</small>`); b.onclick = () => { sound.play('s-click'); $('looks').hidden = true; if (i !== L()) setLook(i); }; return b; })); }

// ---- small messages ----
function toast(t) { if ([...$('toasts').children].some(c => c.textContent === t)) return; const e = el('div', 'toast'); e.textContent = t; $('toasts').append(e); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), 3600); }
function float(t, x, y) { const e = el('div', 'float', t + ic('coin')); $('bubbles').append(e); floats.push({ e, x, y, t: 0 }); }
const starRow = n => [1, 2, 3, 4, 5].map(i => `<i class="ic" data-i="${n >= i ? 'star' : 'star-empty'}" style="--i:url(assets/ui/i-${n >= i ? 'star' : 'star-empty'}.svg)${n >= i - .5 && n < i ? ';opacity:1;background:linear-gradient(90deg,#dc9a1c 50%,transparent 50%),currentColor;--i:url(assets/ui/i-star.svg);background:linear-gradient(90deg,#dc9a1c 50%,rgba(128,128,128,.45) 50%)' : ''}"></i>`).join('');
function stats() {
  $('coins').textContent = S().coins; $('rating').innerHTML = starRow(sim.rating.stars); $('rating').setAttribute('aria-label', sim.rating.stars + ' stars'); const q = S().quest, w = $('wish'); w.hidden = !q; if (q) { const d = WISHES.find(x => x.id === q.id), ok = sim.wishDone(q); w.classList.toggle('ready', ok); w.innerHTML = `<b>${d.short}</b><small>${ok ? 'Done! Press here for your ' + d.pay + ' coins' : d.hint + '. ' + who(q.from) + ' would love it: ' + d.pay + ' coins.'}</small>`; }
}

// ---- catalog ----
let cardKey = '';
function cards(force) {
  if (view.mode !== 'deco') return; const s = S(), shed = Object.values(s.store).reduce((a, b) => a + b, 0), key = [cat, L(), s.coins, JSON.stringify(s.store), s.own.length, view.hand?.id, view.hand?.src].join('|'); if (!force && key === cardKey) return; cardKey = key;
  $('tabs').replaceChildren(...[['shed', `Shed (${shed})`], ...CATS].map(([id, n]) => { const b = el('button', 'tab' + (cat === id ? ' on' : ''), n); b.onclick = () => { cat = id; sound.play('s-click'); $('cards').scrollLeft = 0; cards(true); }; return b; }));
  const list = cat === 'shed' ? ALL.filter(d => s.store[d.id]) : ALL.filter(d => d.cat === cat), keep = $('cards').scrollLeft;
  $('cards').replaceChildren(...list.map(d => { const n = s.store[d.id] || 0, own = s.own.includes(d.id), free = n || own, c = el('div', 'card' + (view.hand?.id === d.id ? ' on' : '') + (!free && s.coins < d.price ? ' poor' : '')); c.tabIndex = 0; c.role = 'button'; c.dataset.id = d.id; c.innerHTML = `<img alt="" src="${icon(L(), d.id)}"><span class="nm">${nameOf(d.id, L())}</span><span class="pr">${n && cat !== 'shed' ? 'In the shed' : own ? 'Yours' : cat === 'shed' ? '' : ic('coin') + d.price}</span>${n ? `<span class="num">${n}</span>` : ''}`;
    if (cat === 'shed') { const b = el('button', 'sell', `Sell for ${Math.ceil(d.price / 2)}`); b.onclick = e => { e.stopPropagation(); if (view.hand?.id === d.id) drop(); sim.sell(d.id); sound.play('s-coin'); }; c.append(b); } c.onclick = () => choose(d.id); c.onkeydown = e => { if (e.key === 'Enter') choose(d.id); }; return c; }));
  if (!list.length) $('cards').innerHTML = '<p>The shed is empty. Things you put away are kept here, and you can use them again for free.</p>'; $('cards').scrollLeft = keep;
}
$('cards').addEventListener('wheel', e => { if (!e.deltaX) { $('cards').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
function choose(id) { // take something from the catalog into the hand; it is only paid for when it is put down
  if (view.hand?.src === 'moved' && !drop()) return; const d = BY[id], s = S(); if (d.layer === 'paper' || d.layer === 'flooring') { if (!s.own.includes(id) && s.coins < d.price) return poor(d); view.hand = { id, sheet: true, r: 0, src: 'new' }; sound.play('s-pick'); hand(); return; }
  if (!s.store[id] && s.coins < d.price) return poor(d); view.hand = { id, r: 0, src: 'new', wall: d.layer === 'wall', tops: [] }; sound.play('s-pick'); hand();
}
function poor(d) { sound.play('s-no'); toast(`You need ${d.price - S().coins} more coins. Pull weeds, pick fruit or grant a wish.`); }
function hand() { const h = view.hand; $('handbar').hidden = !h; if (h) { $('handname').textContent = nameOf(h.id, L()) + (h.sheet ? ': click a room' : ''); $('h-turn').hidden = h.sheet || h.wall; $('h-shed').hidden = h.src !== 'moved'; $('h-back').innerHTML = (h.src === 'moved' ? 'Put back' : 'Done') + ' <kbd>Esc</kbd>'; } cards(true); }
function aim() { // where would the thing in the hand land?
  const h = view.hand; if (!R || view.mode !== 'deco') return; view.hover = null; view.room = -1; if (!mouse.on) { if (h) h.spot = null; return; } const g = R.ground(mouse.x, mouse.y), wl = R.wallAt(mouse.x, mouse.y);
  if (!h) { const it = R.pick(mouse.x, mouse.y); view.hover = it ? it.u : null; return; } if (h.sheet) { view.room = roomAt(Math.floor(g.x), Math.floor(g.y)); if (view.room < 0 && wl) view.room = roomAt(wl.x, 3); return; }
  if (h.wall) { const w = wl; if (!w) { h.spot = null; return; } const d = def(h.id), x = Math.round(w.fx - d.w / 2), row = d.d === 2 ? 0 : w.row; h.spot = { x, row, ...sim.checkWall(h, x, row) }; return; }
  const [w, d] = dims(def(h.id), h.r), x = Math.round(g.x - w / 2), y = Math.round(g.y - d / 2); h.spot = { x, y, ...sim.check(h, x, y) };
  if (def(h.id).small && !h.tops?.length) { // close to a table top? Then it goes on the table
    const o = R.screen(g.x, g.y), e = R.screen(g.x + 1, g.y); let bd = Math.hypot(e[0] - o[0], e[1] - o[1]) * .5, best = null;
    for (const t of S().items) if (!t.host && def(t.id, L()).surf) for (const c of sim.cells(t)) { const p = R.screen(c[0] + .5, c[1] + .5, R.surface(t.id) + .08), q = Math.hypot(p[0] - mouse.x, p[1] - mouse.y); if (q < bd) { bd = q; best = c; } } if (best) h.spot = { x: best[0], y: best[1], ...sim.check(h, ...best) };
  }
}
function place() {
  const h = view.hand; aim(); if (h.sheet) { if (view.room < 0) return; if (sim.paper(h.id, view.room)) sound.play('s-putsoft'); else poor(BY[h.id]); hand(); return; }
  if (!h.spot || !h.spot.ok) { sound.play('s-no'); toast(h.spot?.why || 'Hang it on a wall inside the house.'); return; } const fresh = h.src === 'new'; let how = null; if (fresh) { how = sim.take(h.id); if (!how) return poor(BY[h.id]); }
  const res = h.wall ? sim.putWall(h.id, h.spot.x, h.spot.row) : sim.put(h, h.spot.x, h.spot.y); if (!res.ok) { toast(res.why); return; } if (h.off && !res.it.off) { res.it.off = 1; } R.pop = { u: res.it.u, t: 0 }; const d = def(h.id); sound.play(d.layer === 'floor' && !d.tile || d.where === 'out' ? 's-putsoft' : 's-put', 1, .95 + Math.random() * .1); if (how === 'bought') setTimeout(() => sound.play('s-buy', .6), 90); for (const n of sim.people) sim.unstick(n);
  if (fresh && (d.run || S().store[h.id]) && (S().store[h.id] || S().coins >= d.price)) { h.spot = null; hand(); } else { view.hand = null; hand(); }
}
function lift(it) { const d = def(it.id), h = sim.lift(it.u); view.hand = { ...h, src: 'moved', wall: d.layer === 'wall' }; sound.play('s-pick'); hand(); aim(); }
function putDown(h) { const res = h.wall ? sim.putWall(h.id, h.from.x, h.from.y) : sim.put({ ...h, r: h.from.r ?? h.r }, h.from.x, h.from.y); if (res.ok && h.off) res.it.off = 1; return res.ok; }
function drop() { const h = view.hand; if (!h) return true; view.hand = null; if (h.src === 'moved') { if (!putDown(h)) { sim.stash(h); toast('Its old place is taken, so it went to the shed.'); } sound.play('s-putsoft'); } if (view.mode === 'deco') hand(); return true; }
function shed() { const h = view.hand; if (!h || h.src !== 'moved') return; view.hand = null; sim.stash(h); sound.play('s-putsoft'); toast(`${nameOf(h.id, L())} is in the shed now.`); hand(); }
function turn() {
  const h = view.hand; if (h) { if (h.sheet || h.wall) return; h.from && (h.from.r ??= h.r); h.r = (h.r + 1) % 4; for (const t of h.tops || []) t.r = (t.r + 1) % 4; sound.play('s-turn'); aim(); return; }
  const it = sim.byU.get(view.hover); if (!it || def(it.id).layer === 'wall') return; const was = it.r, l = sim.lift(it.u); for (let k = 1; k <= 3; k++) { const n = { ...l, r: (was + k) % 4, tops: l.tops.map(t => ({ ...t, r: (t.r + k) % 4 })) }; if (sim.put(n, l.from.x, l.from.y).ok) { sound.play('s-turn'); aim(); return; } } sim.put(l, l.from.x, l.from.y); sound.play('s-no'); toast('There is no room to turn it here.');
}
function mode(m) { if (m === view.mode || !R) return; if (m === 'walk') { drop(); view.mode = 'walk'; view.hover = null; view.room = -1; sim.unstick(view.player); for (const n of sim.people) sim.unstick(n); } else { view.mode = 'deco'; path = null; R.pan(0, LOOKS[L()].kind === 'iso' ? -100 : -45); view.player.moving = false; cat = cat === 'shed' ? 'shed' : inside(Math.floor(view.player.x), Math.floor(view.player.y)) ? (CATS.findIndex(c => c[0] === cat) > 13 ? 'bed' : cat) : (CATS.findIndex(c => c[0] === cat) > 13 ? cat : 'flower'); }
  const d = view.mode === 'deco'; document.body.classList.toggle('deco', d); $('catalog').hidden = !d; $('b-mode').children[1].textContent = d ? 'Done' : 'Decorate'; setIcon($('b-mode').firstElementChild, d ? 'person' : 'hammer'); sound.play('s-click'); hand(); }

// ---- panels ----
function dialog(html) { $('sheet').innerHTML = html + '<div class="row"><button class="btn" id="close">Close</button></div>'; $('dialog').hidden = false; $('sheet').scrollTop = 0; $('close').onclick = shut; sound.play('s-click'); }
function shut() { $('dialog').hidden = true; S().seenHelp = true; sim.save(); }
$('dialog').onpointerdown = e => { if (e.target.id === 'dialog') shut(); };
$('rating').onclick = () => dialog(`<h2>${sim.rating.stars} of 5 stars</h2><p>This is how visitors see your home.</p>${sim.rating.parts.map(p => `<b>${p.name}</b><div class="meter"><span style="width:${p.got / p.max * 100}%"></span></div>`).join('')}`);
$('wish').onclick = () => { if (!sim.claim()) toast('Not yet: ' + WISHES.find(w => w.id === S().quest.id).hint.toLowerCase() + '.'); };
$('b-help').onclick = async () => { const md = await fetch('ASSET_CREDITS.md').then(r => r.text()).catch(() => ''), must = (md.split('## Credits the game must show')[1] || '').split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2)), esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), rows = md.split('\n').filter(l => /^\| \S+ \| (placeholder|final)/.test(l)).map(l => l.split('|').map(c => c.trim())), makers = [...new Set(rows.map(r => r[4]))].sort();
  dialog(`<h2>How to play</h2><ul><li><b>Walk</b>: arrow keys or WASD, or click where you want to go.</li><li><b>E</b> or a click: pull weeds, shake a fruit tree, talk, switch a lamp.</li><li><b>B</b>: decorating mode. Pick a thing from the catalog, click to put it down. Click something that is already there to move it.</li><li><b>R</b> or right click turns it, <b>Del</b> puts it in the shed, <b>Esc</b> puts it back.</li><li>Small things can stand on tables. What stands on a table moves with it.</li><li>Mouse wheel zooms. While decorating, drag the ground or use WASD to look around. In the 3D looks <b>Q</b> and <b>Z</b> turn the view.</li><li>Your house is saved by itself on this computer.</li></ul><h3>Start over</h3><button class="btn" id="reset">Give me a new empty start</button><h3>Credits that must be shown</h3><div class="cred">${must.map(m => `<p>${esc(m)}</p>`).join('')}</div><h3>All art, sound and music (free, mostly CC0)</h3><p class="cred">${makers.map(esc).join(', ')}</p><p class="cred"><a href="ASSET_CREDITS.md" target="_blank">The full list</a></p>`);
  $('reset').onclick = e => { if (e.target.dataset.sure) { sim.noSave = true; localStorage.removeItem(SAVE_KEY); location.reload(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Really? This removes your house. Press again.'; } }; };
$('b-looks').onclick = () => { $('looks').hidden = !$('looks').hidden; sound.play('s-click'); }; $('b-time').onclick = () => { sim.skip(); sound.play('s-click'); }; $('b-mode').onclick = () => mode(view.mode === 'walk' ? 'deco' : 'walk');
$('b-music').onclick = () => { sound.setMusic(!sound.musicOn); $('b-music').classList.toggle('off', !sound.musicOn); }; $('b-fx').onclick = () => { sound.setFx(!sound.fxOn); $('b-fx').classList.toggle('off', !sound.fxOn); }; $('b-music').classList.toggle('off', !sound.musicOn); $('b-fx').classList.toggle('off', !sound.fxOn);
$('h-turn').onclick = turn; $('h-shed').onclick = shed; $('h-back').onclick = drop;
for (const b of document.querySelectorAll('button')) b.addEventListener('pointerup', () => setTimeout(() => b.blur(), 0));

// ---- keys and mouse ----
addEventListener('keydown', e => {
  sound.start(); if (!$('dialog').hidden) { if (e.key === 'Escape') shut(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k.startsWith('arrow') || k === ' ' || k === 'tab') e.preventDefault(); keys.add(k); if (e.repeat) return;
  if (k === 'b' || k === 'tab') mode(view.mode === 'walk' ? 'deco' : 'walk'); else if (view.mode === 'walk') { if ((k === 'e' || k === ' ' || k === 'enter') && near && document.activeElement === document.body) sim.act(near); } else if (k === 'r') turn(); else if (k === 'delete' || k === 'backspace' || k === 'x') { if (!view.hand && view.hover) { const it = sim.byU.get(view.hover); if (it) lift(it); } shed(); } else if (k === 'escape') { if (view.hand) drop(); else mode('walk'); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
const V = $('view'); V.addEventListener('contextmenu', e => { e.preventDefault(); });
V.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY, on: true }; if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.far = true; if (drag.pan && drag.far && R) R.pan(dx, dy); drag.x = e.clientX; drag.y = e.clientY; } });
V.addEventListener('pointerleave', () => { mouse.on = false; });
V.addEventListener('pointerdown', e => {
  sound.start(); $('looks').hidden = true; if (!R || loading) return; mouse = { x: e.clientX, y: e.clientY, on: true }; try { V.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  if (view.mode === 'walk') { if (e.button === 0) goTo(e.clientX, e.clientY); return; } aim(); if (e.button === 2) { turn(); return; } drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false }; if (e.button === 1) { drag.pan = true; e.preventDefault(); return; }
  if (view.hand) drag.place = true; else if (view.hover) { lift(sim.byU.get(view.hover)); drag.lifted = true; } else drag.pan = true;
});
V.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || view.mode !== 'deco' || e.button !== 0) return; mouse = { x: e.clientX, y: e.clientY, on: true }; if (view.hand && (d.place || (d.lifted && d.far))) place(); });
V.addEventListener('wheel', e => { e.preventDefault(); R?.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
addEventListener('resize', () => R?.resize()); addEventListener('pagehide', () => { if (view.hand?.src === 'moved') drop(); keep(); sim.save(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); sim.save(); } });
const keep = () => { S().player = { x: view.player.x, y: view.player.y }; };

function goTo(px, py) { // click to walk; a click on a weed, tree, visitor or lamp also does the job there
  const g = R.ground(px, py), p = view.player; goal = null; let best = null, bd = 1.3; const see = (kind, x, y, o) => { const d = Math.min(Math.hypot(g.x - x, g.y - y), ...(kind === 'tree' ? [.6, 1.2, 1.9] : [.5, 1.1]).map(h => { const s = R.screen(x, y, h); return Math.hypot(s[0] - px, s[1] - py) / 42; })); if (d < bd) { bd = d; best = { kind, x, y, ...o }; } };
  for (const n of sim.people) see('talk', n.x, n.y, { n }); S().weeds.forEach(w => see('weed', w.x + .5, w.y + .5, { w })); S().trees.forEach((n, i) => { if (n) { const t = [[3, 12], [25, 15]][i]; see('tree', t[0] + .5, t[1] + .5, { i }); } }); for (const it of S().items) if (def(it.id, L()).light && def(it.id).layer !== 'wall') { const c = sim.centre(it); if (inside(Math.floor(c[0]), Math.floor(c[1])) === inside(Math.floor(p.x), Math.floor(p.y)) || !inside(Math.floor(c[0]), Math.floor(c[1]))) see('lamp', c[0], c[1], { it }); }
  const tx = Math.floor(best ? best.x : g.x), ty = Math.floor(best ? best.y : g.y); path = sim.route(Math.floor(p.x), Math.floor(p.y), tx, ty, !!best) || sim.route(Math.floor(p.x), Math.floor(p.y), tx, ty, true); goal = best; if (!path && best) path = []; 
}

// ---- every frame ----
const NAMES = { weed: 'pull the weed', tree: 'shake the tree', talk: 'talk', lamp: 'switch the lamp' }; let last = performance.now(), was = null, hudIn = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!R || loading) return; tick(dt); R.draw(dt, view); bubbles(dt);
}
function tick(dt) {
  const p = view.player, open = !$('dialog').hidden; if (!open) sim.step(dt, view.mode === 'deco');
  let ax = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), ay = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0); if (keys.has('q')) R.orbit(dt * 1.4); if (keys.has('z')) R.orbit(-dt * 1.4);
  if (open) { p.moving = false; near = null; } else if (view.mode === 'deco') { if (ax || ay) R.pan(-ax * 620 * dt, -ay * 620 * dt); aim(); }
  else { let d = null; if (ax || ay) { path = null; goal = null; d = R.dir(ax, ay); } else if (path) { while (path.length && Math.hypot(path[0].x - p.x, path[0].y - p.y) < .1) path.shift(); if (path.length) { const g = path[0], l = Math.hypot(g.x - p.x, g.y - p.y); d = [(g.x - p.x) / l, (g.y - p.y) / l]; } else { path = null; if (goal) { near = sim.near(p); if (near && near.kind === goal.kind) sim.act(near.kind === 'lamp' ? goal : near); else if (goal.kind !== 'lamp' && Math.hypot(goal.x - p.x, goal.y - p.y) < 2) sim.act(goal); goal = null; } } }
    p.moving = !!d && (path ? (() => { const l = Math.hypot(path[0].x - p.x, path[0].y - p.y); return sim.move(p, d[0], d[1], Math.min(dt, l / 3.6), 3.6); })() : sim.move(p, d[0], d[1], dt, 3.6)); if (d) p.dir = d; if (path && !p.moving && (p.stuck = (p.stuck || 0) + dt) > .4) { path = null; goal = null; } if (p.moving) p.stuck = 0;
    if (p.moving && (stepIn -= dt) <= 0) { stepIn = .34; const fx = Math.floor(p.x), fy = Math.floor(p.y), on = sim.floorMap.get(fx + fy * 30), n = 1 + (Math.random() * 2 | 0); sound.play(inside(fx, fy) || on?.id === 'path-wood' ? 's-step-wood' : on ? 's-step-stone-' + n : 's-step-grass-' + n, 1, .92 + Math.random() * .16); }
    near = sim.near(p); }
  const inn = inside(Math.floor(p.x), Math.floor(p.y)), door = Math.hypot(p.x - DOOR.x - .5, p.y - HY1) < 1.6; if (was === null) was = { inn, door }; if (door !== was.door && view.mode === 'walk') sound.play(door ? 's-door-open' : 's-door-close', .8); was = { inn, door };
  const h = view.mode === 'walk' && near ? `${near.kind === 'talk' ? 'Talk to ' + who(near.n.id) : NAMES[near.kind][0].toUpperCase() + NAMES[near.kind].slice(1)}` : ''; $('hint').hidden = !h; if (h && $('hint').dataset.t !== h) { $('hint').dataset.t = h; $('hint').innerHTML = `<kbd>E</kbd> ${h}`; }
  if ((hudIn -= dt) <= 0) { hudIn = .5; $('clock').textContent = sim.clock(); const k = sim.dark(); setIcon($('sunmoon'), k > .5 ? 'moon' : 'sun'); setIcon($('b-time').firstElementChild, S().time < .6 ? 'moon' : 'sun'); sound.night(k); keep(); }
}
const bub = new Map();
function bubbles(dt) {
  for (const n of sim.people) { let b = bub.get(n); if (n.say) { if (!b) { b = el('div', 'bubble'); bub.set(n, b); $('bubbles').append(b); } if (b.dataset.t !== n.say.text) { b.dataset.t = n.say.text; b.innerHTML = `<b>${who(n.id)}</b>`; b.append(n.say.text); b.w = b.offsetWidth; b.h = b.offsetHeight; } const [x, y] = R.screen(n.x, n.y, 1.75); b.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.w - 8, x - b.w / 2))}px,${Math.max(66, Math.min(innerHeight - b.h - (view.mode === 'deco' ? 330 : 90), y - b.h))}px)`; } else if (b) { b.remove(); bub.delete(n); } } for (const [n, b] of bub) if (!sim.people.includes(n)) { b.remove(); bub.delete(n); }
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.t += dt; const [x, y] = R.screen(f.x, f.y, 1.4 + f.t); f.e.style.transform = `translate(${x - 20}px,${y}px)`; f.e.style.opacity = Math.min(1, (1.6 - f.t) * 2); if (f.t > 1.6) { f.e.remove(); floats.splice(i, 1); } }
}

window.game = { sim, view, sound, setLook, mode, choose, place, lift, drop, turn, shed, tick, aim, get R() { return R; }, set mouse(m) { mouse = m; }, run(sec) { for (let i = 0; i < sec * 30; i++) tick(1 / 30); } };
if (Q.has('thumbs')) { $('cover').remove(); (await import('./thumbs.js')).thumbs(Q.get('thumbs') ? Q.get('thumbs').split(',') : null); }
else { const i = LOOKS.findIndex(l => l.id === Q.get('look')); await setLook(i >= 0 ? i : S().look || 0); requestAnimationFrame(frame); if (!S().seenHelp) dialog(`<h2>Welcome to your new home</h2><p>The house is yours, with a few things to start with and ${S().coins} coins.</p><ul><li>Walk with the <b>arrow keys</b> or <b>WASD</b>, or click where you want to go.</li><li>Press <b>B</b> to decorate: pick something from the catalog and click to put it down.</li><li>Pull weeds, shake the fruit trees and grant visitors' wishes to earn coins.</li><li>Change the whole look of the world with the <b>Look</b> button, top right.</li></ul>`); }
