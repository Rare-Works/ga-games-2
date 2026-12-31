import * as THREE from 'three';
import { Puppy, TRICKS, COATS } from './puppy.js';
import { loadModels, buildWorld, pieces, SPOT, STAGE } from './world.js';
import { Gestures, HINT, KEYS, KEYCAP } from './gesture.js';
import * as snd from './audio.js';

const $ = (s) => document.querySelector(s), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NAMES = ['Biscuit', 'Waffles', 'Peanut', 'Daisy', 'Buddy', 'Pickle', 'Luna', 'Teddy', 'Noodle', 'Cookie', 'Ziggy', 'Pepper'];
const ORDER = ['sit', 'speak', 'down', 'spin', 'paw', 'jump', 'roll', 'dance'];
const LABEL = { sit: 'Sit', speak: 'Speak', down: 'Lie down', spin: 'Spin', paw: 'Shake', jump: 'Jump', roll: 'Roll over', dance: 'Dance' };
const SHOWS = [{ need: 3, rounds: 4, pass: 3, crowd: 4 }, { need: 5, rounds: 5, pass: 4, crowd: 6 }, { need: 8, rounds: 6, pass: 5, crowd: 8 }];

// ---------- saved game ----------
const SAVE = 'my-puppy-1', fresh = () => ({ coat: 'beagle', name: 'Biscuit', food: 28, clean: 55, fun: 62, rest: 92, tricks: {}, medals: 0 });
let S = fresh(), hasSave = false;
try { const d = JSON.parse(localStorage.getItem(SAVE)); if (d?.name) { S = { ...fresh(), ...d }; hasSave = true; } } catch { /* no saved game */ }
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); hasSave = true; } catch { /* private window */ } };
const stars = (t) => S.tricks[t] || 0, known = () => ORDER.filter((t) => stars(t) >= 3);
const nextTrick = () => ORDER.find((t) => stars(t) < 3), nextShow = () => SHOWS[S.medals];
const canShow = () => S.medals < 3 ? known().length >= nextShow().need : known().length >= 3;

// ---------- 3D ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#world'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
const cam = new THREE.PerspectiveCamera(38, 1, .1, 120), ink = $('#ink').getContext('2d');
const M = await loadModels().catch((e) => { console.error(e); throw e; }); const sounds = snd.loadSounds();
const W = buildWorld(renderer, M), { scene, things } = W;
const pup = new Puppy(M.puppy); pup.setCoat(S.coat); scene.add(pup.group);
pup.obstacles = [{ x: SPOT.tub[0], z: SPOT.tub[1], r: 1.05 }, { x: -2.45, z: -1.35, r: 1.25 }, { x: SPOT.bed[0], z: SPOT.bed[1], r: .85 }, { x: SPOT.bowl[0], z: SPOT.bowl[1], r: .6 }, { x: .75, z: -2.25, r: .7 }, { x: 3.05, z: -.45, r: .5 }, { x: -1.62, z: -.72, r: .42 }];

// ---------- pictures for buttons, taken of the models themselves ----------
const pics = {};
function makePictures() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .01, 50), size = 320; s.environment = scene.environment; s.environmentIntensity = .6;
  s.add(new THREE.HemisphereLight('#fff', '#cbb', 1.6)); const d = new THREE.DirectionalLight('#fff6e6', 2.2); d.position.set(2, 4, 3); s.add(d);
  renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.setClearColor(0, 0);
  const shoot = (name, o, dir, box, near = .92) => {
    s.add(o); o.updateMatrixWorld(true); box ||= new THREE.Box3().setFromObject(o); const m = box.getCenter(V()), r = box.getSize(V()).length() / 2;
    c.position.copy(m).addScaledVector(V(...dir).normalize(), r / Math.sin(12 * Math.PI / 180) * near); c.lookAt(m); renderer.render(s, c); pics[name] = renderer.domElement.toDataURL('image/png'); s.remove(o);
  };
  const rotor = (n) => { const g = new THREE.Group(); M[n].scene.traverse((o) => { if (o.isMesh && o.name.includes('rotor')) g.add(o.clone()); }); return g; };
  shoot('bowl', M['dog-bowl'].scene.clone(), [.5, .9, 1]); shoot('tub', M.bathtub.scene.clone(), [.45, .5, 1]); shoot('ball', M.ball.scene.clone(), [.3, .3, 1]); shoot('bed', M['dog-bed'].scene.clone(), [.2, .9, 1]);
  shoot('star', M.star.scene.clone(), [0, .05, 1]); shoot('trophy', M.trophy.scene.clone(), [.25, .2, 1]); shoot('medal', rotor('medal'), [.15, .05, 1]); shoot('heart', rotor('heart'), [.1, .05, 1]); { const b = things.bone.clone(); b.visible = true; b.rotation.z = .5; shoot('bone', b, [0, 1, .35]); } shoot('stage', M.stage.scene.clone(), [.2, .25, 1]);
  const p = new Puppy(M.puppy); p.inner.scale.setScalar(1);
  const pose = (name, trick, t, box, dir = [.55, .22, 1]) => { p.cur = {}; p.time = 0; p.blinkAt = 99; p.blinkT = 0; p.setPose('stand'); if (trick) p.play(trick); for (let k = 0; k < t; k += .02) p.update(.02); shoot(name, p.group, dir, box, .74); };
  const box = (y0, y1, r) => new THREE.Box3(V(-r, y0, -r), V(r, y1, r));
  COATS.forEach((k) => { p.setCoat(k.id); pose('coat-' + k.id, null, .5, box(.1, .55, .24)); }); 
  const trickPics = () => { p.setCoat(S.coat); const at = { sit: 1.4, speak: .28, down: 1.6, spin: .7, paw: 1.1, jump: .74, roll: 1.2, dance: 1.25 }; const boxes = { jump: box(.3, 1.3, .3), dance: box(.05, 1, .26), down: box(-.05, .5, .34), roll: box(-.05, .6, .34) }; const dirs = { roll: [.9, .5, .9], down: [.75, .35, 1] };
    ORDER.forEach((t) => pose('t-' + t, t, at[t], boxes[t] || box(.02, .6, .27), dirs[t])); };
  trickPics();
}
makePictures();
const sprite = (src) => { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }); };
await document.fonts.load('40px Cheese').catch(() => {});
const zed = document.createElement('canvas'); zed.width = zed.height = 128; { const g = zed.getContext('2d'); g.font = '110px Cheese'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#4b3a55'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeText('Z', 64, 104); g.fillText('Z', 64, 104); }
const mats = { heart: sprite(pics.heart), star: sprite(pics.star), bubble: sprite('assets/effects/bubble.png'), drop: sprite('assets/effects/drop.png'), z: sprite(zed.toDataURL()) };
document.querySelectorAll('#treat img').forEach((i) => { i.src = pics.bone; });

// ---------- little flying things ----------
const parts = [];
function puff(kind, at, { n = 1, spread = .2, up = .6, g = 0, life = 1.2, size = .16, grow = 0 } = {}) {
  for (let i = 0; i < n && parts.length < 130; i++) {
    const s = new THREE.Sprite(mats[kind].clone()); s.position.copy(at).add(V(rnd(-spread, spread), rnd(-spread, spread) * .6, rnd(-spread, spread))); s.renderOrder = 5;
    scene.add(s); parts.push({ s, v: V(rnd(-spread, spread) * 1.4, up * rnd(.6, 1.3), rnd(-spread, spread) * 1.4), g, life: life * rnd(.7, 1.2), t: 0, size: size * rnd(.7, 1.25), grow, sway: rnd(0, 6) });
  }
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; const u = p.t / p.life; if (u >= 1) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
    p.v.y -= p.g * dt; p.s.position.addScaledVector(p.v, dt); if (!p.g) p.s.position.x += Math.sin(p.t * 3 + p.sway) * dt * .12;
    p.s.scale.setScalar(p.size * Math.min(1, u * 8) * (1 + p.grow * u)); p.s.material.opacity = Math.min(1, (1 - u) * 3);
  }
}
const head = () => pup.headPos(V()).add(V(0, .3, 0)), hearts = (n = 4) => { puff('heart', head(), { n, size: .2 }); pup.happy = 2; };

