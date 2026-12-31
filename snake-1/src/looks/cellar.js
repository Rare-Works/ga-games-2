// Look 3: an old stone cellar at night, with photo textures and lantern light.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COLS, ROWS } from '../levels.js';
import { Scene3D, wx, wz } from './scene3d.js';
import { rebind } from './picnic.js';

const X = COLS / 2;
const Z = ROWS / 2;
const WALL = 1.7;

export class Cellar extends Scene3D {
  id = 'cellar';

  constructor(stage) {
    super(stage, {
      models: ['food', 'food-points', 'food-slow', 'food-shrink', 'food-ghost', 'rock-a', 'rock-b', 'enemy', 'hunter', 'portal', 'gate', 'lantern', 'snake'],
      food: { food: { height: 0.62 }, points: { size: 0.9 }, slow: { height: 1.15 }, shrink: { size: 0.8 }, ghost: { height: 0.85 } },
      sides: 16, spacing: 0.1, radius: 0.32, tilt: 1.05, rim: 0.9, back: WALL, glowAdds: true, hideOutside: true,
      crumbs: '#ffdca0', crash: ['#b8a58c', '#8a7a68'],
      toneMapping: THREE.ACESFilmicToneMapping, exposure: 1.1,
    });
  }

  async surface(slot, repeatX, repeatY, extra = {}) {
    const maps = {};
    for (const [k, end, color] of [['map', 'color', true], ['normalMap', 'normal', false], ['roughnessMap', 'roughness', false]]) {
      maps[k] = await this.texture(slot, end, color, true);
      maps[k].repeat.set(repeatX, repeatY);
    }
    return new THREE.MeshStandardMaterial({ ...maps, ...extra });
  }

  async dress() {
    const { scene } = this;
    this.models.food.scene.traverse((o) => { if (o.isMesh) o.material.color.set('#d69a5c'); }); // a brown egg: a white one glares under the lanterns
    scene.background = new THREE.Color('#07080c');
    scene.fog = new THREE.Fog('#07080c', 26, 60);
    const pm = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.22;
    pm.dispose();
    scene.add(new THREE.HemisphereLight('#8fa8d8', '#2a2018', 0.75));
    const moon = new THREE.DirectionalLight('#a9c0ff', 1.25);
    moon.position.set(-7, 16, 5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 11, bottom: -11, far: 40 });
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.03;
    scene.add(moon);
    this.glowMap = this.dust;

    const floorMat = await this.surface('floor', 1, 1);
    const floor = new THREE.Mesh(this.patch(Array.from({ length: COLS * ROWS }, (_, i) => i), () => true, 0, 5), floorMat);
    floor.receiveShadow = true;
    scene.add(floor);
    this.wallMat = await this.surface('wall', 1, 1, { color: '#77706c' });
    this.iceMat = await this.surface('slide', 1, 1, { roughness: 0.25, metalness: 0.05, color: '#bfe2f5', envMapIntensity: 5 });
    this.iceMat.roughnessMap = null;

    // Lanterns hang over the corners and the long sides and swing a little.
    this.lamps = [[-X - 0.2, -Z - 0.2], [X + 0.2, -Z - 0.2], [-X - 0.2, Z + 0.3], [X + 0.2, Z + 0.3]].map(([x, z], i) => {
      const g = this.place('lantern', { height: 1.25 });
      g.position.set(x, z < 0 ? WALL : 0.45, z);
      const light = new THREE.PointLight('#ffa14a', 40, 15, 1.7);
      light.position.set(x * 0.9, 2.7, z * 0.86);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dust, color: '#ff9a3c', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.setScalar(2.6);
      halo.position.set(x, g.position.y + 0.55, z);
      scene.add(g, light, halo);
      return { g, light, halo, p: i * 1.9 };
    });

