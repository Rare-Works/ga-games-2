// Loads the models and pictures, and hands out copies of them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const models = {};
const textures = {};
export const pictures = {}; // small pictures of models, for buttons

// Packs come lit, unlit, shiny and dull: one simple material for all keeps one look.
const TINT = { cactus: [2.6, 3.4, 2.4], gear: [6.5, 4.6, 1.2], cage: [1.6, 1.6, 1.8] };
function toyMaterial(old, slot) {
  const m = new THREE.MeshLambertMaterial({ map: old.map, color: old.color, vertexColors: old.vertexColors, side: old.side });
  const tint = TINT[slot];
  if (tint) m.color.setRGB(m.color.r * tint[0], m.color.g * tint[1], m.color.b * tint[2]);
  return m;
}

const gltf = new GLTFLoader();
export async function loadModel(slot) {
  const { scene, animations } = await gltf.loadAsync(`assets/models/${slot}.glb`);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    o.material = Array.isArray(o.material) ? o.material.map((m) => toyMaterial(m, slot)) : toyMaterial(o.material, slot);
    o.castShadow = o.receiveShadow = true;
    if (o.isSkinnedMesh) o.frustumCulled = false;
  });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  models[slot] = { scene, animations, box };
}

const texLoader = new THREE.TextureLoader();
export async function loadTexture(name, url) {
  const t = await texLoader.loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  textures[name] = t;
}
export const texture = (name) => textures[name];

// A model standing on the floor, centered, this many metres high.
export function prop(slot, height) {
  const { scene, box } = models[slot];
  const inner = scene.clone();
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  inner.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
  const holder = new THREE.Group();
  holder.add(inner);
  holder.scale.setScalar(height / size.y);
  const root = new THREE.Group();
  root.add(holder);
  return root;
}

// Many copies of one model in as few draws as it has parts.
export function scatter(slot, height, places) {
  const sample = prop(slot, height);
  sample.updateMatrixWorld(true);
  const group = new THREE.Group();
  const at = new THREE.Object3D();
  sample.traverse((o) => {
    if (!o.isMesh) return;
    const inst = new THREE.InstancedMesh(o.geometry, o.material, places.length);
    places.forEach((p, i) => {
      at.position.set(p.x, 0, p.z);
      at.rotation.y = p.turn;
      at.scale.setScalar(p.size);
      at.updateMatrix();
      inst.setMatrixAt(i, at.matrix.clone().multiply(o.matrixWorld));
    });
    inst.castShadow = height > 0.8;
    inst.receiveShadow = true;
    group.add(inst);
  });
  return group;
}

const DINO_SCALE = 0.36;

// A dinosaur or robot with its own bones, clips and colors.
export class Actor {
  constructor(slot, height) {
    const { scene, animations, box } = models[slot];
    this.root = new THREE.Group();
    this.body = SkeletonUtils.clone(scene);
    this.scale = height ? height / (box.max.y - box.min.y) : DINO_SCALE;
    this.height = (box.max.y - box.min.y) * this.scale;
    this.body.scale.multiplyScalar(this.scale);
    this.root.add(this.body);
    this.materials = [];
    this.body.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      this.materials.push(o.material);
    });
    this.mixer = new THREE.AnimationMixer(this.body);
    this.clips = {};
    for (const c of animations) this.clips[c.name.toLowerCase()] = this.mixer.clipAction(c);
    this.playing = null;
    this.glow = 0;
  }

  play(name, { once = false, speed = 1, seconds = 0, fade = 0.15, restart = false } = {}) {
    const next = this.clips[name];
    if (!next) throw new Error(`No clip ${name}`);
    next.timeScale = seconds ? next.getClip().duration / seconds : speed;
    if (this.playing === next && !restart) return;
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    if (this.playing && this.playing !== next) next.crossFadeFrom(this.playing, fade, false);
    next.play();
    this.playing = next;
  }

  setGlow(color, amount) {
    if (amount === 0 && this.glow === 0) return;
    this.glow = amount;
    for (const m of this.materials) m.emissive.set(color).multiplyScalar(amount);
  }

  update(dt) { this.mixer.update(dt); }

  dispose() {
    this.root.removeFromParent();
    this.mixer.stopAllAction();
    for (const m of this.materials) m.dispose();
    this.body.traverse((o) => o.skeleton?.dispose());
  }
}

// Take the small pictures once, with a throwaway renderer.
export function takePictures(list) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(256, 256);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#b8a890', 2.4));
  const sun = new THREE.DirectionalLight('#ffffff', 2.4);
  sun.position.set(2, 4, 5);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  for (const { name, slot, turn = 0, tint, actor, tilt = 0.18 } of list) {
    let obj;
    let a;
    if (actor) {
      a = new Actor(slot, slot.startsWith('robot') ? 2 : 0);
      a.play('idle');
      a.update(0.1);
      obj = a.root;
    } else obj = prop(slot, 2);
    const undo = [];
    if (tint) obj.traverse((o) => { if (o.isMesh) { undo.push([o, o.material]); o.material = o.material.clone(); o.material.color.set(tint); } });
    obj.rotation.y = turn;
    scene.add(obj);
    obj.updateMatrixWorld(true);
    const ball = new THREE.Box3().setFromObject(obj, true).getBoundingSphere(new THREE.Sphere());
    const far = (ball.radius * 0.76) / Math.sin(THREE.MathUtils.degToRad(12));
    camera.position.set(ball.center.x, ball.center.y + Math.sin(tilt) * far, ball.center.z + Math.cos(tilt) * far);
    camera.lookAt(ball.center);
    renderer.render(scene, camera);
    pictures[name] = renderer.domElement.toDataURL('image/webp', 0.9);
    scene.remove(obj);
    for (const [o, m] of undo) o.material = m;
    a?.dispose();
  }
  renderer.dispose();
  renderer.forceContextLoss();
}