// ---------- time, screens and modes ----------
let run = 0, mode = 'title', paused = false, clock = 0, waits = [], tweens = [];
const wait = (s) => new Promise((done) => waits.push({ at: clock + s, done }));
const tween = (s, fn) => new Promise((done) => tweens.push({ t: 0, s, fn, done }));
const alive = (r) => r === run;
const shots = { // where to look, from which side, how far, half the width that must fit
  title: [[0, .33, .35], [.32, .2, 1], 3.3, .8], choose: [[0, .1, .35], [0, .24, 1], 3.1, .75], home: [[.12, .5, -.05], [0, .42, 1], 5.6, 1.65], train: [[0, .42, .3], [.12, .2, 1], 3.3, 1],
  eat: [[1.62, .38, .7], [-.35, .42, 1], 2.7, .85], bath: [[2.0, .6, -.95], [-.12, .36, 1], 3.0, 1], bed: [[-1.6, .3, .7], [.25, .55, 1], 2.7, .95], show: [[STAGE.x, 1.12, 1], [0, .27, 1], 5.3, 1.3],
};
let shot = shots.title, camPos = null, camAt = V();
function camGoal() {
  const [at, dir, dist, half] = shot, tan = Math.tan(cam.fov * Math.PI / 360), t = V(...at), tall = cam.aspect < 1;
  return [t.clone().addScaledVector(V(...dir).normalize(), Math.max(dist, half / (tan * cam.aspect))), tall && mode !== 'title' ? t.add(V(0, -.04, 0)) : t];
}
const cut = () => { [camPos, camAt] = camGoal(); };
const look = (name, now) => { shot = shots[name]; if (now) cut(); };
const wipe = async (fn) => { $('#wipe').classList.add('on'); await new Promise((r) => setTimeout(r, 300)); await fn(); setTimeout(() => $('#wipe').classList.remove('on'), 80); };

const SCREENS = ['title', 'choose', 'tricks', 'done'];
function enter(m) { // ends whatever was going on
  run++; mode = m; waits = []; tweens = []; pup.stop(); pup.carry = false; pup.extra = null; pup.squint = 0; pup.look = pup.lookUp = 0; stopLoop(); holding = false; act = rub = null; while (junk.length) scene.remove(junk.pop());
  SCREENS.forEach((s) => { $('#' + s).hidden = s !== m; });
  $('#hud').hidden = m === 'title' || m === 'choose'; $('#plate').hidden = m !== 'home'; $('#b-back').hidden = m === 'home';
  for (const id of ['#treat', '#card', '#score', '#meter', '#bubble']) $(id).hidden = true;
  $('#bar').hidden = m !== 'home'; $('#night').style.opacity = 0; document.body.classList.toggle('playing', !['title', 'choose', 'home', 'tricks'].includes(m));
  things.sponge.visible = things.bone.visible = false; things.foam.visible = m === 'bath'; asked = null; hintOn = 0; needOn = null; trail.length = 0; gest.clear(); flying = null; rubbing = null;
  return run;
}
const junk = []; let loopStop = null; const stopLoop = () => { loopStop?.(); loopStop = null; }; let flying = null, rubbing = null, holding = false;
const setIcons = (el, n, of, pic) => { el.innerHTML = Array.from({ length: of }, (_, i) => `<img alt="" src="${pics[pic]}" class="${i < n ? '' : 'no'}">`).join(''); };

// ---------- title and choosing ----------
function title(now) {
  enter('title'); pup.setCoat(S.coat); pup.uniforms.uDirt.value = 0; pup.place(...SPOT.home); pup.setPose('sit'); pup.extra = () => ({ wag: 1 }); W.aimSun(V());
  $('#b-play span').textContent = hasSave ? S.name.slice(0, 10) : 'Play'; $('#b-new').hidden = !hasSave; look('title', now); snd.music('day');
}
let draft = null;
function choose() {
  const r = enter('choose'); draft = { coat: 'beagle', name: NAMES[Math.random() * NAMES.length | 0] };
  pup.setPose('sit'); pup.uniforms.uDirt.value = 0; look('choose'); $('#name').value = draft.name;
  $('#coats').innerHTML = COATS.map((c) => `<button class="tile" data-c="${c.id}" aria-label="${c.id} puppy"><img alt="" src="${pics['coat-' + c.id]}"></button>`).join('');
  const mark = () => document.querySelectorAll('#coats .tile').forEach((b) => b.classList.toggle('on', b.dataset.c === draft.coat)); mark();
  document.querySelectorAll('#coats .tile').forEach((b) => { b.onclick = async () => { draft.coat = b.dataset.c; pup.setCoat(draft.coat); mark(); snd.bark(); hearts(2); await pup.play('speak'); if (alive(r)) pup.setPose('sit'); }; });
}
const stepName = (d) => { const i = NAMES.indexOf($('#name').value); $('#name').value = NAMES[(i + d + NAMES.length) % NAMES.length]; snd.play('pop'); };

// ---------- the garden ----------
const NEEDS = [['food', 'bowl', 'Feed', feed], ['clean', 'tub', 'Bath', bath], ['fun', 'ball', 'Play ball', fetchBall], ['rest', 'bed', 'Sleep', sleep]];
let needOn = null;
$('#bar').innerHTML = NEEDS.map(([k, p, l], i) => `<button class="need" data-k="${k}" aria-label="${l}"><img alt="" src="${pics[p]}"><kbd>${i + 1}</kbd></button>`).join('')
  + `<button class="need fun" data-k="tricks" aria-label="Teach tricks"><img alt="" src="${pics['t-paw']}"><kbd>5</kbd></button><button class="need fun" data-k="show" aria-label="Puppy show"><img alt="" src="${pics.stage}"><kbd>6</kbd></button>`;
