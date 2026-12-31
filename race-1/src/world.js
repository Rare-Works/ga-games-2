// Builds the supermarket around the track: floor, shelves, walls, signs, checkouts and the ball pit.
import * as THREE from 'three';
import { still, model, floorTexture } from './assets.js';
import { MAIN, CUTS, L, HALL, START_S, SECTIONS, ICE, at, place, cutPlace, locate, clearance, sectionAt, nearest, hallHalf, laneZ, fromStart, toysCut, iceCut, mod } from './track.js';

export const BOUNDS = { x0: -108, x1: 148, z0: -84, z1: 92 };
const CEILING = 14;
const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const pick = (a) => a[Math.floor(rand() * a.length)];

const SHELVES = {
  fruit: ['display-fruit', 'display-flowers', 'display-fruit', 'shelf-end', 'display-flowers', 'pineapples', 'pumpkins'],
  bakery: ['display-bread', 'shelf-bags', 'display-bread', 'shelf-bags', 'shelf-end'],
  drinks: ['shelf-boxes', 'shelf-end', 'display-cans', 'shelf-boxes', 'bottle-return'],
  toys: ['toy-panda', 'gacha', 'toy-bunny', 'shelf-boxes', 'toy-elephant', 'gacha', 'toy-giraffe', 'shelf-bags', 'toy-duck'],
  clothes: ['clothing-rack', 'clothing-rack', 'shelf-end', 'clothing-rack', 'shelf-bags'],
  ice: ['freezer-tall'],
  hall: ['gacha', 'shelf-end', 'shelf-bags', 'display-flowers', 'shelf-end'],
};
const SCALE = { 'toy-panda': 1.35, 'toy-bunny': 1.15, 'toy-elephant': 1.25, 'toy-giraffe': 1.3, 'toy-duck': 32, 'display-bread': 3.4, 'freezer-tall': 2.7 };
const FILL = { fruit: ['display-fruit', 'shelf-bags'], bakery: ['shelf-bags', 'shelf-boxes'], drinks: ['shelf-boxes'], toys: ['shelf-boxes', 'shelf-bags'], clothes: ['clothing-rack', 'shelf-bags'] };

