import { Game, POWERS } from './game.js';
import { LEVELS } from './levels.js';
import { Sound } from './audio.js';
import { powerIcons, badge, POWER_COLORS } from './art.js';
import { Jungle } from './looks/jungle.js';
import { Picnic } from './looks/picnic.js';
import { Cellar } from './looks/cellar.js';

const $ = (id) => document.getElementById(id);
const LOOKS = { jungle: ['Jungle', Jungle], picnic: ['Picnic', Picnic], cellar: ['Cellar', Cellar] };

// What is kept between visits.
const save = { look: 'jungle', muted: false, unlocked: 1, best: { levels: 0, endless: 0 } };
try { Object.assign(save, JSON.parse(localStorage.getItem('snake-1') || '{}')); } catch { /* a fresh start */ }
if (!LOOKS[save.look]) save.look = 'jungle';
const store = () => { try { localStorage.setItem('snake-1', JSON.stringify(save)); } catch { /* private window */ } };

const sound = new Sound(save.muted);
const looks = {};
const loading = {};
let look = null;
let wantedLook = save.look;
let screen = 'loading'; // loading, start, credits, ready, play, paused, lost, cleared, finished
let time = 0;
let record = false;
let badges = {};

const game = new Game((type, data = {}) => {
  if (type === 'level') { for (const l of Object.values(looks)) l.start(game); show('ready'); }
  if (type === 'go') show('play');
  look?.event(type, data);
  if (type === 'eat') {
    sound.effect('eat', 0.92 + Math.random() * 0.16);
    if (data.type !== 'food') sound.effect('power');
    const text = data.type === 'food' || data.type === 'points' ? `+${data.gain}` : POWERS[data.type].label;
    float(data.x, data.y, text);
    checkBest();
  }
  if (type === 'gate') { sound.effect('gate-sound'); float(game.def.gate + 0.5, 0.6, 'The gate is open'); }
  if (type === 'portal') sound.effect('portal-sound');
  if (type === 'crash') { sound.effect('crash'); sound.musicLevel(0.25); }
  if (type === 'dead') { sound.effect('lose', 1, 5); show('lost'); }
  if (type === 'leaving') { sound.effect('win', 1, 4); checkBest(); }
  if (type === 'won') {
    if (!game.isLast) { save.unlocked = Math.max(save.unlocked, game.level + 2); store(); }
    show(game.isLast ? 'finished' : 'cleared');
  }
});

function checkBest() {
  if (game.score > save.best[game.mode]) { save.best[game.mode] = game.score; record = true; store(); }
}

function begin(mode, level = 0) {
  record = false;
  game.start(mode, level);
}

// Looks

function prepare(id) {
  loading[id] ||= (async () => {
    const l = new LOOKS[id][1]($('stage'));
    await l.load();
    looks[id] = l;
    if (game.def) l.start(game);
    return l;
  })();
  return loading[id];
}

async function setLook(id) {
  wantedLook = id;
  drawTools();
  let l;
  try { l = await prepare(id); } catch (e) {
    delete loading[id];
    console.error(e);
    $('card').innerHTML = `<h2>This look did not load</h2><p>${e.message}</p>`;
    $('panel').hidden = false;
    return;
  }
  if (wantedLook !== id || look === l) return;
  look?.show(false);
  look = l;
  save.look = id;
  store();
  document.body.className = id;
  document.body.style.backgroundImage = l.ground ? `url(${l.ground})` : '';
  document.body.style.setProperty('--panel', l.panel ? `url(${l.panel})` : 'none');
  l.show(true);
  resize();
  sound.play(id);
  if (screen !== 'loading') show(screen);
}

function resize() {
  const top = $('hud').hidden ? 8 : $('hud').offsetHeight + 8;
  look?.resize({ x: 8, y: top, w: innerWidth - 16, h: innerHeight - top - 8 });
}

// Screens

const button = (act, text, cls = '', extra = '') => `<button type="button" data-act="${act}" class="${cls}" ${extra}>${text}</button>`;
const nums = () => `<p class="nums">${game.score} points</p><p class="dim">${record ? 'A new best score' : `Best ${save.best[game.mode]}`}</p>`;

function foods() {
  const all = [['food', 'Food', '+10, you grow'], ...Object.entries(POWERS).map(([k, p]) => [k, p.label, p.text])];
  return `<div class="foods">${all.map(([k, a, b]) => `<div><span class="pic"><img src="${look.picture(k)}" alt="">${badges[k] ? `<img src="${badges[k]}" alt="">` : ''}</span><span>${a}</span><span class="dim">${b}</span></div>`).join('')}</div>`;
}

