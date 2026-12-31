// Loads the art and sound by slot name (public/assets/asset-paths.json), so files can be swapped without code changes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

const BASE = 'public/assets/';
let paths = {};
export const models = {};
export const url = (slot, i = 0) => BASE + paths[slot][i];

const FULL = new Set(['cat-head', 'cat-body', 'grandma']);

/** Fewer triangles for tablets: this kit's small props come with 10,000 to 20,000 each. */
function simplify(mesh, ratio) {
  const g = mesh.geometry;
  if (!g.index || g.index.count < 1500) return;
  const index = new Uint32Array(g.index.array), pos = new Float32Array(g.attributes.position.array), nor = new Float32Array(g.attributes.normal.array);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, nor, 3, [0.4, 0.4, 0.4], null, Math.floor(index.length * ratio / 3) * 3, 0.012);
  g.setIndex(new THREE.BufferAttribute(out, 1));
}

export async function loadAll(onProgress) {
  paths = await (await fetch(BASE + 'asset-paths.json')).json();
  await MeshoptSimplifier.ready;
  const loader = new GLTFLoader();
  const slots = Object.keys(paths).filter((s) => paths[s][0].endsWith('.glb'));
  const font = new FontFace('Cheese', `url(${url('font')})`);
  const jobs = slots.map(async (slot) => {
    const gltf = await loader.loadAsync(url(slot));
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!FULL.has(slot)) simplify(o, 0.4);
      const glass = o.material.transparent;
      o.castShadow = !glass;
      o.receiveShadow = !glass;
      if (glass) o.material.depthWrite = false;
      if (o.material.map) o.material.map.anisotropy = 4;
    });
    models[slot] = gltf;
  });
  jobs.push(font.load().then((f) => document.fonts.add(f)));
  let done = 0;
  await Promise.all(jobs.map((j) => j.then(() => onProgress(++done / jobs.length))));
}

export const copy = (slot) => models[slot].scene.clone(true);

export function texture(slot, i = 0, color = false) {
  const t = new THREE.TextureLoader().load(url(slot, i));
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One of the icons as a texture in one color, for hearts, stars and arrows in the room. */
export async function iconTexture(slot, color) {
  const svg = (await (await fetch(url(slot))).text()).replace(/currentColor/g, color).replace(/<svg /, `<svg fill="${color}" `);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), k = Math.min(104 / (img.width || 1), 104 / (img.height || 1)), w = img.width * k, h = img.height * k;
  x.drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