export function buildWorld(scene) {
  const items = new Map(); // name -> list of matrices, cut in blocks of the shop so far away blocks are skipped
  const taken = [];
  const dummy = new THREE.Object3D();
  function put(name, x, z, turn = 0, scale = SCALE[name] || 3, y = 0, sy = scale) {
    if (name === 'pineapples' || name === 'pumpkins') {
      const food = name === 'pineapples' ? 'food-pineapple' : 'food-pumpkin';
      const k = name === 'pineapples' ? 3.2 : 3.6;
      for (let i = 0; i < 6; i++) put(food, x + ((i % 3) - 1) * (k * 0.27), z + (i < 3 ? -0.5 : 0.5), rand() * 6, k, 0);
      put(food, x, z, 0, k, name === 'pineapples' ? 0.9 : 0.75);
      return;
    }
    dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.set(scale, sy, scale); dummy.updateMatrix();
    const key = name + '|' + Math.floor(x / 45) + '|' + Math.floor(z / 45);
    if (!items.has(key)) items.set(key, []);
    items.get(key).push(dummy.matrix.clone());
  }
  const free = (x, z, r) => { for (const t of taken) if ((t[0] - x) ** 2 + (t[1] - z) ** 2 < r * r) return false; return true; };
  const claim = (x, z) => taken.push([x, z]);

  // ---- floor: one square per tile, colored by the section it is in
  const T = 2, pos = [], uv = [], col = [], idx = [], nor = [], c = new THREE.Color();
  for (let x = BOUNDS.x0; x < BOUNDS.x1; x += T) for (let z = BOUNDS.z0; z < BOUNDS.z1; z += T) {
    const cx = x + T / 2, cz = z + T / 2, odd = ((x / T + z / T) & 1);
    const inHall = cx > HALL.x0 + 4 && Math.abs(cz - HALL.z) < (cx > HALL.wallX + 8 ? 26 : hallHalf(cx)) ;
    const l = locate(cx, cz);
    let hex = odd ? 0xf4efe6 : 0xeae3d6;
    if (l.near.dist < l.on.hw + 0.3) {
      const set = l.on === iceCut ? ICE : sectionAt(l.s);
      hex = set.floor[odd];
      if (l.on === toysCut) { const f = l.near.p.s / toysCut.length; if (f > PIT.from && f < PIT.to) hex = odd ? 0x8f7bea : 0xa794f5; }
      if (l.near.dist > l.on.hw - 1.2 && clearance(cx, cz, l.on) > 0) hex = set.line;
      if (l.on === MAIN) { const d = fromStart(l.s); if (d < 1.9 || d > L - 1.9) hex = odd ? 0x3b3b46 : 0xffffff; }
    } else if (inHall) hex = odd ? 0xffe08a : 0xfff2c4;
    c.setHex(hex);
    const v = pos.length / 3;
    pos.push(x, 0, z, x, 0, z + T, x + T, 0, z + T, x + T, 0, z);
    uv.push(0, 0, 0, 1, 1, 1, 1, 0);
    for (let i = 0; i < 4; i++) { col.push(c.r, c.g, c.b); nor.push(0, 1, 0); }
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const tile = floorTexture();
  const floor = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tile, vertexColors: true }));
  floor.receiveShadow = true; scene.add(floor);

  const top = tile.clone(); top.wrapS = top.wrapT = THREE.RepeatWrapping; top.repeat.set(40, 28); top.needsUpdate = true;
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0), new THREE.MeshBasicMaterial({ map: top, color: 0xf3ead9 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, CEILING, (BOUNDS.z0 + BOUNDS.z1) / 2); scene.add(ceiling);

  // ---- walls and lamps
  for (let x = BOUNDS.x0 + 4; x < BOUNDS.x1; x += 8) for (const z of [BOUNDS.z0, BOUNDS.z1]) put((x / 8 | 0) % 3 ? 'wall' : 'wall-window', x, z, 0, 8, 0, CEILING);
  for (let z = BOUNDS.z0 + 4; z < BOUNDS.z1; z += 8) for (const x of [BOUNDS.x0, BOUNDS.x1]) put((z / 8 | 0) % 3 ? 'wall' : 'wall-window', x, z, Math.PI / 2, 8, 0, CEILING);
  for (let x = BOUNDS.x0 + 16; x < BOUNDS.x1; x += 22) for (let z = BOUNDS.z0 + 14; z < BOUNDS.z1; z += 22) {
    put('lamp', x, z, 0, 16, CEILING - 3.7);
    if (clearance(x + 11, z + 11) > 3) { put('column', x + 11, z + 11, 0, 4, 0, CEILING); claim(x + 11, z + 11); }
  }

  // ---- shelves along both sides of every aisle
  function edge(cor, from, to, names, step = 2.75) {
    const n = Math.floor((to - from) / step);
    for (const side of [-1, 1]) for (let i = 0; i <= n; i++) {
      const s = from + i * step;
      const p = cor === MAIN ? place(s, side * (cor.hw + 1.25)) : cutPlace(cor, s / cor.length, side * (cor.hw + 1.25));
      if (clearance(p.x, p.z) < 0.95 || !free(p.x, p.z, 2.45)) continue;
      const list = names || SHELVES[sectionAt(s).id];
      claim(p.x, p.z);
      put(pick(list), p.x, p.z, Math.atan2(p.tz * side, -p.tx * side));
    }
  }
  edge(iceCut, 0, iceCut.length, SHELVES.ice, 2.72);
  edge(toysCut, 0, toysCut.length, SHELVES.toys);
  edge(MAIN, 0, L);
  for (let x = 54; x < HALL.wallX + 8; x += 2.9) for (const side of [-1, 1]) {
    const z = HALL.z + side * (hallHalf(x) + 1.3);
    if (clearance(x, z) < 0.9 || !free(x, z, 2.4)) continue;
    claim(x, z); put(pick(SHELVES.hall), x, z, side > 0 ? Math.PI : 0);
  }
  // rows and rows of shelves in the middle, so the shop goes on and on
  for (let z = BOUNDS.z0 + 9; z < BOUNDS.z1 - 6; z += 9) for (let x = BOUNDS.x0 + 9; x < BOUNDS.x1 - 8; x += 2.5) {
    if (Math.floor((x + 200) / 2.5) % 9 > 6) continue;
    const cl = clearance(x, z);
    if (cl < 4.2 || cl > 34 || !free(x, z, 3.4)) continue;
    const kind = sectionAt(nearest(MAIN, x, z).s).id;
    put(FILL[kind][Math.floor((z + 100) / 9) % FILL[kind].length], x, z, 0);
  }
  // arrows on the floor before the bends
  for (const d of [62, 118, 168, 205, 300, 372, 405, 462, 520, 570]) { const p = at(START_S + d); put('arrow', p.x, p.z, Math.atan2(-p.tz, p.tx), 3.4, 0.01, 0.12); }

  // ---- things that hang from the ceiling: the biggest groceries tell where you are
  const hang = [];
  function hanging(food, s, size, axis = 'y') {
    const p = at(s), m = model(food, size, axis); const h = new THREE.Group();
    m.position.y = -size * (axis === 'y' ? 0.5 : 0.25); h.add(m); h.position.set(p.x, 8.4, p.z); scene.add(h); hang.push(h);
  }
  hanging('food-pineapple', START_S + 34, 4.4); hanging('food-donut', START_S + SECTIONS[1].from + 14, 4.6, 'z'); hanging('food-cupcake', START_S + SECTIONS[1].from + 62, 3.8);
  hanging('food-soda', START_S + SECTIONS[2].from + 8, 4); hanging('food-carton', START_S + SECTIONS[2].from + 70, 4.2);
  hanging('toy-duck', START_S + SECTIONS[3].from + 10, 3.8); hanging('toy-panda', START_S + SECTIONS[3].from + 78, 3.4);
  hanging('food-bag', START_S + SECTIONS[4].from + 30, 3.8); hanging('food-cheese', START_S + SECTIONS[4].from + 100, 4.4, 'z');
  // over the shortcuts
  for (const [cor, food, size] of [[iceCut, 'food-popsicle', 4.6], [toysCut, 'ball-red', 3.2]]) {
    const p = cutPlace(cor, 0.12, 0), m = model(food, size), h = new THREE.Group();
    m.position.y = food === 'ball-red' ? 0 : -size / 2; h.add(m); h.position.set(p.x, 7.2, p.z); scene.add(h); hang.push(h);
    for (const side of [-1, 1]) { const q = cutPlace(cor, 0.03, side * (cor.hw - 0.4)); put('cone', q.x, q.z, 0, 5); }
  }

  // ---- start line
  const st = at(START_S);
  for (const side of [-1, 1]) { const q = place(START_S, side * (MAIN.hw + 0.4)); put('column', q.x, q.z, 0, 1.3, 0, 7.4); }
  const sign = model('aisle-sign'); sign.scale.set(10, 5, 5); sign.position.set(st.x, 6.6 - 2.17 * 5, st.z); sign.rotation.y = Math.PI / 2; scene.add(sign); label(sign, 'Aisle 9');

  // ---- checkouts
  // our own words over the number that comes with the sign
  function label(s, words) {
    const box = new THREE.Box3().setFromObject(s), w = box.max.z - box.min.z, mid = box.getCenter(new THREE.Vector3()), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 1024; c.height = 256; x.fillStyle = '#4a2f45'; x.fillRect(0, 0, 1024, 256); x.font = '170px Cheese'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd23f'; x.fillText(words, 512, 142, 960);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(box.min.x - 0.05, box.min.y + w / 8, mid.z); m.rotation.y = -Math.PI / 2; scene.add(m);
    const b = m.clone(); b.position.x = box.max.x + 0.05; b.rotation.y = Math.PI / 2; scene.add(b);
  }
  const gates = [];
  for (let i = 0; i <= HALL.lanes; i++) {
    const z = laneZ(i) - HALL.gap / 2;
    for (let k = 0; k < 3; k++) put('checkout', HALL.wallX + 2.6 + k * 2.75, z, -Math.PI / 2, 3);
  }
  for (let i = 0; i < HALL.lanes; i++) {
    const shut = new THREE.Group();
    for (const s of [0, 1]) { const f = model('fence'); f.scale.setScalar(3.6); f.position.set(HALL.wallX + 1.9, 0, laneZ(i) + (s ? 1.5 : -1.5)); f.rotation.y = s ? -Math.PI / 2 : Math.PI / 2; shut.add(f); }
    const cone = model('cone', 1.3); cone.position.set(HALL.wallX + 0.6, 0, laneZ(i)); shut.add(cone);
    scene.add(shut);
    const lamp = model('ball-red', 1.5), on = model('ball-green', 1.9);
    for (const b of [lamp, on]) { b.position.set(HALL.wallX + 3, 6.8, laneZ(i)); scene.add(b); }
    gates.push({ shut, lamp, on });
  }
  const pointer = new THREE.Group(), arrow = model('arrow'); arrow.scale.setScalar(5); arrow.rotation.z = -Math.PI / 2; pointer.add(arrow); pointer.visible = false; scene.add(pointer);
  const hallSign = model('aisle-sign'); hallSign.scale.set(16, 6, 6); hallSign.position.set(HALL.wallX - 6, 8 - 2.17 * 6, HALL.z); hallSign.rotation.y = Math.PI / 2; scene.add(hallSign); label(hallSign, 'Checkout');
  const hallFood = model('trophy', 3.6); hallFood.position.set(HALL.wallX - 6.6, 8.6, HALL.z); hallFood.rotation.y = -Math.PI / 2; scene.add(hallFood);

  // fences that close the checkouts during the race, and the ones that close the lap at the end
  const closed = new THREE.Group(), final = new THREE.Group();
  const post = (grp, x, z, turn) => { const f = model('fence'); f.scale.setScalar(3.6); f.position.set(x, 0, z); f.rotation.y = turn; grp.add(f); };
  for (let s = 0; s < L; s += 1.8) {
    const p = place(s, MAIN.hw + 0.5);
    if (p.x > 40 && p.x < 80 && Math.abs(p.z - HALL.z) < hallHalf(p.x) + 0.4 && p.z > 20 && clearanceHall(p.x, p.z) < 0) post(closed, p.x, p.z, Math.atan2(-p.tz, p.tx) );
  }
  for (let x = 45; x < 80; x += 1.8) { const z = HALL.z - hallHalf(x) - 0.4; if (nearest(MAIN, x, z).dist < MAIN.hw + 0.6) post(final, x, z, 0); }
  scene.add(closed, final); final.visible = false;

  // ---- draw it all
  for (const [key, list] of items) {
    const name = key.split('|')[0];
    for (const part of still[name].parts) {
      const m = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      list.forEach((mat, i) => m.setMatrixAt(i, mat));
      m.castShadow = !/wall|lamp|arrow|column/.test(name); m.receiveShadow = false;
      m.computeBoundingSphere(); scene.add(m);
    }
  }

  const pit = new BallPit(scene);
  return {
    gates, pointer, closed, final, pit,
    openLane(n) {
      gates.forEach((k, i) => { k.shut.visible = i !== n; k.lamp.visible = i !== n; k.on.visible = i === n; });
      pointer.visible = n >= 0;
      if (n >= 0) pointer.position.set(HALL.wallX - 1, 7, laneZ(n));
    },
    update(t, dt, racers) {
      hang.forEach((h, i) => { h.rotation.y = t * 0.6 + i; });
      if (pointer.visible) pointer.position.y = 6.6 + Math.abs(Math.sin(t * 5)) * 1.8;
      pit.update(dt, racers);
    },
  };
}
const clearanceHall = (x, z) => Math.abs(z - HALL.z) - hallHalf(x);

