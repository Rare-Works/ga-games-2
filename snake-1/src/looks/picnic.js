// Look 2: a sunny toy picnic in low-poly 3D.
import * as THREE from 'three';
import { COLS, ROWS } from '../levels.js';
import { Scene3D, wx, wz } from './scene3d.js';

const X = COLS / 2;
const Z = ROWS / 2;
// The nature models come in pale colors that vanish on the blanket, so they get deeper ones.
const PAINT = {
  dirt: '#8d93a3', grass: '#4fa53a', woodBark: '#8b5733', woodInner: '#f3d39c', wood: '#c4824e', woodDark: '#9a6038', stone: '#a9adb8',
  leafsGreen: '#3f9a45', colorRed: '#f0445a', colorYellow: '#ffc93c', colorPurple: '#9a78f0',
};
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();

export class Picnic extends Scene3D {
  id = 'picnic';

  constructor(stage) {
    super(stage, {
      models: ['food', 'food-points', 'food-slow', 'food-shrink', 'food-ghost', 'rock-a', 'rock-b', 'rock-c', 'fence', 'gate', 'enemy', 'hunter',
        'portal', 'snake', 'flower-a', 'flower-b', 'flower-c', 'grass-tuft', 'bush', 'tree', 'butterfly'],
      food: { food: { height: 0.8 }, points: { size: 0.95 }, slow: { height: 1.05 }, shrink: { height: 0.72 }, ghost: { height: 1.05 } },
      sides: 8, spacing: 0.25, radius: 0.36, tilt: 1.0, rim: 0.7, back: 0.7,
      dustIsMask: true, dustSize: 1.8, // the star picture is white on black
      crumbs: '#ff8a6b', crash: ['#ffe14d', '#ffffff', '#ff9ad1'],
      toneMapping: THREE.NoToneMapping, exposure: 1,
    });
  }

