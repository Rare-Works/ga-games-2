// Juniper Station: the same town as real 3D models on an alien planet.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneBody } from 'three/addons/utils/SkeletonUtils.js';
import { N, TYPES } from './data.js';
import { canvas, Puffs } from './looks.js';

const P = 'public/assets/options/colony/', RIM = 16;
const MODELS = ['bld-hut', 'bld-house', 'bld-manor', 'bld-farm', 'bld-lumber', 'lumber-pile', 'bld-quarry', 'bld-market', 'bld-mill', 'bld-tavern', 'bld-shrine', 'bld-landmark', 'landmark-ship', 'bld-well', 'roof-solar', 'roof-radar',
  'tree-a', 'tree-b', 'tree-c', 'rock-a', 'rock-b', 'rock-c', 'decor-flowers', 'decor-lamp', 'decor-pond', 'decor-gate', 'decor-bench', 'folk-a', 'folk-b', 'folk-c', 'folk-d', 'animal-a', 'animal-b'];

// parts: [model, x, z from the middle, width in cells, height off the ground, turn]; glow: [x, z, height, size]
const LOOK = {
  hut: { parts: [['bld-hut', 0, 0, 1.5]], glow: [[0, 0.75, 0.45, 1.5]], smoke: [[0.2, -0.2, 1.4]] },
  house: { parts: [['bld-house', 0, 0, 1.75]], glow: [[0, 0.95, 0.45, 1.8]], smoke: [[0.5, -0.4, 1.2]] },
  manor: { parts: [['bld-manor', 0, 0, 1.8]], glow: [[0, 0.95, 0.5, 2.3]], smoke: [[-0.5, -0.5, 1.5]] },
  farm: { parts: [['bld-farm', -0.5, 0, 1.85]], glow: [[-0.5, 0, 0.6, 2.2]] },
  lumber: { parts: [['bld-lumber', -0.4, -0.35, 1.15], ['lumber-pile', 0.5, 0.45, 0.85]], glow: [[-0.4, 0.3, 0.3, 1]] },
  quarry: { parts: [['bld-quarry', 0, 0, 1.6]], glow: [[0, 0.8, 0.5, 1.2]] },
  market: { parts: [['bld-market', 0, 0, 1.8]], glow: [[0, 0.95, 0.4, 2]] },
  mill: { parts: [['bld-mill', 0, 0, 2.0]], glow: [[0, 1, 0.4, 2]], smoke: [[0.7, -0.5, 1.2]] },
  tavern: { parts: [['bld-tavern', 0, 0, 1.9]], glow: [[0, 0.95, 0.5, 2.4]], smoke: [[0.4, -0.4, 1.3]] },
  shrine: { parts: [['bld-shrine', 0, 0, 1.6]], glow: [[0, 0.85, 0.5, 1.8]] },
  landmark: { parts: [['bld-landmark', 0, 0, 2.8], ['landmark-ship', 0, 0, 1.7, 0.42]], glow: [[1.1, 1.1, 0.5, 2.4], [-1.1, 1.1, 0.5, 2.4]] },
  well: { parts: [['bld-well', 0, 0, 0.8]] },
  flowers: { parts: [['decor-flowers', 0, 0, 0.6]], glow: [[0, 0, 0.3, 0.7]] },
  lamp: { parts: [['decor-lamp', 0, 0, 0.55]], glow: [[0, 0, 0.75, 1.5]] },
  bench: { parts: [['decor-bench', 0, 0, 0.9]] },
  pond: { parts: [['decor-pond', 0, 0, 0.85]] },
  gate: { parts: [['decor-gate', 0, 0, 0.85]] },
};
const TREES = [['tree-a', 1.0], ['tree-b', 0.95], ['tree-c', 1.0]], ROCKS = [['rock-a', 0.95], ['rock-b', 0.95], ['rock-c', 0.85]];
const DAYC = { sky: new THREE.Color('#9fb7d8'), sun: new THREE.Color('#fff0d6'), hemi: new THREE.Color('#c9d4ff'), ground: new THREE.Color('#6b4a7a') };
const DUSK = { sky: new THREE.Color('#d98aa0'), sun: new THREE.Color('#ff9a6a') };
const DARK = { sky: new THREE.Color('#0d1030'), sun: new THREE.Color('#7a90ff'), hemi: new THREE.Color('#3b4a9a'), ground: new THREE.Color('#1c1436') };

