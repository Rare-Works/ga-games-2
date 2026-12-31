// What the two 3D looks share: camera, snake body, food, enemies, portals, gate, particles.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { COLS, ROWS } from '../levels.js';
import { bodyLine, thickness, mouth, recoil, gaze } from '../body.js';
import { artPaths, powerIcons, badge, makeCanvas, POWER_COLORS, PORTAL_COLORS } from '../art.js';

const loader = new GLTFLoader();
const textures = new THREE.TextureLoader();
const MAX_RINGS = 1500;
export const wx = (x) => x - COLS / 2 + 0.5;
export const wz = (y) => y - ROWS / 2 + 0.5;

let shared;
function sharedRenderer(stage) {
  if (!shared) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.hidden = true;
    stage.append(renderer.domElement);
    shared = renderer;
  }
  return shared;
}

export class Scene3D {
  constructor(stage, opts) {
    this.opts = { sides: 12, spacing: 0.125, radius: 0.33, flat: false, ...opts };
    this.renderer = sharedRenderer(stage);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 120);
    this.level = new THREE.Group();
    this.scene.add(this.level);
    this.mixers = [];
    this.foods = new Map();
    this.enemies = new Map();
    this.bits = [];
    this.shake = 0;
    this.gateAt = 0;
  }

  async load() {
    this.at = await artPaths(this.id);
    this.models = {};
    await Promise.all(this.opts.models.map(async (slot) => {
      const gltf = await loader.loadAsync(this.at(slot));
      gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.models[slot] = gltf;
    }));
    const icons = await powerIcons();
    this.badges = Object.fromEntries(Object.entries(icons).map(([p, i]) => {
      const map = new THREE.CanvasTexture(badge(i.image, POWER_COLORS[p], 96));
      map.colorSpace = THREE.SRGBColorSpace;
      return [p, new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false })];
    }));
    this.dust = await this.texture('dust', '', false);
    this.buildSnake();
    await this.dress();
    this.takePictures();
  }

  async texture(slot, end = '', color = true, repeat = false) {
    const t = await textures.loadAsync(this.at(slot, end));
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }

  // A model standing on the floor, in the middle, as big as asked: { size: widest side } or { height }.
  place(slot, { size, height, lie = false } = {}) {
    const inner = this.models[slot].scene.clone(true);
    if (lie) inner.rotation.x = -Math.PI / 2;
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const d = box.getSize(new THREE.Vector3());
    const k = height ? height / d.y : size / Math.max(d.x, d.z);
    const c = box.getCenter(new THREE.Vector3());
    const shift = new THREE.Group();
    shift.add(inner);
    shift.scale.setScalar(k);
    shift.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    const g = new THREE.Group();
    g.add(shift);
    return g;
  }

  // Many copies of one model in a few draw calls. spots: [x, y, z, turn, scale]
  many(slot, size, spots) {
    const proto = this.place(slot, size);
    proto.updateMatrixWorld(true);
    const out = new THREE.Group();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    proto.traverse((o) => {
      if (!o.isMesh) return;
      const mesh = new THREE.InstancedMesh(o.geometry, o.material, spots.length);
      spots.forEach(([x, y, z, turn = 0, s = 1], i) => {
        m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(s, s, s)).multiply(o.matrixWorld);
        mesh.setMatrixAt(i, m);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      out.add(mesh);
    });
    return out;
  }

  // One flat piece over a set of cells. grow makes it stick out a little on open sides.
  patch(cells, has, y, scale, grow = 0) {
    const pos = [];
    const uv = [];
    const idx = [];
    for (const k of cells) {
      const cx = k % COLS;
      const cy = Math.floor(k / COLS);
      const x0 = wx(cx) - 0.5 - (has(cx - 1, cy) ? 0 : grow);
      const x1 = wx(cx) + 0.5 + (has(cx + 1, cy) ? 0 : grow);
      const z0 = wz(cy) - 0.5 - (has(cx, cy - 1) ? 0 : grow);
      const z1 = wz(cy) + 0.5 + (has(cx, cy + 1) ? 0 : grow);
      const n = pos.length / 3;
      for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { pos.push(x, y, z); uv.push(x / scale, -z / scale); }
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  buildSnake() {
    const { sides } = this.opts;
    const n = MAX_RINGS * (sides + 1);
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setAttribute('uv', this.uv);
    g.setAttribute('color', this.col);
    const idx = new Uint32Array((MAX_RINGS - 1) * sides * 6);
    let k = 0;
    for (let i = 0; i < MAX_RINGS - 1; i++) for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      idx.set([a, a + 1, b, a + 1, b + 1, b], k);
      k += 6;
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.tube = new THREE.Mesh(g, null);
    this.tube.frustumCulled = false;
    this.tube.castShadow = this.tube.receiveShadow = true;
    this.head = new THREE.Group();
    this.scene.add(this.tube, this.head);
  }

  drawBody(line, length) {
    const { sides, radius } = this.opts;
    const { game, pos, nor, uv, col } = this;
    const dead = game.state === 'dying' || game.state === 'dead';
    const count = Math.min(line.length, MAX_RINGS);
    const tone = [1, 1, 1];
    let v = 0;
    for (let i = 0; i < count; i++) {
      const p = line[i];
      let r = radius * thickness(game, p.s, length) * Math.min(1, p.edge * 2.5);
      if (dead) r *= 1 + 0.35 * Math.exp(-((p.s - game.stateTime * 16) ** 2));
      if ((i > 0 && line[i - 1].chunk !== p.chunk) || (i < count - 1 && line[i + 1].chunk !== p.chunk)) r = 0;
      if (this.opts.hideOutside && Math.abs(p.x - COLS / 2 + 0.5) > COLS / 2 + 0.6) r = 0; // inside the wall
      const nx = -Math.sin(p.a);
      const nz = Math.cos(p.a);
      const cx = p.x - COLS / 2 + 0.5;
      const cz = p.y - ROWS / 2 + 0.5;
      const cy = r * 0.88 + 0.02;
      for (let j = 0; j <= sides; j++) {
        const f = (j / sides) * Math.PI * 2 - Math.PI / 2;
        const c = Math.cos(f);
        const s = Math.sin(f);
        pos.setXYZ(v, cx + nx * c * r, cy + s * r * 0.88, cz + nz * c * r);
        nor.setXYZ(v, nx * c, s, nz * c);
        uv.setXY(v, j / sides, p.s);
        this.paint(p.s, s, tone, length);
        col.setXYZ(v, tone[0], tone[1], tone[2]);
        v++;
      }
    }
    for (const a of [pos, nor, uv, col]) { a.clearUpdateRanges(); a.addUpdateRange(0, v * a.itemSize); a.needsUpdate = true; }
    this.tube.geometry.setDrawRange(0, Math.max(0, count - 1) * sides * 6);
  }

  paint(s, up, tone) { tone[0] = tone[1] = tone[2] = 1; }

  start(game) {
    this.game = game;
    this.gateAt = 0;
    this.shake = 0;
    for (const m of [this.foods, this.enemies]) { for (const o of m.values()) this.scene.remove(o); m.clear(); }
    for (const b of this.bits) this.scene.remove(b.sprite);
    this.bits = [];
    this.mixers = [];
    this.level.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.geometry.dispose(); });
    this.level.clear();
    this.spin = [];
    for (const p of game.portals.values()) {
      const g = this.makePortal(p, PORTAL_COLORS[p.name]);
      g.position.set(wx(p.x), 0, wz(p.y));
      this.level.add(g);
    }
    this.buildLevel(game);
  }

  glow(color, size, opacity = 0.8) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
      map: this.glowMap, color, transparent: true, opacity, depthWrite: false, blending: this.opts.glowAdds ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.05;
    m.userData.own = true;
    return m;
  }

  addMixer(root, slot, clip, speed = 1) {
    const clips = this.models[slot].animations;
    const found = clips.find((c) => c.name.includes(clip)) || clips[0];
    if (!found) return;
    const m = new THREE.AnimationMixer(root);
    m.timeScale = speed;
    m.clipAction(found).play();
    this.mixers.push(m);
  }

  makeFood(type) {
    const slot = type === 'food' ? 'food' : `food-${type}`;
    const g = new THREE.Group();
    const model = this.place(slot, this.opts.food[type]);
    g.add(model);
    g.userData.model = model;
    g.add(this.glow(POWER_COLORS[type] || '#ffffff', type === 'food' ? 1.2 : 1.7, type === 'food' ? 0.35 : 0.9));
    if (this.badges[type]) {
      const s = new THREE.Sprite(this.badges[type]);
      s.scale.setScalar(0.5);
      s.position.set(0.42, 1.0, -0.1);
      s.renderOrder = 5;
      g.add(s);
    }
    return g;
  }

  // Keeps one 3D object for each thing in a list of the game.
  sync(map, list, make) {
    for (const [k, o] of map) if (!list.includes(k)) { this.scene.remove(o); map.delete(k); }
    for (const k of list) if (!map.has(k)) { const o = make(k); map.set(k, o); this.scene.add(o); }
  }

  burst(x, y, n, colors, { speed = 3, size = 0.35, up = 3, life = 0.7 } = {}) {
    for (let i = 0; i < n; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        [this.opts.dustIsMask ? 'alphaMap' : 'map']: this.dust, color: colors[i % colors.length], transparent: true, depthWrite: false,
        blending: this.opts.glowAdds ? THREE.AdditiveBlending : THREE.NormalBlending,
      }));
      const a = Math.random() * 7;
      const v = speed * (0.4 + Math.random() * 0.6);
      sprite.position.set(wx(x), 0.4, wz(y));
      sprite.scale.setScalar(size * (this.opts.dustSize || 1) * (0.6 + Math.random() * 0.8));
      this.scene.add(sprite);
      this.bits.push({ sprite, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * Math.random(), age: 0, life: life * (0.6 + Math.random() * 0.8) });
    }
  }

  event(type, data) {
    const [x, y] = [data.x, data.y];
    if (type === 'eat') this.burst(x, y, 14, [POWER_COLORS[data.type] || this.opts.crumbs, '#ffffff'], { size: 0.32 });
    if (type === 'portal') for (const c of [data.from, data.to]) this.burst(c.x, c.y, 8, ['#bfe6ff'], { speed: 2 });
    if (type === 'gate') { this.shake = 0.35; this.burst(this.game.def.gate + 0.5, -0.6, 18, ['#ffe08a', '#ffffff']); }
    if (type === 'crash') { this.shake = 1; const p = this.game.cells[0]; this.burst(p.x, p.y, 20, this.opts.crash, { speed: 4, size: 0.5, life: 1 }); }
    if (type === 'rock') { this.addRock(x, y); this.burst(x, y, 10, ['#ffffff']); }
  }

  frame(dt, time) {
    const { game } = this;
    const dead = game.state === 'dying' || game.state === 'dead';
    const { line, length } = bodyLine(game, this.opts.spacing, 0.08);
    this.drawBody(line, length);
    const p = line[0];
    const push = recoil(game);
    this.head.position.set(wx(p.x) + Math.cos(p.a) * push, 0, wz(p.y) + Math.sin(p.a) * push);
    const look = dead ? Math.sin(game.stateTime * 14) * 0.35 * Math.max(0, 1 - game.stateTime) : gaze(game, p);
    const a = p.a + look;
    this.head.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    this.head.scale.setScalar(Math.min(1, Math.max(0.05, p.edge * 2.5)));
    this.moveHead(mouth(game), time, dead);
    this.mood(game, time, dead);

    this.sync(this.foods, game.foods, (f) => { const o = this.makeFood(f.type); o.position.set(wx(f.x), 0, wz(f.y)); return o; });
    for (const [f, o] of this.foods) {
      const m = o.userData.model;
      o.scale.setScalar(game.state === 'ready' ? 1 : Math.min(1, f.age * 4 + 0.05));
      m.position.y = 0.1 + Math.abs(Math.sin(time * 2.6 + f.x)) * 0.18;
      m.rotation.y = time * 1.3 + f.x;
      o.visible = f.type === 'food' || f.age < 10 || Math.floor(time * 8) % 2 === 0;
    }
    this.sync(this.enemies, game.enemies, (e) => this.makeEnemy(e));
    for (const [e, o] of this.enemies) {
      const t = Math.min(1, e.t);
      o.position.set(wx(e.px + (e.x - e.px) * t), o.userData.lift || 0, wz(e.py + (e.y - e.py) * t));
      const to = Math.atan2(e.dx, e.dy);
      o.rotation.y += Math.atan2(Math.sin(to - o.rotation.y), Math.cos(to - o.rotation.y)) * Math.min(1, dt * 12);
      this.moveEnemy?.(e, o, time);
    }
    if (game.gateOpen && this.gateAt < 1) this.gateAt = Math.min(1, this.gateAt + dt / 1.2);
    this.moveGate?.(this.gateAt, time);
    for (const m of this.mixers) m.update(dead ? 0 : dt);
    for (const b of this.bits) {
      b.age += dt;
      b.vy -= 7 * dt;
      b.sprite.position.x += b.vx * dt;
      b.sprite.position.z += b.vz * dt;
      b.sprite.position.y = Math.max(0.1, b.sprite.position.y + b.vy * dt);
      b.sprite.material.opacity = Math.max(0, 1 - b.age / b.life);
      if (b.age >= b.life) { this.scene.remove(b.sprite); b.sprite.material.dispose(); }
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
    this.live(dt, time);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const s = this.shake * 0.35;
    this.camera.position.copy(this.eye).add({ x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s, z: (Math.random() - 0.5) * s });
    this.renderer.render(this.scene, this.camera);
  }

  resize(box) {
    this.view = { w: window.innerWidth, h: window.innerHeight };
    this.renderer.setSize(this.view.w, this.view.h);
    const cam = this.camera;
    cam.aspect = this.view.w / this.view.h;
    const X = COLS / 2 + this.opts.rim;
    const Z = ROWS / 2;
    const corners = [[-X, 0, Z + 0.7], [X, 0, Z + 0.7], [-X, this.opts.back, -Z - 0.6], [X, this.opts.back, -Z - 0.6]].map((c) => new THREE.Vector3(...c));
    const dir = new THREE.Vector3(0, Math.sin(this.opts.tilt), Math.cos(this.opts.tilt));
    // Step back until the whole board fits between the bars of the screen.
    for (let d = 12; d < 90; d += 0.5) {
      cam.clearViewOffset();
      cam.position.copy(dir).multiplyScalar(d);
      cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      const px = corners.map((c) => c.clone().project(cam)).map((v) => [(v.x * 0.5 + 0.5) * this.view.w, (0.5 - v.y * 0.5) * this.view.h]);
      const [l, r] = [Math.min(...px.map((q) => q[0])), Math.max(...px.map((q) => q[0]))];
      const [t, b] = [Math.min(...px.map((q) => q[1])), Math.max(...px.map((q) => q[1]))];
      if (r - l > box.w || b - t > box.h) continue;
      cam.setViewOffset(this.view.w, this.view.h, (l + r) / 2 - (box.x + box.w / 2), (t + b) / 2 - (box.y + box.h / 2), this.view.w, this.view.h);
      break;
    }
    this.eye = cam.position.clone();
  }

  show(on) {
    if (on) {
      this.renderer.toneMapping = this.opts.toneMapping;
      this.renderer.toneMappingExposure = this.opts.exposure;
    }
    this.renderer.domElement.hidden = !on;
  }

  toScreen(x, y) {
    const v = new THREE.Vector3(wx(x), 0.6, wz(y)).project(this.camera);
    return [(v.x * 0.5 + 0.5) * this.view.w, (0.5 - v.y * 0.5) * this.view.h];
  }

  // Small pictures of the food for the menus, taken with the game's own models.
  takePictures() {
    const size = 128;
    const target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    cam.position.set(0, 1.5, 2.6);
    const scene = new THREE.Scene();
    scene.environment = this.scene.environment;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-1, 3, 2);
    scene.add(sun);
    this.pictures = {};
    const old = this.renderer.toneMapping;
    this.renderer.toneMapping = THREE.NoToneMapping;
    for (const type of ['food', ...Object.keys(POWER_COLORS)]) {
      const m = this.place(type === 'food' ? 'food' : `food-${type}`, this.opts.food[type]);
      m.rotation.y = 0.7;
      const box = new THREE.Box3().setFromObject(m);
      const c = box.getCenter(new THREE.Vector3());
      cam.lookAt(c);
      cam.fov = 2 * Math.atan((box.getSize(new THREE.Vector3()).length() * 0.5) / cam.position.distanceTo(c)) * 180 / Math.PI;
      cam.updateProjectionMatrix();
      scene.add(m);
      this.renderer.setRenderTarget(target);
      this.renderer.setClearColor(0, 0);
      this.renderer.clear();
      this.renderer.render(scene, cam);
      const px = new Uint8Array(size * size * 4);
      this.renderer.readRenderTargetPixels(target, 0, 0, size, size, px);
      scene.remove(m);
      const canvas = makeCanvas(size, size);
      const g = canvas.getContext('2d');
      const img = g.createImageData(size, size);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const s = ((size - 1 - y) * size + x) * 4;
        const d = (y * size + x) * 4;
        for (let k = 0; k < 4; k++) img.data[d + k] = px[s + k];
      }
      g.putImageData(img, 0, 0);
      this.pictures[type] = canvas.toDataURL();
    }
    this.renderer.setRenderTarget(null);
    this.renderer.toneMapping = old;
    target.dispose();
  }

  picture(type) { return this.pictures[type]; }
}
