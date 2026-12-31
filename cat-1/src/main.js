import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadAll, models, url } from './assets.js';
import { Cat } from './cat.js';
import { Grandma } from './grandma.js';
import { World } from './world.js';
import { Effects } from './fx.js';
import { Input } from './input.js';
import { LEVELS, ROOM } from './levels.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const CAT_SIZE = 0.82, SPEED = 2.7, HEARTS = 3;
const { clamp, damp } = THREE.MathUtils;

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#5b3a6b');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.add(new THREE.HemisphereLight('#fff8ee', '#e8c39a', 0.9));
const sun = new THREE.DirectionalLight('#fff0d8', 2.1);
sun.position.set(3.5, 8, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 5.5, bottom: -5.5, near: 1, far: 18 });
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 4;
scene.add(sun);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
const look = new THREE.Vector3(0, 0.4, 0), eye = new THREE.Vector3();

let world, grandma, fx, input;
let mode = 'loading', levelIndex = 0, hearts = HEARTS, time = 0, quiet = 0, endT = 0, best = JSON.parse(localStorage.getItem('cat-1-stars') ?? '[0,0,0]');
const cat = { at: new THREE.Vector3(), face: 0, vy: 0, on: null, leap: null, cool: 0, hidden: false, away: true, speed: 0, idle: 0, get jumping() { return !!this.leap; } };

// ---------- The cat ----------
const forward = () => new THREE.Vector3(Math.sin(cat.face), 0, Math.cos(cat.face));

/** The nearest thing within reach of a paw. */
function itemInReach() {
  if (!cat.on) return null;
  const f = forward();
  let best = null, score = 1e9;
  for (const i of world.items) {
    if (i.state !== 'rest' && i.state !== 'slide') continue;
    if (Math.abs(i.shape.top - cat.at.y) > 0.12) continue;
    const dx = i.obj.position.x - cat.at.x, dz = i.obj.position.z - cat.at.z, d = Math.hypot(dx, dz);
    if (d > 0.85 + i.def.r) continue;
    const s = d - 0.35 * ((dx * f.x + dz * f.z) / (d || 1));
    if (s < score) { score = s; best = i; }
  }
  return best;
}

/** A top the cat can jump onto: in front first, then a little to the sides. */
function jumpSpot() {
  const far = cat.on ? 2.1 : 1.35;
  for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
    const x = Math.sin(cat.face + turn), z = Math.cos(cat.face + turn);
    for (let d = 0.15; d < far; d += 0.07) {
      const px = cat.at.x + x * d, pz = cat.at.z + z * d;
      if (Math.abs(px) > ROOM.x - 0.25 || pz < -ROOM.z + 0.25) break;
      const top = world.topAt(px, pz);
      if (!top) { if (world.solidAt(px, pz)) break; continue; }
      if (top.top === cat.at.y && cat.on && (top === cat.on || world.topAt(cat.at.x + x * d * 0.5, cat.at.z + z * d * 0.5))) continue;
      // A bit further in, as long as it is still on the same top
      let ex = px, ez = pz;
      for (let k = 0.28; k > 0; k -= 0.07) if (world.topAt(px + x * k, pz + z * k)) { ex = px + x * k; ez = pz + z * k; break; }
      return { x: ex, z: ez, y: top.top, top, face: Math.atan2(x, z) };
    }
  }
  return null;
}

function action() {
  if (mode !== 'play' || cat.leap || cat.cool > 0) return;
  if (cat.hidden) leaveBed();
  const item = itemInReach();
  if (item) {
    const p = item.obj.position;
    cat.face = Math.atan2(p.x - cat.at.x, p.z - cat.at.z);
    cat.cool = 0.32;
    cat.model.hit(Math.random() < 0.5 ? 1 : -1);
    audio.play('whoosh', { volume: 0.35, rate: 1.7, seconds: 0.4 });
    world.swat(item, cat.at);
    fx.burst('star', p.clone().setY(p.y + 0.05), 5, { speed: 1.4, size: 0.16, life: 0.4 });
    audio.play(item.def.breaks ? 'clink1' : 'pop', { volume: 0.6 });
    return;
  }
  const grounded = cat.at.y <= (cat.on?.top ?? 0) + 0.02;
  if (!grounded) return;
  const spot = jumpSpot();
  cat.model.squash = 0.6;
  audio.play('whoosh', { volume: 0.25, rate: 1.25, seconds: 0.45 });
  if (spot) {
    const from = cat.at.clone(), to = new THREE.Vector3(spot.x, spot.y, spot.z);
    cat.face = spot.face;
    cat.leap = { from, to, t: 0, time: 0.4 + from.distanceTo(to) * 0.1, peak: Math.max(from.y, to.y) + 0.32, top: spot.top };
  } else cat.vy = 3.3;
}

