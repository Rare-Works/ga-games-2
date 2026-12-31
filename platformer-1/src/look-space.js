// Farhush: real 3D seen from the side. World x = tile x, world y = -tile y, the play line is z = 0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as Skeleton from 'three/addons/utils/SkeletonUtils.js';
import { VIEW_H, ASSETS, Camera, loadAll, isGround, kindAt, roomOf, bitPos } from './view.js';
import { ladders } from './look-candy.js';

const DIR = ASSETS + 'farhush/models/';
const NAMES = ['hero', 'walker', 'flyer', 'shooter', 'boss', 'power-jump', 'power-shield', 'secret', 'goal', 'planet-1', 'planet-2', 'planet-3', 'planet-4', 'rock-1', 'rock-2', 'rock-3', 'rock-small',
  'tree-1', 'tree-2', 'tree-3', 'plant-1', 'plant-2', 'plant-3', 'grass', 'dome', 'base', 'rover', 'ground', 'platform', 'crumble', 'checkpoint', 'lander', 'turbine', 'rocks-front', 'spikes', 'spring', 'gem', 'heart', 'star', 'ladder', 'sign'];
const MOODS = [
  { sky: ['#1d3a5c', '#5b7f96', '#e7b48f'], fog: '#e2b592', ground: '#c9764a', crust: '#eba66a', plain: '#c98a62', rock: '#b9785a', sun: '#ffe2b8', sunK: 2.7, amb: 1.25, ambC: '#a9c4e6', stars: 0.35, planets: ['planet-1', 'planet-2'] },
  { sky: ['#070b22', '#1c2452', '#4a3f7d'], fog: '#5c4b86', ground: '#5d5a80', crust: '#8fc0c8', plain: '#4a4480', rock: '#5a5594', sun: '#cfe0ff', sunK: 2.4, amb: 1.5, ambC: '#a9a6dc', stars: 1, planets: ['planet-4', 'planet-3'] },
  { sky: ['#1a0a1c', '#4a1730', '#9a3a35'], fog: '#8f3b38', ground: '#6b3340', crust: '#d0744a', plain: '#75343c', rock: '#7d3a42', sun: '#ffd0a0', sunK: 2.8, amb: 1.1, ambC: '#c98aa8', stars: 0.6, planets: ['planet-3', 'planet-1'] },
];
const PROPS = { big: [['tree-2', 4.2], ['tree-3', 3.4]], tall: [['tree-1', 3.6], ['turbine', 4]], small: [['plant-3', 1.9], ['tree-3', 2]], low: [['grass', 0.8], ['rock-small', 0.9], ['plant-2', 1.1]] };
const rnd = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

export class SpaceLook {
  constructor(canvas) { this.canvas = canvas; this.cam = new Camera(); }

