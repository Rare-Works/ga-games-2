// Dragon Pizza: fly the dragon over the city and bring five hot pizzas.
import * as THREE from 'three';
import { loadAll } from './assets.js';
import { buildCity, updateCity, heightAt, roofs, shop } from './city.js';
import { dragon, makeDragon, makePizza, poseDragon, showPizzas, makePerson, makeBirds, clearBirds, updateBirds, scareBird, makeBits, bit, burst, updateBits, updateMixers } from './actors.js';
import { startAudio, play, quietMusic, toggleMute, sleepAudio } from './audio.js';
import { listen, letGo, steer, pointer } from './input.js';

const $ = (id) => document.getElementById(id);
const DELIVERIES = 5, SPEED = 14, REACH = 8, MAX_BIRDS = 7, SKY = 0x8fd6ff;
const PARTY = [0xffd83d, 0xff6b4a, 0x5ad1ff, 0x8ee05a, 0xff8fd0];

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, .5, 700);
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(0xb4e4ff, 110, 420);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 260 });
sun.shadow.bias = -.0006;
sun.shadow.normalBias = .25;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xdff3ff, 0x9ec27a, 1.9));

let state = 'load';              // load, start, play, pause, cold, win
let day = 1, delivered = 0, heat = 1, heatTime = 30, tries = 0, rest = 0, safe = 0, clock = 0, flapIn = 0, steamIn = 0, orbit = 0;
let target = null, used = [], customers = [], chef, sign, beam, drop, snap = true;

// ---- screens ----
const SCREENS = { load: 's-load', start: 's-start', pause: 's-pause', cold: 's-cold', win: 's-win', credits: 's-credits' };
const MAIN = { start: 'b-play', pause: 'b-resume', cold: 'b-again', win: 'b-next', credits: 'b-credits-close' };
function show(name) {
  for (const k in SCREENS) $(SCREENS[k]).hidden = k !== name;
  $('hud').hidden = name !== 'play';
  if (MAIN[name]) $(MAIN[name]).focus({ preventScroll: true, focusVisible: false });
}
function enter(next) {
  state = next;
  $('toast').classList.remove('on');
  letGo();
  show(next);
  quietMusic(next === 'pause');
}
function toast(text) {
  const t = $('toast');
  t.classList.remove('on');
  t.textContent = text;
  void t.offsetWidth;
  t.classList.add('on');
}
function drawStars() {
  const icon = (on, i) => `<i class="${on ? 'on' : ''}" style="--i:url(public/assets/ui/icon-star.svg);animation-delay:${i * .18}s"></i>`;
  const row = Array.from({ length: DELIVERIES }, (_, i) => icon(i < delivered, i)).join('');
  $('stars').innerHTML = $('win-stars').innerHTML = row;
}