function leaveBed() {
  cat.hidden = false; cat.away = false;
  const { x, z, turn } = world.bed;
  cat.at.set(x + Math.sin(turn) * 0.75, 0, z + Math.cos(turn) * 0.75);
}

function updateCat(dt) {
  cat.cool = Math.max(0, cat.cool - dt);
  const [mx, mz] = input.move(), push = Math.hypot(mx, mz);
  if (cat.hidden) {
    cat.idle += dt;
    if (push > 0.3 && cat.idle > 0.35) leaveBed();
    cat.speed = 0;
    cat.model.update(dt, 0, { nap: true });
    return;
  }
  if (cat.leap) {
    const l = cat.leap, k = (l.t = Math.min(l.time, l.t + dt)) / l.time, before = cat.at.y;
    cat.at.lerpVectors(l.from, l.to, k);
    const c = 4 * (l.peak - Math.max(l.from.y, l.to.y)) + Math.abs(l.to.y - l.from.y);
    cat.at.y = l.from.y + (l.to.y - l.from.y) * k + c * k * (1 - k);
    cat.model.update(dt, 0, { air: true, vy: cat.at.y - before });
    if (k >= 1) {
      cat.at.copy(l.to); cat.on = l.top; cat.leap = null; cat.vy = 0; cat.model.squash = 1;
      audio.play('thud', { volume: 0.3, rate: 1.6 });
      world.bump(cat.at, cat.at.y, 1.2);
    }
    return;
  }
  cat.speed = damp(cat.speed, push * SPEED, 14, dt);
  if (push > 0.05) {
    const a = Math.atan2(mx, mz), d = Math.atan2(Math.sin(a - cat.face), Math.cos(a - cat.face));
    cat.face += d * (1 - Math.exp(-14 * dt));
    cat.at.x += mx * SPEED * dt; cat.at.z += mz * SPEED * dt;
    cat.idle = 0;
  } else cat.idle += dt;
  world.pushOut(cat.at, cat.at.y, 0.26);
  const under = world.topAt(cat.at.x, cat.at.z, 0.05), floor = under && under.top <= cat.at.y + 0.06 ? under.top : 0;
  if (cat.vy > 0 || cat.at.y > floor + 0.02) {
    cat.vy -= 11 * dt;
    cat.at.y += cat.vy * dt;
    if (cat.at.y <= floor && cat.vy < 0) {
      if (cat.vy < -2) { cat.model.squash = 0.8; audio.play('thud', { volume: 0.2, rate: 1.8 }); }
      cat.at.y = floor; cat.vy = 0;
    }
  } else { cat.at.y = floor; cat.vy = 0; }
  cat.on = cat.at.y > 0.1 && under ? under : null;
  const air = cat.at.y > floor + 0.05;
  if (cat.on && !air) world.bump(cat.at, cat.at.y, push > 0.05 ? SPEED * push : 0);

  const bed = Math.hypot(cat.at.x - world.bed.x, cat.at.z - world.bed.z);
  if (bed > 1.15) cat.away = true;
  if (bed < 0.72 && cat.away && !cat.on && !air && grandma.state !== 'hug') {
    cat.hidden = true; cat.idle = 0; cat.speed = 0;
    const { x, z, turn } = world.bed;
    cat.at.set(x + Math.sin(turn) * 0.16, 0.06, z + Math.cos(turn) * 0.16);
    cat.face = turn;
    audio.play('purr', { volume: 0.7, seconds: 2 });
    fx.burst('heart', new THREE.Vector3(x, 0.9, z), 4, { gravity: 0, up: 0.6, speed: 0.4 });
  }
  cat.model.update(dt, push > 0.05 ? SPEED * push : 0, { air, vy: cat.vy, sit: cat.idle > 1.2 });
}

function placeCat() {
  cat.model.root.position.copy(cat.at);
  cat.model.root.rotation.y = cat.face;
}

// ---------- Rules ----------
function onFall() { audio.play('whoosh', { volume: 0.2, rate: 0.9, seconds: 0.4 }); }