const CRASH = { wall: 'You hit the wall.', gate: 'The gate was still shut.', rock: 'You hit something solid.', self: 'You bit yourself.', enemy: 'It got you.' };

const SCREENS = {
  start: () => `<h1>Snake</h1>
    <p>Eat to open the gate, then leave through it.</p>
    <div class="row">${button('levels', 'Play', 'main big')}${button('endless', 'Endless', 'big')}</div>
    <div class="row">${LEVELS.map((l, i) => button('level', i + 1, '', `data-n="${i}" title="${l.name}" aria-label="Level ${i + 1}, ${l.name}" ${i < save.unlocked ? '' : 'disabled'}`)).join('')}</div>
    ${foods()}
    <p class="dim">Arrow keys, WASD or swipe. P pauses, M turns the sound off, 1 2 3 change the look.</p>
    <p class="dim">Best ${save.best.levels}, endless ${save.best.endless}</p>
    ${button('credits', 'Credits')}`,
  ready: () => `<h2>${game.mode === 'endless' ? '' : `${game.level + 1}. `}${game.def.name}</h2><p>${game.def.hint}</p><p class="dim">Press a direction or swipe to go</p>`,
  paused: () => `<h2>Paused</h2>${foods()}<div class="row">${button('resume', 'Go on', 'main big')}${button('again', 'Start over', 'big')}${button('menu', 'Menu', 'big')}</div>`,
  lost: () => `<h2>The run is over</h2><p>${CRASH[game.why]}</p>${nums()}<div class="row">${button('again', 'Try again', 'main big')}${button('menu', 'Menu', 'big')}</div><p class="dim">Enter tries again</p>`,
  cleared: () => `<h2>Level ${game.level + 1} done</h2><p>Next: ${LEVELS[game.level + 1].name}</p>${nums()}<div class="row">${button('next', 'Next level', 'main big')}${button('menu', 'Menu', 'big')}</div><p class="dim">Enter goes on</p>`,
  finished: () => `<h2>You made it out</h2><p>All five levels are done.</p>${nums()}<div class="row">${button('levels', 'Play again', 'main big')}${button('endless', 'Endless', 'big')}${button('menu', 'Menu', 'big')}</div>`,
  credits: () => `<h2>Credits</h2><div class="credits">Loading</div><div class="row">${button('menu', 'Back', 'main')}</div>`,
};

function show(name) {
  const hud = name === 'loading' || !game.def || name === 'start' || name === 'credits';
  const changed = $('hud').hidden !== false;
  screen = name;
  $('hud').hidden = false;
  $('where').style.visibility = $('score').style.visibility = hud ? 'hidden' : '';
  $('pause').style.visibility = name === 'play' || name === 'paused' ? '' : 'hidden';
  if (changed) resize();
  const html = SCREENS[name]?.();
  $('panel').hidden = !html;
  $('panel').className = name === 'ready' ? 'low' : '';
  if (html) { $('card').innerHTML = html; $('panel').scrollTop = 0; }
  if (name === 'credits') credits();
  sound.musicLevel(name === 'play' || name === 'ready' ? 1 : 0.55);
  drawTools();
}

