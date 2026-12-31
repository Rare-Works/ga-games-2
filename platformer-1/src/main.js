// Puts it together: keys, the clock, the three looks, sound and the screens.
import { newGame, step, STEP, TUNE } from './sim.js';
import { LEVELS } from './levels.js';
import { Fx } from './view.js';
import { Sound } from './audio.js';
import { PixelLook } from './look-pixel.js';
import { CandyLook } from './look-candy.js';

const $ = (id) => document.getElementById(id);
const LOOKS = {
  gloamfen: { name: 'Gloamfen', make: async (c) => new PixelLook(c), hero: 'Pim the owlet', where: 'the drowned marsh of Gloamfen', gems: 'fen coins', levels: ['The Sunken Path', 'Moonwater', 'The Old Kettleback'], boss: 'Old Kettleback', power: 'Rune: faster, and jumps go higher' },
  sugarspill: { name: 'Sugarspill', make: async (c) => new CandyLook(c), hero: 'Grubb the goblin', where: 'the sticky kingdom of Sugarspill', gems: 'chocolate coins', levels: ['Icing Flats', 'The Night Bakery', 'The Cocoa Brute'], boss: 'The Cocoa Brute', power: 'Sundae: faster, and jumps go higher' },
  farhush: { name: 'Farhush', make: async (c) => new (await import('./look-space.js')).SpaceLook(c), hero: 'Tavi the astronaut', where: 'the quiet planet Farhush', gems: 'sky shards', levels: ['First Footsteps', 'The Long Night', 'The Hive Warden'], boss: 'The Hive Warden', power: 'Charge: faster, and jumps go higher' },
};
const IDS = Object.keys(LOOKS), KEY = 'skitterwick-1';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ look: lookId, volume: sound.volume })); } catch { /* private window: nothing kept */ } };
const query = new URLSearchParams(location.search);

const sound = new Sound(); sound.volume = saved.volume ?? 0.8;
const fx = new Fx(), ready = {}, waiting = {};
let lookId = IDS.includes(query.get('look')) ? query.get('look') : IDS.includes(saved.look) ? saved.look : IDS[0];
let look = null, icons = null, mode = 'loading', s = newGame(0), run = null, last = 0, acc = 0, endWait = 0, asked = 0;

// --- looks -------------------------------------------------------------------
function prepare(id) {
  return (waiting[id] ??= (async () => {
    const canvas = document.createElement('canvas'); $('stage').append(canvas);
    const v = await LOOKS[id].make(canvas); await v.load((k) => { if (!$("loading").hidden) $("loadBar").style.width = `${k * 100}%`; }); v.canvas = canvas; v.pics = v.icons(); ready[id] = v; return v;
  })());
}
async function setLook(id) {
  const n = ++asked, first = !look;
  if (!ready[id]) { $('loading').hidden = false; $('loading').classList.toggle('light', !first); $('loadText').textContent = `Loading ${LOOKS[id].name}`; $('loadBar').style.width = '30%'; }
  let v;
  try { v = await prepare(id); } catch (e) { console.error(e); delete waiting[id]; $('loadText').textContent = `${LOOKS[id].name} did not load: ${e.message}`; if (!first) setTimeout(() => { if (n === asked) $('loading').hidden = true; }, 2500); return; }
  if (n !== asked) return;
  await document.fonts.load(`20px ${{ gloamfen: 'Gloam', sugarspill: 'Sugar', farhush: 'Far' }[id]}`).catch(() => {});
  look?.canvas.classList.remove('on');
  look = v; lookId = id; icons = v.pics; document.body.dataset.look = id; v.canvas.classList.add('on');
  v.level = null; resize(); v.draw(s, fx, 0);
  $('loading').hidden = true; $('banner').hidden = true; $('lookName').textContent = LOOKS[id].name; hudCache = {};
  $('gemIcon').src = icons.gem; $('secretIcon').src = icons.secret; $('powerIcon').src = icons.swift;
  sound.use(id); sound.music(id, LEVELS[s.index].music); save();
  if (mode === 'loading') title(); else screens[mode]?.();
}
const nextLook = () => setLook(IDS[(IDS.indexOf(lookId) + 1) % IDS.length]);
function resize() { const w = innerWidth, h = innerHeight; look?.resize(w, Math.max(1, h)); }
addEventListener('resize', () => { resize(); look?.draw(s, fx, 0); });

