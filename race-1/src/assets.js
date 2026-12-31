// Loads the art that the game-assets tool placed in public/assets, and recolors its palettes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const BASE = 'public/assets/';
const loader = new GLTFLoader();
const gltf = {};
export const still = {}; // name -> { geometry, material, size, box }
export const fx = {};
// the effect pictures come light on black: turn the light into see-through white
function glow(t) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = t.image.width; c.height = t.image.height; x.drawImage(t.image, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = Math.min(255, Math.max(d.data[i], d.data[i + 1], d.data[i + 2]) * 1.25); d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; } x.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
}

const STILLS = ['aisle-sign', 'arrow', 'ball-red', 'ball-blue', 'ball-green', 'bottle-return', 'cart', 'checkout', 'clothing-rack', 'coin', 'column', 'cone',
  'display-bread', 'display-cans', 'display-flowers', 'display-fruit', 'fence', 'floor', 'food-bag', 'food-baguette', 'food-banana', 'food-carton', 'food-cheese',
  'food-cupcake', 'food-donut', 'food-pie', 'food-pineapple', 'food-popsicle', 'food-pumpkin', 'food-soda', 'food-watermelon',
  'freezer-tall', 'gacha', 'hand-truck', 'lamp', 'ramp', 'shelf-bags', 'shelf-boxes', 'shelf-end', 'toy-bunny', 'toy-duck', 'toy-elephant',
  'toy-giraffe', 'toy-panda', 'trophy', 'wall', 'wall-window', 'wet-sign', 'yarn'];
const PEOPLE = ['granny-dot', 'granny-olga', 'granny-pep', 'granny-babs', 'granny-edna', 'granny-wilma', 'staff-cashier', 'staff-clerk', 'staff-manager'];

function flat(material) {
  return new THREE.MeshLambertMaterial({ map: material.map || null, color: material.color, vertexColors: material.vertexColors, side: material.side,
    transparent: material.transparent, opacity: material.opacity });
}

// One geometry per look for a still model, so hundreds of shelves cost one draw.
function bake(name, scene) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.clone();
    if (o.isSkinnedMesh) { g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(o.matrixWorld);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(g);
  });
  const parts = [];
  for (const [m, list] of groups) parts.push({ geometry: list.length > 1 ? mergeGeometries(list) : list[0], material: flat(m) });
  const box = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); }
  still[name] = { parts, box, size: box.getSize(new THREE.Vector3()) };
}

export async function loadAll(onStep) {
  const names = [...STILLS, ...PEOPLE];
  let done = 0;
  const tex = new THREE.TextureLoader();
  await Promise.all([
    ...names.map(async (n) => {
      gltf[n] = await loader.loadAsync(BASE + 'models/' + n + '.glb');
      if (STILLS.includes(n)) bake(n, gltf[n].scene);
      onStep(++done / names.length);
    }),
    ...['puff', 'star', 'spark', 'circle'].map(async (n) => { fx[n] = glow(await tex.loadAsync(BASE + 'effects/fx-' + n + '.png')); fx[n].colorSpace = THREE.SRGBColorSpace; }),
  ]);
}

// A still model as one object. size: how high (or how long, with axis) it should be in the game.
export function model(name, size, axis = 'y') {
  const s = still[name], g = new THREE.Group();
  for (const p of s.parts) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = true; g.add(m); }
  if (size) g.scale.setScalar(size / s.size[axis]);
  return g;
}

function paint(texture, change) {
  const img = texture.image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  change(x, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.flipY = texture.flipY; t.colorSpace = texture.colorSpace; t.wrapS = texture.wrapS; t.wrapT = texture.wrapT;
  t.magFilter = texture.magFilter; t.minFilter = texture.minFilter;
  return t;
}

const rgb = (hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];

// The people's texture is a palette of 32 x 128 px cells. tints: { 'column,row': color }
export function person(name, tints = {}) {
  const src = gltf[name], root = cloneSkinned(src.scene);
  let mesh;
  root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  const map = paint(mesh.material.map, (x) => {
    for (const [cell, color] of Object.entries(tints)) {
      const [c, r] = cell.split(',').map(Number), [R, G, B] = rgb(color);
      const g = x.createLinearGradient(0, r * 128, 0, r * 128 + 128);
      g.addColorStop(0, `rgb(${R},${G},${B})`); g.addColorStop(1, `rgb(${R * 0.72 | 0},${G * 0.72 | 0},${B * 0.75 | 0})`);
      x.fillStyle = g; x.fillRect(c * 32, r * 128, 32, 128);
    }
  });
  mesh.material = new THREE.MeshLambertMaterial({ map });
  mesh.castShadow = true; mesh.frustumCulled = false;
  // The bones have random names; the shape of the skeleton tells which is which.
  const top = mesh.skeleton.bones.find((b) => !b.parent.isBone);
  const hips = top.children.length === 1 ? top.children[0] : top;
  const kids = (b) => b.children.filter((k) => k.isBone);
  const chest = kids(hips).find((b) => Math.abs(b.position.x) < 0.1);
  const legs = kids(hips).filter((b) => b !== chest).sort((a, b) => b.position.x - a.position.x);
  const neck = kids(chest).find((b) => Math.abs(b.position.x) < 0.1);
  const arms = kids(chest).filter((b) => b !== neck).sort((a, b) => b.position.x - a.position.x);
  const clips = Object.fromEntries(src.animations.map((a) => [a.name, a]));
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const [k, a] of Object.entries(clips)) actions[k] = mixer.clipAction(a);
  root.scale.multiplyScalar(11);
  return { root, mesh, mixer, actions, bones: { hips, chest, neck, head: kids(neck)[0], armL: arms[0], armR: arms[1], handL: kids(arms[0])[0], handR: kids(arms[1])[0], legL: legs[0], legR: legs[1] } };
}

// The same cart in every color: greys take the cart color, the green handle takes the accent.
export function cart(color, accent) {
  const s = still.cart, [r, g, b] = rgb(color), [ar, ag, ab] = rgb(accent);
  const map = paint(s.parts[0].material.map, (x, w, h) => {
    const d = x.getImageData(0, 0, w, h), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const R = a[i], G = a[i + 1], B = a[i + 2], hi = Math.max(R, G, B), lo = Math.min(R, G, B);
      if (G === hi && hi - lo > 50) { const k = hi / 215; a[i] = Math.min(255, ar * k); a[i + 1] = Math.min(255, ag * k); a[i + 2] = Math.min(255, ab * k); }
      else if (hi > 140 && B >= R) { const k = Math.min(1.1, hi / 225); a[i] = Math.min(255, r * k); a[i + 1] = Math.min(255, g * k); a[i + 2] = Math.min(255, b * k); }
    }
    x.putImageData(d, 0, 0);
  });
  const m = new THREE.Mesh(s.parts[0].geometry, new THREE.MeshLambertMaterial({ map }));
  m.castShadow = true; m.scale.setScalar(3);
  return m;
}

// The shop floor tile, cut out of the kit's palette picture so it can fade cleanly far away.
export function floorTexture() {
  const img = still.floor.parts[0].material.map.image, c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, 128 * img.width / 512, 128 * img.height / 512, 0, 0, 128, 128);
  const d = x.getImageData(0, 0, 128, 128), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const v = Math.min(255, (a[i] + a[i + 1] + a[i + 2]) / 3 * 1.62); a[i] = a[i + 1] = a[i + 2] = v; }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