export const PIT = { from: 0.3, to: 0.78 };
export const inPit = (l) => l.on === toysCut && l.near.p.s / toysCut.length > PIT.from && l.near.p.s / toysCut.length < PIT.to;

class BallPit {
  constructor(scene) {
    this.balls = []; this.R = 0.42; const n = 270;
    const names = ['ball-red', 'ball-blue', 'ball-green'];
    this.meshes = names.map((name) => {
      const p = still[name].parts[0], m = new THREE.InstancedMesh(p.geometry, p.material, n / 3);
      m.frustumCulled = true; scene.add(m); return m;
    });
    for (let i = 0; i < n; i++) {
      const p = cutPlace(toysCut, PIT.from + 0.02 + rand() * (PIT.to - PIT.from - 0.04), (rand() * 2 - 1) * (toysCut.hw - 0.6));
      const y = this.R + (i % 5 === 0 ? 0.55 : i % 3 === 0 ? 0.2 : 0);
      this.balls.push({ x: p.x, y, z: p.z, hx: p.x, hy: y, hz: p.z, vx: 0, vy: 0, vz: 0, live: false, r: rand() * 6 });
    }
    this.d = new THREE.Object3D(); this.write(true);
    this.meshes.forEach((m) => m.computeBoundingSphere());
  }
  write(all) {
    const d = this.d; d.scale.setScalar(this.R / 0.035);
    this.balls.forEach((b, i) => { if (!all && !b.live) return; d.position.set(b.x, b.y, b.z); d.rotation.set(b.r + b.x, b.z, 0); d.updateMatrix(); this.meshes[i % 3].setMatrixAt(i / 3 | 0, d.matrix); });
    this.meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  }
  update(dt, racers) {
    let any = false;
    const near = racers.filter((r) => r.inPit && r.y < 1);
    for (const b of this.balls) {
      for (const r of near) {
        const dx = b.x - r.x, dz = b.z - r.z, d2 = dx * dx + dz * dz;
        if (d2 < 3.2 && b.y < 1.6) {
          const d = Math.sqrt(d2) + 0.01, k = 2 + r.speed * 0.28;
          b.vx = dx / d * k + r.vx * 0.3; b.vz = dz / d * k + r.vz * 0.3; b.vy = 3 + Math.random() * 5; b.live = true;
        }
      }
      if (!b.live) continue;
      any = true;
      b.vy -= 18 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.vx += (b.hx - b.x) * 2.2 * dt; b.vz += (b.hz - b.z) * 2.2 * dt;
      if (b.y < b.hy) { b.y = b.hy; b.vy = b.vy < -2.5 ? -b.vy * 0.45 : 0; b.vx *= 0.86; b.vz *= 0.86; if (!b.vy && Math.abs(b.vx) + Math.abs(b.vz) < 0.25) b.live = false; }
    }
    if (any) this.write(false);
  }
}