function onLand(item, broke) {
  quiet = 0;
  const p = item.obj.position.clone().setY(0.25);
  audio.play(broke ? 'smash' : 'thud', { volume: broke ? 0.7 : 0.9 });
  if (Math.random() < 0.4) setTimeout(audio.meow, 350);
  fx.burst('gold', p, 10, { speed: 2, up: 2.4, size: 0.26, gravity: -4 });
  shake = 0.12;
  showCount(true);
  if (world.left === 0) return finish(true);
  grandma.hear(item.def.name);
}

function caught() {
  hearts--;
  grandma.state = 'hug'; grandma.t = 0;
  cat.leap = null; cat.on = null;
  grandma.say(hearts ? 'Gotcha! Cuddles!' : 'Sleepy kitty!', 2.4);
  audio.play('laugh', { volume: 0.7, vary: 0.03 });
  setTimeout(() => audio.play('purr', { volume: 0.9, seconds: 2.4 }), 700);
  showHearts(true);
  mode = 'hug'; endT = 0;
  input.release();
}

function updateHug(dt) {
  endT += dt;
  grandma.update(dt, cat);
  const g = grandma.root, k = Math.min(1, endT * 3.5), a = g.rotation.y;
  cat.at.lerp(new THREE.Vector3(g.position.x + Math.sin(a) * 0.36, 0.7, g.position.z + Math.cos(a) * 0.36), k);
  cat.face = a + Math.sin(endT * 3) * 0.12;
  cat.model.update(dt, 0, { sit: true });
  if (Math.floor(endT * 5) !== Math.floor((endT - dt) * 5)) fx.burst('heart', new THREE.Vector3(g.position.x, 1.2, g.position.z + 0.3), 2, { gravity: 0.3, up: 0.9, speed: 0.9, size: 0.26, life: 1.3 });
  if (endT < 2.6) return;
  if (!hearts) return finish(false);
  // Put down softly on the free floor in front of the bed, and grandma has a rest
  const { x, z, turn } = world.bed;
  cat.at.set(x + Math.sin(turn) * 1.25, 0, z + Math.cos(turn) * 0.45);
  cat.face = 0.6; cat.on = null; cat.vy = 0; cat.away = false; cat.idle = 0;
  fx.burst('heart', cat.at.clone().setY(0.5), 6, { gravity: 0 });
  grandma.state = 'calm'; grandma.t = 0; grandma.goal = null; grandma.near = 0; grandma.calmFor = 2.5;
  mode = 'play';
}

function finish(won) {
  mode = won ? 'won' : 'lost'; endT = 0;
  input.release();
  fx.arrow.visible = false;
  $('hud').hidden = true;
  audio.musicSoft(true);
  const stars = Math.max(1, hearts); // the last thing can land during the last cuddle: still a win
  if (won) {
    best[levelIndex] = Math.max(best[levelIndex], stars);
    localStorage.setItem('cat-1-stars', JSON.stringify(best));
    audio.play('win', { volume: 0.8, vary: 0 });
    grandma.say('Oh, you silly kitty!', 3);
    grandma.state = 'wave';
  } else {
    const { x, z, turn } = world.bed;
    cat.hidden = true;
    cat.at.set(x + Math.sin(turn) * 0.16, 0.06, z + Math.cos(turn) * 0.16);
    cat.face = turn;
    grandma.state = 'wave';
    grandma.at.set(x + 1.25, 0, z - 0.35);
    grandma.root.rotation.y = -0.5;
    grandma.say('Nap time!', 3);
  }
  setTimeout(() => { if (mode === 'won' || mode === 'lost') show(won ? 'win' : 'lose'); }, won ? 1500 : 900);
  const last = levelIndex === LEVELS.length - 1;
  $('win-title').textContent = last ? 'Top cat!' : 'You did it!';
  $('win-stars').innerHTML = [1, 2, 3].map((n) => `<i class="icon star ${n <= stars ? 'on' : ''}" style="animation-delay:${0.25 * n}s"></i>`).join('');
  $('next').hidden = last;
}

function startLevel(n) {
  levelIndex = n; hearts = HEARTS; quiet = 0;
  setRoom(n);
  show(null);
  mode = 'play';
  $('hud').hidden = false;
  showHearts(); showCount();
  audio.musicSoft(false);
  audio.meow();
}

function setRoom(n) {
  const level = LEVELS[n];
  fx.clear();
  world.build(level);
  grandma.reset(world, level.grandma);
  Object.assign(cat, { face: 0.5, vy: 0, on: null, leap: null, cool: 0, hidden: false, away: true, speed: 0, idle: 0 });
  cat.at.set(level.cat[0], 0, level.cat[1]);
  cat.model.swat = 0;
}