const btn = (k) => $(`.need[data-k="${k}"]`);
const lowest = () => NEEDS.map((n) => [n[0], S[n[0]], n[1]]).sort((a, b) => a[1] - b[1])[0];
function drawNeeds() {
  const [k, v, pic] = lowest(), want = v < 40 ? k : null, call = want || (canShow() && S.medals < 3 ? 'show' : nextTrick() ? 'tricks' : 'show');
  for (const [n] of NEEDS) { const b = btn(n); b.style.setProperty('--v', S[n]); b.style.setProperty('--c', S[n] < 40 ? '#f27d6b' : S[n] < 65 ? '#ffd467' : '#7fd3b2'); }
  document.querySelectorAll('.need').forEach((b) => b.classList.toggle('call', b.dataset.k === call)); btn('show').classList.toggle('locked', !canShow());
  if (needOn !== want) { needOn = want; $('#bubble').hidden = !want; if (want) { $('#bubble img').src = pics[pic]; if (mode === 'home') snd.play('whine', { vol: .3, rate: 1.2 }); } }
  $('#bubble').hidden = !want || mode !== 'home';
}
function home(o = {}) {
  const r = enter('home'); $('#who').textContent = S.name; const md = Array.from({ length: 3 }, (_, i) => `<img alt="" src="${pics[i === 2 ? 'trophy' : 'medal']}" class="${i < S.medals ? '' : 'no'}">`).join(''); $('#medals').innerHTML = md;
  look('home', o.now); W.aimSun(V()); snd.music('day'); drawNeeds(); wander(r);
}
async function wander(r) {
  if (Math.hypot(pup.group.position.x - SPOT.home[0], pup.group.position.z - SPOT.home[1]) > .25) await pup.goTo(SPOT.home[0], SPOT.home[1], { yaw: 0, speed: 1.9 }); else await pup.goTo(SPOT.home[0], SPOT.home[1], { yaw: 0 });
  while (alive(r)) {
    pup.setPose(lowest()[1] < 25 ? 'sad' : Math.random() < .5 ? 'sit' : 'stand'); await wait(rnd(4, 7)); if (!alive(r)) return; if (rubbing) continue;
    const k = Math.random();
    if (k < .3 && known().length) { await pup.play(known()[Math.random() * known().length | 0], snd.bark); } else if (k < .75) { await pup.goTo(rnd(-.7, .8), rnd(.1, .8), { yaw: rnd(-.5, .5), speed: 1 }); } else await pup.play('speak', snd.bark);
    if (!alive(r)) return;
  }
}
const showHand = (kind) => { hintOn = clock; hintKind = kind; };
let hintOn = 0, hintKind = null;

async function feed() {
  const r = enter('feed'); look('eat'); await pup.goTo(SPOT.eat[0], SPOT.eat[1], { yaw: SPOT.eat[2], speed: 2.4 }); if (!alive(r)) return;
  pup.setPose('sit'); let n = 0, busy = false; showHand('bowl'); pup.lookUp = -.15;
  const bones = junk; act = async () => {
    if (n >= 3 || busy || !alive(r)) return; n++; hintOn = n < 3 ? clock : 0; const b = things.bone.clone(); b.visible = true; scene.add(b); bones.push(b);
    const to = V(SPOT.bowl[0] + .16 + rnd(-.05, .05), .2 + n * .02, SPOT.bowl[1] + rnd(-.04, .04)), spin = rnd(0, 3); snd.play('pop');
    await tween(.45, (u) => { b.position.set(to.x, to.y + (1 - u * u) * .9, to.z); b.rotation.set(0, spin + u * 3, 0); b.scale.setScalar(.95); }); if (!alive(r)) return; snd.play('bounce', { vol: .35, rate: 1.4 });
    if (n === 3 && !busy) { busy = true; finish(); }
  };
  const finish = async () => {
    act = null; await wait(.2); if (!alive(r)) return; pup.setPose('eat'); pup.extra = (t) => ({ head: Math.sin(t * 11) * .07 }); await wait(.4); if (!alive(r)) return; loopStop = snd.play('eat', { vol: .8, len: 3.4 });
    for (const b of [...bones]) { await wait(1); if (!alive(r)) return; scene.remove(b); bones.shift(); S.food = Math.min(100, S.food + 34); hearts(2); }
    S.food = 100; pup.extra = null; pup.setPose('sit'); await cheer(r); if (alive(r)) home();
  };
}
async function cheer(r) { save(); snd.play('chime'); hearts(8); await pup.play('speak', snd.bark); if (alive(r)) await wait(.35); }

let act = null; // what a tap (or the space bar) does right now
let scrub = 0;
async function bath() {
  const r = enter('bath'); look('bath'); things.foam.visible = false; await pup.goTo(SPOT.tubOut[0], SPOT.tubOut[1], { speed: 2.4, yaw: 2.3 }); if (!alive(r)) return;
  await hop(V(SPOT.tubIn[0], .2, SPOT.tubIn[1]), .75); if (!alive(r)) return; pup.group.rotation.y = SPOT.tubIn[2]; snd.play('splash'); puff('drop', pup.group.position.clone().add(V(0, .4, 0)), { n: 16, up: 1.8, g: 5, spread: .5, life: .9, size: .2 });
  things.foam.visible = true; pup.setPose('stand'); $('#meter').hidden = false; $('#meter img').src = pics.tub; $('#meter i').style.width = '0%'; showHand('scrub'); things.sponge.visible = true; things.sponge.position.set(1.75, .85, -.45); scrub = 0; const from = S.clean, need = 100;
  mode = 'bath'; let acc = 0, last = 0;
  rub = (amount, at) => { // from the pointer or the space bar
    if (!alive(r) || scrub >= need) return; hintOn = 0; scrub = Math.min(need, scrub + amount); acc += amount; $('#meter i').style.width = scrub + '%'; S.clean = Math.max(from, scrub); pup.squint = .6;
    if (acc > 2.2) { acc = 0; puff('bubble', at, { n: 2, size: .17, up: .35, life: 1.7, spread: .12 }); if (clock - last > .11) { last = clock; snd.play('bubble', { vol: .5, rate: rnd(.8, 1.5) }); } }
    if (scrub >= need) dry();
  };
  const dry = async () => {
    rub = null; things.sponge.visible = false; pup.squint = 1; await wait(.3); if (!alive(r)) return; pup.extra = (t) => ({ side: Math.sin(t * 38) * .16, headZ: Math.sin(t * 38 + 1) * .3, ear: .8 + Math.sin(t * 38) * .7, quick: 1 }); snd.play('splash', { rate: 1.3, vol: .5 });
    for (let i = 0; i < 6; i++) { puff('drop', pup.group.position.clone().add(V(0, .45, 0)), { n: 5, up: 1.4, g: 5, spread: .75, life: .7, size: .15 }); await wait(.18); if (!alive(r)) return; }
    pup.extra = null; pup.squint = 0; S.clean = 100; $('#meter').hidden = true; await hop(V(SPOT.tubOut[0], 0, SPOT.tubOut[1] + .15), .75); if (!alive(r)) return; await pup.goTo(SPOT.tubOut[0], SPOT.tubOut[1] + .2, { yaw: .2 }); if (!alive(r)) return; await cheer(r); if (alive(r)) home();
  };
}
let rub = null;
const hop = (to, s) => { const a = pup.group.position.clone(), yaw = pup.group.rotation.y; const face = Math.atan2(to.x - a.x, to.z - a.z); return tween(s, (u) => { pup.group.position.lerpVectors(a, to, u); pup.group.position.y += Math.sin(u * Math.PI) * .75; pup.group.rotation.y = yaw + Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw)) * Math.min(1, u * 3); pup.cur.fl = pup.cur.fr = -.8 * Math.sin(u * Math.PI); pup.cur.bl = pup.cur.br = .8 * Math.sin(u * Math.PI); }); };

