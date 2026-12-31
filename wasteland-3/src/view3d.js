// Draws a look made of 3D models, through a camera with the same angle as the 2D sprites.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { base, SCENE3D } from './looks.js';
import { BUILDINGS, CAR, COVER, TREES } from './map.js';
import { Bodies, scatter } from './bodies.js';

let gl, loader, room;
function shared() {
  if (gl) return;
  gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping;
  const draco = new DRACOLoader().setDecoderPath('three/examples/jsm/libs/draco/gltf/');
  loader = new GLTFLoader().setDRACOLoader(draco);
  const p = new THREE.PMREMGenerator(gl); room = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose();
}
const box = o => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o, true); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class View3D extends Bodies {
  constructor(look, cam) { super(SCENE3D[look].units); shared(); this.look = look; this.cam = cam; this.el = gl.domElement; this.cfg = SCENE3D[look]; }
  async load() {
    const c = this.cfg, b = base(this.look), sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(c.sky); sc.environment = room; sc.environmentIntensity = c.env;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    const sun = this.sun = new THREE.DirectionalLight(c.sun[0], c.sun[1]); sun.position.set(...c.sun[2]).add(V(11, 0, 9)); sun.target.position.set(11, 0, 9); sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 0.1, far: 60 }); sun.position.sub(sun.target.position).multiplyScalar(2).add(sun.target.position); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    sc.add(sun, sun.target, new THREE.HemisphereLight(...c.hemi));
    this.gltf = {};
    const slots = new Set([...Object.keys(c.props), ...Object.values(c.units).flatMap(u => [u.slot, ...Object.values(u.guns || {}).map(g => g.slot)])]);
    await Promise.all([...[...slots].map(async s => { this.gltf[s] = await loader.loadAsync(`${b}models/${s}.glb`); }), this.ground()]);
    for (const [s, g] of Object.entries(this.gltf)) g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = !o.isSkinnedMesh; } });
    this.stock = {}; for (const s of Object.keys(c.props)) this.stock[s] = this.prop(s);
    const put = (s, x, z, turn = 0, k = 1) => { const o = this.stock[s].clone(); o.position.set(x, 0, z); o.rotation.y += turn; o.scale.multiplyScalar(k); sc.add(o); return o; };
    for (const o of [...BUILDINGS, CAR]) put(o.slot, o.x, o.z);
    COVER.forEach((o, i) => put(o.slot, o.x, o.z, o.slot === 'cover-1' ? i * 1.3 : 0));
    TREES.forEach((o, i) => put(c.tree[i % c.tree.length], o.x, o.z, i * 2.1));
    c.scatter.forEach(([s, n], i) => scatter(77 + i * 31, n, false).forEach(p => put(s, p.x, p.z, p.a, p.k)));
    scatter(5, 60, true).forEach((p, i) => { const all = [...c.tree, ...c.scatter.map(a => a[0]), 'cover-1']; put(all[i % all.length], p.x, p.z, p.a, p.k); });
  }
  async ground() {
    const c = this.cfg.ground, b = base(this.look), size = 80, T = new THREE.TextureLoader();
    const tex = async (f, srgb) => {
      if (!f) return null; let t = await T.loadAsync(b + f);
      if (srgb && c.filter) { const v = document.createElement('canvas'); v.width = t.image.width; v.height = t.image.height; const g = v.getContext('2d'); g.filter = c.filter; g.drawImage(t.image, 0, 0); t = new THREE.CanvasTexture(v); }
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(size / c.size); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const [map, normalMap, roughnessMap] = await Promise.all([tex(c.color, true), tex(c.normal), tex(c.rough)]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 1, color: c.tint || '#ffffff' }));
    m.rotation.x = -Math.PI / 2; m.position.set(11, 0, 9); m.receiveShadow = true; this.scene.add(m);
  }
  /** A model brought to its size in hexes, standing on the ground, middle over its spot. */
  prop(slot) {
    const p = this.cfg.props[slot], o = new THREE.Group(), m = new THREE.Group(); m.add(this.gltf[slot].scene); if (p.lay) this.gltf[slot].scene.rotation.x = Math.PI / 2; o.add(m);
    const b = box(m), s = b.getSize(V()), k = p.fitH ? p.fitH / s.y : p.fit / Math.max(s.x, s.z), mid = b.getCenter(V());
    m.position.sub(V(mid.x, b.min.y, mid.z)); const inner = new THREE.Group(); inner.add(m); inner.scale.set(k, k * (p.sy || 1), k); inner.rotation.y = p.turn || 0; o.add(inner);
    return o;
  }
  made(b) {
    const d = b.def, src = this.gltf[d.slot], raw = clone(src.scene), m = new THREE.Group(), g = b.obj = new THREE.Group(), fit = new THREE.Group(); m.add(raw); raw.rotation.x += d.tilt || 0; fit.add(m); g.add(fit); this.scene.add(g);
    b.mixer = new THREE.AnimationMixer(raw); b.acts = {};
    for (const [n, c] of Object.entries(d.clips)) { if (!c) continue; const clip = THREE.AnimationClip.findByName(src.animations, c); if (!clip) { console.error('clip missing', d.slot, c); continue; } b.acts[n] = b.mixer.clipAction(clip); }
    const freeze = n => { b.mixer.stopAllAction(); b.acts[n].reset().play(); b.mixer.update(0.02); };
    freeze('idle');
    const bb = box(m), k = d.h / (bb.max.y - bb.min.y), mid = bb.getCenter(V());
    m.position.sub(V(mid.x, bb.min.y, mid.z)); fit.scale.setScalar(k); fit.position.y = d.fly || 0;
    b.part = d.part && m.getObjectByName(d.part); b.guns = {};
    if (d.guns) {
      const hand = m.getObjectByName(d.hand); if (!hand) console.error('no hand on', d.slot);
      else for (const [w, cfg] of Object.entries(d.guns)) {
        freeze(w === 'melee' && b.acts.idleMelee ? 'idleMelee' : 'idle'); g.updateMatrixWorld(true);
        const o = this.weapon(cfg); this.scene.add(o); hand.getWorldPosition(o.position); o.updateMatrixWorld(true); hand.attach(o); b.guns[w] = o;
      }
    }
    b.mixer.stopAllAction(); b.anim = null;
  }
  /** Turned so that the barrel points ahead (+z), or a blade up and ahead, with the grip at 0,0,0. */
  weapon(cfg) {
    const o = new THREE.Group(), m = this.gltf[cfg.slot].scene.clone(); if (cfg.middleOnly) m.traverse(o => { if (o.isMesh) o.geometry = middleOnly(o.geometry); }); const s = box(m).getSize(V()), turn = new THREE.Group(); turn.add(m);
    const long = s.x > s.y && s.x > s.z ? 'x' : s.y > s.z ? 'y' : 'z', L = s[long];
    if (long === 'x') turn.rotation.y = cfg.flip ? Math.PI / 2 : -Math.PI / 2; if (long === 'y') turn.rotation.x = Math.PI / 2; if (long === 'z' && cfg.flip) turn.rotation.y = Math.PI;
    const hold = new THREE.Group(); hold.add(turn); const b = box(hold), mid = b.getCenter(V()), size = b.getSize(V()), g = cfg.grip || [0.12, 0.5];
    turn.position.sub(V(mid.x, b.min.y + size.y * (cfg.dir ? 0.5 : g[1]), b.min.z + size.z * g[0])); hold.scale.setScalar(cfg.len / L);
    if (cfg.dir) hold.quaternion.setFromUnitVectors(V(0, 0, 1), V(...cfg.dir).normalize()); o.add(hold); return o;
  }
  armed(b) { for (const [w, o] of Object.entries(b.guns || {})) o.visible = w === b.weapon; if (b.part) b.part.visible = b.weapon === 'shot'; }
  posed(b, end) {
    const a = b.acts[b.anim.name]; if (!a) return;
    if (b.act && b.act !== a) b.act.fadeOut(0.12);
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setLoop(b.anim.loop ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = true; a.timeScale = b.anim.loop ? 1 : this.speed(b);
    if (b.act && b.act !== a) a.fadeIn(0.12); a.play(); if (end) { b.mixer.stopAllAction(); a.play(); a.time = a.getClip().duration - 0.001; } b.act = a;
  }
  speed(b) { const n = b.anim.name, d = b.acts[n].getClip().duration, max = n === 'die' ? 1.8 : n === 'reload' ? 1.4 : n === 'hit' ? 0.6 : 1.1; return Math.max(1, d / max); }
  length(b) { const a = b.acts[b.anim.name]; return a ? a.getClip().duration / this.speed(b) : 0.35; }
  resize(w, h, dpr) { this.w = w; this.h = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); }
  dispose() {}
  render(dt, overlay) {
    this.advance(dt);
    for (const b of this.units.values()) { b.obj.position.set(b.x, 0, b.z); b.obj.rotation.y = b.face; b.mixer.update(dt); if (b.def.fly && b.dead) b.obj.children[0].position.y += (b.def.deadY - b.obj.children[0].position.y) * Math.min(1, dt * 5); }
    this.lines(overlay);
    const c = this.cam, k = c.s; Object.assign(this.camera, { left: -this.w / 2 / k, right: this.w / 2 / k, top: this.h / 2 / k, bottom: -this.h / 2 / k }); this.camera.updateProjectionMatrix();
    this.camera.position.set(c.x, 30 * Math.sin(Math.PI / 6) * 2, c.z + 60 * Math.cos(Math.PI / 6)); this.camera.lookAt(c.x, 0, c.z);
    gl.toneMappingExposure = this.cfg.exposure; gl.render(this.scene, this.camera);
  }
  /** The hex marks are drawn on a see-through picture lying on the ground, so fighters stand on top of them. */
  lines(draw) {
    if (!this.mark) {
      const v = document.createElement('canvas'); v.width = 2048; v.height = 1024; const t = new THREE.CanvasTexture(v); t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(11, 0.02, 8.5); m.renderOrder = 1; this.scene.add(m);
      this.mark = { v, t, g: v.getContext('2d') };
    }
    const { v, t, g } = this.mark; const sx = v.width / 24, sz = v.height / 20;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, v.width, v.height);
    draw(g, { project: (x, y, z) => ({ x: (x + 1) * sx, y: (z + 1.5) * sz }), s: sx, flat: sz / sx }); t.needsUpdate = true;
  }
  portrait(id) {
    const u = this.units.get(id), k = 300 / (u.def.h * 1.25), cam = new THREE.OrthographicCamera(-130 / k, 130 / k, 150 / k, -150 / k, 0.1, 50), t = new THREE.WebGLRenderTarget(520, 600, { samples: 4 }); t.texture.colorSpace = THREE.SRGBColorSpace;
    const sc = this.scene, bg = sc.background, hide = sc.children.filter(o => o !== u.obj && !o.isLight && o.visible); hide.forEach(o => { o.visible = false; }); sc.background = null;
    const y = u.def.h * 0.52 + (u.def.fly || 0), a = u.face + 0.35; cam.position.set(u.x + Math.sin(a) * 10, y + 1.5, u.z + Math.cos(a) * 10); cam.lookAt(u.x, y, u.z);
    gl.setRenderTarget(t); gl.setClearColor(0, 0); gl.clear(); gl.render(sc, cam);
    const px = new Uint8Array(520 * 600 * 4); gl.readRenderTargetPixels(t, 0, 0, 520, 600, px); gl.setRenderTarget(null); t.dispose(); hide.forEach(o => { o.visible = true; }); sc.background = bg;
    const v = document.createElement('canvas'); v.width = 520; v.height = 600; const g = v.getContext('2d'), im = g.createImageData(520, 600);
    for (let r = 0; r < 600; r++) im.data.set(px.subarray((599 - r) * 2080, (600 - r) * 2080), r * 2080); g.putImageData(im, 0, 0); return v.toDataURL();
  }
}