// ---- the round ----
function toShop() {
  dragon.pos.set(shop.x, shop.y + 7, shop.z + 15);
  dragon.yaw = 0;
  dragon.wobble = 0;
  orbit = 0;
}
const faceCustomer = () => { dragon.yaw = Math.atan2(target.x - dragon.pos.x, target.z - dragon.pos.z); };
function newDay() {
  delivered = 0;
  tries = 0;
  used = [];
  toShop();
  nextCustomer();
  faceCustomer();
  drawStars();
  enter('play');
  toast('Follow the arrow!');
}
function nextCustomer() {
  const far = (r) => Math.hypot(r.x - dragon.pos.x, r.z - dragon.pos.z), max = 88 + delivered * 8 + day * 6;
  const free = roofs.filter((r) => !used.includes(r) && far(r) > 56);
  const near = free.filter((r) => far(r) < max);
  const list = near.length ? near : roofs.filter((r) => !used.includes(r)).sort((a, b) => far(b) - far(a)).slice(0, 3);
  target = list[Math.floor(Math.random() * list.length)];
  used.push(target);
  customers[delivered].stand(target);
  beam.position.set(target.x, target.y, target.z);
  beam.visible = true;
  tries = 0;
  bake();
}
// A hot pizza, with time for the way there. Every new try gets more time.
function bake() {
  const way = Math.hypot(target.x - dragon.pos.x, target.z - dragon.pos.z);
  heatTime = (way / SPEED * Math.max(1.45, 2 - day * .1) + 11) * (1 + tries * .3);
  heat = 1;
  rest = 1;
  showPizzas(DELIVERIES - delivered);
  clearBirds(Math.min(MAX_BIRDS, 2 + day + Math.floor(delivered / 2)));
}
function deliver() {
  const who = customers[delivered];
  drop = { t: 0, from: dragon.pos.clone(), who };
  drop.from.y -= 2;
  delivered++;
  showPizzas(DELIVERIES - delivered);
  beam.visible = false;
  play('sfx-whoosh');
  rest = 2.2;
}
function landed(who) {
  who.cheer = 3.5;
  burst(who.base.clone().setY(who.base.y + 4), 26, PARTY);
  play('sfx-yay');
  play('sfx-deliver');
  drawStars();
  if (delivered < DELIVERIES) {
    toast(['Yum!', 'Yummy!', 'Hooray!', 'Tasty!'][delivered - 1]);
    nextCustomer();
    rest = 2;
  } else {
    rest = 99;
    setTimeout(win, 1600);
  }
}
function win() {
  if (state !== 'play') { pendingWin = true; return; }
  pendingWin = false;
  $('win-text').textContent = 'Five happy people and five hot pizzas!';
  toShop();
  dragon.pos.x -= 10;            // next to the people, not in front of them
  clearBirds(0);
  for (const [i, c] of customers.entries()) {
    c.stand(new THREE.Vector3(shop.x - 5.6 + i * 2.8, shop.y, shop.z + 3.6));
    c.cheer = 9999;
  }
  chef.cheer = 9999;
  snap = true;
  enter('win');
  play('sfx-win');
}
let pendingWin = false;
function cold() {
  tries++;
  toShop();
  showPizzas(DELIVERIES - delivered, true);
  clearBirds(0);
  snap = true;
  enter('cold');
  play('sfx-lose');
}
function tryAgain() {
  toShop();
  faceCustomer();
  bake();
  enter('play');
  play('sfx-bell');
  toast('Hot pizza!');
}
function home() {
  pendingWin = false;
  drop = null;
  prize.visible = false;
  toShop();
  showPizzas(DELIVERIES);
  clearBirds(0);
  beam.visible = false;
  customers.forEach((c) => { c.group.visible = false; c.cheer = 0; });
  chef.cheer = 0;
  snap = true;
  enter('start');
}
let prize;                       // the pizza that flies to the customer

// ---- every frame ----
const fwd = new THREE.Vector3(), camGoal = new THREE.Vector3(), camLook = new THREE.Vector3(), lookGoal = new THREE.Vector3(), tmp = new THREE.Vector3();

function fly(dt) {
  let { x, y } = steer();
  // far outside the city it turns back by itself
  const out = Math.hypot(dragon.pos.x, dragon.pos.z);
  if (out > 122) {
    const home = Math.atan2(-dragon.pos.x, -dragon.pos.z), turn = Math.atan2(Math.sin(home - dragon.yaw), Math.cos(home - dragon.yaw));
    if (Math.abs(turn) > .5) x = -Math.sign(turn);
  }
  turnNow += (x - turnNow) * (1 - Math.exp(-dt * 7));
  climbNow += (y - climbNow) * (1 - Math.exp(-dt * 6));
  dragon.yaw -= turnNow * 1.75 * dt;
  fwd.set(Math.sin(dragon.yaw), 0, Math.cos(dragon.yaw));
  dragon.pos.addScaledVector(fwd, SPEED * (1 - Math.abs(turnNow) * .32) * dt);
  dragon.pos.y += climbNow * 10 * dt;
  // it lifts itself over roofs, so nobody crashes
  let floor = 5;
  for (const step of [0, 5, 10, 15, 20]) floor = Math.max(floor, heightAt(dragon.pos.x + fwd.x * step, dragon.pos.z + fwd.z * step, 2) + 4);
  floor = Math.max(floor, overPeople(dragon.pos, 20, 11));
  if (dragon.pos.y < floor) dragon.pos.y += Math.min(floor - dragon.pos.y, 15 * dt);
  dragon.pos.y = Math.min(dragon.pos.y, 40);
}
let turnNow = 0, climbNow = 0;
// How high to stay near people on a roof, so nothing flies through them.
function overPeople(p, near, above) {
  let y = 0;
  for (const { group, base } of [chef, ...customers]) if (group.visible && Math.hypot(base.x - p.x, base.z - p.z) < near) y = Math.max(y, base.y + above);
  return y;
}