const ballHome = [.55, 0, -1.45];
async function fetchBall() {
  const r = enter('fetch'), ball = things.ball; look('home'); ball.position.set(.5, 0, 1.3); let n = 0; $('#score').hidden = false; setIcons($('#score'), 0, 3, 'ball');
  await pup.goTo(0, .5, { yaw: .3, speed: 2.4 }); if (!alive(r)) return;
  const ready = () => { pup.setPose('stand'); pup.extra = (t) => ({ y: -.03, body: .1, head: -.1, wag: 1.5, fl: -.15, fr: -.15 }); showHand('lawn'); act = (p) => { act = null; toss(p); }; };
  const toss = async (p) => {
    hintOn = 0; const a = ball.position.clone(); let x = p ? clamp(p.x, -2.9, 2.9) : rnd(-2, 2), z = p ? clamp(p.z, -2.1, 1.5) : rnd(-1.8, .8);
    for (let k = 0; k < 3; k++) for (const o of pup.obstacles) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || .01; if (d < o.r + .1) { x = o.x + dx / d * (o.r + .12); z = o.z + dz / d * (o.r + .12); } }
    const to = V(x, 0, z), dist = a.distanceTo(to); snd.play('squeak', { vol: .3, len: .35, rate: 1.2 }); pup.extra = null; let flew = false;
    const fly = tween(1.35, (u) => { const k = 1 - (1 - u) ** 1.6; ball.position.lerpVectors(a, to, k); const b = u < .55 ? 4 * (u / .55) * (1 - u / .55) * (.7 + dist * .22) : u < .82 ? 4 * ((u - .55) / .27) * (1 - (u - .55) / .27) * .32 : 4 * ((u - .82) / .18) * (1 - (u - .82) / .18) * .1; ball.position.y = b; ball.rotation.x += .2; if (!flew && u > .55) { flew = true; snd.play('bounce', { vol: .5 }); } });
    await wait(.35); if (!alive(r)) return; snd.bark(); const d = Math.hypot(x - pup.group.position.x, z - pup.group.position.z) || 1, ux = (x - pup.group.position.x) / d, uz = (z - pup.group.position.z) / d;
    await Promise.all([fly, pup.goTo(x - ux * .5, z - uz * .5, { speed: 3 })]); if (!alive(r)) return;
    pup.setPose('eat'); await wait(.3); if (!alive(r)) return; pup.carry = true; snd.play('squeak', { vol: .35, len: .4 }); pup.setPose('stand'); await wait(.12); if (!alive(r)) return;
    await pup.goTo(.15, .75, { yaw: .15, speed: 2.7 }); if (!alive(r)) return; pup.setPose('eat'); await wait(.25); if (!alive(r)) return; pup.carry = false; const h = ball.position.clone(); await tween(.2, (u) => { ball.position.lerpVectors(h, V(.32, 0, 1.3), u); ball.position.y = h.y * (1 - u * u); }); if (!alive(r)) return;
    n++; setIcons($('#score'), n, 3, 'ball'); S.fun = Math.min(100, S.fun + 26); S.rest = Math.max(5, S.rest - 3); hearts(5); snd.play('tulip');
    if (n < 3) return ready(); S.fun = 100; await cheer(r); if (alive(r)) home();
  };
  ready();
}

async function sleep() {
  const r = enter('sleep'); look('bed'); const f = V(Math.sin(SPOT.bedYaw), 0, Math.cos(SPOT.bedYaw));
  await pup.goTo(SPOT.bed[0] + f.x * .95, SPOT.bed[1] + f.z * .95, { speed: 2.2 }); if (!alive(r)) return; await hop(V(SPOT.bed[0] - f.x * .03, .15, SPOT.bed[1] - f.z * .03), .5); if (!alive(r)) return;
  await tween(.7, () => { pup.group.rotation.y += Math.atan2(Math.sin(SPOT.bedYaw + .5 - pup.group.rotation.y), Math.cos(SPOT.bedYaw + .5 - pup.group.rotation.y)) * .12; }); if (!alive(r)) return;
  pup.setPose('sleep'); $('#night').style.opacity = .66; snd.music('night'); $('#meter').hidden = false; $('#meter img').src = pics.bed; $('#meter i').style.width = S.rest + '%'; loopStop = snd.play('snore', { vol: .22, wait: 1.4 });
  const from = Math.min(S.rest, 70); for (let i = 1; i <= 8; i++) { await wait(1); if (!alive(r)) return; S.rest = from + (100 - from) * i / 8; $('#meter i').style.width = S.rest + '%'; puff('z', head(), { size: .2, up: .3, life: 2.2, spread: .08, grow: .6 }); }
  $('#night').style.opacity = 0; snd.music('day'); stopLoop(); await wait(1); if (!alive(r)) return; $('#meter').hidden = true; pup.setPose('stand'); await wait(.5); if (!alive(r)) return;
  await hop(V(SPOT.bed[0] + f.x * 1.05, 0, SPOT.bed[1] + f.z * 1.05), .5); if (!alive(r)) return; await cheer(r); if (alive(r)) home();
}

