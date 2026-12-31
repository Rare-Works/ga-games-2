// Puts it together: the screens, the buttons and keys, the camera, and the clock.
import * as THREE from 'three';
import { loadAll, model, person, fx as pics } from './assets.js';
import { buildWorld } from './world.js';
import { Look } from './racer.js';
import { Particles } from './fx.js';
import { Race, LAPS } from './race.js';
import { GRANNIES, FOODS, FOOD_IDS, LEVELS } from './cast.js';
import { MAIN, CUTS, L, HALL, START_S, place, laneZ } from './track.js';
import { audio } from './audio.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const clamp = THREE.MathUtils.clamp;
for (const i of $$('i[data-i]')) icon(i, i.dataset.i);
function icon(el, name) { el.style.setProperty('--pic', `url("${new URL(`public/assets/ui/icon-${name}.png`, location.href)}")`); }

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let sharp = Math.min(devicePixelRatio || 1, 1.75);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xffeccb); scene.fog = new THREE.Fog(0xffeccb, 55, 165);
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 230);
scene.add(new THREE.HemisphereLight(0xffffff, 0xffe6c4, 2.1));
const sun = new THREE.DirectionalLight(0xfff3dc, 1.9); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 70 }); scene.add(sun, sun.target);

let world, fx, race = null, mode = 'load', looks = {}, pic = {}, clerks = [], cashiers = [];
let chosen = Math.max(0, GRANNIES.findIndex((g) => g.id === audio.store('granny', 'dot'))), level = Math.max(0, LEVELS.findIndex((l) => l.id === audio.store('level', 'easy')));
let time = 0, count = 0, shake = 0, endT = 0;
const cam = { x: 0, y: 5, z: 0, tx: 0, ty: 0, tz: 0, h: 0, fov: 62 };
const input = { steer: 0, brake: false, left: false, right: false, drag: null };

// ---------------------------------------------------------------- small pictures made from the models
function photos() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(192, 192);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, 0.1, 50); s.add(new THREE.HemisphereLight(0xffffff, 0xffe0c0, 2.6)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(2, 4, 3); s.add(l);
  const shoot = (o, box) => { s.add(o); const b = box || new THREE.Box3().setFromObject(o), m = b.getCenter(new THREE.Vector3()), k = b.getSize(new THREE.Vector3()).length() / 2; c.position.set(m.x + k * 1.5, m.y + k * 1.4, m.z + k * 3.7); if (box) c.position.set(m.x + k * 0.8, m.y + k * 0.35, m.z + k * 4); c.lookAt(m); r.render(s, c); s.remove(o); return r.domElement.toDataURL(); };
  for (const id of FOOD_IDS) { const m = model(FOODS[id].model, 1); if (id === 'baguette') m.rotation.set(0.3, 0.6, 0.6); if (id === 'pie') m.rotation.x = 0.7; if (id === 'donut') m.rotation.x = 0.8; const g = new THREE.Group(); g.add(m); pic[id] = shoot(g); }
  pic.coin = shoot(model('coin', 1));
  for (const g of GRANNIES) { const p = person(g.file, g.tints); p.actions.Idle.play(); p.mixer.update(0.1); pic[g.id] = shoot(p.root, new THREE.Box3(new THREE.Vector3(-0.5, 0.55, -0.5), new THREE.Vector3(0.5, 1.55, 0.5))); }
  r.dispose(); r.forceContextLoss();
}