// --- keys --------------------------------------------------------------------
const keys = new Set(); let press = false, lastDir = 0;
const MAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump' };
addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = MAP[e.code], typing = e.target.tagName === 'INPUT';
  if (e.code === 'KeyL' && !e.repeat) { nextLook(); return; }
  if (e.code === 'KeyM' && !e.repeat) { sound.setVolume(sound.volume ? 0 : 0.8); save(); if (mode !== 'play') screens[mode]?.(); return; }
  if (mode === 'play') {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) pause(); return; }
    if (e.code === 'KeyR' && !e.repeat) { begin(s.index); return; }
    if (k) { e.preventDefault(); if (!e.repeat) { if (k === 'jump') press = true; if (k === 'left' || k === 'right') lastDir = k === 'left' ? -1 : 1; keys.add(k); } }
  } else if (!e.repeat && !typing) {
    if ((e.code === 'Escape' || e.code === 'KeyP') && mode === 'pause') resume();
    else if (e.code === 'Escape' && mode === 'help') back();
    else if ((e.code === 'Space' || e.code === 'Enter') && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); $('card').querySelector('button.main')?.click(); }
  }
});
addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) keys.delete(k); });
addEventListener('pointerdown', () => sound.unlock());
addEventListener('blur', () => { keys.clear(); if (mode === 'play' && !window.game.noPause) pause(); });

const input = { dir: 0, up: false, down: false, jump: false, jumpPressed: false };
function read() {
  const l = keys.has('left'), r = keys.has('right');
  input.dir = l && r ? lastDir : l ? -1 : r ? 1 : 0; input.up = keys.has('up'); input.down = keys.has('down'); input.jump = keys.has('jump'); s.held = input.jump;
}

// --- the clock ---------------------------------------------------------------
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (Math.abs(dt - 1 / 60) < 0.003) dt = 1 / 60;
  if (!window.game.hold) advance(dt);
}
function advance(dt) {
  if (mode === 'play') {
    read(); acc += dt;
    while (acc >= STEP) { input.jumpPressed = press; press = false; step(s, input); acc -= STEP; }
    if (!s.done) run.time += dt;
    for (const e of s.ev) { fx.on(e); sound.play(e.type); react(e); } s.ev.length = 0;
    fx.runDust(s, dt); fx.step(dt); hud();
    if (s.done && s.doneT > endWait) finish();
  } else if (mode === 'title') s.t += dt * 0.999;
  s.still = mode !== 'play';
  if (look && $('loading').hidden) look.draw(s, fx, mode === 'play' || mode === 'title' ? dt : 0);
}

function react(e) {
  const c = look.cam;
  if (e.type === 'slam') c.shake = 0.3; else if (e.type === 'bosshit') c.shake = 0.22; else if (e.type === 'hurt') c.shake = 0.18; else if (e.type === 'bossdie') { c.shake = 0.5; }
  if (e.type === 'checkpoint') banner('Checkpoint');
  if (e.type === 'secret') banner('You found a hidden chest');
  if (e.type === 'power') banner(e.what === 'shield' ? 'Shield: takes one hit for you' : LOOKS[lookId].power);
  if (e.type === 'roar') banner(LOOKS[lookId].boss);
  if (e.type === 'respawn') c.snap(s, look.aspect);
}