// ---------- tricks ----------
let asked = null, onSign = null;
function trickMenu() {
  enter('tricks'); const nx = nextTrick(), open = known().length + 2; snd.play('pop');
  $('#grid').innerHTML = ORDER.map((t, i) => `<button class="tile ${t === nx ? 'next' : ''} ${stars(t) >= 3 ? 'full' : ''}" data-t="${t}"><img alt="" src="${pics['t-' + t]}"><b>${LABEL[t]}</b><span class="stars">${Array.from({ length: 3 }, (_, k) => `<img alt="" src="${pics.star}" class="${k < stars(t) ? '' : 'no'}">`).join('')}</span></button>`).join('');
  document.querySelectorAll('#grid .tile').forEach((b) => { b.onclick = () => { snd.play('pop'); teach(b.dataset.t); }; });
}
function card(t, n) { $('#card').hidden = false; $('#card > img').src = pics['t-' + t]; $('#card b').textContent = LABEL[t]; $('#card .stars').hidden = n < 0; setIcons($('#card .stars'), Math.max(0, n), 3, 'star'); $('#card .time').hidden = true; }
const nope = async (r) => { snd.play('whine', { vol: .35, rate: 1.25 }); $('#card').classList.remove('nope'); void $('#card').offsetWidth; $('#card').classList.add('nope'); const s = clock; pup.extra = () => ({ headZ: Math.sin(Math.min(1, (clock - s) * 1.2) * Math.PI) * .5 }); await wait(.9); if (alive(r)) pup.extra = null; };
async function teach(t) {
  const [k, v] = lowest(); if (v < 15) { home(); hearts(0); snd.play('whine', { vol: .4, rate: 1.2 }); return; }
  const r = enter('teach'), before = stars(t); look('train'); card(t, before >= 3 ? 0 : before); let n = before >= 3 ? 0 : before; 
  await pup.goTo(0, .35, { yaw: .62, speed: 2.4 }); if (!alive(r)) return; pup.setPose('stand');
  while (alive(r) && n < 3) {
    // 1: show the sign
    asked = t; hintKind = t; hintOn = n < 2 ? clock : clock + 4; const ok = await new Promise((done) => { onSign = done; }); if (!alive(r)) return;
    if (!ok) { asked = null; await nope(r); if (!alive(r)) return; hintOn = clock; asked = t; continue; }
    // 2: he does it, 3: quick, a treat
    asked = null; hintOn = 0; snd.play('tulip'); const b = $('#treat'); let got = false; const doing = pup.play(t, snd.bark); await wait(TRICKS[t].time * .55); if (!alive(r)) return; b.hidden = false;
    const T = 4.5, s = clock; act = () => { if (!b.hidden) { got = true; b.hidden = true; } }; doing.then(() => { if (alive(r) && !got) pup.setPose('sit'); });
    while (alive(r) && !got && clock - s < T) { b.style.setProperty('--v', 100 * (1 - (clock - s) / T)); await wait(.03); } if (!alive(r)) return; act = null; b.hidden = true;
    if (!got) { await nope(r); if (!alive(r)) return; pup.setPose('stand'); continue; }
    if (pup.trick) await doing; if (!alive(r)) return; await giveTreat(r); if (!alive(r)) return;
    n++; if (before < 3) { S.tricks[t] = n; S.food = Math.max(5, S.food - 3); S.rest = Math.max(5, S.rest - 3); S.fun = Math.max(5, S.fun - 2); save(); } setIcons($('#card .stars'), n, 3, 'star'); puff('star', head(), { n: 5, size: .2, up: .9 }); snd.play('chime'); await wait(.7); if (!alive(r)) return; pup.setPose('stand');
  }
  if (!alive(r)) return; await pup.play(t, snd.bark); if (!alive(r)) return;
  const nx = nextTrick(), show = canShow() && S.medals < 3; snd.play('levelup'); snd.bark();
  finish({ pic: 't-' + t, title: LABEL[t] + '!', text: `${S.name} did it!`, stars: 3, buttons: [show ? ['stage', () => startShow(), true] : nx && ['play', () => { const [, low] = lowest(); low < 25 ? home() : teach(nx); }, true, LABEL[nx]], ['home', () => home()]] });
}
async function giveTreat(r) {
  const b = things.bone, a = cam.position.clone().lerp(head(), .35).add(V(0, -.35, 0)); b.visible = true; b.scale.setScalar(.8); const to = pup.mouth.getWorldPosition(V()); snd.play('pop'); pup.lookUp = -.2;
  await tween(.4, (u) => { b.position.lerpVectors(a, to, u); b.position.y += Math.sin(u * Math.PI) * .2; b.rotation.set(.6, u * 6, 0); }); if (!alive(r)) return; b.visible = false; pup.lookUp = 0; snd.play('eat', { vol: .6, len: .7, at: .1 }); hearts(5); pup.extra = (t) => ({ head: Math.sin(t * 16) * .07 }); await wait(.55); if (alive(r)) pup.extra = null;
}

