import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DISCS, TYPES, BASKET, DT, discById, launch, step, predict } from './physics.js';
import { buildHole, HOLE_COUNT, holeInfo } from './course.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id), D2R = Math.PI / 180, FT = 3.2808;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const feet = m => Math.round(m * FT);

// ---------- saved choices ----------
const KEY = 'sunny-chains-1';
const save = Object.assign({ golfer: 0, level: 0, left: false, sound: true, music: true, best9: null, best3: null }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window */ } };
const LEVELS = [
  { name: 'Beginner', text: 'Shows the whole flight and helps you putt.', path: 1 },
  { name: 'Regular', text: 'Shows the first part of the flight. You aim.', path: 0.45 },
  { name: 'Pro', text: 'No flight path and no power zone.', path: 0 },
];

// ---------- three ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fdcff); scene.fog = new THREE.Fog(0xb4e4ff, 130, 330);
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x86b45c, 1.9));
const sun = new THREE.DirectionalLight(0xfff0d0, 2.3); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 160 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.fov = w < h ? 68 : 48; cam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- art ----------
// One palette for the nature kit so trees, plants and the drawn land match.
const PAINT = { grass: 0x4faf3c, leafsGreen: 0x4cb648, wood: 0xc98a4b, woodBark: 0x99602f, woodDark: 0x8a5228, woodInner: 0xeccb94, dirt: 0xa8a49c, stone: 0xc3cad0, colorRed: 0xf2495c, colorYellow: 0xffc62e, colorPurple: 0x9a78f0, Cloud: 0xffffff };
const MODELS = ['basket', 'disc', 'flag', 'cloud', 'sign', 'bench', 'tent', 'windmill', 'tee-pad', 'lily', 'grass', 'bush', 'rock-a', 'rock-c', 'log', 'fence', 'flower-red', 'flower-yellow', 'flower-purple',
  'tree-default', 'tree-fat', 'tree-detailed', 'tree-oak', 'tree-cone', 'tree-tall', 'golfer-1', 'golfer-2', 'golfer-3', 'golfer-4', 'pet-bunny', 'pet-dog', 'pet-deer', 'pet-chick'];
const art = {};
async function loadArt() {
  const paths = await (await fetch('public/assets/asset-paths.json')).json(), L = new GLTFLoader(); let n = 0;
  await Promise.all(MODELS.map(async k => {
    const g = await L.loadAsync('public/assets/' + paths[k][0]);
    g.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true;
      const flat = m => { const l = new THREE.MeshLambertMaterial({ map: m.map, color: m.color, name: m.name, side: m.side }); if (k !== 'basket' && k !== 'disc' && PAINT[m.name] != null) l.color.set(PAINT[m.name]); if (m.name === 'Cloud') l.emissive.set(0x8899aa); return l; };
      o.material = Array.isArray(o.material) ? o.material.map(flat) : flat(o.material); });
    art[k] = g; $('loadText').textContent = `Loading the park... ${Math.round(++n / MODELS.length * 100)}%`;
  }));
  const steel = new THREE.MeshLambertMaterial({ color: 0xb9c4cf }), yellow = new THREE.MeshLambertMaterial({ color: 0xffc928 }), orange = new THREE.MeshLambertMaterial({ color: 0xff7a2f });
  art.basket.scene.traverse(o => { if (o.isMesh) o.material = /^top\.?LOW/.test(o.name.replace('_', '.')) ? yellow : /Ring|Support/.test(o.name) ? orange : steel; });
}
function makeDisc(d) {
  const g = new THREE.Group(), m = art.disc.scene.clone(true), s = d.diam / 6.74;
  m.traverse(o => { if (o.isMesh) o.material = new THREE.MeshLambertMaterial({ color: o.material.name === 'Material.003' ? d.rim : d.color, side: THREE.DoubleSide }); });
  m.scale.set(s, d.thick / 0.6 , s); g.add(m); return g;
}
const pics = {};
function discPictures() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(180, 120);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, 1.5, 0.01, 10); s.add(new THREE.HemisphereLight(0xffffff, 0xaaaaaa, 2.4)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(-1, 3, 2); s.add(l);
  c.position.set(0, 0.36, 0.42); c.lookAt(0, 0, 0);
  for (const d of DISCS) { const m = makeDisc(d); s.add(m); r.render(s, c); pics[d.id] = r.domElement.toDataURL(); s.remove(m); }
  r.dispose(); r.forceContextLoss();
}
// Many copies of one model, one draw per part.
function instanced(slot, list, tint) {
  const src = art[slot].scene, out = []; src.updateMatrixWorld(true); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  src.traverse(o => { if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, list.length); im.castShadow = !/lily|flower|grass/.test(slot); im.receiveShadow = true;
    list.forEach((t, i) => { M.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(Y, t.rot), new THREE.Vector3(t.sc, t.sc, t.sc)).multiply(o.matrixWorld); im.setMatrixAt(i, M);
      if (tint && o.material.name === 'leafsGreen') { const v = (Math.sin(t.x * 12.9 + t.z * 78.2) * 43758.5) % 1; im.setColorAt(i, c.setRGB(1 + v * 0.18, 1 + v * 0.07, 1 - v * 0.15)); } });
    im.computeBoundingSphere(); out.push(im); });
  return out;
}
function landMesh(h) {
  const { nx, nz, C, gx0, gz0, heights } = h.grid, n = (nx - 1) * (nz - 1) * 6, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color(); let k = 0;
  const lin = {}; for (const [a, b] of Object.entries({ f1: 0x9adf58, f2: 0x8fd64e, green: 0xb2ec6c, rough: 0x6cc04a, rough2: 0x66b946, sand: 0xf0dda0, far: 0x62b344 })) lin[a] = new THREE.Color(b);
  const tri = (i0, j0, i1, j1, i2, j2) => {
    const mx = gx0 + (i0 + i1 + i2) / 3 * C, mz = gz0 + (j0 + j1 + j2) / 3 * C, d = h.pathDist(mx, mz);
    if (h.inPond(mx, mz, 1.1)) c.copy(lin.sand); else if (Math.hypot(mx - h.basket.x, mz - h.basket.z) < 10) c.copy(lin.green);
    else if (d < h.width / 2) c.copy(Math.floor(mz / 6) & 1 ? lin.f1 : lin.f2); else if (mx < h.bounds.x0 || mx > h.bounds.x1 || mz < h.bounds.z0 || mz > h.bounds.z1) c.copy(lin.far); else c.copy((i0 + j0) & 1 ? lin.rough : lin.rough2);
    for (const [i, j] of [[i0, j0], [i1, j1], [i2, j2]]) { pos[k] = gx0 + i * C; pos[k + 1] = heights[j * nx + i]; pos[k + 2] = gz0 + j * C; col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; k += 3; }
  };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { tri(i, j, i, j + 1, i + 1, j); tri(i + 1, j + 1, i + 1, j, i, j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; return m;
}

// ---------- game state ----------
let hole, park, basketObj, chainsObj, blades = [], clouds = [], mixers = [];
let golfer, golferMix, golferActs = {}, bodyYaw = 1.1;
let state = 'loading', before = '', overlayBack = null, round = null;
let lie = { x: 0, z: 0 }, throws = 0, disc = discById('biscuit'), discObj, flight = null, acc = 0, lastSafe = null, throwFrom = null;
let shot = { aim: 0, pitch: 10 * D2R, tilt: 0, power: 0 }, fore = false, target = null, suggest = 0.7, dirty = 0, dirtyLine = true, manualAim = false;
let helped = false, chargeT = 0, stateT = 0, clock = 0, looking = false, chainShake = 0, line = null;
const spin = () => (save.left ? -1 : 1) * (fore ? -1 : 1);
const camPos = new THREE.Vector3(0, 6, 12), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3(); let camSpeed = 4;
const LAUNCH_H = 1.05;
const lieY = () => hole.ground(lie.x, lie.z);
const from = () => [lie.x, lieY() + LAUNCH_H, lie.z];
const toBasket = () => Math.hypot(hole.basket.x - lie.x, hole.basket.z - lie.z);

const DOTS = 70, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }), DOTS); dots.frustumCulled = false; scene.add(dots);
const landRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffcc00, side: THREE.DoubleSide, depthTest: false, transparent: true })); scene.add(landRing);
const TRAIL = 90, trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false;
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3)); { const ix = []; for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } trail.geometry.setIndex(ix); } scene.add(trail); let trailPts = [];
// star confetti
const starTex = new THREE.TextureLoader().load('public/assets/ui/star.png'); starTex.colorSpace = THREE.SRGBColorSpace; const sparks = [];
function confetti(x, y, z, n) { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true })); s.position.set(x, y, z); s.scale.setScalar(0.18 + Math.random() * 0.22); scene.add(s); const a = Math.random() * 6.28, v = 1 + Math.random() * 3; sparks.push({ s, v: [Math.cos(a) * v, 3 + Math.random() * 4, Math.sin(a) * v], t: 1.3 + Math.random() * 0.7 }); } }

