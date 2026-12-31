// Loads the models and pictures.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = 'public/assets/';
export const models = {};
export const textures = {};

const MODELS = ['dragon', 'pizza', 'bird-parrot', 'bird-flamingo', 'bird-stork', 'chef', 'kid-boy', 'kid-teddy', 'kid-pinwheel', 'grandma', 'traveller',
  'building-a', 'building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g', 'building-h', 'ground', 'bush', 'bench', 'streetlight',
  'road-straight', 'road-junction', 'car-hatchback', 'car-taxi', 'car-sedan', 'tree-a', 'tree-b', 'cloud-big', 'cloud-small', 'hills-a', 'hills-b', 'mountain'];

async function retry(job) {
  try { return await job(); } catch { return job(); }
}

export async function loadAll(progress) {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(MODELS.map(async (name) => {
    models[name] = await retry(() => loader.loadAsync(`${BASE}models/${name}.glb`));
    progress(++done / MODELS.length);
  }));
  const tex = new THREE.TextureLoader();
  textures.puff = await tex.loadAsync(BASE + 'effects/puff.png');
  textures.star = await starTexture();
}

// the star icon as a picture that can be tinted
async function starTexture() {
  const svg = (await (await fetch(BASE + 'ui/icon-star.svg')).text()).replace(/currentColor/g, '#fff');
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  c.getContext('2d').drawImage(img, 2, 2, 60, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// One geometry and one material for a model that never moves its parts (the city set shares one color picture).
const merged = {};
export function solid(name) {
  if (merged[name]) return merged[name];
  const root = models[name].scene;
  root.updateMatrixWorld(true);
  const geos = [];
  let material;
  root.traverse((o) => {
    if (!o.isMesh) return;
    material = o.material;
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const g = new THREE.BufferGeometry();
    for (const key of ['position', 'normal', 'uv']) if (src.attributes[key]) g.setAttribute(key, src.attributes[key]);
    geos.push(g.applyMatrix4(o.matrixWorld));
  });
  const geometry = mergeGeometries(geos);
  geometry.computeBoundingBox();
  return (merged[name] = { geometry, material });
}