// ---------- the show ----------
function startShow() { wipe(() => { runShow(); }); } // not awaited: the wipe has to lift while the show runs
async function runShow() {
  const lvl = Math.min(S.medals, 2), again = S.medals >= 3, cfg = again ? { rounds: 5, pass: 4, crowd: 8 } : SHOWS[lvl], r = enter('show'); look('show', true); W.aimSun(STAGE); W.show(cfg.crowd); snd.music('show'); things.foam.visible = false;
  pup.place(STAGE.x - 1.05, STAGE.z - .1, 1.2, STAGE.y); pup.setPose('stand'); restoreObs?.(); const saveObs = pup.obstacles; pup.obstacles = []; restoreObs = () => { pup.obstacles = saveObs; };
  const pool = known(); let list = []; while (list.length < cfg.rounds) { const c = pool.filter((x) => !list.slice(-Math.min(pool.length - 1, 2)).includes(x)); list.push(c[Math.random() * c.length | 0]); } if (!again) { const newest = pool.at(-1); if (!list.includes(newest)) list[1 + Math.random() * (list.length - 1) | 0] = newest; }
  const marks = []; const score = () => { $('#score').innerHTML = list.map((_, i) => `<img alt="" src="${pics.star}" class="${marks[i] === 1 ? '' : marks[i] === 0 ? 'no miss' : 'no'}">`).join(''); }; $('#score').hidden = false; score();
  snd.play('applause', { vol: .5, len: 2.6 }); crowdJoy = 2.5; await pup.goTo(STAGE.x, STAGE.z, { yaw: 0, speed: 1.4 }); if (!alive(r)) return; pup.setPose('stand'); await wait(.3); if (!alive(r)) return;
  for (const [i, t] of list.entries()) {
    card(t, -1); $('#card .time').hidden = false; snd.play('pop'); let tries = 0, won = false; const T = 14; let s = clock;
    hintKind = t; hintOn = clock + 4.5;
    while (alive(r) && !won && tries < 2) {
      asked = t; let ok = null; onSign = (v) => { ok = v; }; while (alive(r) && ok === null && clock - s < T) { $('#card .time i').style.width = 100 * (1 - (clock - s) / T) + '%'; await wait(.03); } if (!alive(r)) return; asked = null;
      if (ok) won = true; else if (ok === null) tries = 9; else { tries++; await nope(r); if (!alive(r)) return; hintOn = clock; s += .9; }
    }
    hintOn = 0; marks[i] = won ? 1 : 0;
    if (won) { snd.play('tulip'); $('#card .time').hidden = true; await pup.play(t, snd.bark); if (!alive(r)) return; score(); puff('star', head(), { n: 7, up: 1, size: .22 }); snd.play('applause', { vol: .4, len: 1.5 }); crowdJoy = 1.6; }
    else { score(); snd.play('aww', { vol: .4 }); }
    pup.setPose('stand'); $('#card').hidden = true; await wait(.8); if (!alive(r)) return;
  }
  const got = marks.filter(Boolean).length; S.food = Math.max(5, S.food - 12); S.rest = Math.max(5, S.rest - 14); S.clean = Math.max(5, S.clean - 14); S.fun = Math.max(5, S.fun - 5); $('#score').hidden = true;
  if (got >= cfg.pass) {
    if (!again) S.medals++; save(); snd.play('levelup'); snd.play('applause', { vol: .6 }); crowdJoy = 9; rain = 5; pup.play('dance').then(() => alive(r) && pup.setPose('sit')); await wait(2.4); if (!alive(r)) return;
    const best = S.medals >= 3; finish({ pic: best ? 'trophy' : 'medal', title: best ? 'Best puppy ever!' : 'You win!', text: best ? `${S.name} won the big cup!` : `${S.name} won a medal!`, stars: got, of: cfg.rounds, buttons: [['home', () => goHome(), true]] });
  } else { save(); pup.setPose('sad'); await wait(.5); if (!alive(r)) return; snd.play('whine', { vol: .3 }); finish({ pic: 'heart', title: got >= cfg.pass - 2 ? 'So close!' : 'Good try!', text: `${S.name} still loves you!`, stars: got, of: cfg.rounds, buttons: [['again', () => startShow(), true, 'Try again'], ['home', () => goHome()]] }); }
}
let crowdJoy = 0, rain = 0, restoreObs = null;
const goHome = () => { if (Math.abs(pup.group.position.x) > 30) wipe(() => { restoreObs?.(); restoreObs = null; pup.place(...SPOT.home); home({ now: true }); }); else home(); };
function finish({ pic, title: tt, text, stars: n, of = 3, buttons }) {
  $('#done').hidden = false; $('#card').hidden = true; $('#b-back').hidden = true; $('#done .pic img').src = pics[pic]; $('#done h2').textContent = tt; $('#done p').textContent = text; setIcons($('#done .stars'), n, of, 'star');
  const row = $('#done .row'); row.innerHTML = ''; for (const b of buttons.filter(Boolean)) { const e = document.createElement('button'); const pics2 = b[0] === 'stage'; e.className = b[2] ? 'big go' : 'round'; e.setAttribute('aria-label', b[3] || { home: 'Garden', stage: 'Puppy show' }[b[0]]); e.innerHTML = (pics2 ? `<i class="ico play"></i><span>Show</span>` : `<i class="ico ${b[0]}"></i>`) + (b[3] ? `<span>${b[3]}</span>` : ''); e.onclick = () => { $('#done').hidden = true; snd.play('pop'); b[1](); }; row.append(e); }
  setTimeout(() => row.firstChild?.focus({ preventScroll: true }), 50);
}

// ---------- pausing ----------
function setPause(p) { if (p === paused || (p && ['title', 'choose'].includes(mode))) return; paused = p; $('#paused').hidden = !p; $('#bubble').style.visibility = p ? 'hidden' : ''; if (p) { if (hasSave) save(); gest.clear(); } snd.hold(p); if (p) $('#p-play').focus({ preventScroll: true }); }
let muted = false; try { muted = localStorage.getItem(SAVE + '-quiet') === '1'; } catch { /* fine */ }
const mute = (m) => { muted = m; snd.setMuted(m); document.body.classList.toggle('muted', m); try { localStorage.setItem(SAVE + '-quiet', m ? '1' : '0'); } catch { /* fine */ } }; mute(muted);