function loadHole(i) {
  if (park) { scene.remove(park); park.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.geometry.dispose(); }); }
  hole = buildHole(i); park = new THREE.Group(); scene.add(park); mixers = []; clouds = []; blades = [];
  const land = landMesh(hole); land.userData.own = true; park.add(land);
  const by = {}; for (const t of hole.trees) (by['tree-' + t.kind] ||= []).push(t); for (const p of hole.props) (by[p.slot] ||= []).push(p);
  for (const [slot, list] of Object.entries(by)) {
    if (slot === 'windmill') { const m = art.windmill.scene.clone(true), p = list[0]; m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.sc); m.rotation.y = p.rot; park.add(m); m.traverse(o => { if (o.name === 'blades') blades.push(o); }); }
    else park.add(...instanced(slot, list, true));
  }
  for (const w of hole.ponds) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x3fb9ee, emissive: 0x0c4a70, transparent: true, opacity: 0.88 })); m.scale.set(w.rx, 1, w.rz); m.position.set(w.x, w.y, w.z); m.userData.own = true; park.add(m); }
  const tee = art['tee-pad'].scene.clone(true); tee.scale.set(2.6, 1.6, 6); tee.position.set(0, hole.ground(0, 0) + 0.07, 0.3); park.add(tee);
  basketObj = new THREE.Group(); const b = art.basket.scene.clone(true); b.scale.setScalar(BASKET.scale); basketObj.add(b); b.traverse(o => { if (/^chains/.test(o.name)) chainsObj = o; });
  const f = art.flag.scene.clone(true); f.scale.setScalar(1.5); f.position.y = 1.9; basketObj.add(f); basketObj.userData.flag = f;
  basketObj.position.set(hole.basket.x, hole.basket.y, hole.basket.z); park.add(basketObj);
  for (const p of hole.pets) { const g = art[p.slot], m = g.scene; m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.sc); m.rotation.y = p.rot; park.add(m); const mx = new THREE.AnimationMixer(m); const clip = n => g.animations.find(a => a.name === n); mx.clipAction(clip('idle')).play(); mx.dance = mx.clipAction(clip('dance')); mixers.push(mx); }
  for (let k = 0; k < 13; k++) { const c = art.cloud.scene.clone(true); const a = k / 13 * 6.28 + 0.3; c.position.set(hole.basket.x / 2 + Math.cos(a) * (110 + k % 3 * 40), 38 + k * 7 % 23, hole.basket.z / 2 + Math.sin(a) * (110 + k % 3 * 40)); c.scale.setScalar(4 + k % 4 * 1.6); c.rotation.y = a; c.traverse(o => o.castShadow = false); park.add(c); clouds.push(c); }
}
function setGolfer(i) {
  save.golfer = i; store(); if (golfer) scene.remove(golfer); const g = art['golfer-' + (i + 1)]; golfer = g.scene; golfer.scale.setScalar(2.5); golfer.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); scene.add(golfer);
  golferMix = new THREE.AnimationMixer(golfer); golferActs = {}; for (const a of g.animations) golferActs[a.name] = golferMix.clipAction(a); act('idle');
}
let current = null;
function act(name, once) { const a = golferActs[name]; if (!a || a === current) return; if (current) current.fadeOut(0.15); a.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat).fadeIn(0.15).play(); a.clampWhenFinished = true; current = a; }

function showDisc() { if (discObj) scene.remove(discObj); discObj = makeDisc(disc); discObj.rotation.order = 'YXZ'; scene.add(discObj); }
const UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), Qn = new THREE.Quaternion(), Qs = new THREE.Quaternion();
function poseDisc(p, n, angle, grow = 1.5) { discObj.position.set(p[0], p[1], p[2]); Qn.setFromUnitVectors(UP, V.set(n[0], n[1], n[2])); discObj.quaternion.copy(Qn).multiply(Qs.setFromAxisAngle(UP, angle)); discObj.scale.setScalar(grow); }