function playing(dt) {
  fly(dt);
  safe -= dt;
  rest -= dt;
  if (rest <= 0) heat -= dt / heatTime;
  if (!drop && delivered < DELIVERIES) {
    const hit = updateBirds(dt, target);
    if (hit && safe <= 0) {
      safe = 2;
      scareBird(hit);
      heat -= 3 / heatTime;
      dragon.wobble = 1;
      play('sfx-squawk', .95 + Math.random() * .2);
      play('sfx-pop');
      for (let i = 0; i < 10; i++) bit('puff', hit.group.position, { speed: 5, life: .8, size: 1.2, grow: 1.5 });
      toast('Oops! Birdie!');
    }
    if (heat <= 0) return cold();
    if (Math.hypot(target.x - dragon.pos.x, target.z - dragon.pos.z) < REACH) deliver();
  } else {
    updateBirds(dt, target);
  }
}

function flyPrize(dt) {
  if (!drop) return;
  drop.t += dt / .8;
  const t = Math.min(1, drop.t);
  prize.visible = true;
  prize.position.lerpVectors(drop.from, tmp.copy(drop.who.base).setY(drop.who.base.y + 3.5), t);
  prize.position.y += Math.sin(t * Math.PI) * 4;
  prize.rotation.y += dt * 9;
  if (t === 1) {
    const who = drop.who;
    drop = null;
    prize.visible = false;
    landed(who);
  }
}

function moveCamera(dt) {
  const tall = innerHeight > innerWidth ? 1.35 : 1;
  if (state === 'play') {
    camGoal.copy(dragon.pos).addScaledVector(fwd, -11.5 * tall);
    camGoal.y += 5 * tall;
    camGoal.y = Math.max(camGoal.y, heightAt(camGoal.x, camGoal.z, 2) + 2, overPeople(camGoal, 9, 11));
    lookGoal.copy(dragon.pos).addScaledVector(fwd, 9);
  } else {
    // in front of the dragon, with the shop and the chef behind it
    orbit += dt;
    const a = Math.sin(orbit * .25) * .35 + .3;
    const party = state === 'win' ? 4 : 0; // a little further back, to get everybody in
    camGoal.set(shop.x + Math.sin(a) * (15 + party) * tall, shop.y + 9.5, dragon.pos.z + Math.cos(a) * (15 + party) * tall);
    lookGoal.set(shop.x, shop.y + 4.4 + party * .6, dragon.pos.z - 2);
  }
  const k = snap ? 1 : 1 - Math.exp(-dt * (state === 'play' ? 4.5 : 3));
  camera.position.lerp(camGoal, k);
  camLook.lerp(lookGoal, snap ? 1 : 1 - Math.exp(-dt * 7));
  snap = false;
  camera.lookAt(camLook);
}

// The big arrow: over the customer when in view, else at the side of the screen to turn to.
function drawGuide() {
  const g = $('guide');
  g.hidden = !target || !!drop || delivered >= DELIVERIES;
  if (g.hidden) return;
  tmp.set(target.x, target.y + 7.5, target.z).applyMatrix4(camera.matrixWorldInverse);
  const behind = tmp.z > 0, dirX = tmp.x;
  tmp.applyMatrix4(camera.projectionMatrix);
  const w = innerWidth, h = innerHeight, edge = Math.min(w, h) * .13;
  let x = (tmp.x + 1) / 2 * w, y = (1 - tmp.y) / 2 * h, angle = 180;
  if (behind || x < edge || x > w - edge) {
    const right = dirX > 0;
    x = right ? w - edge : edge;
    y = h * .5;
    angle = right ? 90 : -90;
    x += Math.sin(clock * 6) * 8;
  } else {
    y = Math.min(h - edge, Math.max(edge * 1.6, y)) + Math.sin(clock * 6) * 8;
  }
  g.style.transform = `translate(${x}px, ${y}px) rotate(${angle}deg)`;
}