// ---------- touch, mouse and keys ----------
const world = $('#world'), ray = new THREE.Raycaster(), trail = [];
const aim = (e) => ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
const ball3 = new THREE.Sphere(), hitPup = (grow = 1) => { const p = pup.group.position, y = pup.group.rotation.y, h = pup.headPos(V()); let best = null; for (const [c, r] of [[h.add(V(0, .08, 0)), .3], [V(p.x + Math.sin(y) * .02, p.y + .34, p.z + Math.cos(y) * .02), .3], [V(p.x - Math.sin(y) * .26, p.y + .34, p.z - Math.cos(y) * .26), .26]]) { ball3.set(c, r * grow); const q = ray.ray.intersectSphere(ball3, V()); if (q && (!best || q.distanceTo(cam.position) < best.distanceTo(cam.position))) best = q; } return best; };
const gest = new Gestures(world, { on: () => !!asked && !paused, want: () => asked, hit: (ok) => { const f = onSign; onSign = null; f?.(ok); } });
const floor = new THREE.Plane(V(0, 1, 0), 0); let petted = 0;
world.addEventListener('pointerdown', (e) => {
  snd.unlock(); document.body.classList.remove('keys'); document.activeElement?.blur?.(); if (paused) return; aim(e);
  if (asked) trail.push([e.clientX, e.clientY, clock, true]);
  if (act) { const p = ray.ray.intersectPlane(floor, V()); return act(p || V(0, 0, -1.5)); }
  if (mode === 'bath') rubbing = [e.clientX, e.clientY];
  if (mode === 'home' || mode === 'title' || mode === 'choose') {
    if (hitPup(1.1)) { rubbing = [e.clientX, e.clientY]; petted = 0; hearts(1); if (Math.random() < .35) snd.bark(); else snd.play('pant', { vol: .5, len: 1.1, at: rnd(0, 15) }); pup.squint = .7; return; }
    if (mode !== 'home') return;
    for (const [t, f] of [['bowl', feed], ['tub', bath], ['bed', sleep], ['ball', fetchBall], ['toys', fetchBall], ['house', sleep], ['bucket', bath]]) if (ray.intersectObject(things[t], true).length) return f();
  }
});
addEventListener('pointermove', (e) => {
  const seen = head(), m = seen.project(cam); if (mode === 'home' || mode === 'title') { pup.look = clamp((e.clientX / innerWidth * 2 - 1 - m.x) * .7, -.6, .6); pup.lookUp = clamp((1 - e.clientY / innerHeight * 2 - m.y) * -.3, -.25, .2); }
  if (asked && gest.p) trail.push([e.clientX, e.clientY, clock]);
  if (!rubbing || paused) return; const d = Math.hypot(e.clientX - rubbing[0], e.clientY - rubbing[1]); rubbing = [e.clientX, e.clientY]; aim(e);
  const at = hitPup(mode === 'bath' ? 1.35 : 1.2); if (mode === 'bath') { if (at) { things.sponge.position.copy(at).addScaledVector(ray.ray.direction, -.06); things.sponge.rotation.set(.9, d * .02, .2); rub?.(d / Math.min(innerWidth, innerHeight) * 26, at); } return; }
  if (at) { petted += d / Math.min(innerWidth, innerHeight); if (petted > .22) { petted = 0; puff('heart', at, { size: .18 }); pup.happy = 2; S.fun = Math.min(100, S.fun + 1.5); } }
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (rubbing && mode !== 'bath') pup.squint = 0; rubbing = null; });
addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('gesturestart', (e) => e.preventDefault());
$('#treat').addEventListener('pointerdown', (e) => { e.stopPropagation(); act?.(); }); $('#bubble').onclick = () => NEEDS.find((n) => n[0] === needOn)?.[3]();
document.querySelectorAll('#bar .need').forEach((b) => { b.onclick = () => { snd.play('pop'); const k = b.dataset.k, n = NEEDS.find((x) => x[0] === k); if (n) return n[3](); if (k === 'tricks') return trickMenu(); if (canShow()) return startShow(); snd.play('whine', { vol: .3 }); trickMenu(); }; });
const on = (id, f) => { $(id).onclick = () => { snd.unlock(); snd.play('pop'); f(); }; };
on('#b-play', () => { hasSave ? home() : choose(); }); on('#b-new', choose); on('#n-prev', () => stepName(-1)); on('#n-next', () => stepName(1));
on('#b-ready', () => { S = { ...fresh(), coat: draft.coat, name: $('#name').value.trim().slice(0, 10) || 'Biscuit' }; $('#name').blur(); save(); wipe(() => { makePictures(); resize(); btn('tricks').querySelector('img').src = pics['t-paw']; pup.setCoat(S.coat); home({ now: true }); }); });
on('#b-back', goHome); on('#b-pause', () => setPause(true)); on('#p-play', () => setPause(false)); for (const id of ['#b-sound', '#p-sound']) on(id, () => mute(!muted));
on('#p-home', () => { setPause(false); wipe(() => { restoreObs?.(); restoreObs = null; title(true); }); }); on('#b-credits', () => { $('#credits').hidden = false; }); on('#c-ok', () => { $('#credits').hidden = true; });
$('#name').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('#b-ready').click(); });

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; snd.unlock(); document.body.classList.add('keys'); const c = e.code;
  if (c === 'Escape') { e.preventDefault(); if (!$('#credits').hidden) $('#credits').hidden = true; else setPause(!paused); return; }
  if (c === 'KeyM' && !e.repeat) return mute(!muted);
  const open = [...document.querySelectorAll('.screen, #hud')].filter((s) => !s.hidden).sort((a, b) => (+getComputedStyle(b).zIndex) - (+getComputedStyle(a).zIndex))[0], list = [...(open?.querySelectorAll('button') || [])].filter((b) => b.offsetParent);
  if (asked && !paused && $('#done').hidden) { const t = Object.keys(KEYS).find((k) => KEYS[k] === c || (k === 'roll' && c === 'ArrowLeft')); if (t && !e.repeat) { e.preventDefault(); const f = onSign; onSign = null; f?.(t === asked); } if (t) return; }
  if (c === 'Space' && !paused && $('#done').hidden && !['title', 'choose', 'tricks'].includes(mode)) { e.preventDefault(); holding = true; if (!e.repeat) act?.(); return; }
  if (mode === 'home' && !paused && /^Digit[1-6]$/.test(c)) return document.querySelectorAll('#bar .need')[+c.at(-1) - 1].click();
  if (c.startsWith('Arrow') && list.length) { e.preventDefault(); const i = list.indexOf(document.activeElement), back = c === 'ArrowLeft' || c === 'ArrowUp'; list[i < 0 ? 0 : (i + (back ? -1 : 1) + list.length) % list.length].focus(); return; }
  if (c === 'Enter' && !list.includes(document.activeElement)) { e.preventDefault(); (list.find((b) => b.matches('.go, .next, .call')) || list[0])?.click(); }
});
addEventListener('keyup', (e) => { if (e.code === 'Space') holding = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (hasSave) save(); setPause(true); if (['title', 'choose'].includes(mode)) snd.hold(true); } else if (!paused) snd.hold(false); });
addEventListener('pagehide', () => { if (hasSave) save(); });