// ---------- caddie ----------
const quick = 1 / 110;
// Finds the power that brings the disc to the target at chain height (or ground height for a landing spot).
function solvePower(d, thr, t, dt = DT) {
  const env = { ...hole, near: () => [], trees: [], ponds: [], basket: null, bounds: { x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4 } };
  const p0 = from(), dist = Math.hypot(t.x - p0[0], t.z - p0[2]), aimH = hole.ground(t.x, t.z) + (t.basket ? 1.36 : 0.1);
  const pass = power => { const r = predict(d, p0, { ...thr, power }, env, 3, dt); let last = r.pts[0];
    for (const q of r.pts) { const a = Math.hypot(last[0] - p0[0], last[2] - p0[2]), b = Math.hypot(q[0] - p0[0], q[2] - p0[2]);
      if (b >= dist && b > a) { const k = (dist - a) / (b - a); return { h: last[1] + (q[1] - last[1]) * k - aimH, x: last[0] + (q[0] - last[0]) * k, z: last[2] + (q[2] - last[2]) * k }; } last = q; }
    return { h: -99, x: r.end[0], z: r.end[2] }; };
  let lo = 0, hi = 1, best = pass(1); if (best.h < 0) return { power: 1, hit: best, short: best.h === -99 };
  for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, r = pass(m); if (r.h < 0) lo = m; else { hi = m; best = r; } }
  return { power: hi, hit: best, short: false };
}
// Close in, aim for the middle of every power that ends in the chains, so small timing slips still drop.
function centre(d, thr, power, t) {
  if (!t.basket || Math.hypot(t.x - lie.x, t.z - lie.z) > 32) return power;
  const good = []; for (let p = Math.max(0, power - 0.24); p <= Math.min(1, power + 0.24); p += 0.012) if (predict(d, from(), { ...thr, power: p }, hole, 50).event === 'chains') good.push(p);
  if (!good.length) return power; let best = [], run = []; for (const p of good) { if (run.length && p - run[run.length - 1] > 0.02) run = []; run.push(p); if (run.length > best.length) best = run; }
  return (best[0] + best[best.length - 1]) / 2;
}
const bearing = (x, z) => Math.atan2(x - lie.x, -(z - lie.z));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function solveAim(d, thr, t) {
  let r; const b = bearing(t.x, t.z), T = { ...thr, aim: b };
  for (let i = 0; i < 4; i++) { r = solvePower(d, T, t, i < 2 ? quick : DT); if (i < 3) T.aim -= wrap(bearing(r.hit.x, r.hit.z) - b); }
  return { ...T, power: centre(d, T, r.power, t), short: r.short };
}
function plan() {
  const D = toBasket(), B = { ...hole.basket, basket: true }, targets = [B], beginner = save.level === 0;
  let i = hole.path.length - 1, a = hole.path[i], left = 14;
  while (i > 0) { const b = hole.path[i - 1], l = Math.hypot(a.x - b.x, a.z - b.z); for (; left < l; left += 12) targets.push({ x: a.x + (b.x - a.x) * left / l, z: a.z + (b.z - a.z) * left / l }); left -= l; a = b; i--; }
  let fallback = null;
  for (const t of targets) {
    const d0 = Math.hypot(t.x - lie.x, t.z - lie.z); if (!t.basket && (d0 < 18 || d0 > D)) continue;
    if (d0 > 108) continue;
    const ids = d0 < 27 ? ['muffin'] : d0 < 47 ? ['biscuit', 'pickle'] : d0 < 66 ? ['taco', 'bagel'] : ['toast', 'waffle'];
    const pitch = (d0 < 5 ? 9 : d0 < 27 ? 10 : d0 < 66 ? 11 : 10) * D2R;
    for (const id of ids) for (const tilt of d0 < 9 ? [0] : [0, -12, 12, 22, -22]) {
      const thr = solveAim(discById(id), { pitch, tilt: tilt * D2R, spin: spin() }, t); if (thr.short) continue;
      const r = predict(discById(id), from(), thr, hole), miss = Math.hypot(r.end[0] - t.x, r.end[2] - t.z);
      const wet = hole.inPond(r.end[0], r.end[2], 1.15);
      if (r.event === 'chains' && t.basket || (!wet && miss < 9 && r.event !== 'trunk' && r.event !== 'splash' && r.event !== 'out')) return { disc: discById(id), thr, target: t };
      if (!fallback || miss < fallback.miss) fallback = { disc: discById(id), thr, target: t, miss };
    }
  }
  return fallback || { disc: discById('biscuit'), thr: { aim: bearing(B.x, B.z), pitch: 10 * D2R, tilt: 0, power: 0.8 }, target: B };
}
function caddie(asked) {
  const p = plan(); line = null; disc = p.disc; target = p.target; suggest = p.thr.power; manualAim = false; helped = !!asked;
  shot.pitch = Math.round(p.thr.pitch / D2R) * D2R; shot.tilt = p.thr.tilt; shot.aim = p.thr.aim;
  if (!asked && (save.level > 0 || toBasket() > 9)) { manualAim = true; shot.tilt = 0; shot.aim = bearing(target.x, target.z); dirty = 0.01; }
  showDisc(); dirtyLine = true; ui();
}
function resuggest() {   // after the player changes something
  if (save.level === 0 && !manualAim) { const r = solveAim(disc, { ...shot, spin: spin() }, target); shot.aim = r.aim; suggest = r.power; }
  else { const thr = { ...shot, spin: spin() }; suggest = centre(disc, thr, solvePower(disc, thr, target).power, target); }
  dirtyLine = true;
}
function drawLine(power) {
  line = predict(disc, from(), { ...shot, power, spin: spin() }, hole); const frac = LEVELS[save.level].path; dots.visible = frac > 0; landRing.visible = frac === 1 && line.event !== 'chains';
  const pts = line.pts, n = Math.max(2, Math.floor(pts.length * frac)), M = new THREE.Matrix4();
  for (let i = 0; i < DOTS; i++) { const f = (i + 1) / DOTS * (n - 1), k = Math.min(n - 2, f | 0), t = f - k, q = pts[k].map((v, j) => lerp(v, pts[k + 1][j], t)), s = 0.45 + Math.hypot(q[0] - lie.x, q[2] - lie.z) * 0.022; M.makeScale(s, s, s).setPosition(q[0], q[1], q[2]); dots.setMatrixAt(i, M); }
  dots.instanceMatrix.needsUpdate = true;
  dots.material.color.set(line.event === 'chains' ? 0xffd21f : line.event === 'splash' || line.event === 'out' || line.event === 'trunk' ? 0xff6b5e : 0xffffff);
  const e = line.end; landRing.position.set(e[0], Math.max(e[1], hole.ground(e[0], e[2])) + 0.08, e[2]); landRing.material.color.set(line.event === 'ground' ? 0xffcc00 : 0xff4a3d); landRing.scale.setScalar(0.7 + Math.hypot(e[0] - lie.x, e[2] - lie.z) * 0.012);
}