export class Renderer {
  constructor(el) { this.el = el; this.puffs = new Puffs(); this.minZ = 26; this.maxZ = 130; this.now = 0; this.yaw = Math.PI / 5; this.turning = 0; this.shown = new Map(); this.folk = new Map(); this.uNight = { value: 0 }; }

  async load(tell) {
    const g = this.gl = new THREE.WebGLRenderer({ canvas: this.el, antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    g.shadowMap.enabled = true; g.shadowMap.type = THREE.PCFShadowMap; g.toneMapping = THREE.ACESFilmicToneMapping; g.toneMappingExposure = 1.15;
    const draco = new DRACOLoader().setDecoderPath('three/examples/jsm/libs/draco/gltf/'), gltf = new GLTFLoader().setDRACOLoader(draco), tex = new THREE.TextureLoader();
    let n = 0; const total = MODELS.length + 5, step = (v) => { tell(++n / total); return v; };
    this.kit = {}; this.tex = {};
    await Promise.all([
      ...MODELS.map(async (m) => { this.kit[m] = this.tidy(m, step(await gltf.loadAsync(`${P}models/${m}.glb`))); }),
      ...[['grass', 'textures/ground-grass'], ['road', 'textures/ground-road'], ['water', 'textures/ground-water'], ['smoke', 'effects/fx-smoke'], ['glow', 'effects/fx-glow']].map(async ([k, f]) => { const t = this.tex[k] = step(await tex.loadAsync(`${P}${f}.webp`)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }),
    ]);
    draco.dispose(); this.stage();
  }

  // Puts a model's feet on the ground, its middle on the spot, and makes it one unit wide.
  tidy(name, file) {
    const root = file.scene; root.traverse((o) => { if (o.name === 'Pistol') o.visible = false; });
    root.updateMatrixWorld(true); const box = new THREE.Box3();
    root.traverse((o) => { if (o.isMesh && o.visible) box.union(o.isSkinnedMesh ? (o.computeBoundingBox(), o.boundingBox.clone().applyMatrix4(o.matrixWorld)) : new THREE.Box3().setFromObject(o)); });
    const s = box.getSize(new THREE.Vector3()), m = box.getCenter(new THREE.Vector3()), tall = /^(folk|animal)/.test(name), k = 1 / (tall ? s.y : Math.max(s.x, s.z));
    const inner = new THREE.Group(); inner.add(root); inner.scale.setScalar(k); inner.position.set(-m.x * k, -box.min.y * k, -m.z * k);
    const out = new THREE.Group(); out.add(inner); out.userData = { clips: file.animations, height: s.y * k };
    const seen = new Map();
    root.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false; const a = o.material; if (!seen.has(a)) { a.metalness = Math.min(a.metalness, 0.2); a.roughness = Math.max(a.roughness, 0.65); seen.set(a, /^(bld-(?!landmark)|landmark)/.test(name) ? this.windows(a, name === 'bld-farm') : a); } o.material = seen.get(a); });
    return out;
  }
  // Orange window panes in the models shine at night. The dark glass of a greenhouse gets green grow lights.
  windows(mat, farm) {
    const m = mat.clone(); m.onBeforeCompile = (s) => { s.uniforms.uNight = this.uNight; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uNight;\nvoid main() {').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 q = diffuseColor.rgb; float pane = smoothstep(0.18, 0.4, q.r - q.b) * smoothstep(0.35, 0.6, q.r) * smoothstep(0.1, 0.18, q.g / max(q.r, 0.01)); float ice = smoothstep(0.1, 0.25, q.b - q.r) * smoothstep(0.45, 0.7, q.b); totalEmissiveRadiance += uNight * (pane * vec3(1.6, 0.75, 0.25) + ice * vec3(1.3, 0.85, 0.4));${farm ? ' float glass = 1.0 - smoothstep(0.03, 0.09, max(q.r, max(q.g, q.b))); totalEmissiveRadiance = glass * mix(vec3(0.03, 0.16, 0.13), vec3(0.16, 0.75, 0.38), uNight);' : ''} }`); }; m.customProgramCacheKey = () => 'windows' + farm; return m;
  }

  stage() {
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(); s.fog = new THREE.Fog(0xffffff, 30, 80);
    this.eye = new THREE.PerspectiveCamera(32, 1, 0.5, 260);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; s.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); s.add(this.hemi);
    this.lamps = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#ffb066', 0, 6, 1.6); s.add(l); return l; });
    this.town = new THREE.Group(); this.wild = new THREE.Group(); this.marks = new THREE.Group(); this.live = new THREE.Group(); s.add(this.town, this.wild, this.marks, this.live);
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.tiles = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false })); m.visible = false; this.marks.add(m); return m; });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#58f0ff', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); this.marks.add(this.ring);
    this.grid = new THREE.GridHelper(16, 16, '#58f0ff', '#58f0ff'); this.grid.material.transparent = true; this.grid.material.opacity = 0.22; this.marks.add(this.grid);
    const spr = (map, blend, n) => Array.from({ length: n }, () => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: blend, fog: blend !== THREE.AdditiveBlending })); q.visible = false; this.live.add(q); return q; });
    this.steam = spr(this.tex.smoke, THREE.NormalBlending, 170); this.glows = spr(this.tex.glow, THREE.AdditiveBlending, 130); this.motes = spr(this.tex.glow, THREE.AdditiveBlending, 60);
    this.motes.forEach((m, i) => { m.userData = { x: hash(i, 1) * 24 - 12, z: hash(i, 2) * 24 - 12, p: hash(i, 3) * 6 }; m.material.color.set(i % 2 ? '#5ff5d8' : '#c58bff'); });
    this.roadTile = new THREE.BoxGeometry(1, 0.07, 1); this.roadMat = new THREE.MeshStandardMaterial({ map: this.tex.road, roughness: 0.7, metalness: 0.15, color: '#c3cbe6' }); this.tex.road.repeat.set(0.5, 0.5);
  }

  resize(w, h, dpr) { this.w = w; this.h = h; this.gl.setPixelRatio(Math.min(dpr, 1.75)); this.gl.setSize(w, h, false); this.eye.aspect = w / h; this.eye.updateProjectionMatrix(); this.aim(); }
  aim() {
    const c = this.cam; if (!c || !this.h) return; const d = this.h / (2 * Math.tan(this.eye.fov * Math.PI / 360) * c.z), pitch = 0.86;
    this.eye.position.set(c.x + Math.sin(this.yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, c.y + Math.cos(this.yaw) * Math.cos(pitch) * d); this.eye.lookAt(c.x, 0, c.y); this.eye.updateMatrixWorld(); this.scene.fog.near = d + 14; this.scene.fog.far = d + 46;
  }
  project(x, y, u = 0) { const v = new THREE.Vector3(x, u, y).project(this.eye); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  pick(sx, sy) { const v = new THREE.Vector3(sx / this.w * 2 - 1, 1 - sy / this.h * 2, 0.5).unproject(this.eye).sub(this.eye.position); if (v.y > -0.001) v.y = -0.001; const t = -this.eye.position.y / v.y; return { x: this.eye.position.x + v.x * t, y: this.eye.position.z + v.z * t }; }

  // ---- land ----
  land(sim) {
    this.mapOf = sim; if (this.ground) { this.scene.remove(this.ground, this.pool); this.ground.geometry.dispose(); }
    const wet = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? (y < 0 ? sim.water[Math.max(0, Math.min(N - 1, x))] : y >= N ? sim.water[(N - 1) * N + Math.max(0, Math.min(N - 1, x))] : 0) : sim.water[y * N + x]);
    const S = N + RIM * 2, g = new THREE.PlaneGeometry(S, S, S * 2, S * 2).rotateX(-Math.PI / 2).translate(N / 2, 0, N / 2), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color('#a678c8'), b = new THREE.Color('#6d86c4'), bank = new THREE.Color('#48e0cf');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let all = 1, some = 0; for (const [u, v] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) { const w = wet(Math.floor(x + u), Math.floor(z + v)); all &= w ? 1 : 0; some |= w ? 1 : 0; }
      const off = Math.max(0, -x, x - N, -z, z - N), hill = off > 1 ? (off - 1) * 0.13 * (0.5 + smooth(x * 0.25, z * 0.25) * 1.9) : 0;
      p.setY(i, all ? -0.55 : hill); uv.setXY(i, x / 5, z / 5);
      c.copy(a).lerp(b, smooth(x * 0.13 + 40, z * 0.13)).multiplyScalar(1.15 + smooth(x * 0.5, z * 0.5 + 9) * 0.5); if (some) c.lerp(bank, all ? 0.3 : 0.55); col.set([c.r * 1.9, c.g * 1.9, c.b * 1.9], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    this.ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: this.tex.grass, vertexColors: true, roughness: 0.95 })); this.ground.receiveShadow = true;
    if (!this.poolMat) this.poolMat = new THREE.ShaderMaterial({ transparent: true, uniforms: { map: { value: this.tex.water }, t: { value: 0 }, lit: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform sampler2D map; uniform float t, lit; varying vec2 u; void main(){ float a = texture2D(map, u*.21+vec2(t*.012,t*.02)).r, b = texture2D(map, u*.16-vec2(t*.017,t*.006)).r; float k = min(a,b); vec3 c = mix(vec3(.02,.20,.30), vec3(.10,.85,.80), smoothstep(.05,.7,k)*.75 + .12); gl_FragColor = vec4(c*lit, .86); #include <colorspace_fragment>\n }'.replace('#include', '\n#include') });
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2).translate(N / 2, -0.14, N / 2), this.poolMat); this.scene.add(this.ground, this.pool);
    this.edgeWild = []; for (let i = 0; i < 260; i++) { const x = hash(i, 5) * (N + 22) - 11, z = hash(i, 6) * (N + 22) - 11; if (x > -0.7 && z > -0.7 && x < N + 0.7 && z < N + 0.7) continue; if (wet(Math.floor(x), Math.floor(z))) continue; const off = Math.max(0, -x, x - N, -z, z - N); this.edgeWild.push([x, z, off > 1 ? (off - 1) * 0.13 * (0.5 + smooth(x * 0.25, z * 0.25) * 1.9) - 0.05 : 0, 1 + Math.floor(hash(i, 7) * 6)]); }
  }
  // Trees, rocks and roads are many copies of a few models, drawn in one go each.
  scatter(sim) {
    this.drawn = sim.version; for (const o of [...this.wild.children]) { o.dispose?.(); this.wild.remove(o); }
    const spots = {}, add = (k, m) => (spots[k] ||= []).push(m), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const plant = (v, x, z, y, r) => { const [k, w] = v < 4 ? TREES[v - 1] : ROCKS[v - 4], s = w * (0.8 + r * 0.45); add(k, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, r * 40), new THREE.Vector3(s, s, s))); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = sim.nature[y * N + x]; if (v) plant(v, x + 0.4 + hash(x, y) * 0.2, y + 0.4 + hash(y, x) * 0.2, 0, hash(x + 9, y)); }
    for (const [x, z, y, v] of this.edgeWild) plant(v, x, z, y, hash(x * 10 | 0, z * 10 | 0));
    for (const b of sim.buildings.values()) if (b.type === 'tree') plant(1 + (b.seed + b.rot) % 3, b.x + 0.5, b.y + 0.5, 0, 0.5);
    for (const k in spots) { this.kit[k].updateMatrixWorld(true); this.kit[k].traverse((o) => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, spots[k].length), t = new THREE.Matrix4(); spots[k].forEach((s, i) => m.setMatrixAt(i, t.multiplyMatrices(s, o.matrixWorld))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.wild.add(m); }); }
    const roads = []; for (let i = 0; i < N * N; i++) if (sim.road[i]) roads.push(i);
    if (roads.length) { const m = new THREE.InstancedMesh(this.roadTile, this.roadMat, roads.length), t = new THREE.Matrix4(); roads.forEach((i, k) => m.setMatrixAt(k, t.makeRotationY((i * 7 % 4) * Math.PI / 2).setPosition(i % N + 0.5, 0.02, Math.floor(i / N) + 0.5))); m.receiveShadow = true; m.frustumCulled = false; this.wild.add(m); }
  }

  make(type) {
    const g = new THREE.Group(), l = LOOK[type]; g.userData.parts = [];
    if (type === 'tree') { const m = this.kit['tree-c'].clone(); g.add(m); return g; }
    for (const [k, x, z, w, y = 0, r = 0] of l.parts) { const m = this.kit[k].clone(); m.position.set(x, y, z); m.scale.setScalar(w); m.rotation.y = r; g.add(m); g.userData.parts.push(m); }
    const on = (k, x, z, w, y) => { const m = this.kit[k].clone(); m.position.set(x, y, z); m.scale.setScalar(w); g.add(m); return m; };
    if (type === 'farm') g.userData.crop = [-0.7, 0, 0.7].map((z) => on('decor-flowers', 1.05, z, 0.5, 0));
    if (type === 'house') on('roof-solar', 0, 0, 0.9, this.kit['bld-house'].userData.height * 1.75 - 0.03);
    if (type === 'shrine') on('roof-radar', 0, 0, 0.7, this.kit['bld-shrine'].userData.height * 1.6 - 0.1);
    g.traverse((o) => { if (o.name === 'windturbine_low_fan') g.userData.fan = o; if (o.name === 'drill_module') { g.userData.drill = o; g.userData.dy = o.position.y; } });
    return g;
  }
  setPose(g, x, y, w, h, rot) { g.position.set(x + w / 2, 0, y + h / 2); g.rotation.y = rot * Math.PI / 2; }

  sync(sim, view) {
    for (const [id, g] of this.shown) if (!sim.buildings.has(id) || g.userData.type !== sim.buildings.get(id).type || this.simOf !== sim) { this.town.remove(g); this.shown.delete(id); }
    this.simOf = sim;
    for (const b of sim.buildings.values()) {
      if (b.type === 'tree') continue; let g = this.shown.get(b.id); if (!g) { g = this.make(b.type); g.userData.type = b.type; this.town.add(g); this.shown.set(b.id, g); }
      const t = g.userData; this.setPose(g, b.x, b.y, b.w, b.h, b.rot); g.visible = view.hide !== b.id;
      const e = b.built < 1 ? 0.06 + 0.94 * b.built * b.built * (3 - 2 * b.built) : 1; g.scale.set(1, e, 1);
      if (t.fan) t.fan.rotation.z = this.now * 2.2; if (t.drill) t.drill.position.y = t.dy + (b.staff ? Math.sin(this.now * 5 + b.id) * 0.1 : 0);
      if (t.crop) t.crop.forEach((m, i) => m.scale.setScalar(0.5 * (0.35 + 0.65 * Math.min(1, b.clock * 1.15)) * (0.9 + 0.1 * i)));
      if (b.type === 'landmark' && b.built >= 1) t.parts[1].position.y = 0.42 + (sim.won ? 0.9 + Math.sin(this.now * 0.8) * 0.25 : 0);
    }
  }

  crowd(sim, dt) {
    const keep = new Set();
    const one = (key, k, w, size, y, walk) => {
      let f = this.folk.get(key); if (!f) { const kit = this.kit[k], body = cloneBody(kit), mix = new THREE.AnimationMixer(body), clip = (n) => { const c = kit.userData.clips.find((q) => q.name === n); return c && mix.clipAction(c); }; f = { body, mix, go: clip('Walk') || clip('Fast_Flying'), stay: clip('Idle') || clip('Flying_Idle') }; f.go?.play(); f.stay?.play(); mix.setTime(Math.random() * 2); this.live.add(body); this.folk.set(key, f); }
      keep.add(key); f.body.visible = !w.hidden; if (w.hidden) return; const s = size * (0.3 + 0.7 * (w.fade ?? 1));
      f.body.scale.setScalar(s); f.body.position.set(w.x, y, w.y); const a = Math.atan2(w.dx, w.dy); let d = a - f.body.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); f.body.rotation.y += d * Math.min(1, dt * 10); f.go?.setEffectiveWeight(walk ? 1 : 0); f.stay?.setEffectiveWeight(walk ? 0 : 1); f.mix.update(dt * (walk ? 1.35 : 1));
    };
    for (const w of sim.walkers) one('w' + w.id, ['folk-a', 'folk-b', 'folk-c', 'folk-d'][w.id % 4], w, 0.76, 0.05, true);
    for (const a of sim.animals) one('a' + a.id, a.kind % 2 ? 'animal-a' : 'animal-b', a, a.kind % 2 ? 0.55 : 0.42, 0.16, a.moving);
    for (const [k, f] of this.folk) if (!keep.has(k)) { this.live.remove(f.body); f.body.traverse((o) => o.isSkinnedMesh && o.skeleton.dispose()); this.folk.delete(k); }
  }

  light(sim) {
    const n = sim.night, h = sim.hour, dusk = Math.max(0, 1 - Math.abs(h - 18.7) / 2.2, 1 - Math.abs(h - 6) / 1.8), c = this.cam; this.uNight.value = n;
    this.scene.background.copy(DAYC.sky).lerp(DUSK.sky, dusk * 0.7).lerp(DARK.sky, n); this.scene.fog.color.copy(this.scene.background);
    const a = ((h - 6) / 12) * Math.PI, day = h > 6 && h < 18; this.sun.color.copy(DAYC.sun).lerp(DUSK.sun, dusk * 0.8).lerp(DARK.sun, n); this.sun.intensity = 3.1 * (1 - n) + 0.75 * n;
    const reach = Math.min(34, this.w / c.z * 0.75 + 5); this.sun.target.position.set(c.x, 0, c.y); this.sun.position.set(c.x + (day ? Math.cos(a) * 18 : -9), 22 + (day ? Math.sin(a) * 6 : 0), c.y + 9);
    const s = this.sun.shadow.camera; if (Math.abs(s.right - reach) > 1) { s.left = s.bottom = -reach; s.right = s.top = reach; s.near = 1; s.far = 80; s.updateProjectionMatrix(); }
    this.hemi.color.copy(DAYC.hemi).lerp(DARK.hemi, n); this.hemi.groundColor.copy(DAYC.ground).lerp(DARK.ground, n); this.hemi.intensity = 1.5; this.poolMat.uniforms.t.value = this.now; this.poolMat.uniforms.lit.value = 0.95 - 0.72 * n;
    let gi = 0; const near = []; const spot = new THREE.Vector3(), upv = new THREE.Vector3(0, 1, 0);
    if (n > 0.03) for (const b of sim.buildings.values()) {
      const l = LOOK[b.type]?.glow, t = TYPES[b.type]; if (!l || b.built < 1 || (t.homes && !b.folk) || (t.jobs && !b.staff)) continue;
      for (const [x, z, y, size] of l) { spot.set(x, y, z).applyAxisAngle(upv, b.rot * Math.PI / 2).add({ x: b.x + b.w / 2, y: 0, z: b.y + b.h / 2 }); const q = this.glows[gi++]; if (!q) break; q.visible = true; q.position.copy(spot); q.scale.setScalar(size); q.material.opacity = n * (b.type === 'flowers' ? 0.4 : 0.5); q.material.color.set(b.type === 'flowers' ? '#66ffe0' : b.type === 'farm' ? '#a6ff9a' : '#ffa552'); near.push([Math.hypot(spot.x - c.x, spot.z - c.y) - (b.type === 'lamp' ? 5 : 0), spot.clone()]); }
    }
    for (; gi < this.glows.length; gi++) this.glows[gi].visible = false;
    near.sort((p, q) => p[0] - q[0]); this.lamps.forEach((l, i) => { l.intensity = near[i] ? 7 * n : 0; if (near[i]) l.position.copy(near[i][1]).setY(0.9); });
    this.motes.forEach((m, i) => { const u = m.userData, t = this.now * 0.3 + u.p; m.visible = n > 0.1; m.position.set(c.x + u.x + Math.sin(t) * 1.4, 0.8 + Math.sin(t * 1.7) * 0.6, c.y + u.z + Math.cos(t * 0.8) * 1.4); m.scale.setScalar(0.16); m.material.opacity = n * (0.4 + 0.4 * Math.sin(t * 5)); });
  }

  emit(sim, dt) {
    for (const b of sim.buildings.values()) { const l = LOOK[b.type]; if (!l || b.built < 1 || !(b.folk || b.staff)) continue; const a = b.rot * Math.PI / 2; for (const [x, z, u] of l.smoke || []) if (Math.random() < dt * 1.5) this.puffs.add({ kind: 'smoke', x: b.x + b.w / 2 + x * Math.cos(a) + z * Math.sin(a), y: b.y + b.h / 2 - x * Math.sin(a) + z * Math.cos(a), u, vx: 0.12, vy: 0.05, vu: 0.45, size: 0.22, grow: 0.28, life: 2.8, alpha: 0.5 }); if (b.type === 'quarry' && Math.random() < dt) this.puffs.add({ kind: 'dust', x: b.x + 1, y: b.y + 1, u: 0.2, vu: 0.2, size: 0.3, grow: 0.6, life: 1.3, alpha: 0.5 }); }
    this.puffs.step(dt); const col = { smoke: '#dfe8ff', dust: '#c79be0' };
    this.steam.forEach((q, i) => { const p = this.puffs.list[i]; q.visible = !!p; if (!p) return; q.position.set(p.x, p.u, p.y); q.scale.setScalar(p.size + p.grow * p.t); q.material.rotation = p.rot; q.material.color.set(col[p.kind]).multiplyScalar(1 - 0.55 * sim.night); q.material.opacity = p.alpha * Math.min(1, p.t * 4) * (1 - p.t / p.life); });
  }

  overlay(view) {
    const g = view.ghost, key = g ? g.type : ''; if (this.ghostKey !== key) { this.ghostKey = key; if (this.ghost) this.scene.remove(this.ghost); this.ghost = null; if (g && g.type !== 'road') { this.ghost = this.make(g.type); this.ghost.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.65; o.castShadow = false; } }); this.scene.add(this.ghost); } }
    if (this.ghost) this.setPose(this.ghost, g.x, g.y, g.w, g.h, g.rot);
    this.grid.visible = !!g; if (g) this.grid.position.set(g.x, 0.06, g.y); const r = g && TYPES[g.type].reach; this.ring.visible = !!r && r < 30; if (this.ring.visible) { this.ring.position.set(g.x + g.w / 2, 0.09, g.y + g.h / 2); this.ring.scale.setScalar(r + 1); }
    this.tiles.forEach((m, i) => { const q = view.marks[i]; m.visible = !!q; if (q) { m.position.set(q.x + q.w / 2, 0.075, q.y + q.h / 2); m.scale.set(q.w - 0.06, 1, q.h - 0.06); m.material.color.set(q.ok ? '#3dffc0' : '#ff3d6a'); } });
  }

  draw(sim, view, dt) {
    this.now += dt; if (this.turning) this.yaw += this.turning * dt * 1.6; if (this.mapOf !== sim) this.land(sim), (this.drawn = -1); if (this.drawn !== sim.version) this.scatter(sim);
    this.aim(); this.sync(sim, view); this.crowd(sim, dt); this.light(sim); this.emit(sim, dt); this.overlay(view); this.gl.render(this.scene, this.eye);
  }

  // Little pictures of the models for the buttons.
  icon(type) {
    const S = 128, out = canvas(S, S); this.gl.setPixelRatio(1); this.gl.setSize(S, S, false); const s = new THREE.Scene(), g = type === 'road' ? new THREE.Mesh(this.roadTile, this.roadMat) : this.make(type); s.add(g, new THREE.HemisphereLight('#dfe6ff', '#7a5a90', 1.8)); const sun = new THREE.DirectionalLight('#fff', 3); sun.position.set(2, 4, 3); s.add(sun);
    g.rotation.y = type === 'road' ? 0 : -0.5; g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), m = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 * 0.86, e = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, 50); e.position.set(m.x, m.y + 5, m.z + 7); e.lookAt(m);
    this.gl.setClearColor(0x000000, 0); this.gl.clear(); this.gl.render(s, e); out.getContext('2d').drawImage(this.el, 0, 0); return out;
  }
  async resIcons() { const o = {}; for (const k of ['wood', 'stone', 'gold', 'food', 'happy']) o[k] = `${P}ui/icon-${k}.webp`; o.people = `${P}sprites/icon-people.webp`; return o; }
}
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263 + 13) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function smooth(x, y) { const a = Math.floor(x), b = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b); return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v; }
