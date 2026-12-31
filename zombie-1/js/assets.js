// Loads the art of one look and hands out ready-sized props and characters.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const RAD = Math.PI / 180;
const gltf = new GLTFLoader();
const images = new THREE.TextureLoader();

// Old consoles rounded every corner of a model to whole pixels. This does the same in the vertex shader.
const wobble = (material) => {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec2 grid = vec2(200.0, 120.0);
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * grid + 0.5) / grid * gl_Position.w;`);
  };
};

export class LookAssets {
  constructor(id, look) {
    this.id = id;
    this.look = look;
    this.base = `assets/options/${id}/`;
    this.models = {};
    this.textures = {};
    this.templates = {};
    this.measures = {};
    this.icons = {};
  }

  async load(renderer, onProgress) {
    const paths = await (await fetch(`${this.base}asset-paths.json`)).json();
    const jobs = [];
    for (const [slot, files] of Object.entries(paths)) {
      if (files[0].startsWith('models/')) jobs.push(() => this.loadModel(slot, files[0]));
      if (files[0].startsWith('textures/')) jobs.push(() => this.loadTexture(slot, files));
    }
    jobs.push(async () => {
      const face = await new FontFace(`look-${this.id}`, `url(${this.base}fonts/font.otf)`).load();
      document.fonts.add(face);
    });
    let done = 0;
    await Promise.all(jobs.map(async (job) => { await job(); onProgress(++done / jobs.length); }));
    this.makeIcons(renderer);
  }

  async loadModel(slot, file) {
    const data = await gltf.loadAsync(this.base + file);
    const fix = this.look.fix[slot] || {};
    data.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.material = Array.isArray(o.material) ? o.material.map((m) => this.treat(m)) : this.treat(o.material);
    });
    if (fix.glass) data.scene.traverse((o) => {
      if (o.isMesh && o.material.transmission > 0) {
        Object.assign(o.material, { transmission: 0, transparent: true, opacity: 0.3, depthWrite: false });
        o.castShadow = false;
      }
    });
    if (fix.drop === 'big') this.dropBackdrop(data.scene);
    if (fix.only === 'left') this.keepLeft(data.scene);
    if (fix.merge) this.merge(data.scene);
    this.models[slot] = data;
  }

  // Some files hold a black backdrop behind the thing itself.
  dropBackdrop(scene) {
    scene.updateMatrixWorld(true);
    const sized = [];
    scene.traverse((o) => { if (o.isMesh) sized.push([o, new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).length()]); });
    const [biggest] = sized.sort((a, b) => b[1] - a[1])[0];
    biggest.removeFromParent();
  }

  // Others hold a whole collection in a row: keep the leftmost group.
  keepLeft(scene) {
    scene.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(scene);
    const limit = all.min.x + (all.max.x - all.min.x) * 0.25;
    const out = [];
    scene.traverse((o) => { if (o.isMesh && new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).x > limit) out.push(o); });
    out.forEach((o) => o.removeFromParent());
  }

  // Many small parts that never move on their own become one mesh for each material.
  merge(scene) {
    scene.updateMatrixWorld(true);
    const sets = new Map();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      sets.set(o.material, [...(sets.get(o.material) || []), g.index ? g.toNonIndexed() : g]);
    });
    scene.clear();
    for (const [material, list] of sets) {
      const m = new THREE.Mesh(mergeGeometries(list), material);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    }
  }

  treat(source) {
    if (!this.look.render.crunchy) {
      const max = this.anisotropy || 4;
      for (const key of ['map', 'normalMap']) if (source[key]) source[key].anisotropy = max;
      return source;
    }
    const m = new THREE.MeshLambertMaterial({
      map: source.map, color: source.color, ...(source.emissive && { emissive: source.emissive, emissiveMap: source.emissiveMap, emissiveIntensity: source.emissiveIntensity }),
      side: source.side, transparent: source.transparent, opacity: source.opacity, alphaTest: source.transparent ? 0.4 : source.alphaTest,
      vertexColors: source.vertexColors, name: source.name,
    });
    if (m.map) this.pixelate(m.map);
    wobble(m);
    return m;
  }

  pixelate(texture) {
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestMipmapLinearFilter;
    texture.needsUpdate = true;
  }

  async loadTexture(slot, files) {
    const wanted = this.look.render.crunchy ? ['color'] : ['color', 'normal', 'roughness', 'ao'];
    const set = {};
    await Promise.all(files.map(async (file) => {
      const kind = file.split('/').pop().split('.')[0];
      if (!wanted.includes(kind)) return;
      const t = await images.loadAsync(this.base + file);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (kind === 'color') t.colorSpace = THREE.SRGBColorSpace;
      if (this.look.render.crunchy) this.pixelate(t); else t.anisotropy = 8;
      set[kind] = t;
    }));
    this.textures[slot] = set;
  }

  // A flat surface material whose texture repeats every "size" metres. UVs of the shells are in metres.
  surface(slot, size, extra = {}) {
    const set = this.textures[slot];
    const use = (t) => {
      if (!t) return null;
      const c = t.clone();
      c.repeat.set(1 / size, 1 / size);
      c.needsUpdate = true;
      return c;
    };
    if (this.look.render.crunchy) {
      const m = new THREE.MeshLambertMaterial({ map: use(set.color), ...extra });
      return m;
    }
    return new THREE.MeshStandardMaterial({ map: use(set.color), normalMap: use(set.normal), roughnessMap: use(set.roughness), aoMap: use(set.ao), ...extra });
  }

  // A prop scaled to fit a box, standing on y 0 (or hanging from it), front towards +z.
  prop(slot, w, d, h) {
    const key = `${slot}|${w}|${d}|${h}`;
    if (!this.templates[key]) this.templates[key] = this.buildProp(slot, w, d, h);
    return this.templates[key].clone();
  }

  buildProp(slot, w, d, h) {
    const fix = this.look.fix[slot] || {};
    const holder = new THREE.Group();
    if (fix.stack) {
      const [low, high] = fix.stack;
      const base = this.prop(low, w, d, h * 0.62);
      const top = this.prop(high, w * 0.6, d, h * 0.42);
      base.updateMatrixWorld(true);
      top.position.y = new THREE.Box3().setFromObject(base).max.y;
      top.name = 'turns';
      holder.add(base, top);
      return holder;
    }
    const source = this.models[fix.from || slot];
    if (!source) throw new Error(`No model "${slot}" in look ${this.id}`);
    const body = fix.still ? cloneSkinned(source.scene) : source.scene.clone();
    if (fix.still) this.pose(body, source.animations, fix.still);
    const turn = new THREE.Group();
    turn.rotation.y = (fix.yaw || 0) * RAD;
    turn.add(body);
    holder.add(turn);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder, !!fix.still);
    const size = box.getSize(new THREE.Vector3());
    const mid = box.getCenter(new THREE.Vector3());
    const s = Math.min(w / size.x, d / size.z, h / size.y);
    turn.scale.setScalar(s);
    turn.position.set(-mid.x * s, (fix.hang ? -box.max.y : -box.min.y) * s, -mid.z * s);
    return holder;
  }

  pose(body, animations, name) {
    const mixer = new THREE.AnimationMixer(body);
    mixer.clipAction(this.findClip(animations, name)).play();
    mixer.setTime(0.2);
  }

  findClip(animations, name) {
    const last = (c) => c.name.split('|').pop();
    const clip = animations.find((c) => last(c) === name);
    if (!clip) throw new Error(`No clip "${name}" in look ${this.id}: ${animations.map((c) => c.name)}`);
    return clip;
  }

  // A living copy of a character: its root stands on the floor and faces +z.
  character(slot, variant = 0) {
    const cfg = this.look.actors[slot];
    const source = this.models[slot];
    const body = cloneSkinned(source.scene);
    const keep = cfg.keep && cfg.keep[variant % cfg.keep.length];
    if (keep) {
      const out = [];
      body.traverse((o) => { if (o.isMesh && o.material.name !== keep) out.push(o); });
      out.forEach((o) => o.removeFromParent());
    }
    body.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      if (cfg.tint) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(cfg.tint)); }
    });
    const clips = {};
    for (const [move, name] of Object.entries(cfg.clips)) clips[move] = this.findClip(source.animations, name);
    const key = `${slot}|${keep || ''}`;
    if (!this.measures[key]) {
      this.pose(body, source.animations, cfg.clips.idle);
      body.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(body, true);
      this.measures[key] = { s: cfg.h / (box.max.y - box.min.y), y: box.min.y, x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2 };
    }
    const m = this.measures[key];
    const root = new THREE.Group();
    const lean = new THREE.Group();
    const inner = new THREE.Group();
    inner.scale.setScalar(m.s);
    inner.position.set(-m.x * m.s, -m.y * m.s, -m.z * m.s);
    inner.add(body);
    lean.add(inner);
    root.add(lean);
    return { root, lean, body, clips, cfg };
  }

  // Pictures of the things you can carry, drawn from the same models.
  makeIcons(renderer) {
    const size = 192;
    const target = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x776655, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    cam.position.set(1.4, 1.5, 2.6);
    cam.lookAt(0, 0, 0);
    const pixels = new Uint8Array(size * size * 4);
    const old = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    for (const slot of ['gun', 'knife', 'ammo', 'herb', 'medicine', 'key-1', 'key-2']) {
      const thing = this.prop(slot, 1.2, 1.2, 1.2);
      if (slot === 'knife') thing.rotation.z = -0.8;
      if (slot.startsWith('key')) thing.rotation.set(0.7, 0.4, 0);
      const holder = new THREE.Group();
      holder.add(thing);
      scene.add(holder);
      holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(holder);
      const mid = box.getCenter(new THREE.Vector3());
      const s = 1.6 / box.getSize(new THREE.Vector3()).length();
      holder.scale.setScalar(s);
      holder.position.copy(mid).multiplyScalar(-s);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      scene.remove(holder);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      const image = ctx.createImageData(size, size);
      const row = size * 4;
      for (let y = 0; y < size; y++) image.data.set(pixels.subarray((size - 1 - y) * row, (size - y) * row), y * row);
      ctx.putImageData(image, 0, 0);
      this.icons[slot] = canvas.toDataURL();
    }
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(old);
    target.dispose();
  }
}