// ---------- flow ----------
function setState(s) { state = s; stateT = 0; ui(); }
function startRound(n) {
  snd.play('holed'); round = { list: n === 3 ? [0, 2, 3] : [...Array(HOLE_COUNT).keys()], at: 0, scores: [], n };
  $('title').hidden = true; $('finish').hidden = true; beginHole();
}
function beginHole() {
  loadHole(round.list[round.at]); throws = 0; lie = { x: 0, z: 0 }; fore = false; flight = null; trailPts = []; looking = false; $('holed').hidden = true; $('hud').hidden = false;
  golfer.visible = true; caddie(); act('holding-right'); bodyYaw = 1.1; setState('intro'); flash(`Hole ${round.at + 1}`, 1.7);
}
function nextLie() {
  trailPts = []; flight = null; fore = false; caddie(); act('holding-right'); bodyYaw = 1.1; setState('aim');
}
function release() {
  if (state !== 'charge') return; if (shot.power < 0.05) { cancelCharge(); tip('Hold the button down, then let go in the yellow zone.'); return; } throws++; throwFrom = { ...lie }; $('throwBtn').classList.remove('down'); setState('windup');
}
function startCharge() { if (state !== 'aim' || !$('hud') || anyOverlay()) return; looking = false; if (dirty > 0) { dirty = 0; resuggest(); } chargeT = 0; shot.power = 0; $('throwBtn').classList.add('down'); setState('charge'); }
function cancelCharge() { if (state === 'charge') { $('throwBtn').classList.remove('down'); shot.power = 0; dirtyLine = true; setState('aim'); } }
function onEvent(ev) {
  const sp = Math.hypot(...flight.v);
  if (ev === 'chains') { snd.play('chains', 1); chainShake = 1; }
  if (ev === 'metal') { snd.play('metal', 0.6); }
  if (ev === 'trunk') { snd.play('tree', 0.9); flash('Bonk!', 0.8); }
  if (ev === 'leaves') snd.play('leaves', 0.6);
  if (ev === 'ground') snd.play('land', clamp(sp / 18, 0.15, 0.8));
  if (ev === 'splash' || ev === 'out') {
    throws++; snd.play(ev === 'splash' ? 'splash' : 'error', 0.9); flash(ev === 'splash' ? 'Splash!' : 'Over the fence!', 1.5); if (ev === 'splash') discObj.visible = false;
    const s = lastSafe || throwFrom; flight.done = true; lie = clearLie(s.x, s.z); setState('landed'); tip('One extra throw. You play from the last dry spot.'.replace('last dry spot', ev === 'splash' ? 'edge of the water' : 'spot where it went out'));
  }
  if (ev === 'rest') { flight.done = true; const p = flight.p; lie = clearLie(p[0], p[2]); setState('landed'); snd.play('select', 0.5);
    tip(`${feet(Math.hypot(p[0] - throwFrom.x, p[2] - throwFrom.z))} ft throw. ${feet(toBasket())} ft to go.`); }
  if (ev === 'holed') { flight.done = true; holed(); }
}
function clearLie(x, z) {   // keep the next stance off trunks and inside the fence
  const b = hole.bounds; x = clamp(x, b.x0 + 1.5, b.x1 - 1.5); z = clamp(z, b.z0 + 1.5, b.z1 - 1.5);
  for (const t of hole.near(x, z)) { const dx = x - t.x, dz = z - t.z, r = Math.hypot(dx, dz) || 0.01; if (r < 1.1) { x = t.x + dx / r * 1.1; z = t.z + dz / r * 1.1; } }
  const r = Math.hypot(x - hole.basket.x, z - hole.basket.z); if (r < 1.6) { const k = 1.6 / (r || 1); x = hole.basket.x + (x - hole.basket.x || 0.1) * k; z = hole.basket.z + (z - hole.basket.z || 0.1) * k; }
  return { x, z };
}
const LIMIT = 10;
function holed(pickup) {
  const par = hole.par, n = pickup ? LIMIT : throws, d = n - par; round.scores[round.at] = n;
  const name = pickup ? 'Picked up' : n === 1 ? 'Ace!' : d <= -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par!' : d === 1 ? 'Bogey' : 'In the basket!';
  const stars = pickup ? 0 : d <= -1 ? 3 : d === 0 ? 2 : 1; round.stars = (round.stars || 0) + stars;
  if (!pickup) { confetti(hole.basket.x, hole.basket.y + 2, hole.basket.z, d < 0 ? 44 : 22); snd.play(n === 1 ? 'ace' : d < 0 ? 'birdie' : 'holed', 0.9); if (d < 0) snd.play('cheer', 0.7); act('jump'); for (const m of mixers) m.dance.reset().play(); } else act('emote-no');
  $('resTitle').textContent = name; $('resStars').innerHTML = starsHTML(stars, 3);
  $('resText').textContent = pickup ? `Ten throws is plenty. On to the next one!` : `${n} ${n === 1 ? 'throw' : 'throws'} on a par ${par}. Round so far: ${vsPar()}.`;
  $('nextB').textContent = round.at + 1 < round.list.length ? 'Next hole' : 'See your score'; flash(name, 1.4); setState('holed');
}
const starsHTML = (n, of) => Array.from({ length: of }, (_, i) => `<img alt="" src="public/assets/ui/${i < n ? 'star' : 'star-empty'}.png">`).join('');
const total = () => round.scores.reduce((a, b) => a + b, 0), parSum = () => round.scores.reduce((a, _, i) => a + holeInfo(round.list[i]).par, 0);
function vsPar() { const d = total() - parSum(); return d === 0 ? 'even par' : d < 0 ? `${-d} under par` : `${d} over par`; }
function cardHTML() {
  const L = round.list; return `<table><tr><th>Hole</th>${L.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>All</th></tr><tr><td>Par</td>${L.map(h => `<td>${holeInfo(h).par}</td>`).join('')}<td>${L.reduce((a, h) => a + holeInfo(h).par, 0)}</td></tr><tr><td>You</td>${L.map((h, i) => { const s = round.scores[i], p = holeInfo(h).par; return `<td class="${s < p ? 'good' : s > p ? 'bad' : ''}">${s ?? '-'}</td>`; }).join('')}<td>${total() || '-'}</td></tr></table>`;
}
function next() {
  snd.play('click'); if (round.at + 1 < round.list.length) { round.at++; beginHole(); return; }
  const t = total(), key = 'best' + round.n, d = t - parSum(), record = save[key] == null || t < save[key]; if (record) { save[key] = t; store(); }
  $('holed').hidden = true; $('hud').hidden = true; $('finTitle').textContent = d < 0 ? 'What a round!' : d === 0 ? 'Even par!' : 'Round done!';
  $('finText').textContent = `${t} throws, ${vsPar()}. ${record ? 'That is your best yet!' : `Your best is ${save[key]}.`}`; $('finStars').innerHTML = `<img alt="" src="public/assets/ui/star.png"> ${round.stars} of ${round.list.length * 3}`;
  $('finish').querySelector('.cardTable').innerHTML = cardHTML(); $('finish').hidden = false; snd.play('finish'); act('emote-yes'); setState('finish'); $('againB').focus({ preventScroll: true });
}
function toTitle() {
  for (const s of ['pause', 'finish', 'holed', 'bag', 'how', 'credits']) $(s).hidden = true; $('hud').hidden = true; $('title').hidden = false; round = null; flight = null; trailPts = []; overlayBack = null; snd.hold(false);
  if (!hole || hole.index !== 0) loadHole(0); lie = { x: 0, z: 0 }; golfer.visible = true; disc = discById('biscuit'); showDisc(); act('idle'); setState('title'); menuText();
}
function menuText() {
  $('levelB').textContent = LEVELS[save.level].name; $('levelText').textContent = LEVELS[save.level].text; $('handB').textContent = save.left ? 'Left hand' : 'Right hand';
  const b = [save.best9 && `Best 9: ${save.best9}`, save.best3 && `Best 3: ${save.best3}`].filter(Boolean); $('best').textContent = b.join('   ');
  $('soundB').textContent = save.sound ? 'Sound: on' : 'Sound: off'; $('musicB').textContent = save.music ? 'Music: on' : 'Music: off'; snd.prefs.sound = save.sound; snd.prefs.music = save.music; snd.apply();
}