// ---------------------------------------------------------------- screens
const screens = ['title', 'pause', 'done', 'help', 'credits', 'load'];
function show(name) { for (const s of screens) $('#' + s).hidden = s !== name; }
function toTitle() {
  stopRace(); mode = 'title'; show('title'); $('#hud').hidden = true; $('#says').replaceChildren(); audio.playMusic('menu'); audio.roll(0, 1);
  for (const g of GRANNIES) { const k = looks[g.id]; k.group.visible = true; k.setSlots([]); k.body.position.set(0, 0, 0); k.twist = 0; }
  world.openLane(-1); world.closed.visible = true; world.final.visible = false; choose(chosen, true);
}
function choose(n, quiet) {
  chosen = (n + GRANNIES.length) % GRANNIES.length; const g = GRANNIES[chosen]; audio.save('granny', g.id);
  $('#card h2').textContent = g.name; $('#card p b').textContent = g.trick; $('#card p span').textContent = g.text; $('#card').style.setProperty('--who', g.color);
  $$('#faces button').forEach((b, i) => b.classList.toggle('on', i === chosen));
  if (!quiet) { audio.play('click'); audio.play(['laugh-a', 'laugh-b', 'laugh-c'][chosen % 3], 0.35, 0.9 + chosen * 0.05, 0.6); }
}
function setLevel(n) { level = n; audio.save('level', LEVELS[n].id); $$('#levels button').forEach((b, i) => b.classList.toggle('on', i === n)); }
function stopRace() { if (race) { race.dispose(); race = null; } fx.clear(); }

