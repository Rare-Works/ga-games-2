// The garden and the show stage, built from the placed models.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from '../vendor/addons/environments/RoomEnvironment.js';

export const STAGE = new THREE.Vector3(60, 0, 0);
export const SPOT = {
  home: [0, .35, 0], bowl: [1.55, .95], eat: [1.74, .3, 0], bed: [-1.75, .7], bedYaw: .55, tub: [2.05, -1.05], tubIn: [2.0, -.98, -.75], tubOut: [1.1, .1, 0],
};
const names = ['puppy', 'dog-bed', 'dog-house', 'dog-bowl', 'dog-bone', 'ball', 'bathtub', 'sponge-bucket', 'fence', 'apple-tree', 'birch-tree', 'bush', 'cottage', 'flower-pot', 'rose', 'lavender', 'hydrangea', 'toy-box', 'heart', 'star', 'trophy', 'medal', 'stage', 'clouds', 'bunting', 'grass-clump', 'stepping-stones', 'balloons', 'arbor', 'rubber-duck', 'foam'];
export const FRIENDS = ['cat', 'rabbit', 'duck', 'pig', 'bear', 'penguin', 'sheep', 'puppy'];

export async function loadModels() {
  const l = new GLTFLoader(), out = {};
  await Promise.all([...names, ...FRIENDS.map((f) => 'friend-' + f)].map(async (n) => {
    const g = out[n] = await l.loadAsync(`assets/models/${n}.glb`);
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.metalness = Math.min(o.material.metalness, .6); } });
  }));
  return out;
}

// Keeps the loose pieces of a model for which keep(center, size) is true.
export function pieces(gltf, keep) {
  const group = new THREE.Group(); gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), p = geo.attributes.position, idx = geo.index.array, key = new Map(), weld = [];
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join(); if (!key.has(k)) key.set(k, key.size); weld.push(key.get(k)); }
    const up = Array.from({ length: key.size }, (_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    for (let i = 0; i < idx.length; i += 3) { up[find(weld[idx[i]])] = find(weld[idx[i + 1]]); up[find(weld[idx[i + 1]])] = find(weld[idx[i + 2]]); }
    const box = {}, v = new THREE.Vector3(), c = new THREE.Vector3(), s = new THREE.Vector3(), yes = {};
    for (let i = 0; i < p.count; i++) (box[find(weld[i])] ||= new THREE.Box3()).expandByPoint(v.fromBufferAttribute(p, i));
    for (const r in box) yes[r] = keep(box[r].getCenter(c), box[r].getSize(s));
    const list = []; for (let i = 0; i < idx.length; i += 3) if (yes[find(weld[idx[i]])]) list.push(idx[i], idx[i + 1], idx[i + 2]);
    if (!list.length) return;
    geo.setIndex(list); const m = new THREE.Mesh(geo, o.material); m.castShadow = m.receiveShadow = true; group.add(m);
  });
  const b = new THREE.Box3(), v = new THREE.Vector3(); // put it on its own middle
  group.traverse((o) => { if (o.isMesh) for (const i of new Set(o.geometry.index.array)) b.expandByPoint(v.fromBufferAttribute(o.geometry.attributes.position, i)); });
  const c = b.getCenter(new THREE.Vector3()); group.children.forEach((m) => { m.geometry.translate(-c.x, -c.y, -c.z); m.geometry.computeBoundingSphere(); });
  return group;
}