/** Leaves out loose parts that sit wholly to one side: the plunger model has little stick arms and legs. */
function middleOnly(geo) {
  const p = geo.attributes.position, idx = geo.index.array, up = new Map(), id = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(5)).join(), ids = Array.from({ length: p.count }, (_, i) => id(i));
  const root = k => { while (up.has(k) && up.get(k) !== k) k = up.get(k); return k; };
  for (let i = 0; i < idx.length; i += 3) for (const j of [1, 2]) { const a = root(ids[idx[i]]), b = root(ids[idx[i + j]]); if (a !== b) up.set(a, b); }
  const span = new Map(); for (let i = 0; i < p.count; i++) { const r = root(ids[i]), z = p.getZ(i), s = span.get(r) || [z, z]; span.set(r, [Math.min(s[0], z), Math.max(s[1], z)]); }
  const wide = Math.max(...[...span.values()].map(s => s[1])) * 0.05, keep = []; for (let i = 0; i < idx.length; i += 3) { const s = span.get(root(ids[idx[i]])); if (s[0] < -wide && s[1] > wide) keep.push(idx[i], idx[i + 1], idx[i + 2]); }
  const out = geo.clone(); out.setIndex(keep); const used = [...new Set(keep)], pos = new Float32Array(p.array.length).fill(0), first = used[0];
  // the box is measured from all points, so park the unused ones on a used one
  for (let i = 0; i < p.count; i++) { const k = i * 3, j = first; pos[k] = p.getX(j); pos[k + 1] = p.getY(j); pos[k + 2] = p.getZ(j); } for (const i of used) { pos[i * 3] = p.getX(i); pos[i * 3 + 1] = p.getY(i); pos[i * 3 + 2] = p.getZ(i); }
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}
