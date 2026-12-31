// Dinos vs Robots: loading, screens, controls and the title scene.
import * as THREE from 'three';
import { loadModel, loadTexture, takePictures, pictures, Actor } from './assets.js';
import { audioFiles, loadSound, setMuted, unlock, sfx, music } from './audio.js';
import { DINOS, STARTERS, KINDS, ROBOTS, ISLANDS } from './data.js';
import { Island } from './world.js';
import { Battle } from './battle.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// ---- what is remembered on this computer ----
const SAVE = 'dinos-1';
let save = { hero: 'trex', open: 1, stars: ISLANDS.map(() => 0), found: {}, muted: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE)) }; } catch { /* start fresh */ }
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* private window */ } };
const unlocked = (id) => STARTERS.includes(id) || Object.values(save.found).includes(id);

// ---- the picture ----
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 220);
scene.add(new THREE.HemisphereLight('#ffffff', '#c9b79a', 2.1));
const sun = new THREE.DirectionalLight('#fff4dd', 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
scene.add(sun, sun.target);

let sharp = Math.min(devicePixelRatio || 1, 2);
function resize() {
  renderer.setPixelRatio(sharp);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 50 : 42;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function setSky(color) {
  scene.background = new THREE.Color(color);
  scene.fog = new THREE.Fog(color, 45, 130);
}

// ---- screens ----
let screen = 'load';
let battle = null;
let title = null;

const MAIN = { title: '#b-play', dinos: '#b-go', pause: '#b-resume', nap: '#b-wake', win: '#b-next' };
function show(name) {
  screen = name;
  for (const s of $$('.screen')) s.hidden = s.id !== 's-' + name;
  $('#hud').hidden = name !== 'game';
  input.reset();
  const first = name === 'map' ? $$('.island:not(.locked)').at(-1) : $(MAIN[name] || `#s-${name} button`);
  first?.focus({ preventScroll: true });
}

function click(selector, action) {
  for (const b of $$(selector)) b.addEventListener('click', () => { unlock(); sfx('sfx-button'); action(b); });
}

function showSound() {
  setMuted(save.muted);
  for (const i of $$('.b-sound img')) i.src = `assets/ui/icon-sound-${save.muted ? 'off' : 'on'}.png`;
}

function goTitle() {
  battle?.dispose();
  battle = null;
  title ??= new Title();
  $('#newdino').hidden = true;
  show('title');
  music('music-title');
}

function showDinos() {
  $('#dinos').replaceChildren(...Object.entries(DINOS).map(([id, d]) => {
    const b = document.createElement('button');
    const open = unlocked(id);
    b.className = 'card' + (id === save.hero ? ' on' : '') + (open ? '' : ' locked');
    b.setAttribute('aria-label', open ? d.name : 'Still in an egg');
    b.innerHTML = `<img src="${pictures[id]}" alt="">${open ? '' : '<img class="lock" src="assets/ui/icon-lock.png" alt="">'}`;
    b.onclick = () => {
      unlock();
      if (!open) { sfx('sfx-boing', { rate: 1.3 }); return; }
      save.hero = id;
      store();
      sfx(d.roar, { volume: 0.8 });
      for (const c of $$('.card')) c.classList.toggle('on', c === b);
    };
    return b;
  }));
  show('dinos');
}

function starRow(n) {
  return [0, 1, 2].map((i) => `<img src="assets/ui/star-${i < n ? 'full' : 'empty'}.png" alt="">`).join('');
}

function showMap() {
  $('#islands').replaceChildren(...ISLANDS.map((info, i) => {
    const b = document.createElement('button');
    const open = i < save.open;
    b.className = 'island' + (open ? '' : ' locked');
    b.setAttribute('aria-label', open ? info.name : 'Locked island');
    b.innerHTML = `<div class="pic" style="background-image:url(assets/textures/${info.ground}.jpg)"><img src="${pictures[info.pic]}" alt="">${open ? '' : '<img class="lock" src="assets/ui/icon-lock.png" alt="">'}</div><div class="stars">${starRow(save.stars[i])}</div>`;
    b.onclick = () => {
      unlock();
      if (!open) { sfx('sfx-boing', { rate: 1.3 }); return; }
      sfx('sfx-button');
      start(i);
    };
    return b;
  }));
  show('map');
}

function start(level) {
  title?.dispose();
  title = null;
  battle?.dispose();
  const info = ISLANDS[level];
  setSky(info.sky);
  // Friends from the other islands come along
  const babies = Object.entries(save.found).filter(([key]) => Number(key.split('-')[0]) !== level).map(([, id]) => id).slice(-6);
  $('#eggs').replaceChildren(...info.eggs.map((e) => {
    const img = document.createElement('img');
    img.src = pictures['egg-' + e.dino];
    img.className = 'todo';
    return img;
  }));
  ui.boss(-1);
  $('#newdino').hidden = true;
  battle = new Battle({ scene, camera, level, hero: save.hero, babies, ui });
  const { hearts } = KINDS[DINOS[save.hero].kind];
  ui.hearts(hearts, hearts);
  ui.roar(0);
  $('#b-roar img').src = pictures[save.hero];
  hint.start(level);
  show('game');
}

// ---- what the island tells the screen ----
let hatchTimer = 0;
const ui = {
  hearts(n, max) {
    const box = $('#hearts');
    while (box.children.length < max) box.append(Object.assign(new Image(), { src: pictures.heart, alt: '' }));
    while (box.children.length > max) box.lastChild.remove();
    [...box.children].forEach((h, i) => h.classList.toggle('off', i >= n));
  },
  roar(part) {
    $('#b-roar .meter').style.setProperty('--p', part * 100);
    $('#b-roar').classList.toggle('ready', part >= 1);
    if (part >= 1) hint.roar();
  },
  boss(part) {
    $('#bossbar').hidden = part < 0;
    if (part >= 0) $('#bossbar i').style.width = part * 100 + '%';
  },
  hatch(index, id) {
    const isNew = !unlocked(id);
    save.found[`${battle.level}-${index}`] = id;
    store();
    const img = $('#eggs').children[index];
    img.src = pictures[id];
    img.className = 'got';
    const box = $('#newdino');
    box.querySelector('.who').src = pictures[id];
    box.querySelector('b').textContent = (isNew ? 'New: ' : '') + DINOS[id].name + '!';
    box.hidden = false;
    clearTimeout(hatchTimer);
    hatchTimer = setTimeout(() => { box.hidden = true; }, 2200);
  },
  nap() { setTimeout(() => { if (battle?.state === 'nap' && screen === 'game') show('nap'); }, 900); },
  win({ stars, last }) {
    const n = stars.filter(Boolean).length;
    save.stars[battle.level] = Math.max(save.stars[battle.level], n);
    save.open = Math.max(save.open, Math.min(ISLANDS.length, battle.level + 2));
    store();
    $('#newdino').hidden = true;
    $('#s-win h2').textContent = last ? 'Now we are friends!' : 'You did it!';
    $('#b-next span').textContent = last ? 'Yay!' : 'Next';
    $$('#s-win .stars img').forEach((img, i) => {
      img.src = `assets/ui/star-${i < n ? 'full' : 'empty'}.png`;
      img.style.animationDelay = 0.7 + i * 0.35 + 's';
      img.classList.remove('pop');
      void img.offsetWidth;
      img.classList.add('pop');
      if (i < n) setTimeout(() => { if (screen === 'win') sfx('sfx-star', { rate: 1 + i * 0.12 }); }, 800 + i * 350);
    });
    show('win');
  },
};

// ---- short help, only until it was done once ----
const hint = {
  step: '',
  touch: matchMedia('(pointer: coarse)').matches,
  set(step, text) { this.step = step; $('#hint').hidden = !text; $('#hint').textContent = text || ''; },
  start(level) {
    if (level > 0) { this.set('', ''); return; }
    this.set('walk', this.touch ? 'Slide your finger to walk' : 'Arrow keys or mouse to walk');
  },
  roar() { if (battle?.level === 0) this.set('roar', this.touch ? 'Tap your dino to ROAR!' : 'Press R to ROAR!'); },
  update() {
    if (!this.step || !battle) return;
    const h = battle.hero;
    if (this.step === 'walk' && Math.hypot(h.pos.x - battle.island.start.x, h.pos.z - battle.island.start.z) > 5) this.set('near', '');
    if (this.step === 'near' && battle.nearest(h.pos, 7)) this.set('bonk', this.touch ? 'Tap the red button to bonk!' : 'Space bar to bonk!');
    if (this.step === 'bonk' && battle.robots.some((r) => r.state === 'off')) this.set('done', '');
    if (this.step === 'roar' && h.roar === 0) this.set('done', '');
  },
};

// ---- controls ----
const WALK = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const ray = new THREE.Raycaster();
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const input = {
  keys: new Set(), stick: null, mouse: null, goal: null, foe: null, holdBonk: false, tapBonk: false, tapRoar: false,

  reset() {
    this.keys.clear();
    this.stick = this.mouse = this.goal = this.foe = null;
    this.holdBonk = this.tapBonk = this.tapRoar = false;
    $('#stick').hidden = true;
  },

  floorAt(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    return ray.ray.intersectPlane(floor, new THREE.Vector3());
  },

  // The robot under a finger or the mouse, with room to miss a little
  robotAt(x, y) {
    let best = null;
    let near = Math.max(50, Math.min(innerWidth, innerHeight) * 0.085);
    const v = new THREE.Vector3();
    for (const r of battle.aliveRobots()) {
      v.set(r.pos.x, r.pos.y + r.info.height / 2, r.pos.z).project(camera);
      const d = Math.hypot(((v.x + 1) / 2) * innerWidth - x, ((1 - v.y) / 2) * innerHeight - y) - r.info.height * 9;
      if (d < near) { near = d; best = r; }
    }
    return best;
  },

  read() {
    const h = battle.hero;
    let x = 0;
    let z = 0;
    for (const k of this.keys) if (WALK[k]) { x += WALK[k][0]; z += WALK[k][1]; }
    let bonk = this.holdBonk || this.tapBonk || this.keys.has('Space') || this.keys.has('Enter');
    if (x || z) { this.goal = this.foe = null; const d = Math.hypot(x, z); x /= d; z /= d; }
    else if (this.stick) { x = this.stick.x; z = this.stick.z; }
    else {
      if (this.mouse && !this.foe) this.goal = this.floorAt(this.mouse.x, this.mouse.y);
      if (this.foe) {
        // Walk to the robot that was tapped and bonk it until it is off
        if (this.foe.state === 'off' || this.foe.gone) this.foe = this.goal = null;
        else {
          this.goal = this.foe.pos;
          if (Math.hypot(this.goal.x - h.pos.x, this.goal.z - h.pos.z) < 2.6 + this.foe.info.radius) { bonk = true; this.goal = null; }
        }
      }
      if (this.goal) {
        const dx = this.goal.x - h.pos.x;
        const dz = this.goal.z - h.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.6) { if (!this.mouse) this.goal = null; } else { x = dx / d; z = dz / d; }
      }
    }
    const out = { x, z, bonk, roar: this.tapRoar || this.keys.has('KeyR') };
    this.tapBonk = this.tapRoar = false;
    return out;
  },
};

$('#view').addEventListener('pointerdown', (e) => {
  unlock();
  if (screen !== 'game' || (e.pointerType === 'mouse' && e.button !== 0)) return;
  if (e.pointerType === 'mouse') {
    input.mouse = { x: e.clientX, y: e.clientY };
    input.foe = input.robotAt(e.clientX, e.clientY);
    return;
  }
  hint.touch = true;
  if (input.finger) return;
  input.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { if (input.mouse) input.mouse = { x: e.clientX, y: e.clientY }; return; }
  const f = input.finger;
  if (!f || f.id !== e.pointerId || screen !== 'game') return;
  const size = $('#stick').offsetWidth / 2 || 60;
  let dx = e.clientX - f.x;
  let dy = e.clientY - f.y;
  const d = Math.hypot(dx, dy);
  if (!f.moved && d < 12) return;
  f.moved = true;
  input.goal = input.foe = null;
  if (d > size) {
    // The stick comes along when the finger slides on
    f.x += dx * (1 - size / d);
    f.y += dy * (1 - size / d);
    dx *= size / d;
    dy *= size / d;
  }
  const s = $('#stick');
  s.hidden = false;
  s.style.left = f.x + 'px';
  s.style.top = f.y + 'px';
  s.firstElementChild.style.transform = `translate(${dx}px, ${dy}px)`;
  const push = Math.min(1, (Math.hypot(dx, dy) / size) * 1.5);
  const len = Math.hypot(dx, dy) || 1;
  input.stick = { x: (dx / len) * push, z: (dy / len) * push };
});
for (const type of ['pointerup', 'pointercancel']) {
  addEventListener(type, (e) => {
    unlock();
    if (e.pointerType === 'mouse') { input.mouse = null; return; }
    const f = input.finger;
    if (!f || f.id !== e.pointerId) return;
    input.finger = input.stick = null;
    $('#stick').hidden = true;
    if (!f.moved && type === 'pointerup' && screen === 'game') {
      // A short tap: go there, or go and bonk that robot
      input.foe = input.robotAt(f.x, f.y);
      input.goal = input.floorAt(f.x, f.y);
    }
  });
}
addEventListener('contextmenu', (e) => e.preventDefault());

const bonkButton = $('#b-bonk');
bonkButton.addEventListener('pointerdown', (e) => { unlock(); input.holdBonk = input.tapBonk = true; bonkButton.setPointerCapture(e.pointerId); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) bonkButton.addEventListener(type, () => { input.holdBonk = false; });
$('#b-roar').addEventListener('pointerdown', () => { unlock(); input.tapRoar = true; });
$('#b-pause').addEventListener('click', () => pause());

function pause() {
  if (screen !== 'game' || battle.state !== 'play') return;
  sfx('sfx-button');
  show('pause');
}

addEventListener('keydown', (e) => {
  unlock();
  const game = screen === 'game';
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game) pause();
    else if (screen === 'pause') show('game');
    else if (['dinos', 'credits'].includes(screen)) goTitle();
    else if (screen === 'map') showDinos();
    return;
  }
  if (game) {
    if (WALK[e.code] || ['Space', 'Enter'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    hint.touch = false;
    input.keys.add(e.code);
    return;
  }
  // Arrow keys walk over the buttons of a screen
  const step = WALK[e.code];
  if (!step) return;
  e.preventDefault();
  const list = $$(`#s-${screen} button`);
  const from = document.activeElement.getBoundingClientRect();
  const cx = from.x + from.width / 2;
  const cy = from.y + from.height / 2;
  let best = null;
  let score = Infinity;
  for (const b of list) {
    if (b === document.activeElement) continue;
    const r = b.getBoundingClientRect();
    const dx = r.x + r.width / 2 - cx;
    const dy = r.y + r.height / 2 - cy;
    const along = dx * step[0] + dy * step[1];
    if (along < 5) continue;
    const s = along + Math.abs(dx * step[1] + dy * step[0]) * 2;
    if (s < score) { score = s; best = b; }
  }
  best?.focus();
});
addEventListener('keyup', (e) => input.keys.delete(e.code));
addEventListener('blur', () => { input.reset(); input.finger = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

click('#b-play', showDinos);
click('#b-go', () => (save.open === 1 ? start(0) : showMap()));
click('#b-map-back', showDinos);
click('.b-home', goTitle);
click('#b-resume', () => show('game'));
click('#b-restart, #b-replay', () => start(battle.level));
click('#b-wake', () => { show('game'); battle.wakeUp(); });
click('#b-next', () => {
  const next = battle.level + 1;
  if (next < ISLANDS.length) start(next); else goTitle();
});
click('.b-sound', () => { save.muted = !save.muted; store(); showSound(); });
click('#b-credits', () => show('credits'));

// ---- the title scene: dinos and robots on the beach ----
class Title {
  constructor() {
    this.time = 0;
    this.island = new Island({ ...ISLANDS[0], volcano: true }, 0);
    scene.add(this.island.group);
    setSky(ISLANDS[0].sky);
    const spots = [
      ['dino-trex', 0, -4.2, 0, 1.15], ['dino-triceratops', 0, -7.3, -1.6, 0.9], ['dino-stegosaurus', 0, -6.2, 2.2, 0.75],
      ['robot-tintoy', 2.3, 4.2, 0, -1.15], ['robot-weld', 2, 6.6, -1.8, -0.9], ['robot-cat', 1.7, 6.3, 2, -0.75],
    ];
    this.actors = spots.map(([slot, height, x, z, turn], i) => {
      const a = new Actor(slot, height);
      a.root.position.set(x, 0, z + 14);
      a.root.rotation.y = turn;
      a.play('idle');
      a.update(i * 0.4);
      scene.add(a.root);
      a.next = 1 + i * 1.1;
      return a;
    });
  }

  update(dt) {
    this.time += dt;
    this.island.update(this.time);
    for (const a of this.actors) {
      a.next -= dt;
      if (a.next <= 0) { a.play('attack', { once: true, seconds: 0.8, restart: true }); a.back = 0.8; a.next = 5 + Math.random() * 3; }
      if (a.back > 0 && (a.back -= dt) <= 0) a.play('idle');
      a.update(dt);
    }
    const tall = camera.aspect < 1;
    const far = tall ? 27 : Math.max(17.5, 25 / camera.aspect);
    camera.position.set(Math.sin(this.time * 0.2) * 1.5, tall ? 7 : 4.6, 14 + far);
    camera.lookAt(0, tall ? 1.5 : 1.9, 14);
  }

  dispose() {
    this.island.dispose();
    for (const a of this.actors) a.dispose();
  }
}

// ---- the clock ----
let last = 0;
let slow = 0;
function frame(dt) {
  if (battle) {
    if (screen === 'game' || screen === 'nap' || screen === 'win') battle.update(dt, screen === 'game' && battle.state === 'play' ? input.read() : { x: 0, z: 0 });
    hint.update();
  } else title?.update(dt);
  const at = battle ? battle.cameraAt : new THREE.Vector3(0, 0, 13);
  sun.target.position.copy(at);
  sun.position.set(at.x + 9, 24, at.z + 11);
}
function loop(now) {
  requestAnimationFrame(loop);
  const real = (now - last) / 1000;
  last = now;
  frame(Math.min(real, 0.05));
  renderer.render(scene, camera);
  // A slow tablet gets a softer picture instead of a jerky one. Longer gaps are a hidden window, not a slow one.
  if (screen === 'game' && real < 0.1) {
    slow = Math.max(0, slow + (real > 1 / 40 ? 1 : -1));
    if (slow > 70 && sharp > 0.8) { sharp = Math.max(0.8, sharp * 0.8); slow = 0; resize(); }
  }
}

async function load() {
  const models = [
    ...Object.keys(DINOS).map((d) => 'dino-' + d), ...new Set(Object.values(ROBOTS).map((r) => r.slot)),
    ...new Set(ISLANDS.flatMap((i) => i.props.map((p) => p[0]))), 'egg', 'cage', 'gear', 'bolt', 'apple', 'watermelon', 'heart3d', 'volcano',
  ];
  const effects = ['bonk', 'pow', 'bam', 'poof', 'sleep', 'music', 'dizzy', 'hearts', 'confetti'];
  const jobs = [
    ...models.map((m) => () => loadModel(m)),
    ...new Set(ISLANDS.flatMap((i) => [i.ground, i.sea])),
  ].map((j) => (typeof j === 'string' ? () => loadTexture(j, `assets/textures/${j}.jpg`) : j));
  jobs.push(...effects.map((e) => () => loadTexture('fx-' + e, `assets/effects/fx-${e}.webp`)));
  jobs.push(() => loadTexture('arrow', 'assets/ui/icon-next.png'), () => document.fonts.load('20px Cheese'));
  jobs.push(...audioFiles.map((a) => () => loadSound(a)));
  let done = 0;
  await Promise.all(jobs.map(async (job) => {
    await job();
    $('.bar i').style.width = 4 + (++done / jobs.length) * 96 + '%';
  }));

  takePictures([
    ...Object.keys(DINOS).map((id) => ({ name: id, slot: 'dino-' + id, actor: true, turn: 0.7 })),
    ...Object.keys(DINOS).map((id) => ({ name: 'egg-' + id, slot: 'egg', tint: DINOS[id].egg })),
    { name: 'heart', slot: 'heart3d', tint: '#ff4a5e', tilt: 0 },
    ...['palm-a', 'mushrooms', 'snowman', 'volcano'].map((slot) => ({ name: slot, slot })),
    { name: 'robot-boss', slot: 'robot-boss', actor: true, turn: 0.35 },
  ]);
  $('#bossbar img').src = pictures['robot-boss'];

  const credits = await (await fetch('credits.json')).json();
  $('#credits').replaceChildren(...credits.map((line) => Object.assign(document.createElement('p'), { textContent: line })));
  showSound();
  goTitle();
}

load().catch((err) => { console.error(err); $('.bar').replaceWith('Oh no! Please load the page again.'); });
requestAnimationFrame(loop);

// For testing from the console: step the game without waiting
window.dinos = { get battle() { return battle; }, get screen() { return screen; }, frame, start, input, camera, save, draw: () => renderer.render(scene, camera) };