// ---------- overlays ----------
const OVER = ['pause', 'how', 'credits', 'bag']; const anyOverlay = () => OVER.some(o => !$(o).hidden);
let stack = [];
function open(id) { cancelCharge(); $(id).hidden = false; stack.push([id, document.activeElement]); $(id).querySelector('.btn')?.focus({ preventScroll: true }); $(id).scrollTop = 0; snd.play('select'); }
function close() { const s = stack.pop(); if (!s) return; $(s[0]).hidden = true; if (s[0] === 'pause') snd.hold(false); s[1]?.blur?.(); if (state === 'title' || !$('pause').hidden) s[1]?.focus?.({ preventScroll: true }); snd.play('click'); }
function pause() { if (!round || state === 'finish' || state === 'title' || anyOverlay()) return; $('pause').querySelector('.cardTable').innerHTML = cardHTML(); $('redoB').hidden = state === 'holed'; open('pause'); $('resumeB').focus({ preventScroll: true }); snd.hold(true); }
function openBag() {
  if (state !== 'aim') return; const L = $('bagList'); L.innerHTML = '';
  for (const t of TYPES) { const h = document.createElement('h3'); h.textContent = `${t.name}: ${t.blurb.toLowerCase()}`; L.append(h);
    for (const d of DISCS.filter(d => d.type === t.id)) { const b = document.createElement('button'); b.className = 'disc' + (d === disc ? ' on' : ''); b.innerHTML = `<img src="${pics[d.id]}" alt=""><b>${d.name}</b><small class="n">Speed ${d.nums[0]} Glide ${d.nums[1]} Turn ${d.nums[2]} Fade ${d.nums[3]}</small><small>${spin() > 0 ? d.tip : mirror(d.tip)}</small>`; b.onclick = () => { pick(d); close(); }; L.append(b); } }
  $('flipNote').textContent = spin() > 0 ? '' : ' You are set to throw the mirror way, so left and right swap.'; open('bag'); L.querySelector('.on')?.focus({ preventScroll: true });
}
const mirror = s => s.replace(/left|right/g, w => w === 'left' ? 'right' : 'left');
function pick(d) { if (state !== 'aim') return; disc = d; showDisc(); dirty = 0.01; dirtyLine = true; snd.play('select'); ui(); }

// ---------- HUD ----------
let tipText = ''; function tip(t) { tipText = t; $('tip').textContent = t; }
let flashTimer; function flash(t, s) { const f = $('flash'); f.textContent = t; f.classList.add('on'); clearTimeout(flashTimer); flashTimer = setTimeout(() => f.classList.remove('on'), s * 1000); }
function ui() {
  if (!hole || !round) return; const aim = state === 'aim' || state === 'charge';
  $('hName').textContent = `Hole ${round.at + 1} of ${round.list.length}: ${hole.name}`; const d = total() - parSum();
  $('hInfo').textContent = `Par ${hole.par}, throw ${throws + (aim || state === 'intro' ? 1 : 0)}. Score ${round.scores.length ? (d > 0 ? '+' + d : d === 0 ? 'even' : d) : 'even'}`;
  const w = Math.hypot(hole.wind[0], hole.wind[2]); $('windText').textContent = w < 0.3 ? 'No wind' : `Wind ${Math.round(w * 2.237)} mph`; $('windArrow').hidden = w < 0.3;
  $('bottom').classList.toggle('off', !aim); $('discPic').src = pics[disc.id]; $('discName').textContent = disc.name; $('discType').textContent = TYPES.find(t => t.id === disc.type).name;
  const t = Math.round(shot.tilt / D2R); $('tiltV').textContent = t === 0 ? 'Flat' : `${Math.abs(t)} ${t < 0 ? 'left' : 'right'}`; $('highV').textContent = Math.round(shot.pitch / D2R); $('gripB').textContent = fore ? 'Forehand' : 'Backhand';
  $('caddieB').hidden = save.level === 2; $('throwBtn').textContent = state === 'charge' ? 'Let go!' : 'Hold to throw'; $('lookBtn').disabled = !aim;
  if (state === 'intro') tip(hole.note);
  if (state === 'aim') tip(throws === 0 && round.at === 0 ? (helped || save.level ? 'Hold the green button and let go in the yellow zone.' : 'Drag until the line ends at the basket. Then hold the green button and let go in the yellow zone.') : toBasket() < 10 ? 'Putting time! A soft throw into the chains.' : target && !target.basket ? 'Caddie: play it safe to the bend first.' : throws === 0 ? hole.note : '');
}
const project = new THREE.Vector3();
function hudFrame() {
  const m = $('marker'); const show = round && ['intro', 'aim', 'charge', 'windup', 'fly', 'landed'].includes(state) && !anyOverlay(); m.style.display = show ? '' : 'none';
  if (show) { project.set(hole.basket.x, hole.basket.y + 3.7, hole.basket.z).project(cam); const vis = project.z < 1; const x = clamp((project.x + 1) / 2, 0.08, 0.92) * innerWidth, y = clamp((1 - project.y) / 2, 0.16, 0.8) * innerHeight; m.style.display = vis ? '' : 'none'; m.style.transform = `translate(${x}px,${y}px)`;
    const p = state === 'fly' ? flight.p : [lie.x, 0, lie.z]; m.firstChild.textContent = `${feet(Math.hypot(p[0] - hole.basket.x, p[2] - hole.basket.z))} ft`; }
  const z = $('zone'); z.style.display = save.level === 2 ? 'none' : ''; z.style.left = clamp(suggest - 0.045, 0, 0.91) * 100 + '%'; z.style.width = '9%'; $('fill').style.width = (state === 'charge' || state === 'windup' ? shot.power * 100 : 0) + '%';
  if (round) { const a = Math.atan2(hole.wind[0], -hole.wind[2]), c = Math.atan2(camLook.x - camPos.x, -(camLook.z - camPos.z)); $('windArrow').style.transform = `rotate(${a - c}rad)`; }
}