const say = [];
function startRace() {
  stopRace(); audio.start();
  const others = GRANNIES.filter((_, i) => i !== chosen).sort(() => Math.random() - 0.5), order = [...others.slice(0, 4), GRANNIES[chosen], ...others.slice(4)];
  let staff = 0;
  race = new Race(scene, world, fx, looks, order, GRANNIES[chosen].id, LEVELS[level], (type, d) => (type === 'clerk' ? clerks[staff++ % clerks.length] : event(type, d)));
  mode = 'race'; count = 3.6; time = 0; endT = 0; show(''); $('#hud').hidden = false; $('#bag').hidden = $('#steer').hidden = false; $('#cream').classList.remove('on'); $('#says').replaceChildren(); say.length = 0;
  for (const r of race.racers) r.look.group.visible = true;
  $('#b-trick img').src = pic[GRANNIES[chosen].id]; $('#b-trick em').textContent = GRANNIES[chosen].trick;
  $('#toast').className = ''; last.count = null; bag(); audio.playMusic('race'); snapCamera(); audio.play('voice-ready', 0.9);
  $('#order').replaceChildren(...race.racers.map((r) => { const i = new Image(); i.src = pic[r.who.id]; i.className = r.me ? 'me' : ''; i.dataset.id = r.who.id; return i; }));
}
function pause(on) {
  if (on && mode === 'race') { mode = 'pause'; show('pause'); audio.hush(true); } else if (!on && mode === 'pause') { mode = 'race'; show(''); audio.hush(false); last.now = 0; }
}
let toastT = 0;
function toast(text, loud, secs = 2.2) { const t = $('#toast'); t.textContent = text; t.className = 'on' + (loud ? ' loud' : ''); toastT = secs; }
function speak(r, text) {
  const old = say.findIndex((s) => s.r === r); if (old >= 0) say.splice(old, 1)[0].el.remove();
  if (say.length > 2) say.shift().el.remove();
  const el = document.createElement('div'); el.textContent = text; $('#says').append(el); say.push({ r, el, t: 2.3 });
}
const th = (n) => ['st', 'nd', 'rd'][n - 1] || 'th';
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor(s * 10 % 10)}`;

// ---------------------------------------------------------------- what the race tells us
const OUCH = { banana: ['Whoopsie!', 'Who left that there?', 'Wheee!'], melon: ['Strike!', 'Oh, melons!'], cheese: ['How cheesy!', 'Holey moley!'], pie: ['Mmm, cherry!', 'Needs more sugar!'], yarn: ['Not my colour!', 'Oh, knots!'], twirl: ['Oof, my hairdo!', 'Rude!'] };
const heard = (r) => { if (!race?.me) return 0; const d = Math.hypot(r.x - race.me.x, r.z - race.me.z); return r.me ? 1 : clamp(1 - d / 45, 0, 0.7); };
const one = (a) => a[Math.floor(Math.random() * a.length)];
function event(type, d) {
  const me = race?.me || (d?.me ? d : null);
  switch (type) {
    case 'squeak': audio.play('squeak', 0.5, 1.1); break;
    case 'grab': bag(); if (d.me) audio.play('grab', 0.9); break;
    case 'coin': audio.play('coin', 0.45, 1 + (d.coins % 6) * 0.06); break;
    case 'land': audio.play('boing', 0.5); shake = 0.25; break;
    case 'jump': audio.play('whistle-up', 0.6); break;
    case 'zip': audio.play('zip', 0.6); break;
    case 'wall': audio.play('bonk', 0.5, 1, 0.3); shake = 0.2; break;
    case 'bump': audio.play('boink', 0.45, 1, 0.25); break;
    case 'boink': audio.play('boink', 0.7); break;
    case 'wet': audio.play('slip', 0.6); toast('Wet floor!'); break;
    case 'closed': audio.play('ding', 0.8, 0.7, 0.6); toast('Closed! Follow the arrow!', true); break;
    case 'use': { const v = heard(d.r); if (d.r.me) bag(); audio.play({ soda: 'soda', banana: 'drop', baguette: 'inflate', watermelon: 'throw', pie: 'throw', donut: 'inflate' }[d.kind], v * 0.9); break; }
    case 'hit': { const v = heard(d.r); audio.play(d.how === 'pie' ? 'splat' : d.how === 'melon' || d.how === 'cheese' ? 'pins' : d.how === 'yarn' ? 'spin' : 'slip', v); if (v > 0.2) speak(d.r, one(OUCH[d.how] || ['Oops!'])); if (d.r.me) { shake = 0.4; if (d.how === 'pie') { $('#cream').classList.add('on'); setTimeout(() => $('#cream').classList.remove('on'), 1100); } } else if (d.by?.me) { audio.play(one(['laugh-a', 'laugh-b']), 0.4, 1, 1); } break; }
    case 'poke': audio.play('bonk', heard(d.r)); if (heard(d.r) > 0.3 && Math.random() < 0.45) speak(d.r, one(['Oi!', 'Mind the bread!', 'Is that fresh?'])); break;
    case 'shielded': audio.play('boing', heard(d)); break;
    case 'topple': audio.play('pins', heard(d.r) * 0.8, 1.1); if (d.r.me) { toast('Clean-up on aisle nine!'); audio.play('chime', 0.4); shake = 0.25; } break;
    case 'clerkbump': audio.play('boing', heard(d.r)); if (d.r.me) toast('Sorry, young man!'); break;
    case 'trick': audio.play('trick', heard(d)); if (d.who.id === 'babs') audio.play('whistle-up', heard(d)); if (d.who.id === 'dot') audio.play('spin', heard(d)); if (d.me) audio.play('laugh-c', 0.5, 1.05); break;
    case 'say': if (heard(d.r) > 0.25) speak(d.r, d.text); break;
    case 'lap': if (!d.me) break; if (d.lap >= LAPS) { toast('To the checkout!', true, 3); audio.play('voice-go', 0.8); audio.play('chime', 0.6); } else if (d.lap === LAPS - 1) { toast('Last lap!', true); audio.play('ready', 0.8); audio.playMusic('race', 1.14); } else if (d.lap > 0) { toast(`Lap ${d.lap + 1}`, true); audio.play('ding', 0.8); } break;
    case 'lane': audio.play('chime', 0.8); toast(`Checkout ${d + 1} is open!`, true, 3); break;
    case 'lane2': audio.play('ding', 1, 0.8); toast(`Oops! Now it is checkout ${d + 1}!`, true, 3); break;
    case 'finish': audio.play('kaching', heard(d)); if (d.me) { endT = 2.4; $('#bag').hidden = $('#steer').hidden = true; const won = d.done === 1; toast(won ? 'First through the till!' : `You are ${d.done}${th(d.done)}!`, true, 2.4); audio.play(won ? 'voice-victory' : 'voice-finished'); audio.play('cheer', 0.8); audio.play('confetti', 0.9); } if (mode === 'done') receipt(); break;
  }
}
function bag() {
  const items = race?.me.items || [];
  for (const b of $$('.food')) { const k = items[+b.dataset.n], had = b.dataset.kind || ''; if (had === (k || '')) continue; b.dataset.kind = k || ''; b.classList.toggle('full', !!k); b.replaceChildren(); if (k) { const i = new Image(); i.src = pic[k]; i.alt = k; b.append(i); } }
}
function receipt() {
  const me = race.me, best = `best.${LEVELS[level].id}`, old = +audio.store(best, 0);
  const rows = [...race.finished, ...race.rank.filter((r) => !r.done)];
  $('#receipt h2').textContent = ['Shopping champion!', 'So close!', 'On the podium!', 'Good hustle!', 'Lovely browsing!', 'You saw every shelf!'][me.done - 1];
  $('#receipt .sub').textContent = ['Everyone else is still looking for their purse.', 'One more turnip and you had it.', 'Bronze goes with everything.', 'The bread is still warm.', 'No rush, dear. It is the outfit that counts.', 'And you got the best groceries.'][me.done - 1];
  $('#receipt ol').replaceChildren(...rows.map((r, i) => { const li = document.createElement('li'); if (r.me) li.className = 'me'; const im = new Image(); im.src = pic[r.who.id]; const a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('span'); a.textContent = i + 1; b.textContent = r.who.name; c.textContent = r.done ? clock(r.at) : '...'; li.append(a, im, b, c); return li; }));
  let extra = old ? `Best time: ${clock(Math.min(old, me.at))}` : 'First time on the board!'; if (old && me.at < old) extra = 'New best time!';
  if (!race.saved) { race.saved = extra; if (!old || me.at < old) audio.save(best, me.at); }
  $('#receipt .sum').textContent = `You saved ${me.coins} coin${me.coins === 1 ? '' : 's'}. ${race.saved}`;
}

// ---------------------------------------------------------------- fingers, mouse and keys
const actions = {
  sound() { audio.start(); audio.setSound(!audio.sound); tools(); audio.play('click'); }, music() { audio.start(); audio.setMusic(!audio.music); tools(); },
  help() { audio.play('click'); show('help'); $('#title').hidden = false; }, close() { audio.play('click'); show('title'); }, credits() { show('credits'); }, 'close-credits'() { show('help'); $('#title').hidden = false; },
  resume() { pause(false); }, again() { audio.hush(false); startRace(); }, home() { audio.hush(false); toTitle(); },
};
function tools() { for (const [k, on] of [['sound', audio.sound], ['music', audio.music]]) $$(`[data-do=${k}] i`).forEach((i) => icon(i, `${k}-${on ? 'on' : 'off'}`)); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) actions[b.dataset.do](); });
document.addEventListener('pointerdown', (e) => { audio.start(); if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

$('#g-prev').onclick = () => choose(chosen - 1); $('#g-next').onclick = () => choose(chosen + 1); $('#b-play').onclick = () => { audio.start(); audio.play('click'); startRace(); };
$('#b-pause').onclick = () => { audio.play('click'); pause(true); };
for (const b of $$('.food')) b.onpointerdown = (e) => { e.preventDefault(); race?.use(race.me, +b.dataset.n); };
$('#b-trick').onpointerdown = (e) => { e.preventDefault(); race?.trick(race.me); };
{ // the two big arrows work as one pad: a thumb can slide from one to the other
  const pad = $('#steer'), at = (e) => { const box = pad.getBoundingClientRect(); input.left = e.clientX < box.left + box.width / 2; input.right = !input.left; }, off = () => { input.left = input.right = false; };
  pad.style.pointerEvents = 'auto'; pad.style.touchAction = 'none';
  pad.onpointerdown = (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); at(e); }; pad.onpointermove = (e) => { if (pad.hasPointerCapture(e.pointerId)) at(e); }; pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = off;
}
{ // or hold anywhere on the picture and pull to the side
  const v = $('#view');
  const set = (e) => { input.drag = clamp((e.clientX / innerWidth - 0.5) / 0.22, -1, 1); };
  v.onpointerdown = (e) => { v.setPointerCapture(e.pointerId); set(e); }; v.onpointermove = (e) => { if (v.hasPointerCapture(e.pointerId)) set(e); }; v.onpointerup = v.onpointercancel = v.onlostpointercapture = () => { input.drag = null; };
}
const keys = new Set();
addEventListener('keydown', (e) => {
  const k = e.code; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) e.preventDefault(); if (e.repeat) return; keys.add(k); audio.start();
  if (mode === 'title') {
    if (!$('#help').hidden || !$('#credits').hidden) { if (k === 'Escape') show('title'); return; }
    if (k === 'ArrowLeft' || k === 'KeyA') choose(chosen - 1); if (k === 'ArrowRight' || k === 'KeyD') choose(chosen + 1); if ((k === 'Enter' || k === 'Space') && !e.target.closest?.('button:not(#b-play)')) { e.preventDefault(); startRace(); }
  } else if (mode === 'race') {
    if (k === 'Escape' || k === 'KeyP') pause(true);
    if (k === 'Space') race.use(race.me, 0); if (k === 'Digit1') race.use(race.me, 0); if (k === 'Digit2') race.use(race.me, 1); if (k === 'Digit3') race.use(race.me, 2);
    if (['ArrowUp', 'KeyW', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(k)) race.trick(race.me);
  } else if (mode === 'pause') { if (k === 'Escape' || k === 'KeyP') pause(false); } else if (mode === 'done') { if (k === 'Enter' && e.target === document.body) startRace(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); input.left = input.right = false; input.drag = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
function readInput() {
  const l = input.left || keys.has('ArrowLeft') || keys.has('KeyA'), r = input.right || keys.has('ArrowRight') || keys.has('KeyD');
  input.steer = l || r ? (r ? 1 : 0) - (l ? 1 : 0) : input.drag ?? 0; input.brake = keys.has('ArrowDown') || keys.has('KeyS');
  $('#b-left').classList.toggle('on', input.left); $('#b-right').classList.toggle('on', input.right);
}

// ---------------------------------------------------------------- camera
function camGoal() {
  const m = race.me, h = cam.h, back = 7.2 + (m.boost > 0 ? 1.1 : 0), tall = innerHeight > innerWidth ? 1.35 : 1;
  return { x: m.x - Math.sin(h) * back * tall, y: 4.1 * tall + m.y * 0.75, z: m.z - Math.cos(h) * back * tall, tx: m.x + Math.sin(h) * 6, ty: 1.4 + m.y * 0.8, tz: m.z + Math.cos(h) * 6 };
}
function snapCamera() { cam.h = race.me.h; Object.assign(cam, camGoal()); }
function moveCamera(dt) {
  if (mode === 'title') {
    const p = place(START_S + 7, 0), wide = innerWidth > innerHeight, d = wide ? 6.4 : 9.5, a = Math.sin(time * 0.35) * 0.35 + 0.35;
    Object.assign(cam, { x: p.x + Math.cos(a) * d, y: 2.6, z: p.z + Math.sin(a) * d * 0.9, tx: p.x - 0.6, ty: wide ? 0.35 : 0.2, tz: p.z, fov: 48 });
  } else if (race) {
    const m = race.me;
    if (m.done) { // look back at the winners
      const k = 1 - Math.exp(-dt * 1.8), z = laneZ(race.lane), wide = innerWidth > innerHeight; const g = { x: 117.5, y: 6, z: z + (wide ? 6.5 : 2), tx: 131, ty: wide ? 1 : -6, tz: z + (wide ? 7.5 : 0) };
      for (const q in g) cam[q] += (g[q] - cam[q]) * k; cam.fov += (58 - cam.fov) * k;
    } else {
      const turn = Math.atan2(Math.sin(m.h - cam.h), Math.cos(m.h - cam.h)); cam.h += turn * (1 - Math.exp(-dt * 4.6));
      const g = camGoal(), k = 1 - Math.exp(-dt * 14); for (const q in g) cam[q] += (g[q] - cam[q]) * k;
      cam.fov += ((m.boost > 0 || m.fly > 0 || m.hook ? 76 : 63) - cam.fov) * (1 - Math.exp(-dt * 5));
    }
  }
  shake = Math.max(0, shake - dt); const s = shake * 0.5;
  camera.position.set(cam.x + (Math.random() - 0.5) * s, cam.y + (Math.random() - 0.5) * s, cam.z); camera.lookAt(cam.tx, cam.ty, cam.tz);
  const want = innerWidth / innerHeight < 1 ? Math.min(92, cam.fov * 1.3) : cam.fov; if (Math.abs(camera.fov - want) > 0.05) { camera.fov = want; camera.updateProjectionMatrix(); }
  const f = race && !race.me.done ? race.me : { x: cam.tx, z: cam.tz }; sun.position.set(f.x + 12, 34, f.z + 9); sun.target.position.set(f.x + (race ? Math.sin(cam.h) * 12 : 0), 0, f.z + (race ? Math.cos(cam.h) * 12 : 0));
}

// ---------------------------------------------------------------- the little map
const mapBox = { x0: -100, x1: 126, z0: -72, z1: 80 }; let mapBase;
function drawMap() {
  const c = $('#map'), x = c.getContext('2d'), W = c.width, H = c.height, px = (a) => 8 + (a - mapBox.x0) / (mapBox.x1 - mapBox.x0) * (W - 16), pz = (a) => 8 + (a - mapBox.z0) / (mapBox.z1 - mapBox.z0) * (H - 16);
  if (!mapBase) {
    mapBase = document.createElement('canvas'); mapBase.width = W; mapBase.height = H; const b = mapBase.getContext('2d'); b.lineCap = b.lineJoin = 'round';
    const line = (pts, shut, color, w) => { b.beginPath(); pts.forEach((p, i) => b[i ? 'lineTo' : 'moveTo'](px(p.x), pz(p.z))); if (shut) b.closePath(); b.strokeStyle = color; b.lineWidth = w; b.stroke(); };
    const hall = [{ x: 45, z: 55 }, { x: HALL.finishX, z: 55 }];
    for (const [col, w] of [['#4a2f45', 17], ['#fff8e6', 11]]) { for (const q of CUTS) line(q.pts, false, col, w - 5); line(hall, false, col, w + (w > 12 ? 8 : 8)); line(MAIN.pts, true, col, w); }
  }
  x.clearRect(0, 0, W, H); x.drawImage(mapBase, 0, 0);
  for (const r of [...race.racers].sort((a, b) => a.me - b.me)) { x.beginPath(); x.arc(px(r.x), pz(r.z), r.me ? 9 : 6, 0, 7); x.fillStyle = '#' + r.who.cart.toString(16).padStart(6, '0'); x.fill(); x.lineWidth = r.me ? 4 : 2; x.strokeStyle = r.me ? '#ef4f5f' : '#4a2f45'; x.stroke(); }
}

// ---------------------------------------------------------------- the clock
const last = { now: 0, place: 0, lap: null, coins: -1, count: null, order: '', meter: -1 };
const STEP = 1 / 60; let left = 0, slow = 0, frames = 0;
function tick(dt) {
  time += dt;
  if (mode === 'race' || mode === 'done') {
    if (count > -1) {
      const was = count; count -= dt; const n = Math.ceil(count);
      if (was > 0 && count <= 0) { race.go = true; $('#count').textContent = 'Go!'; pop(); audio.play('voice-go'); audio.play('ding', 0.8); }
      else if (count > 0 && n <= 3 && last.count !== n) { last.count = n; $('#count').textContent = n; pop(); audio.play('beep', 0.7, 1 + (3 - n) * 0.12); }
      if (count <= -0.9) { $('#count').textContent = ''; count = -1; }
    }
    readInput(); race.step(dt, input);
    if (endT > 0 && (endT -= dt) <= 0) { mode = 'done'; show('done'); $('#hud').hidden = true; receipt(); audio.playMusic('menu'); audio.roll(0, 1); }
  }
}
function pop() { const c = $('#count'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
function draw(dt) {
  const list = race ? race.racers : GRANNIES.map((g, i) => {
    const sel = i === chosen, k = GRANNIES.slice(0, i).filter((_, j) => j !== chosen).length, p = place(START_S + (sel ? 7 : -1.5), sel ? 0 : (k - 2) * 2.5);
    return { look: looks[g.id], x: p.x, z: p.z, y: 0, h: Math.atan2(p.tx, p.tz) + (sel ? 0.75 + Math.sin(time * 0.8) * 0.35 : 0), speed: 0, steer: 0, mode: 'show' };
  });
  for (const r of list) { r.look.group.position.set(r.x, r.y, r.z); r.look.group.rotation.y = r.h; r.look.update(dt, time, r); }
  world.update(time, dt, race ? race.racers : []); moveCamera(dt); fx.update(dt, camera);
  for (const c of cashiers) c.mixer.update(dt);
  if (race && mode !== 'done') {
    const m = race.me;
    if (last.place !== m.place) { last.place = m.place; $('#place b').textContent = m.place; $('#place span').textContent = th(m.place); }
    const lap = m.final ? 'Checkout!' : `Lap ${Math.min(LAPS, m.lap + 1)} of ${LAPS}`; if (last.lap !== lap) { last.lap = lap; $('#lap').textContent = lap; }
    if (last.coins !== m.coins) { last.coins = m.coins; $('#purse b').textContent = m.coins; }
    const f = Math.round(m.meter * 50) / 50; if (last.meter !== f) { if (f === 1 && race.go) audio.play('ready', 0.7); last.meter = f; $('#b-trick').style.setProperty('--f', f); $('#b-trick').classList.toggle('full', f === 1); }
    const o = (race.rank || race.racers).map((r) => r.who.id).join(); if (last.order !== o) { last.order = o; const box = $('#order'); for (const id of o.split(',')) box.append(box.querySelector(`[data-id=${id}]`)); }
    drawMap(); if (mode === 'race') audio.roll(m.y > 0.3 || !race.go ? 0 : 0.05 + m.speed * 0.012, 0.7 + m.speed * 0.022);
  }
  if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on');
  const v = new THREE.Vector3(), used = [];
  for (let i = say.length - 1; i >= 0; i--) {
    const s = say[i]; s.t -= dt; if (s.t <= 0 || !race) { s.el.remove(); say.splice(i, 1); continue; }
    v.set(s.r.x, s.r.y + 2.7, s.r.z).project(camera); const far = Math.hypot(s.r.x - camera.position.x, s.r.z - camera.position.z); const on = v.z < 1 && Math.abs(v.x) < 1.05 && far < 45; s.el.style.display = on ? '' : 'none';
    if (on) { const half = s.el.offsetWidth / 2 + 8; const h = s.el.offsetHeight + 12, x = clamp((v.x + 1) / 2 * innerWidth, half + innerWidth * 0.08, innerWidth * 0.8 - half); let y = clamp((1 - v.y) / 2 * innerHeight, innerHeight * 0.24, innerHeight * 0.7); for (const u of used) if (Math.abs(u.x - x) < half + u.half && Math.abs(u.y - y) < h) y = u.y - h; used.push({ x, y, half }); s.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${clamp(14 / far, 0.75, 1)})`; }
  }
  renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - (last.now || now)) / 1000); last.now = now;
  if (mode === 'load') return; if (mode === 'pause') { return; }
  left += dt; let n = 0; while (left >= STEP && n < 6) { tick(STEP); left -= STEP; n++; } if (n === 6) left = 0;
  draw(dt);
  if (dt > 0.026) slow++; if (++frames > 120) { if (slow > 60 && !document.hidden) lighter(); frames = slow = 0; }
}
function lighter() { // a slow tablet gets a simpler picture instead of a slow race
  if (sharp > 1) sharp = 1; else if (sun.castShadow) sun.castShadow = false; else if (sharp > 0.7) sharp = 0.7; else return; size();
}
function size() { renderer.setPixelRatio(sharp); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (mode === 'pause') draw(0); }
addEventListener('resize', size);