// --- hud ---------------------------------------------------------------------
let hudCache = {};
const set = (k, v, fn) => { if (hudCache[k] !== v) { const old = hudCache[k]; hudCache[k] = v; fn(old); } };
function hud() {
  set('hp', s.h.hp + (s.h.shield ? '+' : ''), (old) => {
    const row = $('hearts'); row.replaceChildren();
    for (let i = 0; i < TUNE.hearts; i++) { const m = new Image(); m.alt = i < s.h.hp ? 'heart' : 'lost heart'; m.src = i < s.h.hp ? icons.heart : icons.empty; if (i >= s.h.hp) { m.className = 'gone'; if (old && i === s.h.hp) m.classList.add('pop'); } row.append(m); }
    if (s.h.shield) { const m = new Image(); m.src = icons.shield; m.alt = 'shield'; row.append(m); }
  });
  set('gems', total('gems') + (run.got[s.index] ? 0 : s.gems), () => { $('gems').textContent = hudCache.gems; });
  set('sec', `${s.secrets}/${s.secretTotal}`, () => { $('secrets').textContent = hudCache.sec; $('secrets').parentElement.hidden = !s.secretTotal; });
  set('swift', Math.ceil((s.h.swift / TUNE.powerTime) * 60), () => { $('power').hidden = s.h.swift <= 0; $('powerBar').style.width = `${(s.h.swift / TUNE.powerTime) * 100}%`; });
  const b = s.boss;
  set('boss', b && !['sleep', 'gone'].includes(b.st) ? b.hp : -1, () => {
    $('bossBar').hidden = hudCache.boss < 0; if (!b) return; $('bossName').textContent = LOOKS[lookId].boss;
    $('bossPips').replaceChildren(...Array.from({ length: b.max }, (_, i) => { const e = document.createElement('i'); if (i >= b.hp) e.className = 'off'; return e; }));
  });
  const near = s.lv.signs.find((q) => Math.abs(q.x - s.h.x) < 2 && Math.abs(q.y - s.h.y) < 3);
  set('hint', near?.text || '', () => { $('hint').hidden = !near; $('hint').textContent = near?.text || ''; });
}
function banner(t) { const b = $('banner'); b.hidden = true; b.textContent = t; void b.offsetWidth; b.hidden = false; }
$('banner').addEventListener('animationend', () => { $('banner').hidden = true; });