  async dress() {
    const { scene } = this;
    for (const m of Object.values(this.models)) m.scene.traverse((o) => { if (o.isMesh && PAINT[o.material.name]) o.material.color.set(PAINT[o.material.name]); });
    scene.background = new THREE.Color('#8fd06a');
    scene.add(new THREE.HemisphereLight('#ffffff', '#a5d68a', 2.0));
    const sun = new THREE.DirectionalLight('#fff3d6', 2.4);
    sun.position.set(-9, 17, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, far: 45 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    this.glowMap = await this.softDisc();

    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), new THREE.MeshLambertMaterial({ color: '#7cc653' }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -0.06;
    lawn.receiveShadow = true;
    // One check of the blanket is one cell of the game.
    const cloth = await this.texture('floor', '', true, true);
    cloth.repeat.set(COLS / 12, ROWS / 12);
    const blanket = new THREE.Mesh(new THREE.PlaneGeometry(COLS, ROWS), new THREE.MeshLambertMaterial({ map: cloth, color: '#fff6ee' }));
    blanket.rotation.x = -Math.PI / 2;
    blanket.receiveShadow = true;
    const hem = new THREE.Mesh(new THREE.BoxGeometry(COLS + 0.3, 0.05, ROWS + 0.3), new THREE.MeshLambertMaterial({ color: '#fff4e6' }));
    hem.position.y = -0.03;
    hem.receiveShadow = true;
    scene.add(lawn, blanket, hem);

    // Flowers, grass, bushes and trees round the blanket; some of them sway.
    this.swaying = [];
    const around = (n, near, far) => Array.from({ length: n }, () => {
      for (;;) {
        const x = (rnd() - 0.5) * 2 * (X + far);
        const z = (rnd() - 0.5) * 2 * (Z + far);
        if (Math.abs(x) > X + near || Math.abs(z) > Z + near) return [x, -0.06, z, rnd() * 7, 0.8 + rnd() * 0.5];
      }
    });
    scene.add(this.many('grass-tuft', { size: 0.75 }, around(110, 1.1, 12)));
    scene.add(this.many('bush', { size: 1.5 }, around(26, 1.9, 12)));
    for (const slot of ['flower-a', 'flower-b', 'flower-c']) {
      scene.add(this.many(slot, { height: 0.65 }, around(26, 1.1, 12)));
      for (const [x, y, z, turn] of around(12, 1.0, 1.8)) this.standing(slot, { height: 0.75 }, x, y, z, turn, 0.16);
    }
    for (const [x, z, h] of [[-13.5, -8.8, 4.6], [13.2, -9.4, 5.2], [-14.5, 3, 4.2], [15, 1.5, 4.4], [-5, -11.5, 4.8], [6, -12, 4.4]]) this.standing('tree', { height: h }, x, -0.06, z, x, 0.03);

    this.butterflies = Array.from({ length: 5 }, (_, i) => {
      const g = new THREE.Group();
      const b = this.models.butterfly.scene.clone(true);
      // A plain clone would share the bones of the first one, so each gets its own.
      rebind(this.models.butterfly.scene, b);
      b.scale.setScalar(0.42);
      b.rotation.y = Math.PI;
      g.add(b);
      scene.add(g);
      const m = new THREE.AnimationMixer(b);
      m.clipAction(this.models.butterfly.animations[0]).play();
      m.update(i * 0.13);
      return { g, m, p: i * 2.1 };
    });
    this.clouds = [0, 1, 2].map((i) => {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), new THREE.MeshBasicMaterial({ map: this.glowMap, color: '#1d3a1a', transparent: true, opacity: 0.1, depthWrite: false }));
      c.rotation.x = -Math.PI / 2;
      c.position.set(i * 16 - 16, 0.06, i * 5 - 5);
      scene.add(c);
      return c;
    });
    this.waterMap = await this.texture('slide', '', true, true);
    this.waterMat = new THREE.MeshLambertMaterial({ map: this.waterMap, emissive: '#1a6f86', emissiveIntensity: 0.25 });
    this.foamMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    this.makeHead();
  }

  async softDisc() {
    // The soft round spot under food and clouds is a light falloff, not art.
    const n = 64;
    const d = new Uint8Array(n * n * 4).fill(255);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[(y * n + x) * 4 + 3] = 255 * Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 31.5) ** 1.3;
    const t = new THREE.DataTexture(d, n, n);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  standing(slot, size, x, y, z, turn, amount) {
    const g = this.place(slot, size);
    g.position.set(x, y, z);
    g.rotation.y = turn;
    this.scene.add(g);
    this.swaying.push({ g, amount, p: x + z });
  }

  // Only the head of the snake model is kept: every triangle that hangs on a bone of the head.
  makeHead() {
    const src = this.models.snake;
    const root = src.scene;
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(src.animations.find((a) => a.name.includes('Idle'))).play();
    mixer.update(0.01);
    root.updateMatrixWorld(true);
    const keep = /^(Head|Mouth|LowerMouth|Tongue\d)$/;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const { skinIndex, skinWeight } = o.geometry.attributes;
      const bone = (i) => {
        let best = 0;
        for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
        return o.skeleton.bones[skinIndex.getComponent(i, best)].name;
      };
      const ix = o.geometry.index;
      const n = ix ? ix.count : o.geometry.attributes.position.count;
      const out = [];
      for (let t = 0; t < n; t += 3) {
        const tri = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k));
        if (!tri.every((i) => keep.test(bone(i)))) continue;
        out.push(...tri);
        for (const i of tri) box.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld));
      }
      o.geometry = o.geometry.clone();
      o.geometry.setIndex(out);
      o.frustumCulled = false;
      o.material = o.material.clone();
      if (o.material.name === 'DarkGreen') o.material.color.set('#3fae6a');
      if (o.material.name === 'LightGreen') o.material.color.set('#ffe27a');
      if (o.material.name === 'Red') o.material.side = THREE.DoubleSide;
    });
    const size = box.getSize(new THREE.Vector3());
    const k = 1.02 / size.x;
    root.scale.setScalar(k);
    root.position.set(-(box.min.x + size.x / 2) * k, -box.min.y * k + 0.12, -(box.min.z + size.z * 0.3) * k);
    this.head.add(root);
    this.jaw = root.getObjectByName('LowerMouth');
    this.jawRest = this.jaw.quaternion.clone();
    this.tongue = root.getObjectByName('Tongue1');
    this.headMats = [];
    root.traverse((o) => { if (o.isMesh) this.headMats.push(o.material); });
    this.tube.material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.bands = ['#3fae6a', '#3fae6a', '#ffd84d', '#3fae6a', '#3fae6a', '#ff8fb0'].map((c) => new THREE.Color(c).toArray());
  }

  paint(s, up, tone) {
    const b = this.bands[Math.floor(s / 0.5 + 0.01) % this.bands.length];
    tone[0] = b[0]; tone[1] = b[1]; tone[2] = b[2];
  }

  moveHead(open, time, dead) {
    this.jaw.quaternion.copy(this.jawRest).multiply(TURN.setFromAxisAngle(AXIS, 0.5 - open * 0.75));
    const flick = !dead && open === 0 && time % 1.6 < 0.3 ? 1 : 0.35;
    this.tongue.scale.setScalar(dead ? 1.2 : flick);
  }

  mood(game, time) {
    const slow = game.power.slow > 0;
    const ghost = game.power.ghost > 0;
    for (const m of [...this.headMats, this.tube.material]) {
      m.transparent = ghost;
      m.opacity = ghost ? 0.72 + 0.12 * Math.sin(time * 9) : 1;
      m.emissive?.set(slow ? '#1d5fd0' : ghost ? '#5b1fc0' : '#000000');
    }
  }

  buildLevel(game) {
    const { level } = this;
    const spots = [];
    const gate = game.def.gate;
    for (let x = 0; x < COLS; x++) {
      if (gate === null || x < gate || x > gate + 1) spots.push([wx(x), -0.05, -Z - 0.35, 0]);
      spots.push([wx(x), -0.05, Z + 0.35, 0]);
    }
    for (let y = 0; y < ROWS; y++) for (const s of [-1, 1]) spots.push([s * (X + 0.35), -0.05, wz(y), Math.PI / 2]);
    level.add(this.many('fence', { size: 1.02 }, spots));
    this.leaf = null;
    if (gate !== null) {
      const g = this.place('gate', { size: 2.05 });
      g.position.set(wx(gate) + 0.5, -0.05, -Z - 0.35);
      level.add(g);
      this.leaf = g.getObjectByName('gate');
      this.gateGlow = this.glow('#ffe14d', 3.4, 0);
      this.gateGlow.position.set(wx(gate) + 0.5, 0.05, -Z + 0.2);
      level.add(this.gateGlow);
    }
    if (game.slide.size) {
      const has = (x, y) => x >= 0 && x < COLS && game.isSlide(x, y);
      const foam = new THREE.Mesh(this.patch(game.slide, has, 0.015, 3, 0.1), this.foamMat);
      const water = new THREE.Mesh(this.patch(game.slide, has, 0.03, 5), this.waterMat);
      for (const m of [foam, water]) { m.receiveShadow = true; m.userData.own = true; level.add(m); }
    }
    const kinds = { 'rock-a': [], 'rock-b': [], 'rock-c': [] };
    for (const k of game.rocks) {
      const x = k % COLS;
      const y = Math.floor(k / COLS);
      const kind = ['rock-a', 'rock-b', 'rock-a', 'rock-c', 'rock-b'][(x * 7 + y * 3) % 5];
      kinds[kind].push([wx(x), 0, wz(y), kind === 'rock-c' ? 0.4 * (x % 3) - 0.4 : x * 2.3 + y]);
    }
    for (const [slot, list] of Object.entries(kinds)) if (list.length) level.add(this.many(slot, { size: slot === 'rock-c' ? 1.12 : 1.08 }, list));
  }

  addRock(x, y) { this.level.add(this.many('rock-a', { size: 1.08 }, [[wx(x), 0, wz(y), x]])); }

  makePortal(p, color) {
    const g = new THREE.Group();
    const donut = this.place('portal', { size: 1.5 });
    donut.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(color).lerp(WHITE, 0.25); } });
    g.add(donut, this.glow(color, 2.6, 0.9));
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: '#2b1236' }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 0.06;
    hole.userData.own = true;
    g.add(hole);
    this.spin.push(donut);
    return g;
  }

  makeEnemy(e) {
    const g = new THREE.Group();
    const m = this.place(e.hunter ? 'hunter' : 'enemy', { size: e.hunter ? 1.15 : 1.15 });
    g.add(m, this.glow('#c22a1a', 1.5, 0.6));
    g.userData.model = m;
    return g;
  }

  moveEnemy(e, o, time) {
    const m = o.userData.model;
    if (e.hunter) { m.position.y = 0.35 + Math.sin(time * 6) * 0.12; m.rotation.z = Math.sin(time * 22) * 0.07; } else { m.rotation.z = Math.sin(time * 14) * 0.08; m.rotation.y = Math.sin(time * 7) * 0.1; }
  }

  moveGate(open, time) {
    if (!this.leaf) return;
    // The leaf drops into the grass, so nothing is left in the way.
    this.leaf.position.y = -open * 0.33;
    this.gateGlow.material.opacity = open * (0.75 + 0.2 * Math.sin(time * 5));
  }

  live(dt, time) {
    for (const s of this.swaying) { s.g.rotation.z = Math.sin(time * 1.7 + s.p) * s.amount; s.g.rotation.x = Math.cos(time * 1.3 + s.p) * s.amount * 0.6; }
    for (const d of this.spin) { d.rotation.y = time * 0.9; d.position.y = 0.04 + Math.sin(time * 2) * 0.03; }
    for (const b of this.butterflies) {
      b.m.update(dt * 1.4);
      const t = time * 0.35 + b.p;
      const x = Math.sin(t) * (X + 1.5);
      const z = Math.sin(t * 1.7 + b.p) * (Z + 1.5);
      b.g.rotation.y = Math.atan2(x - b.g.position.x, z - b.g.position.z);
      b.g.position.set(x, 1.7 + Math.sin(time * 2.4 + b.p) * 0.4, z);
    }
    for (const c of this.clouds) { c.position.x += dt * 0.7; if (c.position.x > 24) c.position.x = -24; }
    this.waterMap.offset.set(time * 0.05, Math.sin(time * 0.6) * 0.05);
  }
}

const WHITE = new THREE.Color('#ffffff');
const TURN = new THREE.Quaternion();
const AXIS = new THREE.Vector3(1, 0, 0);

// Gives the skinned meshes of a cloned model their own bones.
export function rebind(from, to) {
  const pairs = new Map();
  const walk = (a, b) => { pairs.set(a, b); a.children.forEach((c, i) => walk(c, b.children[i])); };
  walk(from, to);
  from.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const c = pairs.get(o);
    c.skeleton = new THREE.Skeleton(o.skeleton.bones.map((b) => pairs.get(b)), o.skeleton.boneInverses);
    c.bindMatrix.copy(o.bindMatrix);
    c.bind(c.skeleton, c.bindMatrix);
  });
}