async function credits() {
  const text = await (await fetch('ASSET_CREDITS.md')).text();
  const box = document.querySelector('.credits');
  if (!box) return;
  box.textContent = '';
  const must = text.split(/^## .*must show.*$/m)[1] || text;
  const intro = document.createElement('p');
  intro.textContent = 'Art and sound found with the game-assets tool. The full list, with the CC0 art, is in ASSET_CREDITS.md.';
  box.append(intro);
  for (const line of must.split('\n').map((l) => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean)) {
    const p = document.createElement('p');
    p.textContent = line;
    box.append(p);
  }
}

function drawTools() {
  $('looks').innerHTML = Object.entries(LOOKS).map(([id, [name]], i) => `<button type="button" data-look="${id}" aria-pressed="${id === wantedLook}" title="Look ${i + 1}">${name}</button>`).join('');
  $('mute').textContent = save.muted ? 'Sound off' : 'Sound on';
  $('pause').textContent = screen === 'paused' ? 'Go on' : 'Pause';
}

function drawHud() {
  if (!game.def) return;
  $('level').textContent = game.mode === 'endless' ? 'Endless' : `Level ${game.level + 1}`;
  const goal = $('goal');
  goal.textContent = game.mode === 'endless' ? `${game.eaten} eaten` : game.gateOpen ? 'Go to the gate' : `${game.eaten} of ${game.need} eaten`;
  goal.classList.toggle('open', game.gateOpen);
  $('points').textContent = game.score;
  $('best').textContent = `Best ${save.best[game.mode]}`;
  const box = $('powers');
  for (const p of ['slow', 'ghost']) {
    let el = box.querySelector(`[data-p=${p}]`);
    const left = ['play', 'paused'].includes(screen) ? game.power[p] : 0;
    if (left <= 0) { el?.remove(); continue; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'power';
      el.dataset.p = p;
      el.style.setProperty('--c', POWER_COLORS[p]);
      el.innerHTML = `<img src="${badges[p]}" alt=""><span>${POWERS[p].label}</span><i></i>`;
      box.append(el);
    }
    el.style.setProperty('--left', left / POWERS[p].time);
  }
}

function float(x, y, text) {
  if (!look) return;
  const el = document.createElement('div');
  el.className = 'float';
  el.textContent = text;
  const [px, py] = look.toScreen(x, y);
  el.style.left = `${Math.max(90, Math.min(innerWidth - 90, px))}px`;
  el.style.top = `${py}px`;
  el.addEventListener('animationend', () => el.remove());
  $('floats').append(el);
}

function pause() {
  if (screen === 'play') show('paused');
  else if (screen === 'paused') show('play');
}

const ACTS = {
  levels: () => begin('levels', 0),
  endless: () => begin('endless'),
  level: (el) => begin('levels', Number(el.dataset.n)),
  resume: pause,
  again: () => begin(game.mode, Math.max(0, game.level)),
  next: () => game.next(),
  menu: () => show('start'),
  credits: () => show('credits'),
};

// Input

const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
const steer = (d) => { if (screen === 'play' || screen === 'ready') game.turn(d); };

addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) steer(KEYS[e.code]); return; }
  if (e.repeat) return;
  const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (n >= 0) setLook(Object.keys(LOOKS)[n]);
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (screen === 'credits') show('start'); else pause(); }
  else if (e.code === 'KeyM') mute();
  else if ((e.code === 'Enter' || e.code === 'Space') && !(document.activeElement?.tagName === 'BUTTON')) {
    const main = $('panel').hidden ? null : $('card').querySelector('button.main');
    if (main) { e.preventDefault(); main.click(); }
  }
});

function mute() { save.muted = !save.muted; store(); sound.setMuted(save.muted); drawTools(); }

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  sound.unlock();
  sound.effect('click');
  b.blur();
  if (b.dataset.look) setLook(b.dataset.look);
  else if (b.id === 'mute') mute();
  else if (b.id === 'pause') pause();
  else ACTS[b.dataset.act]?.(b);
});

let touch = null;
addEventListener('pointerdown', (e) => { sound.unlock(); if (!e.target.closest('button, .credits')) touch = [e.clientX, e.clientY]; });
addEventListener('pointermove', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch[0];
  const dy = e.clientY - touch[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  touch = [e.clientX, e.clientY]; // one long swipe can turn more than once
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { touch = null; });
addEventListener('resize', resize);
addEventListener('blur', () => { if (screen === 'play') pause(); });

// Loop

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (screen !== 'paused') { time += dt; if (screen === 'play') game.update(dt); }
  if (look && game.def) { look.frame(screen === 'paused' ? 0 : dt, time); drawHud(); }
}

(async () => {
  document.body.className = save.look;
  const icons = await powerIcons();
  badges = Object.fromEntries(Object.entries(icons).map(([k, i]) => [k, badge(i.image, POWER_COLORS[k], 96).toDataURL()]));
  // All fonts now, so no other letters flash by when the look changes.
  await Promise.all(Object.keys(LOOKS).flatMap((id) => [id, `${id}-title`]).map((f) => document.fonts.load(`20px ${f}`)));
  game.start('levels', 0); // a level to look at behind the menu
  await setLook(save.look);
  show('start');
  requestAnimationFrame(frame);
  // The other looks load once this one is up, so switching is quick.
  for (const id of Object.keys(LOOKS)) await prepare(id).catch((e) => { delete loading[id]; console.error(e); });
})();

window.snake = { game, looks, sound, setLook, show, save }; // for tests in the console