    // Dust in the light, and a low mist.
    const n = 160;
    this.motes = new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 3.5 : (Math.random() - 0.5) * (i % 3 ? ROWS : COLS)));
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(this.motes, 3));
    this.moteMesh = new THREE.Points(mg, new THREE.PointsMaterial({ map: this.dust, color: '#ffce91', size: 0.11, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(this.moteMesh);
    this.mist = Array.from({ length: 6 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map: this.dust, color: '#7f95b8', transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(i * 4 - 10, 0.75, ((i * 5) % 11) - 5);
      scene.add(m);
      return m;
    });
    await this.makeHead();
  }

  // The head model is modelled with its mouth wide open. A shut version is worked out by turning
  // both jaws towards each other round the hinge, and the game blends between the two.
  async makeHead() {
    const src = this.models.snake.scene;
    src.updateMatrixWorld(true);
    let mesh;
    src.traverse((o) => { if (o.isMesh) mesh = o; });
    const open = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const p = open.attributes.position;
    const shut = new Float32Array(p.array.length);
    const HZ = -0.4;
    const HY = -0.06;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) - HY;
      const z = p.getZ(i) - HZ;
      const angle = Math.atan2(y, z);
      const far = THREE.MathUtils.smoothstep(z, -0.12, 0.3);
      const upper = THREE.MathUtils.smoothstep(angle, 0.1, 0.36);
      const by = far * (upper * -0.55 + (1 - upper) * 0.42);
      shut[i * 3] = p.getX(i);
      shut[i * 3 + 1] = HY + y * Math.cos(by) + z * Math.sin(by);
      shut[i * 3 + 2] = HZ + z * Math.cos(by) - y * Math.sin(by);
    }
    const g = open.clone();
    // The long neck behind the head would stick out in a corner; the body takes its place.
    const ix = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i);
    const kept = [];
    for (let t = 0; t < ix.length; t += 3) if (Math.max(p.getZ(ix[t]), p.getZ(ix[t + 1]), p.getZ(ix[t + 2])) > -0.62) kept.push(ix[t], ix[t + 1], ix[t + 2]);
    g.setIndex(kept);
    g.setAttribute('position', new THREE.BufferAttribute(shut, 3));
    g.computeVertexNormals();
    g.morphAttributes.position = [open.attributes.position];
    g.morphAttributes.normal = [open.attributes.normal];
    this.headMat = mesh.material.clone();
    this.headMat.color.setRGB(3.4, 1.15, 0.6); // the photo of the head is dark olive, the skin is red
    this.headMat.envMapIntensity = 2;
    this.headMesh = new THREE.Mesh(g, this.headMat);
    this.headMesh.castShadow = true;
    this.headMesh.frustumCulled = false;
    const k = 0.95;
    this.headMesh.scale.setScalar(k);
    this.headMesh.position.set(0, 0.36, 0.42);
    this.head.add(this.headMesh);
    this.tube.material = await this.surface('skin', 1, 0.42, { color: '#d9a878', envMapIntensity: 1.6, normalScale: new THREE.Vector2(1.4, 1.4) });
  }

  moveHead(open) { this.headMesh.morphTargetInfluences[0] = open * 0.9; }

  mood(game, time) {
    const slow = game.power.slow > 0;
    const ghost = game.power.ghost > 0;
    for (const m of [this.headMat, this.tube.material]) {
      m.transparent = ghost;
      m.opacity = ghost ? 0.45 + 0.12 * Math.sin(time * 8) : 1;
      m.emissive.set(slow ? '#0f3c8c' : ghost ? '#4a1c96' : '#000000');
    }
  }

  // A block of wall with stones of the same size on every side.
  block(w, h, d, x, y, z) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const n = g.attributes.normal;
    const p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const [a, b] = Math.abs(n.getX(i)) > 0.5 ? [p.getZ(i) + z, p.getY(i) + y] : Math.abs(n.getY(i)) > 0.5 ? [p.getX(i) + x, p.getZ(i) + z] : [p.getX(i) + x, p.getY(i) + y];
      uv.setXY(i, a / 3, b / 3);
    }
    const m = new THREE.Mesh(g, this.wallMat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    m.userData.own = true;
    this.level.add(m);
  }

  buildLevel(game) {
    const { level } = this;
    const gate = game.def.gate;
    const back = -Z - 0.45;
    if (gate === null) this.block(COLS + 1.8, WALL, 0.9, 0, WALL / 2, back);
    else {
      const a = -X - 0.9;
      const g0 = -X + gate;
      const g1 = g0 + 2;
      const b = X + 0.9;
      this.block(g0 - a, WALL, 0.9, (a + g0) / 2, WALL / 2, back);
      this.block(b - g1, WALL, 0.9, (b + g1) / 2, WALL / 2, back);
      this.grille = this.place('gate', { size: 2 });
      this.grille.scale.y = 0.78;
      this.grille.position.set(g0 + 1, 0, back + 0.1);
      level.add(this.grille);
      this.gateGlow = this.glow('#ffc46a', 5, 0);
      this.gateGlow.position.set(g0 + 1, 0.06, -Z);
      level.add(this.gateGlow);
      this.gateLight = new THREE.PointLight('#ffd08a', 0, 9, 1.6);
      this.gateLight.position.set(g0 + 1, 1.2, back - 0.6);
      level.add(this.gateLight);
    }
    for (const s of [-1, 1]) this.block(0.9, WALL * 0.6, ROWS, s * (X + 0.45), WALL * 0.3, 0);
    this.block(COLS + 1.8, 0.45, 0.7, 0, 0.225, Z + 0.35);
    if (game.slide.size) {
      const has = (x, y) => x >= 0 && x < COLS && game.isSlide(x, y);
      const ice = new THREE.Mesh(this.patch(game.slide, has, 0.03, 4, 0.04), this.iceMat);
      ice.receiveShadow = true;
      ice.userData.own = true;
      level.add(ice);
    }
    const barrels = [];
    const crates = [];
    for (const k of game.rocks) {
      const x = k % COLS;
      const y = Math.floor(k / COLS);
      ((x * 5 + y * 3) % 4 === 0 ? crates : barrels).push([wx(x), 0, wz(y), x * 1.7 + y * 2.1]);
    }
    if (barrels.length) level.add(this.many('rock-a', { size: 0.98 }, barrels));
    if (crates.length) level.add(this.many('rock-b', { size: 1.12 }, crates.map(([x, y, z, t]) => [x, y, z, Math.round(t) % 2 ? 0.12 : -0.1])));
  }

  addRock(x, y) { this.level.add(this.many('rock-a', { size: 0.98 }, [[wx(x), 0, wz(y), x]])); }

  makePortal(p, color) {
    const g = new THREE.Group();
    const lid = this.place('portal', { size: 1.25 });
    const light = new THREE.PointLight(color, 9, 3.6, 1.6);
    light.position.y = 0.7;
    g.add(lid, light, this.glow(color, 3, 1));
    // The lid floats over the light that comes out of the drain.
    this.spin.push(lid);
    return g;
  }

  makeEnemy(e) {
    const g = new THREE.Group();
    const slot = e.hunter ? 'hunter' : 'enemy';
    const src = this.models[slot].scene;
    const m = this.place(slot, { size: 1.75 });
    const copy = m.children[0].children[0];
    rebind(src, copy);
    // The gums and teeth of the white rat come loose from its body when it moves: they stay hidden.
    copy.traverse((o) => { if (/Mouth_inner/.test(o.name)) o.visible = false; if (o.isMesh) o.frustumCulled = false; });
    if (e.hunter) m.rotation.y = Math.PI;
    this.addMixer(copy, slot, 'Walk', e.hunter ? 1.4 : 2);
    g.add(m, this.glow('#ff2a1a', 1.9, 0.5));
    return g;
  }

  moveGate(open, time) {
    if (this.game.def.gate === null) return;
    this.grille.position.y = open * 1.75;
    this.gateGlow.material.opacity = open * (0.8 + 0.15 * Math.sin(time * 4));
    this.gateLight.intensity = open * 40;
  }

  live(dt, time) {
    for (const l of this.lamps) {
      const f = 0.86 + 0.1 * Math.sin(time * 9 + l.p) + 0.07 * Math.sin(time * 23 + l.p * 3);
      l.light.intensity = 40 * f;
      l.halo.material.opacity = 0.5 * f;
      l.g.rotation.z = Math.sin(time * 1.3 + l.p) * 0.07;
    }
    for (const s of this.spin) { s.position.y = 0.12 + Math.sin(time * 2.2) * 0.05; s.rotation.y = time * 0.5; }
    for (let i = 0; i < this.motes.length; i += 3) {
      this.motes[i] += Math.sin(time * 0.4 + i) * dt * 0.15;
      this.motes[i + 1] -= dt * 0.08;
      if (this.motes[i + 1] < 0) this.motes[i + 1] = 3.5;
    }
    this.moteMesh.geometry.attributes.position.needsUpdate = true;
    for (const m of this.mist) { m.position.x += dt * 0.35; if (m.position.x > 13) m.position.x = -13; }
  }
}