function goHome() {
  setRoom(0);
  grandma.at.set(1.5, 0, 2.0);
  grandma.root.rotation.y = -0.25;
  grandma.state = 'wave';
  cat.at.set(0.35, 0, 2.3);
  cat.face = 0.15;
  mode = 'home';
  $('hud').hidden = true;
  $('levels').querySelectorAll('button').forEach((b, i) => {
    b.querySelector('.stars').innerHTML = [1, 2, 3].map((k) => `<i class="icon star ${k <= best[i] ? 'on' : ''}"></i>`).join('');
  });
  show('home');
  audio.musicSoft(false);
}

function pause(on = mode === 'play' || mode === 'hug') {
  if (on && (mode === 'play' || mode === 'hug')) { pause.from = mode; mode = 'paused'; input.release(); show('paused'); audio.musicSoft(true); }
  else if (!on && mode === 'paused') { mode = pause.from; show(null); audio.musicSoft(false); }
}

// ---------- Screens ----------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== id; });
  if (id) [...$(id).querySelectorAll('.main')].find((b) => !b.hidden)?.focus({ preventScroll: true });
  else document.activeElement?.blur();
}
function pop(el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
function showHearts(pulse) {
  $('hearts').innerHTML = [1, 2, 3].map((n) => `<i class="icon heart ${n <= hearts ? 'on' : ''}"></i>`).join('');
  $('hearts').setAttribute('aria-label', `${hearts} hearts left`);
  if (pulse) pop($('hearts'));
}
function showCount(pulse) {
  const all = world.items.length, n = all - world.left;
  $('count').textContent = `${n} / ${all}`;
  $('bar').style.width = `${(n / all) * 100}%`;
  if (pulse) pop($('score'));
}
function showMuted() { document.querySelectorAll('.sound').forEach((b) => { b.classList.toggle('off', audio.muted); b.setAttribute('aria-label', audio.muted ? 'Sound is off' : 'Sound is on'); }); }

function click(id, fn) { $(id).addEventListener('click', () => { audio.play('click', { volume: 0.7 }); fn(); }); }

// ---------- Loop ----------
let shake = 0;
function updateCamera(dt, snap) {
  const aspect = camera.aspect, tall = clamp(1.3 / aspect, 1, 1.9);
  let tx, ty, tz, dist, height;
  if (mode === 'home' || (mode === 'paused' && pause.from === 'home')) {
    const wide = aspect > 1.1;
    [tx, ty, tz, dist, height] = [wide ? 0.0 : 0.95, wide ? 0.85 : 0.6, 1.4, 5.2 * (wide ? 1 : 1.35), 1.6];
  } else if (mode === 'won' || mode === 'lost' || mode === 'hug') {
    // The cat and grandma both in view, a little above the card
    const cx = mode === 'won' ? (cat.at.x + grandma.at.x) / 2 : cat.at.x, cz = Math.max(cat.at.z, grandma.at.z), apart = mode === 'won' ? Math.abs(cat.at.x - grandma.at.x) * 0.8 : 0;
    [tx, ty, tz, dist, height] = [clamp(cx, -2.4, 2.4), mode === 'hug' ? 0.8 : 0.25, clamp(cz, -1.6, 1.2), (4.6 + apart) * Math.min(tall, 1.6), 2.6 + apart * 0.5];
  } else {
    [tx, ty, tz] = [clamp(cat.at.x * 0.75, -2.1, 2.1), 0.35 + cat.at.y * 0.3, clamp(cat.at.z * 0.6 - 0.1, -1.2, 1.0)];
    [dist, height] = [5.6 * tall, 5.3 * tall];
  }
  const k = snap ? 1 : 1 - Math.exp(-4 * dt);
  look.lerp(new THREE.Vector3(tx, ty, tz), k);
  eye.lerp(new THREE.Vector3(tx * 0.92, ty + height, tz + dist), k);
  shake = Math.max(0, shake - dt * 0.5);
  camera.position.copy(eye).add(new THREE.Vector3(Math.sin(time * 70) * shake * 0.3, Math.sin(time * 90) * shake * 0.3, 0));
  camera.lookAt(look);
}

function updateHint(dt) {
  quiet += dt;
  const a = fx.arrow, wait = levelIndex === 0 && world.left === world.items.length ? 0.6 : 7;
  a.visible = quiet > wait && !cat.hidden;
  if (a.visible) {
    let best = null, d = 1e9;
    for (const i of world.items) if (i.state === 'rest') { const q = i.obj.position.distanceTo(cat.at); if (q < d) { d = q; best = i; } }
    if (best) a.position.copy(best.obj.position).setY(best.obj.position.y + best.h / 2 + 0.36 + Math.sin(time * 5) * 0.08); else a.visible = false;
  }
  const paw = !!itemInReach(), can = paw || !!jumpSpot();
  $('act').classList.toggle('paw', paw);
  $('act').classList.toggle('glow', can);
}

export function step(dt) {
  time += dt;
  if (mode === 'play') {
    updateCat(dt);
    world.update(dt, time, onFall, onLand);
    if (mode === 'play' && grandma.update(dt, cat)) caught();
    if (mode === 'play') updateHint(dt);
  } else if (mode === 'hug') { updateHug(dt); world.update(dt, time, onFall, onLand); }
  else if (mode === 'home' || mode === 'won' || mode === 'lost') {
    if (mode !== 'home') world.update(dt, time, onFall, onLand);
    if (mode === 'won' && cat.at.y > 0 && !cat.on) cat.at.y = Math.max(0, cat.at.y - 3 * dt);
    if (mode === 'won') grandma.turn(0, dt);
    grandma.setClip('wave');
    grandma.animate(dt);
    cat.model.update(dt, 0, mode === 'lost' ? { nap: true } : { sit: true });
  }
  if (mode === 'paused') return;
  placeCat();
  fx.update(dt, camera);
  updateCamera(dt);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, w > 1500 ? 1.25 : 1.75));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (world) updateCamera(0, true);
}