export function buildWorld(renderer, M) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#a9def5'); scene.fog = new THREE.Fog('#bfe8f7', 14, 46);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
  const hemi = new THREE.HemisphereLight('#ffffff', '#a6d59b', 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d2', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 }); scene.add(sun, sun.target);

  const lawn = new THREE.TextureLoader().load('assets/sprites/lawn.webp'); lawn.colorSpace = THREE.SRGBColorSpace; lawn.wrapS = lawn.wrapT = THREE.RepeatWrapping; lawn.repeat.set(58, 58); lawn.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(75, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: lawn, color: '#cdf59b', roughness: 1, envMapIntensity: .4 })); ground.receiveShadow = true; scene.add(ground);

  const put = (n, x, z, yaw = 0, s = 1, y = 0) => { const o = M[n].scene.clone(); const h = new THREE.Group(); h.add(o); h.position.set(x, y, z); h.rotation.y = yaw; h.scale.setScalar(s); scene.add(h); return h; };
  const things = {};
  things.house = put('dog-house', -2.45, -1.35, .55, 1.25);
  things.bowl = put('dog-bowl', ...SPOT.bowl, 0, 1.35);
  things.bed = put('dog-bed', ...SPOT.bed, SPOT.bedYaw, 1.8);
  things.tub = put('bathtub', ...SPOT.tub, -.2, .85);
  things.bucket = put('sponge-bucket', 3.05, -.45, -.5, 1.1);
  things.toys = put('toy-box', .75, -2.25, -.15, 1.05);
  things.ball = put('ball', .55, -1.45, 0, 2);
  const duck = put('rubber-duck', 2.62, -.92, -.6, 1.7, .5); things.duck = duck;
  const foam = pieces(M.foam, (c, s) => s.y > .01 && s.x < .3 && !(c.x > .15 && c.z > 0 && s.y < .06)); foam.scale.set(1.35, 1.2, .8); foam.position.set(SPOT.tub[0], .37, SPOT.tub[1] + .06); foam.rotation.y = -.2; foam.visible = false; scene.add(foam); things.foam = foam;
  things.sponge = pieces(M['sponge-bucket'], (c) => c.x > .07 && c.y < .06 && c.z > .05); things.sponge.scale.setScalar(1.2); things.sponge.visible = false; scene.add(things.sponge);
  const bone = things.bone = pieces(M['dog-bone'], (c, s) => s.x > .15); bone.visible = false; scene.add(bone);

  for (const x of [-4.95, -2.92, 2.92, 4.95]) put('fence', x, -3.1);
  for (const z of [-2.05, 0, 2.05]) { put('fence', -5.95, z, Math.PI / 2); put('fence', 5.95, z, Math.PI / 2); }
  put('arbor', 0, -3.1, 0, 1.08); put('stepping-stones', 0, -5.1, Math.PI / 2, 1.25);
  put('stepping-stones', 0, -7.7, Math.PI / 2, 1.25); put('cottage', 0, -14.5, 0, 1.05);
  put('apple-tree', -5.6, -6.2, 0, 1.1); put('birch-tree', 5.4, -6.4, 1, .9); put('birch-tree', 8.6, -9, 2.4, 1); put('apple-tree', 11, -13, 2, 1.4); put('apple-tree', -11.5, -12, 1, 1.5); put('birch-tree', -8.8, -9.5, 0, 1);
  [[-4.6, -2.45, 1.1], [4.75, -2.35, 1], [-3.7, -4.3, 1.4], [3.4, -4.4, 1.3], [-7, -4.6, 1.5], [7.4, -4.6, 1.6], [-5.6, -11, 1.6], [5.7, -11.3, 1.7]].forEach(([x, z, s], i) => put('bush', x, z, i * 1.9, s));
  put('hydrangea', -1.35, -2.75, 0, .85); put('rose', 1.75, -2.75, 1, .9); put('lavender', 3.7, -2.55, 0, 1); put('lavender', -3.75, -2.5, 2, 1); put('hydrangea', 5.1, -1.2, 2, .9); put('rose', -5.2, -.9, 0, .95);
  put('flower-pot', -1.62, -.72, 0, 1.15); put('flower-pot', 3.55, -1.6, 2, 1.2);
  [[-3.5, .5], [-.95, -1.95], [3.6, .9], [-4.6, .9], [4.6, .4], [1.5, -5], [-2, -5.5]].forEach(([x, z], i) => put('grass-clump', x, z, i * 2, .5 + (i % 3) * .12));
  const clouds = []; const puffs = pieces(M.clouds, (c, s) => s.x > .4 && s.y > .2 && c.z < .1 && c.y < .3);
  [[-13, 10, -30, 9], [6, 12.5, -36, 11], [19, 9.5, -31, 9], [-26, 13, -36, 12], [50, 12, -30, 9], [66, 14, -34, 11], [78, 10, -30, 8]].forEach(([x, y, z, s]) => { const c = puffs.clone(); c.position.set(x, y, z); c.scale.setScalar(s); c.traverse((o) => { o.castShadow = false; if (o.isMesh) { o.material = o.material.clone(); o.material.fog = false; o.material.emissive.set('#cfe9f5'); o.material.emissiveIntensity = .35; } }); scene.add(c); clouds.push(c); });

  // the show
  const sx = STAGE.x; const st = things.stage = put('stage', sx, 0, 0, 1.15); st.updateMatrixWorld(true);
  put('bunting', sx - 3.9, 1, .5, 1.3); put('bunting', sx + 3.9, 1, -.5, 1.3); put('balloons', sx - 2.95, 1.75, 0, 1.1); put('balloons', sx + 2.95, 1.75, 2, 1.1);
  put('apple-tree', sx - 7, -5, 0, 1.3); put('apple-tree', sx + 7, -5, 2, 1.3); put('bush', sx - 4.3, -1.4, 0, 1.4); put('bush', sx + 4.3, -1.4, 2, 1.4); put('birch-tree', sx - 4.5, -5.5, 1, 1.1); put('birch-tree', sx + 4.4, -6, 1, 1.1);
  const ray = new THREE.Raycaster(new THREE.Vector3(sx, 2, 1.0), new THREE.Vector3(0, -1, 0)); STAGE.y = ray.intersectObject(st, true)[0]?.point.y ?? .93; STAGE.z = .62;
  const row = [['bear', -2.25, 4.0], ['rabbit', -1.5, 4.2], ['pig', -.75, 4.05], ['cat', 0, 4.25], ['duck', .72, 4.1], ['penguin', 1.45, 4.2], ['sheep', 2.25, 4.0], ['puppy', -2.95, 3.6]];
  const crowd = row.map(([n, x, z], i) => { const o = put('friend-' + n, sx + x, z - 1.45, Math.PI - x * .16, n === 'sheep' ? 1.15 : 1.45); o.userData.seed = i * 1.7; return o; });
  const show = (n) => { crowd.forEach((o, i) => { o.visible = [3, 1, 5, 2, 4, 0, 6, 7].indexOf(i) < n; }); };
  const aimSun = (v) => { sun.target.position.copy(v); sun.position.copy(v).add(new THREE.Vector3(3.4, 8, 5)); }; aimSun(new THREE.Vector3());
  return { scene, sun, hemi, things, clouds, crowd, show, aimSun, ground };
}