async function boot() {
  await Promise.all([loadAll((f) => { $('.bar u').style.width = f * 100 + '%'; }), document.fonts.load('20px Cheese')]);
  size(); photos(); world = buildWorld(scene); fx = new Particles(scene);
  for (const g of GRANNIES) { looks[g.id] = new Look(g); scene.add(looks[g.id].group); }
  clerks = ['staff-clerk', 'staff-manager'].map((n) => person(n));
  for (const i of [0, 2, 4, 6]) { const c = person('staff-cashier'); c.root.position.set(HALL.wallX + 5.4, 0.9, laneZ(i) - HALL.gap / 2); c.root.rotation.y = -Math.PI / 2; c.actions.Idle.play(); c.actions.Idle.time = i; scene.add(c.root); cashiers.push(c); }
  $('#cream').style.setProperty('--blob', `url("${pics.puff.image.toDataURL()}")`); $('#coin-pic').src = pic.coin;
  $('#faces').append(...GRANNIES.map((g, i) => { const b = document.createElement('button'), im = new Image(); im.src = pic[g.id]; b.append(im); b.ariaLabel = g.name; b.onclick = () => choose(i); return b; }));
  $('#levels').append(...LEVELS.map((l, i) => { const b = document.createElement('button'); b.textContent = l.name; b.title = l.text; b.onclick = () => { audio.play('click'); setLevel(i); }; return b; }));
  const help = [['soda', 'Zoom!'], ['banana', 'Drop it behind you'], ['baguette', 'Poke your neighbours'], ['watermelon', 'Roll it up the aisle'], ['pie', 'Throw it at the granny ahead'], ['donut', 'Bouncy bumper']].map(([k, t]) => { const d = document.createElement('div'), i = new Image(); i.src = pic[k]; d.append(i, t); return d; });
  const keyRows = [['← →', 'Steer'], ['Space', 'Use a grocery'], ['↑', 'Granny trick'], ['Esc', 'Tea break']].map(([k, t]) => { const d = document.createElement('div'), b = document.createElement('kbd'); d.className = 'key'; b.textContent = { '← →': 'A D', '↑': 'W' }[k] || k; d.append(b, t); return d; });
  $('#help-rows').append(...help, ...keyRows);
  $('.food.first').dataset.key = 'Space'; $('#b-trick').dataset.key = 'Up';
  const credits = await (await fetch('ASSET_CREDITS.md')).text(); creditList(credits);
  tools(); setLevel(level); toTitle(); requestAnimationFrame(frame);
}
function creditList(md) {
  const must = (md.split(/^## Credits the game must show.*$/m)[1] || '').split(/^## /m)[0].split('\n').map((l) => l.replace(/^[-*]\s*/, '').replace(/\(turned into.*\)$/, '(changed a little for this game)').trim()).filter((l) => l && !/^Their licenses/.test(l));
  const names = [...new Set(md.split('\n').filter((l) => /^\| [a-z]/.test(l)).map((l) => l.split('|')[4].trim()))].filter((n) => !/deleted_user/.test(n));
  $('#credit-list').replaceChildren(...[...must, 'Free art and sounds also by ' + names.join(', ') + '.'].map((t) => { const p = document.createElement('p'); p.textContent = t; return p; }));
}
boot().catch((e) => { console.error(e); $('#load h2').textContent = 'The shop did not open. Try again!'; });

// for testing in the browser's console
window.race1 = { get race() { return race; }, get mode() { return mode; }, scene, camera, cam, looks, input, keys, startRace, toTitle, choose, setLevel, draw, tick,
  run(sec) { for (let i = 0; i < sec * 60; i++) { tick(STEP); if (i % 3 === 0) draw(STEP * 3); } }, renderer, get sharp() { return sharp; } };