// ---------- frame ----------
const keys = {};
function update(dt) {
  clock += dt; stateT += dt;
  if (state === 'aim' || state === 'charge') {
    const near = clamp(toBasket() / 30, 0.25, 1);
    if (keys.ArrowLeft || keys.ArrowRight) { shot.aim += (keys.ArrowRight ? 1 : -1) * 0.42 * near * dt; manualAim = true; dirtyLine = true; if (state === 'aim') dirty = 0.12; }
    if (state === 'aim' && (keys.ArrowUp || keys.ArrowDown)) { heightT -= dt; if (heightT <= 0) { heightT = 0.1; height(keys.ArrowUp ? 1 : -1); } }
  }
  if (state === 'aim') {
    if (dirty > 0 && (dirty -= dt) <= 0) resuggest();
    if (dirtyLine) { drawLine(suggest); dirtyLine = false; ui(); }
  }
  if (state === 'charge') { chargeT += dt; const T = 1.7, c = chargeT % (2 * T); shot.power = clamp(c < T ? c / T : 2 - c / T, 0, 1); drawLine(shot.power); }
  if (state === 'intro' && stateT > 2.9) setState('aim');
  if (state === 'windup') {
    if (stateT > 0.36) { const far = clamp((toBasket() - 9) / 36, 0, 1) * D2R, wob = () => (Math.random() + Math.random() - 1) * far;   // nobody throws the same line twice from far out
      flight = launch(disc, from(), { ...shot, aim: shot.aim + wob() * 0.9, pitch: shot.pitch + wob() * 0.8, spin: spin() }); acc = 0; lastSafe = { ...lie }; trailPts = []; snd.play('throw', 0.5 + shot.power * 0.5, 0.85 + shot.power * 0.3); setState('fly'); tip(''); }
  }
  if (flight && !flight.done && (state === 'fly')) {
    acc += dt; while (acc >= DT && !flight.done) { acc -= DT; const ev = step(flight, hole); if (ev) onEvent(ev); if (state !== 'fly') break; if (!hole.inPond(flight.p[0], flight.p[2], 1.12)) lastSafe = { x: flight.p[0], z: flight.p[2] }; }
    trailPts.unshift([...flight.p]); if (trailPts.length > TRAIL) trailPts.length = TRAIL;
  }
  if (state === 'holed' && $('holed').hidden && stateT > 1.1 && !anyOverlay()) { $('hud').hidden = true; $('holed').hidden = false; $('nextB').focus({ preventScroll: true }); }
  if (state === 'landed' && stateT > 1.7) { if (throws >= LIMIT) holed(true); else nextLie(); }

  // golfer
  const s = spin() , inHand = !flight;
  if (golfer) {
    if (state === 'title') { const a = clock * 0.0; golfer.position.set(-0.0, hole.ground(0, -6), -6); golfer.rotation.y = 0.35 + Math.sin(clock * 0.6) * 0.25 + a; }
    else {
      const want = state === 'charge' ? 1.5 + shot.power * 1.2 : state === 'windup' ? -0.15 : flight ? -0.9 : 1.1; bodyYaw += (want - bodyYaw) * Math.min(1, dt * (state === 'windup' ? 16 : 7));
      if (state !== 'fly' && state !== 'landed' && state !== 'holed' || stateT < 0.3 && state === 'fly') { const a = shot.aim, back = 0.75, side = 0.55 * s; golfer.position.set(lie.x - Math.cos(a) * side - Math.sin(a) * back, 0, lie.z - Math.sin(a) * side + Math.cos(a) * back); golfer.position.y = hole.ground(golfer.position.x, golfer.position.z); }
      if (state !== 'holed' && state !== 'finish') golfer.rotation.y = Math.PI - shot.aim + bodyYaw * s;
      else golfer.rotation.y = Math.PI - shot.aim + Math.PI;
    }
    golferMix.update(dt);
  }
  // disc
  if (discObj) {
    if (flight) { const far = cam.position.distanceTo(discObj.position); if (state !== 'landed' || discObj.visible) poseDisc(flight.p, flight.n, flight.angle, flight.caught ? 1.35 : clamp(far * 0.16, 1.4, 4)); }
    else { discObj.visible = true; const r = golfer.rotation.y, reach = 0.95, g = golfer.position, st = state === 'title' ? 0.25 : shot.tilt, a = shot.aim; poseDisc([g.x + Math.sin(r) * reach - Math.cos(r) * 0.2, g.y + 0.78, g.z + Math.cos(r) * reach + Math.sin(r) * 0.2], state === 'title' ? [0, 1, 0] : [Math.sin(st) * Math.cos(a), Math.cos(st), Math.sin(st) * Math.sin(a)], 0, 1.5); }
  }
  if (inHand !== undefined) { const lineOn = (state === 'aim' || state === 'charge') && !!line; dots.visible = lineOn && LEVELS[save.level].path > 0; if (!lineOn || save.level) landRing.visible = false; else landRing.visible = line.event !== 'chains'; }
  // trail ribbon
  const pa = trail.geometry.attributes.position, n = trailPts.length; trail.visible = n > 2 && state !== 'aim';
  if (trail.visible) { for (let i = 0; i < TRAIL; i++) { const p = trailPts[Math.min(i, n - 1)], w = 0.16 * (1 - Math.min(i, n - 1) / TRAIL); const dx = cam.position.x - p[0], dz = cam.position.z - p[2], l = Math.hypot(dx, dz) || 1; pa.setXYZ(i * 2, p[0] - dz / l * w, p[1], p[2] + dx / l * w); pa.setXYZ(i * 2 + 1, p[0] + dz / l * w, p[1], p[2] - dx / l * w); } pa.needsUpdate = true; }

  // park life
  for (const m of mixers) m.update(dt); for (const b of blades) b.rotation.z += dt * 0.8; for (const c of clouds) c.position.x += dt * 0.5;
  if (chainsObj) { chainShake = Math.max(0, chainShake - dt * 0.9); chainsObj.rotation.y = Math.sin(clock * 38) * 0.05 * chainShake; basketObj.rotation.z = Math.sin(clock * 26) * 0.025 * chainShake; basketObj.userData.flag.rotation.y = Math.sin(clock * 1.7) * 0.35; }
  for (let i = sparks.length; i--;) { const k = sparks[i]; k.t -= dt; k.v[1] -= 7 * dt; k.s.position.x += k.v[0] * dt; k.s.position.y += k.v[1] * dt; k.s.position.z += k.v[2] * dt; k.s.material.rotation += dt * 4; k.s.material.opacity = Math.min(1, k.t * 2); if (k.t <= 0) { scene.remove(k.s); k.s.material.dispose(); sparks.splice(i, 1); } }
}
let heightT = 0;
function height(d) { if (state !== 'aim') return; shot.pitch = clamp(Math.round(shot.pitch / D2R) + d, -4, 38) * D2R; dirty = 0.1; dirtyLine = true; ui(); }
function tilt(d) { if (state !== 'aim') return; shot.tilt = clamp(Math.round(shot.tilt / D2R / 2) * 2 + d, -40, 40) * D2R; dirty = 0.1; dirtyLine = true; ui(); }
function grip() { if (state !== 'aim') return; fore = !fore; dirty = 0.01; dirtyLine = true; snd.play('click'); ui(); }