const hot = new THREE.Color(0xff5b2e), warm = new THREE.Color(0xffc02e), chilly = new THREE.Color(0x58b7ff), barColor = new THREE.Color();
function drawHud() {
  const h = Math.max(0, heat);
  if (h > .5) barColor.lerpColors(warm, hot, (h - .5) * 2); else barColor.lerpColors(chilly, warm, h * 2);
  $('heat-fill').style.width = h * 100 + '%';
  $('heat-fill').style.background = '#' + barColor.getHexString();
  $('heat').classList.toggle('hurry', h < .3);
  const t = $('touch'), on = pointer.id !== null;
  t.style.opacity = on ? 1 : 0;
  if (on) { t.style.left = pointer.x + 'px'; t.style.top = pointer.y + 'px'; }
  drawGuide();
}

function update(dt) {
  if (state === 'load') return;
  if (state !== 'pause') {
    clock += dt;
    if (pendingWin) win();
    if (state === 'play') playing(dt);
    if (state !== 'play') {      // hover by the shop
      turnNow = climbNow = 0;
      dragon.pos.y = shop.y + 7 + Math.sin(clock * 2) * .5;
    }
    flyPrize(dt);
    poseDragon(dt, turnNow, climbNow);
    updateCity(dt);
    updateMixers(dt);
    updateBits(dt);
    chef.update(dt, camera.position);
    for (const c of customers) if (c.group.visible) c.update(dt, state === 'play' ? dragon.pos : camera.position);
    sign.rotation.y += dt;
    beam.rotation.y += dt * .3;
    beam.scale.x = beam.scale.z = 1 + Math.sin(clock * 3) * .06;
    if ((flapIn -= dt) < 0) { flapIn = 1.11; if (state === 'play') play('sfx-flap', 1, .6); }
    if ((steamIn -= dt) < 0 && delivered < DELIVERIES && state !== 'cold') {
      steamIn = .13 + (1 - heat) * .5;
      tmp.set((Math.random() - .5) * 1.4, -1.8, -.6).applyEuler(dragon.group.rotation).add(dragon.pos);
      bit('puff', tmp, { rise: 2.6, speed: .5, life: .9, size: .4, grow: .6, alpha: .5 });
    }
    if (state === 'win' && Math.random() < dt * 14) {
      tmp.set(dragon.pos.x + (Math.random() - .5) * 26, dragon.pos.y + 9, dragon.pos.z + (Math.random() - .5) * 14);
      bit('star', tmp, { color: PARTY[Math.floor(Math.random() * 5)], speed: 2, fall: 5, life: 2.4, size: .9 });
    }
    moveCamera(dt);
    sun.position.copy(dragon.pos).add(tmp.set(60, 95, 45));
    sun.target.position.copy(dragon.pos).setY(0);
  }
  if (state === 'play') drawHud();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 72 : 58;
  camera.updateProjectionMatrix();
}

// Slow tablets get a lighter picture: first fewer pixels, then no shadows.
let slow = 0, lighter = 0;
function watchSpeed(ms) {
  slow = ms > 42 ? slow + 1 : Math.max(0, slow - 1);
  if (slow < 90 || lighter > 1) return;
  slow = 0;
  if (lighter++ === 0) renderer.setPixelRatio(1);
  else { sun.castShadow = false; }
}

let last = 0;
function frame(now) {
  const ms = now - last;
  last = now;
  update(Math.min(.05, ms / 1000));
  renderer.render(scene, camera);
  if (ms < 200 && state === 'play') watchSpeed(ms);
  requestAnimationFrame(frame);
}

