// The 3D look: Blossom Village.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as M from './map.js';
import { base } from './looks.js';
import { ambient, glow } from './light.js';
import { canvas, loadImage, paintGround, paintSoil, soilKey, trim } from './paint.js';

const MODELS = ['farmer', 'villager-1', 'villager-2', 'villager-3', 'farmhouse', 'shop', 'house-1', 'house-2', 'house-3', 'well', 'fence', 'tree-1', 'tree-2', 'tree-3', 'pond', 'lily', 'lamp', 'signpost',
  'flowers-1', 'flowers-2', 'bush', 'rocks', 'cart', 'crop-a', 'crop-b', 'crop-c', 'produce-a', 'produce-b', 'produce-c', 'seed-bag', 'tool-hoe', 'tool-can', 'cow', 'hen', 'cat'];
const PX = 72, TURN = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
const X_AXIS = new THREE.Vector3(1, 0, 0);

export class Blossom {
  constructor() { this.look = 'blossom'; this.canvas = document.createElement('canvas'); this.icons = {}; this.actors = new Map(); this.crops = new Map(); this.ray = new THREE.Raycaster(); }

  async load(progress) {
    const dir = base(this.look), gl = new GLTFLoader(); let done = 0; const total = MODELS.length + 4, tick = () => progress(++done / total);
    this.model = {};
    const pics = {};
    await Promise.all([
      ...MODELS.map(async (m) => { this.model[m] = await gl.loadAsync(`${dir}models/${m}.glb`); tick(); }),
      ...[['grass', 'textures/ground/color.webp'], ['path', 'textures/path.webp'], ['soil', 'textures/soil/color.webp'], ['coin', 'ui/coin.webp']].map(async ([k, f]) => { pics[k] = await loadImage(dir + f); tick(); }),
    ]);
    this.pics = pics;
    this.build();
  }