// ---------- drawing the helping hand and the finger line ----------
const hand = new Image(); hand.src = 'assets/ui/icon-finger.svg'; const handC = document.createElement('canvas'); hand.onload = () => { handC.width = 200; handC.height = 230; const g = handC.getContext('2d'); const draw = (c, d) => { g.save(); g.globalCompositeOperation = 'source-over'; const t = document.createElement('canvas'); t.width = 200; t.height = 230; const k = t.getContext('2d'); k.drawImage(hand, 30, 20, 140, 187); k.globalCompositeOperation = 'source-in'; k.fillStyle = c; k.fillRect(0, 0, 200, 230); for (const [x, y] of d) g.drawImage(t, x, y); g.restore(); }; const ring = []; for (let i = 0; i < 24; i++) ring.push([Math.cos(i / 24 * 6.283) * 9, Math.sin(i / 24 * 6.283) * 9]); draw('#4b3a55', ring); draw('#fffaf0', [[0, 0]]); };
function finger(x, y, s, down) { const w = s * (down ? .92 : 1); if (down) { ink.beginPath(); ink.arc(x, y, s * .34, 0, 7); ink.fillStyle = '#ffd467cc'; ink.fill(); } if (handC.width > 10) ink.drawImage(handC, x - w * .4, y - w * .1, w, w * 1.15); }
function drawInk() {
  const w = innerWidth, h = innerHeight, size = Math.min(w, h); ink.clearRect(0, 0, w, h); if (paused || !$('#done').hidden) return;
  while (trail.length && clock - trail[0][2] > .7) trail.shift();
  ink.lineCap = ink.lineJoin = 'round'; for (let i = 1; i < trail.length; i++) { if (trail[i][3]) continue; const a = 1 - (clock - trail[i][2]) / .7; ink.strokeStyle = `rgba(255,212,103,${a})`; ink.lineWidth = size * .03 * a + 2; ink.beginPath(); ink.moveTo(trail[i - 1][0], trail[i - 1][1]); ink.lineTo(trail[i][0], trail[i][1]); ink.stroke(); }
  if (!hintOn || clock < hintOn || gest.p) return; const t = clock - hintOn, s = size * .13;
  if (HINT[hintKind]) {
    if (!asked) return; const tall = h > w, cx = tall ? w * .5 : w * .76, cy = tall ? h * .73 : h * .54, R = size * .17, u = clamp((t % 2.1) / 1.5, 0, 1), f = HINT[hintKind], still = ['paw', 'speak'].includes(hintKind);
    ink.globalAlpha = Math.min(1, t * 3); ink.fillStyle = '#fffaf0d9'; ink.beginPath(); ink.arc(cx, cy, R * 1.55, 0, 7); ink.fill();
    if (!still) { ink.strokeStyle = '#f27d6b'; ink.lineWidth = size * .022; ink.setLineDash([1, size * .04]); ink.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = f(i / 40); ink[i ? 'lineTo' : 'moveTo'](cx + x * R, cy + y * R); } ink.stroke(); ink.setLineDash([]); ink.strokeStyle = '#ffd467'; ink.lineWidth = size * .03; ink.beginPath(); for (let i = 0; i <= 40 * u; i++) { const [x, y] = f(i / 40); ink[i ? 'lineTo' : 'moveTo'](cx + x * R, cy + y * R); } ink.stroke(); }
    const [x, y, d] = f(u); if (hintKind === 'paw' && d) { ink.strokeStyle = '#f27d6b'; ink.lineWidth = size * .014; ink.beginPath(); ink.arc(cx, cy, s * .5, -1.57, -1.57 + 6.283 * clamp((u - .15) / .7, 0, 1)); ink.stroke(); } finger(cx + x * R, cy + y * R, s, d);
    if (document.body.classList.contains('keys')) { ink.font = `${size * .035}px Cheese`; ink.textAlign = 'center'; const k = KEYCAP[hintKind], m = ink.measureText(k).width; ink.fillStyle = '#4b3a55'; ink.beginPath(); ink.roundRect(cx - m / 2 - size * .02, cy + R * 1.45, m + size * .04, size * .058, size * .015); ink.fill(); ink.fillStyle = '#fff'; ink.fillText(k, cx, cy + R * 1.45 + size * .044); }
    ink.globalAlpha = 1; return;
  }
  const at = { bowl: V(SPOT.bowl[0] + .18, .3, SPOT.bowl[1]), lawn: V(-1.2, 0, -.6), scrub: V(1.95, .6, -.75) }[hintKind]; if (!at) return; const p = at.project(cam); let x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h; if (hintKind === 'scrub') { x += Math.sin(t * 5) * size * .11; finger(x, y, s, true); } else finger(x, y - Math.abs(Math.sin(t * 3.4)) * size * .03, s, Math.sin(t * 6.8) > .3 || false);
}

// ---------- the loop ----------
function resize() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 1.75); renderer.setPixelRatio(r); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const c = ink.canvas, d = Math.min(devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; ink.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', () => { resize(); cut(); }); resize();
let needT = 0;
function step(dt) {
  clock += dt;
  for (let i = tweens.length - 1; i >= 0; i--) { const t = tweens[i]; t.t += dt; const u = Math.min(1, t.t / t.s); t.fn(u); if (u >= 1) { tweens.splice(i, 1); t.done(); } }
  if (waits.length) { const now = waits.filter((x) => x.at <= clock); if (now.length) { waits = waits.filter((x) => x.at > clock); now.forEach((x) => x.done()); } }
  if (mode === 'home') { S.food -= dt * .3; S.clean -= dt * .22; S.fun -= dt * .26; S.rest -= dt * .16; for (const [k] of NEEDS) S[k] = clamp(S[k], 4, 100); }
  if ((needT += dt) > .5) { needT = 0; if (mode === 'home') drawNeeds(); }
  if (holding && mode === 'bath' && rub) { const at = pup.headPos(V()).add(V(Math.sin(clock * 7) * .16, -.05 + Math.sin(clock * 3) * .12, .2)); things.sponge.position.copy(at); rub(dt * 26, at); }
  pup.uniforms.uDirt.value += ((mode === 'title' || mode === 'choose' ? 0 : clamp((78 - S.clean) / 70, 0, 1)) - pup.uniforms.uDirt.value) * Math.min(1, dt * 4);
  pup.update(dt); pup.group.updateMatrixWorld(true);
  if (pup.carry) { things.ball.position.copy(pup.mouth.getWorldPosition(V())).y -= .07; }
  if (mode === 'home' && !flying) things.ball.position.lerp(V(...ballHome), Math.min(1, dt * 3));
  updateParts(dt); W.clouds.forEach((c, i) => { c.position.x += dt * .12; }); things.duck.position.y = .5 + (things.foam.visible ? Math.sin(clock * 2) * .015 : 0);
  if (mode === 'show') { crowdJoy = Math.max(0, crowdJoy - dt); const k = crowdJoy > 0 ? 1 : .12; W.crowd.forEach((o) => { const b = Math.abs(Math.sin(clock * (crowdJoy > 0 ? 7 : 2) + o.userData.seed)); o.position.y = b * .2 * k; o.rotation.z = Math.sin(clock * 3.5 + o.userData.seed) * .08 * k; }); if (rain > 0) { rain -= dt; if (Math.random() < dt * 14) puff(Math.random() < .5 ? 'star' : 'heart', V(STAGE.x + rnd(-1.6, 1.6), 3, 1.4 + rnd(-.3, .5)), { up: -.5, g: .35, life: 3, size: .2, spread: .1 }); } }
  const [p, a] = camGoal(); if (!camPos) { camPos = p; camAt = a; } const k = 1 - Math.exp(-dt * 3.2); camPos.lerp(p, k); camAt.lerp(a, k); cam.position.copy(camPos); cam.lookAt(camAt);
}
function draw() {
    renderer.render(scene, cam); drawInk();
  if (!$('#bubble').hidden) { const p = head().add(V(.12, .12, 0)).project(cam); $('#bubble').style.transform = `translate(${(p.x + 1) / 2 * innerWidth}px, ${(1 - p.y) / 2 * innerHeight}px)`; }
}
let last = performance.now();
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!paused) step(dt); draw(); requestAnimationFrame(frame); }
title(true); step(.016); draw(); requestAnimationFrame(frame); setTimeout(() => { $('#loading').hidden = true; }, 400);
sounds.then(() => snd.music(mode === 'show' ? 'show' : mode === 'sleep' ? 'night' : 'day'));
if (location.search === '?test') window.game = { play: (n = 1) => { for (let i = 0; i < n; i++) step(.05); }, step, draw, get S() { return S; }, set S(v) { S = v; }, get mode() { return mode; }, get asked() { return asked; }, pup, teach, startShow, runShow, HINT, clock: () => clock,  home, things, cam, snd };