function camera(dt) {
  if (!hole) return; const b = hole.basket; camSpeed = 4;
  if (state === 'title') { const g = hole.ground(0, -6), wide = innerWidth > innerHeight * 1.1; if (wide) { wantPos.set(2.6, g + 2, -0.6); wantLook.set(1.9, g + 1.4, -8); } else { wantPos.set(0, g + 1.9, 0.4); wantLook.set(0, g - 0.9, -6); } camSpeed = 3; }
  else if (state === 'intro') { const t = clamp(stateT / 2.9, 0, 1), e = t * t * (3 - 2 * t); const px = lerp(b.x, 0, e), pz = lerp(b.z, 0, e); wantPos.set(px + 5 * (1 - e), hole.ground(px, pz) + lerp(7, 4, e), pz + lerp(12, 7, e)); wantLook.set(lerp(b.x, 0, e * e), lerp(b.y + 1, hole.ground(0, 0) + 1, e * e), lerp(b.z, -14, e * e)); camSpeed = stateT < 0.1 ? 1e3 : 6; }
  else if (looking && (state === 'aim')) { const mx = (lie.x + b.x) / 2, mz = (lie.z + b.z) / 2, d = toBasket(); wantPos.set(mx - (b.x - lie.x) * 0.45, Math.max(lieY(), b.y) + 12 + d * 0.62, mz - (b.z - lie.z) * 0.45 + 3); wantLook.set(lerp(lie.x, b.x, 0.6), b.y, lerp(lie.z, b.z, 0.6)); }
  else if (state === 'aim' || state === 'charge' || state === 'windup') { const a = shot.aim, y = lieY(), putt = toBasket() < 12, back = putt ? 5.6 : 7.6, side = (putt ? 1.5 : 1.7) * spin(); wantPos.set(lie.x - Math.sin(a) * back + Math.cos(a) * side, 0, lie.z + Math.cos(a) * back + Math.sin(a) * side); wantPos.y = Math.max(hole.ground(wantPos.x, wantPos.z) + 1.5, y + 3.1); const L = 16; wantLook.set(lie.x + Math.sin(a) * L, y + (putt ? 0.3 : 0.9) + (b.y - y) * 0.2, lie.z - Math.cos(a) * L); camSpeed = 7; }
  else if (flight && (state === 'fly' || state === 'landed')) {
    const p = flight.p, sp = Math.hypot(flight.v[0], flight.v[2]); let dx = b.x - p[0], dz = b.z - p[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (l > 4) { const a = shot.aim; dx = lerp(dx, Math.sin(a), 0.55); dz = lerp(dz, -Math.cos(a), 0.55); } else { dx = Math.sin(shot.aim); dz = -Math.cos(shot.aim); }
    wantPos.set(p[0] - dx * 7.5, 0, p[2] - dz * 7.5); wantPos.y = Math.max(hole.ground(wantPos.x, wantPos.z) + 1.7, p[1] + 1.7); wantLook.set(p[0] + dx * 4, p[1] + 0.3, p[2] + dz * 4); camSpeed = sp > 6 ? 5 : 3; }
  else if (state === 'holed') { const a = shot.aim + 0.6 + stateT * 0.12; wantPos.set(b.x - Math.sin(a) * 5, b.y + 2.6, b.z + Math.cos(a) * 5); wantLook.set(b.x, b.y + (innerWidth < innerHeight ? 0.6 : 0.8), b.z); camSpeed = 2.5; }
  else if (state === 'finish') { const a = clock * 0.08; wantPos.set(b.x - Math.sin(a) * 11, b.y + 6, b.z + Math.cos(a) * 11); wantLook.set(b.x, b.y + 1, b.z); camSpeed = 2; }
  const k = 1 - Math.exp(-camSpeed * dt); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
  // never look through a trunk or crown right in front of the lens, or from under the ground
  camPos.y = Math.max(camPos.y, hole.ground(camPos.x, camPos.z) + 0.8);
  cam.position.copy(camPos); cam.lookAt(camLook);
  // On a tall phone the controls cover the bottom, so slide the picture up while aiming.
  const lift = innerHeight > innerWidth && (state === 'aim' || state === 'charge' || state === 'windup') && !looking ? 0.13 : 0; viewLift += (lift - viewLift) * k;
  if (viewLift > 0.002) cam.setViewOffset(innerWidth, innerHeight, 0, viewLift * innerHeight, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset();
  const f = flight && state !== 'holed' ? discObj.position : camLook; sun.target.position.set(lerp(camPos.x, f.x, 0.7), 0, lerp(camPos.z, f.z, 0.7)); sun.position.copy(sun.target.position).add(V.set(-34, 62, 26));
}
let last = 0, viewLift = 0;
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; tick(dt); }
function tick(dt) { if (!hole) return; const stop = anyOverlay() && round; if (!stop) { update(dt); camera(dt); } hudFrame(); renderer.render(scene, cam); }

// ---------- input ----------
const view = $('view'); let drag = null;
view.addEventListener('pointerdown', e => { if (state === 'intro' && stateT > 0.3) { setState('aim'); return; } if (state === 'landed' && stateT > 0.3) { stateT = 9; return; } if (state !== 'aim' && state !== 'charge') return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId || (state !== 'aim' && state !== 'charge')) return; const near = clamp(toBasket() / 40, 0.3, 1); shot.aim += (e.clientX - drag.x) * (e.pointerType === 'mouse' ? 0.0018 : 0.003) * near; drag.x = e.clientX; manualAim = true; dirtyLine = true; if (state === 'aim') dirty = 0.12; });
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => { if (drag?.id === e.pointerId) drag = null; });
const tb = $('throwBtn'); let held = null;
tb.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); held = e.pointerId; tb.setPointerCapture(e.pointerId); startCharge(); });
tb.addEventListener('pointerup', e => { if (held === e.pointerId) { held = null; release(); } }); tb.addEventListener('pointercancel', () => { held = null; cancelCharge(); });
addEventListener('contextmenu', e => { e.preventDefault(); cancelCharge(); });
const repeat = (id, fn) => { let iv; const b = $(id), stop = () => clearInterval(iv); b.addEventListener('pointerdown', () => { snd.play('click', 0.6); fn(); clearInterval(iv); let n = 0; iv = setInterval(() => { if (++n > 3) fn(); }, 90); }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, stop); b.addEventListener('keydown', e => { if (e.code === 'Enter') fn(); }); };
repeat('tiltL', () => tilt(-2)); repeat('tiltR', () => tilt(2)); repeat('lowB', () => height(-1)); repeat('highB', () => height(1));
$('gripB').onclick = grip; $('caddieB').onclick = () => { if (state === 'aim') { snd.play('select'); caddie(true); } }; $('discBtn').onclick = openBag; $('lookBtn').onclick = () => { if (state === 'aim') { looking = !looking; snd.play('click'); } }; $('pauseBtn').onclick = pause;
$('play9').onclick = () => startRound(9); $('play3').onclick = () => startRound(3); $('againB').onclick = () => startRound(round.n); $('homeB').onclick = toTitle; $('nextB').onclick = next;
$('golferB').onclick = () => { snd.play('select'); setGolfer((save.golfer + 1) % 4); }; $('levelB').onclick = () => { save.level = (save.level + 1) % 3; store(); snd.play('select'); menuText(); }; $('handB').onclick = () => { save.left = !save.left; store(); snd.play('select'); menuText(); };
$('howB').onclick = $('howB2').onclick = () => open('how'); $('creditsB').onclick = () => open('credits'); $('resumeB').onclick = close; $('quitB').onclick = () => { stack = []; toTitle(); };
$('redoB').onclick = () => { close(); beginHole(); }; $('soundB').onclick = () => { save.sound = !save.sound; store(); menuText(); snd.play('click'); }; $('musicB').onclick = () => { save.music = !save.music; store(); menuText(); snd.hold(true); snd.play('click'); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = close);
// Let go of focus after a click on a HUD button, so Space always throws.
$('hud').addEventListener('click', e => { if (!anyOverlay()) e.target.closest('button')?.blur(); });
addEventListener('pointerdown', () => snd.unlock(), true);
let spaceDown = false;
addEventListener('keydown', e => {
  snd.unlock(); const k = e.code, playing = !!round && state !== 'finish';
  if (k === 'Escape') { if (state === 'charge') cancelCharge(); else if (anyOverlay()) close(); else pause(); return; }
  if (k === 'KeyP') { if (!$('pause').hidden && stack.length === 1) close(); else pause(); return; }
  if (!playing || anyOverlay()) return;
  if (state === 'holed') { if ((k === 'Space' || k === 'Enter') && !e.repeat) { e.preventDefault(); if (!$('holed').hidden) next(); else stateT = Math.max(stateT, 1.1); } return; }
  if (/^(Arrow|Space)/.test(k)) e.preventDefault(); if (/^Arrow/.test(k) && !keys[k]) { keys[k] = true; heightT = 0; }
  if (e.repeat && !/Key[QE]/.test(k)) return;
  if (k === 'Space') { spaceDown = true; if (state === 'intro') setState('aim'); else if (state === 'landed') stateT = 9; else startCharge(); }
  if (k === 'KeyQ') tilt(-2); if (k === 'KeyE') tilt(2); if (k === 'KeyF') grip(); if (k === 'KeyB') openBag(); if (k === 'KeyC') $('caddieB').click(); if (k === 'KeyV') $('lookBtn').click();
  const t = TYPES[+k.replace('Digit', '') - 1]; if (/^Digit[1-4]$/.test(k)) { const l = DISCS.filter(d => d.type === t.id); pick(l[(l.indexOf(disc) + 1) % l.length]); }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' && spaceDown) { spaceDown = false; if (state === 'charge') e.preventDefault(); release(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; spaceDown = false; cancelCharge(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelCharge(); pause(); } });

// ---------- start ----------
async function credits() {
  const t = await (await fetch('ASSET_CREDITS.md')).text(), must = t.split('## Credits the game must show')[1] || '';
  const add = s => { const p = document.createElement('p'); p.textContent = s; $('creditList').append(p); };
  for (const l of must.split('\n')) if (l.startsWith('- ')) add(l.slice(2));
  add('With thanks for free (CC0) art and sound: Kenney (park, golfers, animals, buttons, icons, sounds), Quaternius (cloud), GGBotNet (fonts), Ant Games (music and sounds), Adam_N, qubodup, swiftoid, Badkitty67044 and Pinball_Wiz (recorded sounds).'); add('Made with three.js (MIT licence).');
}
(async () => {
  try {
    await Promise.all([loadArt(), document.fonts.load('20px Title'), document.fonts.load('20px Body'), credits()]);
    discPictures(); loadHole(0); setGolfer(save.golfer); $('loading').hidden = true; toTitle(); camera(10); requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('loadText').textContent = 'The park could not load. Please refresh the page.'; }
})();
// Hooks for test/bot.js.
window.discGolf = { tick, get s() { return { state, throws, lie, shot, suggest, disc: disc.id, target, line: line && { event: line.event, end: line.end }, flight, round, hole }; }, info: () => renderer.info.render, jump: i => { round.at = i; beginHole(); }, setLie: (x, z) => { lie = { x, z }; nextLie(); } };