  build() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(); s.fog = new THREE.Fog(0xffffff, 26, 52);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 90);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xb9d49a, 1.7); s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 4;
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 60 }); s.add(this.sun, this.sun.target);

    // ground
    const o = this.groundOpts = { grassTiles: 3.6, pathTiles: 5, wash: 'rgba(190,222,148,.62)', edge: 'rgba(80,110,50,.6)' };
    this.plain = paintGround(PX, this.pics.grass, this.pics.path, o);
    this.groundCanvas = canvas(this.plain.width, this.plain.height);
    this.groundTex = new THREE.CanvasTexture(this.groundCanvas); this.groundTex.colorSpace = THREE.SRGBColorSpace; this.groundTex.anisotropy = 8;
    const plane = (w, h, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; s.add(m); return m; };
    this.floor = plane(M.W, M.H, new THREE.MeshLambertMaterial({ map: this.groundTex }), M.W / 2, 0, M.H / 2);
    const far = canvas(512, 512), q = far.getContext('2d'); q.drawImage(this.pics.grass, 0, 0, 512, 512); q.fillStyle = o.wash; q.fillRect(0, 0, 512, 512);
    const ft = new THREE.CanvasTexture(far); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(33, 28); ft.anisotropy = 8;
    plane(120, 100, new THREE.MeshLambertMaterial({ map: ft }), 20, -0.02, 10);

    this.lit = [];     // materials that glow at night
    const one = (name, x, z, size, turn = 0, y = 0) => { const g = this.sized(name, size); g.position.set(x, y, z); g.rotation.y = turn; s.add(g); return g; };
    const place = { farmhouse: 5.0, shop: 4.1, 'house-1': 5.0, 'house-2': 3.5, 'house-3': 3.8 };
    for (const b of M.buildings) {
      const g = this.sized(b.id, { w: place[b.id] }), d = g.userData.size.z;
      g.position.set(b.x + b.w / 2, 0, b.y + b.h - Math.min(d / 2, b.id === 'house-3' ? b.h / 2 : 9) + 0.05); s.add(g);
    }
    one('well', M.well.x + 1, M.well.y + 0.5, { w: 1.7 });
    const p = M.pond, pond = one('pond', p.x + p.w / 2, p.y + p.h / 2, { w: p.w + 0.1 }); pond.scale.z *= (p.h + 0.1) / (p.w + 0.1); pond.scale.y *= 0.55;
    one('lily', p.x + 1.7, p.y + 2.5, { w: 0.9 }, 1, 0.26);
    one('cart', 13.4, 4.0, { h: 1.25 }, 0.7); one('seed-bag', 1.5, 7.6, { w: 1.3 }, 0.4); one('rocks', 20.7, 15.4, { w: 1.3 });
    M.signs.forEach((n, i) => one('signpost', n.x, n.y - 0.2, { h: 1.45 }, i ? -0.2 : 0.2));

    const t = [[], [], []], ground = [[], [], []];
    M.trees.forEach((a, i) => t[a.k].push([a.x, a.y - 0.2, i * 1.7, 0.9 + (i % 4) * 0.08]));
    for (let i = 0; i < 26; i++) { const x = -9 + i * 2.1; t[i % 7 === 3 ? 2 : i % 2].push([x, -2.6 - (i * 5 % 4) * 1.1, i, 1.05 + (i % 3) * 0.12]); }
    for (let i = 0; i < 8; i++) { t[i % 2].push([-2.4 - (i % 3), 1 + i * 2.8, i, 1.05], [34.4 + (i % 3), 1 + i * 2.8, i, 1.05]); }
    this.many('tree-1', { h: 2.7 }, t[0]); this.many('tree-2', { h: 2.9 }, t[1]); this.many('tree-3', { h: 3.1 }, t[2]);
    M.flowers.forEach((f, i) => ground[f.k].push([f.x, f.y - 0.1, i * 2.3, 0.9 + (i % 3) * 0.15]));
    this.many('flowers-1', { w: 0.85 }, ground[0], false); this.many('flowers-2', { h: 0.6 }, ground[1], false); this.many('bush', { w: 0.9 }, ground[2], false);
    const f = M.fence, rails = [];
    const run = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.35), a = x0 === x1 ? Math.PI / 2 : 0; for (let i = 0; i < n; i++) rails.push([x0 + (x1 - x0) * (i + 0.5) / n, z0 + (z1 - z0) * (i + 0.5) / n, a, 1]); };
    const z0 = f.y0 + 0.5, z1 = f.y1 + 0.5, x0 = f.x0 + 0.5, x1 = f.x1 + 0.5;
    run(x0, z0, f.gate[0], z0); run(f.gate[1] + 1, z0, x1, z0); run(x0, z1, x1, z1); run(x0, z0, x0, z1); run(x1, z0, x1, z1);
    this.many('fence', { w: 1.4 }, rails);

    // lamps and warm light
    this.halos = []; this.points = [];
    const c = canvas(64, 64), g2 = c.getContext('2d'), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,205,120,1)'); gr.addColorStop(0.4, 'rgba(255,180,90,.35)'); gr.addColorStop(1, 'rgba(255,170,80,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
    const haloMat = this.haloMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const halo = (x, y, z, k) => { const h = new THREE.Sprite(haloMat); h.position.set(x, y, z); h.scale.setScalar(k); s.add(h); this.halos.push(h); };
    const point = (x, y, z, d) => { const l = new THREE.PointLight(0xffb35c, 0, d, 1.6); l.position.set(x, y, z); s.add(l); this.points.push(l); };
    this.many('lamp', { h: 1.25 }, M.lamps.map((l) => [l.x, l.y - 0.2, 0, 1]));
    M.lamps.forEach((l) => halo(l.x, 0.82, l.y - 0.05, 1.5));
    M.buildings.forEach((b) => point(b.x + b.w / 2, 1.3, b.y + b.h + 0.7, 6.5));
    [M.lamps[3], M.lamps[5]].forEach((l) => point(l.x, 1, l.y, 5));
    halo(17, 1.25, 5.0, 2.2);

    // small helpers made in code: the marker, falling petals, drops
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.64, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: 0xfff6cf, transparent: true, opacity: 0.9, depthWrite: false }));
    this.mark.rotation.x = -Math.PI / 2; this.mark.position.y = 0.05; s.add(this.mark);
    this.petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 5), new THREE.MeshLambertMaterial({ color: 0xffc3d8, side: THREE.DoubleSide }), 90);
    this.petals.frustumCulled = false; s.add(this.petals);
    this.petal = Array.from({ length: 90 }, (_, i) => [Math.random() * 22 - 11, Math.random() * 7, Math.random() * 16 - 9, i]);
    this.bits = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshLambertMaterial()); m.visible = false; s.add(m); return m; });

    // crops: every model holds four growing stages side by side
    this.stages = ['crop-a', 'crop-b', 'crop-c'].map((n, k) => {
      const parts = []; this.model[n].scene.updateMatrixWorld(true); this.model[n].scene.traverse((m) => m.isMesh && parts.push(m));
      parts.sort((a, b) => a.name.localeCompare(b.name));
      return parts.map((m) => {
        const geo = m.geometry.clone().applyMatrix4(m.matrixWorld); geo.computeBoundingBox(); const bb = geo.boundingBox;
        geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
        const mesh = new THREE.Mesh(geo, m.material); mesh.castShadow = true; mesh.receiveShadow = true; mesh.scale.setScalar([3.3, 3.2, 1.45][k]); return mesh;
      });
    });
    this.makeIcons();
    this.produce = ['a', 'b', 'c'].map((c) => this.sized('produce-' + c, { h: 0.5 })); this.picked = [];
  }

  // A copy of a model, scaled to a width or a height in tiles, standing on the ground.
  sized(name, size) {
    const g = new THREE.Group(), m = this.model[name].scene; g.add(m);
    const box = new THREE.Box3().setFromObject(m), v = box.getSize(new THREE.Vector3()), k = size.w ? size.w / v.x : size.h / v.y;
    m.scale.multiplyScalar(k); g.userData.size = v.multiplyScalar(k);
    m.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; this.glowing(o.material); });
    return g;
  }
  glowing(mat) {
    if (!/paper|glow/.test(mat.name) || this.lit.includes(mat)) return;
    mat.emissive = new THREE.Color(0xffb65a); mat.emissiveMap = null; this.lit.push(mat);
  }
  many(name, size, list, shadow = true) {
    const g = this.sized(name, size); g.updateMatrixWorld(true); const d = new THREE.Object3D();
    g.traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, list.length); im.castShadow = shadow; im.receiveShadow = true;
      list.forEach(([x, z, a, k], i) => { d.position.set(x, 0, z); d.rotation.y = a; d.scale.setScalar(k); d.updateMatrix(); im.setMatrixAt(i, d.matrix.clone().multiply(o.matrixWorld)); });
      im.computeBoundingSphere(); this.scene.add(im);
    });
  }

  makeIcons() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(128, 128);
    const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.01, 50); s.add(new THREE.HemisphereLight(0xffffff, 0xd8cdb8, 2.6)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(2, 4, 3); s.add(l);
    const shot = (obj, view = [0.5, 0.55, 1]) => {
      const h = new THREE.Group(); h.add(obj); s.add(h); const b = new THREE.Box3().setFromObject(h).getBoundingSphere(new THREE.Sphere());
      cam.position.copy(b.center).add(new THREE.Vector3(...view).normalize().multiplyScalar(b.radius * 4.3)); cam.lookAt(b.center); r.render(s, cam); s.remove(h);
      const c = canvas(128, 128); c.getContext('2d').drawImage(r.domElement, 0, 0); return trim(c);
    };
    const fit = (list) => { const o = canvas(112, 112), q = o.getContext('2d'); list.forEach(([i, x, y, z]) => { const k = z / Math.max(i.width, i.height); q.drawImage(i, x + (z - i.width * k) / 2, y + (z - i.height * k) / 2, i.width * k, i.height * k); }); return o.toDataURL(); };
    const hoe = this.model['tool-hoe'].scene.clone(); hoe.rotation.z = -0.8; const bag = shot(this.model['seed-bag'].scene.clone());
    this.icons.hoe = fit([[shot(hoe, [0.2, 0.3, 1]), 2, 2, 108]]); this.icons.can = fit([[shot(this.model['tool-can'].scene.clone()), 3, 3, 106]]); this.icons.coin = trim(this.pics.coin).toDataURL();
    this.cropPic = ['a', 'b', 'c'].map((c) => shot(this.model['produce-' + c].scene.clone()));
    this.cropPic.forEach((c, i) => { this.icons['crop' + i] = fit([[c, 3, 3, 106]]); this.icons['seed' + i] = fit([[bag, 0, 0, 92], [c, 44, 44, 68]]); });
    r.dispose(); r.forceContextLoss();
  }

  resize(w, h) { this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  toTile(px, py) {
    this.ray.setFromCamera(new THREE.Vector2(px / this.canvas.width * 2 - 1, 1 - py / this.canvas.height * 2), this.camera);
    const hit = this.ray.intersectObject(this.floor)[0]; return hit ? [Math.floor(hit.point.x), Math.floor(hit.point.z)] : [-9, -9];
  }

  actor(o, name, size) {
    let a = this.actors.get(o); if (a) return a;
    const g = this.sized(name, size), clips = this.model[name].animations, mix = clips.length ? new THREE.AnimationMixer(g.children[0]) : null, act = {}, bones = {};
    clips.forEach((c) => { act[c.name] = mix.clipAction(c); });
    g.traverse((b) => { if (b.isBone) bones[THREE.PropertyBinding.sanitizeNodeName(b.name)] = b; if (b.isMesh) b.frustumCulled = false; });
    this.scene.add(g); a = { g, mix, act, bones, now: null, turn: 0 }; this.actors.set(o, a); return a;
  }
  // Several animals share one model, so each needs its own copy.
  beast(o, name, size) {
    let a = this.actors.get(o); if (a) return a;
    this.herd ??= {}; const src = this.herd[name] ??= this.sized(name, size), g = src.clone(); this.scene.add(g); a = { g, turn: 0 }; this.actors.set(o, a); return a;
  }
  move(a, o, dt) {
    let d = TURN[o.dir] - a.turn; d = Math.atan2(Math.sin(d), Math.cos(d)); a.turn += d * Math.min(1, dt * 12); a.g.position.set(o.x, 0, o.y); a.g.rotation.y = a.turn;
  }
  clip(a, name, dt) {
    if (a.now !== name && a.act[name]) { if (a.now) a.act[a.now].fadeOut(0.15); a.act[name].reset().fadeIn(0.15).play(); a.now = name; }
    a.mix.update(dt);
  }
  // Lifts an arm: turns the bone around the body's own left-right line.
  lift(a, bone, angle) {
    const b = a.bones[bone]; if (!b) return; a.g.updateMatrixWorld(true);
    const axis = X_AXIS.clone().applyQuaternion(a.g.quaternion), pq = b.parent.getWorldQuaternion(new THREE.Quaternion()), turn = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    b.quaternion.premultiply(pq.clone().invert().multiply(turn).multiply(pq));
  }

  farmer(p, dt) {
    const a = this.actor(p, 'farmer', { h: 1.4 }); this.move(a, p, dt); this.clip(a, p.moving ? 'walk' : 'idle', dt);
    if (!this.tools) {
      const hoe = this.sized('tool-hoe', { w: 1.15 }), can = this.sized('tool-can', { w: 0.8 }); hoe.children[0].scale.multiply(new THREE.Vector3(1, 1.9, 1.9));
      hoe.children[0].position.x += 0.36; const h = new THREE.Group(); hoe.rotation.y = -Math.PI / 2; h.add(hoe); can.rotation.y = -Math.PI / 2; const c = new THREE.Group(); can.position.y = -0.2; can.position.z = 0.1; c.add(can);
      h.position.set(-0.1, 0.62, 0.3); c.position.set(-0.24, 0.55, 0.34); a.g.add(h, c); this.tools = { h, c };
    }
    const act = p.act && p.act.kind, k = p.actT / 0.55; this.tools.h.visible = act === 'dig'; this.tools.c.visible = act === 'water';
    let arm = 0;
    if (act === 'dig') { const hit = Math.min(1, Math.max(0, (k - 0.3) / 0.22)); this.tools.h.rotation.x = -1.15 + hit * 1.6; arm = -2.2 + hit * 1.1; }
    else if (act === 'water') { this.tools.c.rotation.x = 0.45 * Math.min(1, k * 4); arm = -1.15; }
    else if (act) arm = -1.1 * Math.sin(Math.PI * k);
    if (arm) { this.lift(a, 'upperArmR', arm); this.lift(a, 'upperArmL', act === 'water' ? arm * 0.6 : arm); }
  }

  render(game, now, dt) {
    const { camera, sun } = this, p = game.player, time = game.s.time, n = glow(time), amb = ambient(time);
    this.farmer(p, dt);
    game.villagers.forEach((v) => { const a = this.actor(v, 'villager-' + (v.i + 1), { h: [1.34, 1.42, 1.02][v.i] }); this.move(a, v, dt); this.clip(a, v.moving ? 'walk' : v.talk > 3.5 ? 'wave' : 'idle', dt); });
    game.animals.forEach((o) => {
      const a = this.beast(o, o.kind, { h: { cow: 1.3, hen: 0.68, cat: 0.62 }[o.kind] }); this.move(a, o, dt);
      a.g.position.y = o.moving ? Math.abs(Math.sin(o.walk * (o.kind === 'cow' ? 6 : 13))) * 0.05 : 0; a.g.rotation.z = o.moving ? Math.sin(o.walk * 7) * 0.05 : 0;
      a.g.rotation.x = o.kind === 'hen' && !o.moving && o.peck % 2.6 < 0.7 ? 0.55 : 0; a.g.scale.y = 1 + Math.sin(now * 2 + o.x) * 0.012; if (o.kind === 'cat') a.g.rotation.y = 0.5;
    });

    const key = soilKey(game.s.tiles);
    if (key !== this.soilNow) {
      const q = this.groundCanvas.getContext('2d'); q.drawImage(this.plain, 0, 0);
      paintSoil(q, game.s.tiles, PX, this.pics.soil, { soilTiles: 2.6, wet: 'rgba(44,24,14,.35)', dry: 'rgba(214,160,110,.42)', rim: 'rgba(110,74,44,.7)' }); this.groundTex.needsUpdate = true; this.soilNow = key;
    }
    const seen = new Set();
    for (const [id, t] of Object.entries(game.s.tiles)) {
      if (!t.crop) continue;
      const st = Math.min(3, Math.floor(t.crop.g * 3 + 1e-6)), tag = t.crop.k + '-' + st; let c = this.crops.get(id); seen.add(id);
      if (c && c.tag !== tag) { this.scene.remove(c.m); c = null; }
      if (!c) { const [x, y] = id.split(',').map(Number), m = this.stages[t.crop.k][st].clone(); m.position.set(x + 0.5, 0.01, y + 0.5); m.rotation.y = x * 2.1 + y; this.scene.add(m); this.crops.set(id, { tag, m }); }
    }
    for (const [id, c] of this.crops) if (!seen.has(id)) { this.scene.remove(c.m); this.crops.delete(id); }

    const a = game.prompt(); this.mark.visible = !!(a && a.x !== undefined); if (this.mark.visible) this.mark.position.set(a.x + 0.5, 0.06, a.y + 0.5);
    let b = 0;
    for (const f of game.fx) {
      const k = f.t / f.life;
      if (f.kind === 'pick') {
        if (!f.m) { f.m = this.produce[f.k].clone(); this.scene.add(f.m); this.picked.push(f); }
        f.m.position.set(f.x, 0.4 + k * 1.1, f.y - 0.1); f.m.rotation.y = k * 5; f.m.visible = k < 0.9; continue;
      }
      for (let i = 0; i < 6; i++) { const m = this.bits[b++ % 16]; m.visible = true; m.scale.setScalar(1 - k * 0.7); m.material.color.set(f.kind === 'dig' ? 0x9a6a44 : f.kind === 'water' ? 0x8fd8ff : 0xf3dda0); const r = 0.12 + k * 0.4; m.position.set(f.x + Math.cos(i * 1.05) * r, Math.max(0.03, 0.15 + Math.sin(k * 3) * 0.35 - k * 0.2), f.y + Math.sin(i * 1.05) * r); }
    }
    this.picked = this.picked.filter((f) => game.fx.includes(f) || !this.scene.remove(f.m));
    for (; b < 16; b++) this.bits[b].visible = false;

    // light
    const col = new THREE.Color(amb[0] / 255, amb[1] / 255, amb[2] / 255).convertSRGBToLinear(), day = 1 - n;
    const a0 = Math.PI * Math.min(1, Math.max(0, (time - 330) / 870));
    sun.position.set(p.x - Math.cos(a0) * 14, 9 + Math.sin(a0) * 9, p.y + 7); sun.target.position.set(p.x, 0, p.y - 2); sun.color.copy(col); sun.intensity = 0.5 + 1.75 * day;
    this.hemi.color.copy(col); this.hemi.intensity = 1.75 + 0.05 * day; this.hemi.groundColor.set(0xc4d6a0).multiply(col);
    this.scene.background.set(0xcfeaf5).multiply(col); this.scene.fog.color.copy(this.scene.background);
    this.lit.forEach((m) => { m.emissiveIntensity = n * 1.15; }); this.haloMat.opacity = n * 0.75; this.halos.forEach((h) => { h.visible = n > 0; }); this.points.forEach((l) => { l.intensity = n * 7; });

    const d = new THREE.Object3D();
    this.petal.forEach((o) => {
      o[1] -= dt * (0.35 + (o[3] % 5) * 0.05); o[0] += dt * 0.3; if (o[1] < 0) o[1] = 7; if (o[0] > 11) o[0] = -11;
      d.position.set(p.x + ((o[0] - p.x + 1100) % 22) - 11, o[1], p.y + ((o[2] - p.y + 1600) % 16) - 10); d.rotation.set(now * 1.3 + o[3], now + o[3] * 2, 0); d.updateMatrix(); this.petals.setMatrixAt(o[3], d.matrix);
    }); this.petals.instanceMatrix.needsUpdate = true;

    const cx = Math.min(M.W - 6.5, Math.max(6.5, p.x)), cz = Math.min(M.H - 6.5, Math.max(4.6, p.y));
    camera.position.set(cx, 14.5, cz + 14); camera.lookAt(cx, 0.4, cz - 0.4);
    this.renderer.render(this.scene, camera);
  }
}