  async load(tick) {
    this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    const draco = new DRACOLoader().setDecoderPath('three/examples/jsm/libs/draco/gltf/');
    const loader = new GLTFLoader().setDRACOLoader(draco);
    this.models = await loadAll(NAMES, async (n) => {
      const f = await loader.loadAsync(`${DIR}${n}.glb`);
      f.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (/pistol|gun/i.test(o.name)) o.visible = false; for (const m of [o.material].flat()) if (m.metalness > 0.3) m.metalness = 0.15; } if (/pistol/i.test(o.name)) o.visible = false; });
      return f;
    }, tick);
    draco.dispose();
    this.eye = new THREE.PerspectiveCamera(30, 1, 1, 600);
    this.pictures = this.shoot();
  }

  // one model, scaled to a height (or width) in tiles, standing on y = 0
  make(name, size, { by = 'y', center = false } = {}) {
    const src = this.models[name], obj = Skeleton.clone(src.scene), out = new THREE.Group();
    obj.updateMatrixWorld(true);
    const b = new THREE.Box3();
    obj.traverse((o) => { if (o.isMesh && o.visible) { if (o.isSkinnedMesh) { o.computeBoundingBox(); b.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); o.frustumCulled = false; } else b.expandByObject(o); } });
    const d = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = size / d[by];
    obj.scale.multiplyScalar(k); obj.position.set(-c.x * k, -(center ? c.y : b.min.y) * k, -c.z * k);
    const turn = new THREE.Group(); turn.add(obj); out.add(turn);
    out.turn = turn; out.model = obj;
    if (src.animations.length) {
      out.mixer = new THREE.AnimationMixer(obj); out.clips = {};
      for (const a of src.animations) out.clips[a.name.split('|').pop()] = out.mixer.clipAction(a);
    }
    return out;
  }

  play(o, name, { once = false, speed = 1, fade = 0.1, again = false } = {}) {
    const a = o.clips?.[name]; if (!a) return;
    a.timeScale = speed;
    if (o.now === a && !again) return;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.play();
    if (o.now && o.now !== a) a.crossFadeFrom(o.now, fade); o.now = a;
  }

  // little portraits of the models for the hud
  shoot() {
    const out = {}, cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), sc = new THREE.Scene(); cam.position.set(0.6, 0.5, 2.6); cam.lookAt(0, 0, 0);
    sc.add(new THREE.HemisphereLight('#fff', '#a8b0d0', 6)); const l = new THREE.DirectionalLight('#fff', 6); l.position.set(2, 3, 4); sc.add(l);
    this.r.setPixelRatio(1); this.r.setSize(96, 96, false); this.r.setClearColor(0, 0);
    const rt = new THREE.WebGLRenderTarget(96, 96, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(96 * 96 * 4);
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    for (const [k, n] of Object.entries({ heart: 'heart', gem: 'gem', secret: 'secret', swift: 'power-jump', shield: 'power-shield' })) {
      const m = this.make(n, 1.05, { center: true }); sc.add(m); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, cam); this.r.readRenderTargetPixels(rt, 0, 0, 96, 96, px); sc.remove(m);
      const im = g.createImageData(96, 96);
      for (let y = 0; y < 96; y++) im.data.set(px.subarray((95 - y) * 384, (96 - y) * 384), y * 384);
      g.putImageData(im, 0, 0); out[k] = c.toDataURL();
    }
    this.r.setRenderTarget(null); rt.dispose(); out.empty = out.heart; return out;
  }
  icons() { return this.pictures; }

  resize(w, h) { this.aspect = w / h; this.r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.r.setSize(w, h, false); this.eye.aspect = this.aspect; this.eye.updateProjectionMatrix(); }

  start(s) {
    this.scene?.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); } });
    const lv = s.lv, M = MOODS[s.index], sc = (this.scene = new THREE.Scene());
    this.cam.snap(s, this.aspect); this.level = lv;
    sc.background = gradient([...M.sky, M.fog]); sc.fog = new THREE.Fog(M.fog, 26, 150);
    sc.add(new THREE.HemisphereLight(M.ambC, M.ground, M.amb));
    const sun = (this.sun = new THREE.DirectionalLight(M.sun, M.sunK)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sc.add(sun, sun.target);
    const fill = new THREE.DirectionalLight('#ffffff', 1.1); fill.position.set(0.2, 0.25, 1); sc.add(fill);

    // terrain: the kit's ground block, three deep, plus a lighter crust on open tops
    const mesh = first(this.models.ground.scene), geo = mesh.geometry.clone(); geo.computeBoundingBox(); const bb = geo.boundingBox, sz = bb.getSize(new THREE.Vector3());
    geo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2); geo.scale(1 / sz.x, 1 / sz.y, 1 / sz.z);
    const mat = () => new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95 });
    const block = [], crust = [], slab = [], cover = lv.rooms.map(() => ({ block: [], crust: [] }));
    for (let y = 0; y < lv.h + 6; y++) for (let x = -14; x < lv.w + 14; x++) {
      if (kindAt(lv, x, y) === 2) { slab.push([x, y, 0]); continue; }
      if (!isGround(lv, x, y)) continue;
      const top = !isGround(lv, x, y - 1), room = kindAt(lv, x, y) === 6 ? roomOf(lv, x, y) : -1;
      if (room >= 0) { cover[room].block.push([x, y, 0], [x, y, 1]); block.push([x, y, -1]); if (top) { cover[room].crust.push([x, y, 0], [x, y, 1]); crust.push([x, y, -1]); } continue; }
      const open = top || !isGround(lv, x - 1, y) || !isGround(lv, x + 1, y) || !isGround(lv, x, y + 1) || [-1, 1].some((d) => kindAt(lv, x + d, y) === 6) || kindAt(lv, x, y - 1) === 6 || kindAt(lv, x, y + 1) === 6;
      block.push([x, y, 1]); if (open) block.push([x, y, 0], [x, y, -1]);
      if (top) crust.push([x, y, 1], [x, y, 0], [x, y, -1]);
    }
    const put = (cells, color, place, material = mat()) => {
      const im = new THREE.InstancedMesh(geo, material, cells.length), m = new THREE.Matrix4(), c = new THREE.Color(), base = new THREE.Color(color);
      cells.forEach(([x, y, z], i) => { place(m, x, y, z); im.setMatrixAt(i, m); const n = rnd(x * 3.1 + y * 17.3 + z * 5.7) * 0.16 - 0.08; c.copy(base).offsetHSL(n * 0.12, 0, n * 0.28 - Math.min(0.1, Math.max(0, y - lv.h + 6) * 0.012)); im.setColorAt(i, c); });
      im.castShadow = im.receiveShadow = true; im.frustumCulled = false; sc.add(im); return im;
    };
    const full = (m, x, y, z) => m.makeTranslation(x + 0.5, -y - 0.5, z);
    const top = (m, x, y, z) => { const e = 0.16 + rnd(x + z * 9) * 0.08; m.makeScale(1.04, e, 1.06).setPosition(x + 0.5, -y - e / 2 + 0.012, z); };
    put(block, M.ground, full); put(crust, M.crust, top);
    put(slab, '#dfe5ee', (m, x, y) => m.makeScale(1, 0.24, 1.7).setPosition(x + 0.5, -y - 0.12, 0));
    this.covers = cover.map((c) => { const a = mat(), b = mat(); a.transparent = b.transparent = true; return { a, b, meshes: [put(c.block, M.ground, full, a), put(c.crust, M.crust, top, b)] }; });

    const add = (o, x, y, z = 0, ry = 0) => { o.position.set(x, -y, z); o.turn.rotation.y = ry; sc.add(o); return o; };
    lv.props.forEach((p, i) => { const l = PROPS[p.kind], [n, h] = l[i % l.length]; add(this.make(n, h), p.x, p.y, p.kind === 'low' ? 0.9 : -1.1, rnd(i) * 6); });
    for (const p of lv.signs) add(this.make('sign', 1.1), p.x, p.y, -0.9, 0);
    for (const p of lv.spikes) for (let i = 0; i < p.w * 2; i++) for (const z of [-0.6, 0.15, 0.9]) add(this.make('spikes', 0.62 + rnd(i + z) * 0.22), p.x + 0.25 + i / 2, p.y, z, i);
    for (const l of ladders(lv)) for (let y = l.y0; y <= l.y1; y++) { const o = add(this.make('ladder', 1.01), l.x, y + 1, 0.25); o.turn.scale.set(1.35, 1, 2); }

    // the country behind: plain, rocks and buildings, far planets
    const floorY = lv.h + 0.3;
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(900, 400), new THREE.MeshStandardMaterial({ color: M.plain, roughness: 1 })); plain.userData.own = true;
    plain.rotation.x = -Math.PI / 2; plain.position.set(lv.w / 2, -floorY, -180); plain.receiveShadow = true; sc.add(plain);
    const tint = (o, k) => o.traverse((q) => { if (q.isMesh) { q.material = q.material.clone(); q.material.color.lerp(new THREE.Color(M.rock), k); q.castShadow = false; } });
    for (let i = 0; i < lv.w / 5 + 14; i++) {
      const far = i % 3, z = -9 - far * 13 - rnd(i) * 7, x = -30 + (i * (lv.w + 60)) / (lv.w / 5 + 14) + rnd(i + 40) * 6;
      const o = this.make(['rock-1', 'rock-2', 'rock-3'][i % 3], 6.5 + far * 3.4 + rnd(i + 7) * 3.5); tint(o, 0.65); add(o, x, floorY + 0.2, z, rnd(i + 3) * 6);
    }
    for (let i = 0; i < lv.w / 14; i++) {
      const [n, h] = [['dome', 4.5], ['tree-2', 5], ['turbine', 7], ['tree-3', 4], ['base', 4.4], ['lander', 3], ['tree-1', 6], ['rover', 2.4]][i % 8];
      const o = this.make(n, h * 1.5); o.traverse((q) => { if (q.isMesh) q.castShadow = false; }); add(o, 5 + i * 14 + rnd(i + 9) * 6, floorY, -8 - rnd(i) * 5, rnd(i + 5) * 2 - 1);
    }
    this.sky = new THREE.Group(); sc.add(this.sky);
    M.planets.forEach((n, i) => { const o = this.make(n, i ? 13 : 34, { center: true }); o.traverse((q) => { if (q.isMesh) { q.material = q.material.clone(); q.material.fog = false; q.castShadow = q.receiveShadow = false; } }); o.position.set(i ? -52 : 40, i ? 38 : 24, -210); o.rotation.z = 0.35; this.sky.add(o); });
    const pts = []; for (let i = 0; i < 420; i++) pts.push((rnd(i) - 0.5) * 420, rnd(i + 0.5) * 150 - 25, -260);
    const st = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: '#fff', size: 1.1, transparent: true, opacity: M.stars * 0.85, fog: false })); st.userData.own = true; this.sky.add(st);

    // things that move
    this.items = s.items.map((it) => { const [n, h] = { gem: ['gem', 0.72], heart: ['heart', 0.7], swift: ['power-jump', 0.85], shield: ['power-shield', 0.85], chest: ['secret', 0.85] }[it.type]; return add(this.make(n, h, { center: true }), it.x, it.y); });
    this.checks = s.checks.map((c) => { const o = add(this.make('checkpoint', 2.6), c.x, c.y, -0.7); const l = new THREE.PointLight('#8ff0ff', 0, 7, 1.5); l.position.y = 2.3; o.add(l); o.light = l; return o; });
    this.springs = s.springs.map((p) => { const o = add(this.make('spring', 1.15, { by: 'x' }), p.x, p.y); o.turn.scale.y = 0.62; return o; });
    this.plats = s.plats.map((p) => {
      const g = new THREE.Group(); sc.add(g); g.parts = [];
      if (p.kind === 'mover') { const o = this.make('platform', p.w + 0.1, { by: 'x' }); o.turn.scale.z = 0.72; o.position.set(p.w / 2, -0.6, 0); g.add(o); }
      else for (let i = 0; i < p.w; i++) { const o = this.make('crumble', 0.98, { by: 'x' }); o.turn.scale.y = 0.72; o.position.set(i + 0.5, -0.73, 0); g.add(o); g.parts.push(o); }
      return g;
    });
    this.foes = s.foes.map((f) => { const o = add(this.make(f.type, { walker: 1.35, flyer: 1.6, shooter: 1.6 }[f.type]), f.x, f.y); this.play(o, f.type === 'shooter' ? 'Idle' : f.type === 'flyer' ? 'Fast_Flying' : 'Flying_Idle'); o.mixer.update(rnd(f.id) * 2); return o; });
    this.goal = null; if (s.goal) { this.goal = add(this.make('goal', 7, { by: 'z' }), s.goal.x + 1.2, s.goal.y, -1.6, Math.PI / 2); }
    this.boss = s.boss ? add(this.make('boss', 3), s.boss.x, s.boss.y) : null;
    this.hero = add(this.make('hero', 1.5), s.h.x, s.h.y); this.hero.now = null;
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(0.98, 24, 16), new THREE.MeshStandardMaterial({ color: '#8fe8ff', emissive: '#3aa8d8', emissiveIntensity: 0.5, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false })); this.bubble.userData.own = true; sc.add(this.bubble);
    this.shotPool = []; this.fxPool = []; this.puffs();
  }

  puffs() {
    const g = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ transparent: true, flatShading: true, roughness: 1 })); m.userData.own = true; m.visible = false; this.scene.add(m); this.fxPool.push(m); }
  }

  draw(s, fx, dt) {
    if (this.level !== s.lv) this.start(s);
    this.cam.follow(s, this.aspect, dt);
    const c = this.cam, t = s.t, d = VIEW_H / 2 / Math.tan((15 * Math.PI) / 180), H = s.h;
    this.eye.position.set(c.sx, -c.sy + 2.4, d); this.eye.lookAt(c.sx, -c.sy + 0.05, 0);
    this.sky.position.set(c.sx * 0.96, -c.sy * 0.9, 0);
    this.sun.position.set(c.sx - 9, -c.sy + 17, 15); this.sun.target.position.set(c.sx + 2, -c.sy - 1, 0);
    const see = (x, m = 4) => Math.abs(x - c.sx) < c.w / 2 + m;

    s.items.forEach((it, i) => { const o = this.items[i]; o.visible = !it.got && see(it.x); if (!o.visible) return; if (it.type === 'chest') { o.position.y = -it.y - 0.08; o.turn.rotation.y = 0.4; } else { o.position.y = -it.y + Math.sin(t * 3 + it.x) * 0.07; o.turn.rotation.y = t * 2 + it.x * 0.4; } });
    s.checks.forEach((p, i) => { const o = this.checks[i]; o.light.intensity = p.on ? 26 + Math.sin(t * 5) * 5 : 0; o.turn.rotation.y = p.on ? t : 0; });
    s.springs.forEach((p, i) => { this.springs[i].turn.scale.y = p.t < 0.5 ? 0.62 + Math.sin(p.t * 24) * (0.5 - p.t) * 1.5 : 0.62; });
    s.plats.forEach((p, i) => { const o = this.plats[i]; o.visible = p.st !== 2; o.position.set(p.x, -p.y, 0); for (const [k, q] of o.parts.entries()) q.rotation.z = p.st === 1 ? Math.sin(p.ct * 70 + k) * 0.07 : 0; });
    s.foes.forEach((f, i) => {
      const o = this.foes[i]; o.visible = see(f.x) && f.dead < 0.3; if (!o.visible) return;
      o.position.set(f.x, -f.y, 0); o.turn.rotation.y = f.face * 1.15; o.turn.scale.y = f.dead ? Math.max(0.1, 1 - f.dead * 6) : 1;
      if (f.type === 'walker') { const w = Math.sin(f.t * 11); o.turn.rotation.z = w * 0.1; o.position.y += Math.abs(w) * 0.1; }
      if (f.type === 'shooter' && !f.dead) { if (f.wind) this.play(o, 'Punch', { once: true, speed: 1.5 }); else if (f.y < f.oy - 0.03) this.play(o, 'Jump_Idle'); else if (f.fire > 0.35) this.play(o, 'Idle'); }
      o.mixer.update(dt);
    });
    if (this.boss) this.moveBoss(s, dt);
    this.moveHero(s, dt);
    this.bubble.visible = H.shield; this.bubble.position.set(H.x, -H.y + 0.72, 0); this.bubble.scale.setScalar(1 + Math.sin(t * 6) * 0.03);
    s.reveal.forEach((v, i) => { const q = this.covers[i]; q.a.opacity = q.b.opacity = 1 - v; q.a.depthWrite = q.b.depthWrite = v < 0.5; for (const m of q.meshes) m.visible = v < 1; });
    if (this.goal) { this.goal.position.y = -s.goal.y + (s.done ? Math.min(9, s.doneT * s.doneT * 2.4) : Math.sin(t * 1.6) * 0.06 + 0.1); }

    s.shots.forEach((b, i) => {
      const m = (this.shotPool[i] ??= this.ball()); m.visible = true; const w = b.kind === 'wave';
      m.position.set(b.x, -b.y + (w ? 0.3 : 0), 0); m.scale.set(w ? 0.4 : b.kind === 'big' ? 0.36 : 0.24, w ? 0.62 + Math.sin(b.t * 25) * 0.12 : b.kind === 'big' ? 0.36 : 0.24, w ? 1.1 : b.kind === 'big' ? 0.36 : 0.24); m.rotation.y = b.t * 6;
    });
    for (let i = s.shots.length; i < this.shotPool.length; i++) this.shotPool[i].visible = false;
    this.effects(fx);
    this.r.render(this.scene, this.eye);
  }

  ball() { const o = this.make('power-shield', 2, { center: true }); o.traverse((m) => { if (m.isMesh) { m.material = new THREE.MeshStandardMaterial({ color: '#ff7a4a', emissive: '#ff5a28', emissiveIntensity: 1.6 }); m.castShadow = false; } }); this.scene.add(o); return o; }

  moveHero(s, dt) {
    const h = s.h, o = this.hero;
    o.position.set(h.x, -h.y, 0);
    const turn = h.anim === 'climb' ? Math.PI : h.face * 1.25;
    o.turn.rotation.y += (turn - o.turn.rotation.y) * (1 - Math.exp(-18 * dt));
    o.visible = !(h.inv > 0 && h.hurt <= 0 && s.dead <= 0 && !s.done && !s.still && Math.floor(s.t * 14) % 2);
    if (s.done && h.ground) { this.play(o, 'Wave'); o.turn.rotation.y = 0.2; }
    else if (h.anim === 'hurt') this.play(o, 'HitReact', { once: true, speed: 1.6, fade: 0.05 });
    else if (h.anim === 'run') this.play(o, 'Run', { speed: 1.5 });
    else if (h.anim === 'climb') this.play(o, 'Walk', { speed: h.vy ? 1.6 : 0 });
    else if (h.anim === 'jump') this.play(o, h.jumpT < 0.15 ? 'Jump' : 'Jump_Idle', { once: h.jumpT < 0.15, speed: h.jumpT < 0.15 ? 2.5 : 1, fade: 0.06 });
    else if (h.anim === 'fall') this.play(o, 'Jump_Idle', { speed: 1.4, fade: 0.12 });
    else if (h.landT < 0.25) this.play(o, 'Jump_Land', { once: true, speed: 2.6, fade: 0.04 });
    else this.play(o, 'Idle');
    const q = h.landT < 0.15 ? 1 - h.landT / 0.15 : 0;
    o.turn.scale.set(1 + q * 0.15, 1 - q * 0.2, 1 + q * 0.15);
    o.turn.rotation.z = h.dj2 < 0.32 ? -(h.dj2 / 0.32) * Math.PI * 2 * h.face : 0;
    o.turn.position.y = h.dj2 < 0.32 ? Math.sin((h.dj2 / 0.32) * Math.PI) * 0.4 : 0;
    o.mixer.update(dt);
  }

  moveBoss(s, dt) {
    const b = s.boss, o = this.boss; o.visible = b.st !== 'gone';
    o.position.set(b.x, -b.y, 0); o.turn.rotation.y += (b.face * 1.05 - o.turn.rotation.y) * (1 - Math.exp(-9 * dt)); o.turn.position.x = b.st === 'wind' ? Math.sin(b.t * 60) * 0.05 : 0;
    const P = { sleep: ['Idle', { speed: 0.4 }], intro: ['No', {}], idle: ['Walk', { speed: 1.2 }], wind: ['Idle', { speed: 3 }], charge: ['Run', { speed: 1.9 }], leap: ['Jump', { once: true }], volley: ['Shoot_Big', { speed: 1.4 }], tired: ['Idle', { speed: 1.6 }], hit: ['HitRecieve_1', { once: true }], dying: ['Death', { once: true }], gone: ['Death', { once: true }] }[b.st];
    this.play(o, ...P);
    o.turn.scale.y = b.st === 'hit' ? 0.75 + b.t * 0.45 : b.st === 'wind' ? 0.92 : 1;
    o.mixer.update(dt);
  }

  effects(fx) {
    let n = 0;
    const p = (x, y, z, r, color, a, glow) => { const m = this.fxPool[n++]; if (!m) return; m.visible = true; m.position.set(x, -y, z); m.scale.setScalar(r); m.rotation.set(n, x, y); m.material.color.set(color); m.material.emissive.set(glow ? color : '#000'); m.material.opacity = a; };
    for (const f of fx.list) {
      const k = f.t / f.life, a = 1 - k;
      if (['run', 'jump', 'land', 'djump', 'puff'].includes(f.type)) { const c = f.type === 'run' || f.type === 'puff' ? 2 : f.big ? 7 : 5; for (let i = 0; i < c; i++) { const u = c === 1 ? 0 : (i / (c - 1)) * 2 - 1; p(f.x + u * (0.15 + k * (f.big ? 1.6 : 0.6)), f.y - 0.08 - k * 0.2 * (1 + (i % 2)), (i % 2) * 0.4, (0.15 * a + 0.02) * (f.big ? 1.8 : 1), '#e9d9cc', a * 0.8); } }
      else if (f.type === 'poof') for (let i = 0; i < 7; i++) { const r = (f.big ? 1.5 : 0.8) * k; p(f.x + Math.cos(i * 0.9) * r, f.y + Math.sin(i * 0.9) * r, 0.3, (f.big ? 0.42 : 0.26) * a, i % 2 ? '#f4f1ff' : '#a9e07a', a); }
      else if (f.type === 'spark') for (let i = 0; i < 6; i++) { const r = (f.big ? 1.2 : 0.7) * k; p(f.x + Math.cos(i * 1.047) * r, f.y + Math.sin(i * 1.047) * r, 0.2, 0.09 * a, '#8fe8ff', a, true); }
      else if (f.type === 'trail') p(f.x, f.y, -0.2, 0.36 * a, '#ffd34a', a * 0.5, true);
      else if (f.type === 'ring') for (let i = 0; i < 8; i++) p(f.x + Math.cos(i * 0.785) * (0.2 + k), f.y + Math.sin(i * 0.785) * (0.2 + k), 0, 0.07 * a, '#fff', a, true);
      else { const q = bitPos(f, f.type === 'bit' ? 14 : 9); p(q.x, q.y, 0.3, 0.12, f.type === 'bit' ? '#ff6a5a' : ['#ff8f5a', '#8fe8ff', '#ffd34a', '#c9a0ff'][f.hue % 4], Math.min(1, a * 2), f.type !== 'bit'); }
    }
    for (; n < this.fxPool.length; n++) this.fxPool[n].visible = false;
  }
}

function first(o) { let m = null; o.traverse((q) => { if (q.isMesh && !m) m = q; }); return m; }
function gradient(colors) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 512);
  [0, 0.14, 0.26, 0.335].forEach((p, i) => q.addColorStop(p, colors[i])); g.fillStyle = q; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