function makeBeam() {
  const geo = new THREE.CylinderGeometry(6, 6, 70, 28, 1, true).translate(0, 35, 0), colors = [];
  for (let i = 0; i < geo.attributes.position.count; i++) colors.push(1, .82, .15, geo.attributes.position.getY(i) > 1 ? 0 : .5);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  beam.visible = false;
  scene.add(beam);
}

function pause() { if (state === 'play') enter('pause'); }
function resume() { if (state === 'pause') enter('play'); }

function wire() {
  const on = (id, job) => $(id).addEventListener('click', () => { startAudio(); play('sfx-pop'); job(); });
  on('b-play', () => { day = 1; newDay(); });
  on('b-pause', pause);
  on('b-resume', resume);
  on('b-again', tryAgain);
  on('b-next', () => { day++; chef.cheer = 0; customers.forEach((c) => { c.group.visible = false; }); newDay(); });
  on('b-home1', home);
  on('b-home2', home);
  on('b-sound', () => { $('b-sound').firstChild.style.setProperty('--i', `url(public/assets/ui/icon-${toggleMute() ? 'mute' : 'sound'}.svg)`); });
  on('b-credits', () => show('credits'));
  on('b-credits-close', () => show('start'));
  addEventListener('keydown', (e) => {
    if (e.repeat || (e.code !== 'Escape' && e.code !== 'KeyP')) return;
    state === 'play' ? pause() : resume();
  });
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); sleepAudio(document.hidden); });
  addEventListener('resize', resize);
  listen($('view'));
}

// The credit lines come straight from the list that is kept with the art. Plain text, no links.
async function fillCredits() {
  const text = await (await fetch('ASSET_CREDITS.md')).text(), box = $('credits');
  const lines = text.split('## Credits the game must show')[1].split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
  const add = (tag, t) => { const el = document.createElement(tag); el.textContent = t; box.append(el); };
  add('b', 'Thank you to the people who made the art and music');
  lines.forEach((l) => add('div', l));
  add('div', 'Also: dragon and pizza by Quaternius. City, trees and clouds by Kay Lousberg. People by Gobkit. Buttons and puffs by Kenney. Letters by GGBotNet. Sounds by Ant Games, AntumDeluge, PWL, Stevedrums and Wyzowl. All CC0.');
}

async function begin() {
  await loadAll((p) => { $('load-bar').firstElementChild.style.width = 4 + p * 96 + '%'; });
  buildCity(scene);
  makeDragon(scene);
  makeBirds(scene, MAX_BIRDS);
  makeBits(scene);
  makeBeam();
  chef = makePerson(scene, 'chef', 5);
  chef.stand(new THREE.Vector3(shop.x + 2, shop.y, shop.z + 2));
  customers = ['kid-boy', 'grandma', 'kid-pinwheel', 'traveller', 'kid-teddy'].map((n) => makePerson(scene, n));
  sign = new THREE.Group();
  for (const side of [1, -1]) {  // a pizza on both sides
    const big = makePizza();
    big.scale.set(2.2, 4, 2.2);
    big.rotation.x = side * Math.PI / 2;
    sign.add(big);
  }
  sign.position.set(shop.x - 4.5, shop.y + 4.6, shop.z - 2.5);
  scene.add(sign);
  prize = makePizza();
  prize.visible = false;
  scene.add(prize);
  await fillCredits();
  await document.fonts.load('20px Cheese');
  wire();
  drawStars();
  home();
}

renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
resize();
requestAnimationFrame(frame);
begin().catch((e) => {
  console.error(e);
  $('s-load').querySelector('p').textContent = 'Oh no, that did not load. Tap to try again.';
  $('s-load').onclick = () => location.reload();
});

// for checking the game from the browser console
window.game = { update, dragon, roofs, heightAt, info: () => ({ state, day, delivered, heat, heatTime, target, birds: renderer.info.render }), cool: (h) => { heat = h; }, render: () => renderer.render(scene, camera) };