const clock = new THREE.Timer();
function frame(now) {
  clock.update(now);
  step(Math.min(0.05, clock.getDelta()));
  renderer.render(scene, camera);
}

async function main() {
  await loadAll((k) => { $('load-bar').style.width = `${k * 100}%`; });
  document.querySelectorAll('[data-icon]').forEach((e) => { e.style.setProperty('--icon', `url("${new URL(url(`ic-${e.dataset.icon}`), location.href)}")`); });
  for (const n of ['heart', 'star']) document.documentElement.style.setProperty(`--${n}`, `url("${new URL(url(`ic-${n}`), location.href)}")`);
  fx = new Effects(scene);
  await fx.load();
  world = new World(scene, fx);
  cat.model = new Cat(models['cat-head'].scene, models['cat-body'].scene);
  cat.model.root.scale.setScalar(CAT_SIZE);
  scene.add(cat.model.root);
  grandma = new Grandma(scene, fx);

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), ray = new THREE.Raycaster(), hit = new THREE.Vector3();
  input = new Input($('view'), $('stick'), {
    action, pause: () => pause(mode !== 'paused'), playing: () => mode === 'play',
    aim: (px, py) => {
      ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera);
      plane.constant = -cat.at.y;
      if (!ray.ray.intersectPlane(plane, hit)) return [0, 0];
      const dx = hit.x - cat.at.x, dz = hit.z - cat.at.z, d = Math.hypot(dx, dz);
      return d < 0.22 ? [0, 0] : [dx / d, dz / d];
    },
  });
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => audio.unlock(), { passive: true });
  $('act').addEventListener('pointerdown', (e) => { e.preventDefault(); action(); });
  $('levels').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { audio.play('click'); startLevel(i); }));
  click('pause', () => pause(true));
  click('resume', () => pause(false));
  click('next', () => startLevel(levelIndex + 1));
  click('credits-open', () => show('credits'));
  click('credits-close', () => show('home'));
  document.querySelectorAll('.again').forEach((b) => b.addEventListener('click', () => { audio.play('click'); startLevel(levelIndex); }));
  document.querySelectorAll('.home').forEach((b) => b.addEventListener('click', () => { audio.play('click'); goHome(); }));
  document.querySelectorAll('.sound').forEach((b) => b.addEventListener('click', () => { audio.setMuted(!audio.muted); showMuted(); b.blur(); }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); audio.sleep(document.hidden); });
  addEventListener('resize', resize);
  showMuted();
  goHome();
  resize();
  renderer.compile(scene, camera);
  renderer.setAnimationLoop(frame);
}

main().catch((e) => { console.error(e); $('load-text').textContent = 'Oops! Please load the page again.'; });

// For checking the game from the browser console.
window.game = { step, cat, action, startLevel, get mode() { return mode; }, get world() { return world; }, get grandma() { return grandma; }, get input() { return input; }, get hearts() { return hearts; }, draw: () => renderer.render(scene, camera), info: renderer.info, jumpSpot };