// --- screens -----------------------------------------------------------------
const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const looksRow = () => `<div class="row">${IDS.map((i) => `<button data-look="${i}" class="${i === lookId ? 'on' : ''}">${LOOKS[i].name}</button>`).join('')}</div>`;
const volume = () => `<label>Sound <input id="vol" type="range" min="0" max="1" step="0.05" value="${sound.volume}" aria-label="Sound volume"></label>`;
function show(m, html) {
  mode = m; keys.clear(); press = false; $('panel').hidden = false; $('card').innerHTML = html; $('card').scrollTop = 0; $('hud').hidden = m === 'title' || m === 'help'; sound.duck(m !== 'title');
  $('card').querySelectorAll('[data-look]').forEach((b) => { b.onclick = () => setLook(b.dataset.look); });
  const v = $('vol'); if (v) { v.oninput = () => { sound.unlock(); sound.setVolume(+v.value); save(); }; v.onchange = () => v.blur(); }
  $('card').querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { b.blur(); actions[b.dataset.go](); }; });
}
let from = 'title', credits = '';
const actions = {
  start: () => fresh(0), l1: () => fresh(0), l2: () => fresh(1), l3: () => fresh(2),
  resume: () => resume(), again: () => begin(s.index), next: () => begin(s.index + 1), title: () => { s = newGame(0); fx.list = []; sound.music(lookId, LEVELS[0].music); title(); },
  help: () => { from = mode; help(); }, back: () => back(),
};
function title() {
  const L = LOOKS[lookId];
  show('title', `<h1>Skitterwick</h1><p>Take ${L.hero} through ${L.where}. Two short levels, then ${L.boss}.</p>
    <div class="row"><button class="main" data-go="start">Play</button><button data-go="l2">Level 2</button><button data-go="l3">Boss</button><button data-go="help">Keys and credits</button></div>
    <h2>Look (L switches at any time)</h2>${looksRow()}<div class="row">${volume()}</div>`);
}
function pauseScreen() { show('pause', `<h1>Paused</h1><div class="row"><button class="main" data-go="resume">Keep playing</button><button data-go="again">Restart level</button><button data-go="help">Keys and credits</button><button data-go="title">Title</button></div><h2>Look</h2>${looksRow()}<div class="row">${volume()}</div>`); }
function pause() { if (mode === 'play' && !s.done) pauseScreen(); }
function resume() { mode = 'play'; $('panel').hidden = true; $('hud').hidden = false; sound.duck(false); $('card').innerHTML = ''; document.activeElement?.blur(); }
async function help() {
  if (!credits) try { const t = await (await fetch('ASSET_CREDITS.md')).text(); credits = (t.split('## Credits the game must show')[1] || '').split('\n').filter((l) => l.startsWith('- ')).map((l) => `<li>${l.slice(2).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</li>`).join(''); } catch { credits = '<li>See ASSET_CREDITS.md in the game folder.</li>'; }
  show('help', `<h1>Keys</h1><dl><dt>A D or arrows</dt><dd>Run</dd><dt>Space</dt><dd>Jump, and again in the air. Hold for higher</dd><dt>W S or up, down</dt><dd>Climb ladders. Down and space drops through thin ledges</dd><dt>L</dt><dd>Next look</dd><dt>P or Esc</dt><dd>Pause</dd><dt>R</dt><dd>Restart level</dd><dt>M</dt><dd>Sound on or off</dd></dl>
    <p style="margin-top:12px">Land on enemies to beat them, the boss too.</p><div class="row"><button class="main" data-go="back">Back</button></div>
    <h2>Art that asks for credit</h2><ul>${credits}</ul><h2>Also used, free of any terms</h2><ul><li>Ant Games (OpenAssets), Quaternius, Kay Lousberg, Kenney, Pixel-boy (Sparklin Labs), KAPLAY, MrOnion, Aidan_Walker, GGBotNet, subsoap, Wyzowl. The full list is in ASSET_CREDITS.md.</li></ul>`);
}
function back() { (screens[from] || title)(); }
function endScreen() {
  const L = LOOKS[lookId], got = `<div class="stats"><span><img src="${icons.gem}" alt="">${s.gems}/${s.gemTotal} ${L.gems}</span><span><img src="${icons.secret}" alt="">${s.secrets}/${s.secretTotal} hidden chests</span><span>${time(run.levelTime)}</span></div>`;
  if (s.index < 2) show('end', `<h1>${L.levels[s.index]}</h1><p>Done${s.falls ? `, after running out of hearts ${s.falls === 1 ? 'once' : `${s.falls} times`}` : ' without running out of hearts'}.</p>${got}<div class="row"><button class="main" data-go="next">${s.index ? 'On to the boss' : 'Next level'}</button><button data-go="again">Play it again</button><button data-go="title">Title</button></div>`);
  else show('end', `<h1>${L.boss} is beaten</h1><p>${L.hero} can go home. ${run.whole ? `The whole trip took ${time(run.time)} with ${total('gems')} ${L.gems} and ${total('secrets')} of 4 hidden chests.` : `That fight took ${time(run.levelTime)}.`}</p><div class="row"><button class="main" data-go="title">Title</button><button data-go="again">Fight again</button></div>`);
}
const screens = { title, pause: pauseScreen, help, end: endScreen };

function fresh(i) { run = { time: 0, got: [], whole: i === 0 }; begin(i); }
const total = (k) => run.got.reduce((n, g) => n + (g?.[k] || 0), 0);
function begin(i) {
  delete run.got[i];
  s = newGame(i); run.levelStart = run.time; fx.list = []; acc = 0; endWait = i === 2 ? 1.6 : 2.2; keys.clear(); hudCache = {};
  resume(); hud(); look.draw(s, fx, 0); sound.music(lookId, LEVELS[i].music); banner(LOOKS[lookId].levels[i]);
}
function finish() { run.levelTime = run.time - run.levelStart; run.got[s.index] = { gems: s.gems, secrets: s.secrets }; endScreen(); }

$('lookBtn').onclick = () => { $('lookBtn').blur(); nextLook(); };
$('pauseBtn').onclick = () => { $('pauseBtn').blur(); if (mode === 'play') pause(); else if (mode === 'pause') resume(); };

// for tests: hold the clock, step it by hand, look inside
window.game = { get s() { return s; }, get look() { return look; }, get mode() { return mode; }, sound, fx, keys, hold: false, noPause: false, advance, setLook, start: fresh, press: () => { press = true; } };

setLook(lookId).then(() => { for (const i of IDS) prepare(i).catch((e) => { console.error(e); delete waiting[i]; }); });
requestAnimationFrame(frame);
