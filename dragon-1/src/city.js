// Builds the city: a grid of roads with blocks between them, hills around it, clouds above.
import * as THREE from 'three';
import { solid } from './assets.js';

export const S = 4;              // how much the city set is scaled up
const T = 2 * S;                 // one tile
const BLOCKS = 7;                // blocks along each side
const N = BLOCKS * 3 + 1;        // tiles along each side: road, lot, lot, road, ...
export const HALF = N * T / 2;   // from the middle to the edge
const GRID = 8;                  // height samples across a tile

export const roofs = [];         // places a customer can stand: {x, y, z}
export let shop = null;          // the pizza shop's roof
const cars = [], clouds = [];
const heights = new Float32Array((N * GRID) ** 2);

const tileX = (i) => (i + .5) * T - HALF;

function random(seed) {          // the same city every time
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

// Heights of a building's top, seen from above, and the flattest wide spot on it.
const tops = {};
function topOf(name) {
  if (tops[name]) return tops[name];
  const { geometry } = solid(name), mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), h = [];
  for (let z = 0; z < GRID; z++) for (let x = 0; x < GRID; x++) {
    ray.set(new THREE.Vector3((x + .5) / GRID * 2 - 1, 20, (z + .5) / GRID * 2 - 1), down);
    h.push(ray.intersectObject(mesh)[0]?.point.y ?? 0);
  }
  let spot = null;
  for (let z = 1; z < GRID - 1; z++) for (let x = 1; x < GRID - 1; x++) {
    const around = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) around.push(h[(z + j) * GRID + x + i]);
    const low = Math.min(...around), rough = Math.max(...around) - low;
    const score = low - rough * 3;
    if (!spot || score > spot.score) spot = { score, x: (x + .5) / GRID * 2 - 1, y: h[z * GRID + x], z: (z + .5) / GRID * 2 - 1 };
  }
  return (tops[name] = { h, spot });
}

export function buildCity(scene) {
  const rnd = random(77), pick = (list) => list[Math.floor(rnd() * list.length)];
  const places = {};             // model name -> matrices
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (name, x, y, z, turn = 0, scale = S) => {
    m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new THREE.Vector3().setScalar(scale));
    (places[name] ??= []).push(m.clone());
  };

  // A building, size 1 fills one lot and size 2 a whole block. (tx, tz) is its first tile.
  const building = (name, tx, tz, turns, size) => {
    const x = tileX(tx) + (size - 1) * T / 2, z = tileX(tz) + (size - 1) * T / 2, angle = turns * Math.PI / 2;
    put(name, x, 0, z, angle, S * size);
    const top = topOf(name), cos = Math.round(Math.cos(angle)), sin = Math.round(Math.sin(angle)), cells = GRID * size;
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      // turn the map cell back into the model's own directions
      const wx = (i + .5) / cells * 2 - 1, wz = (j + .5) / cells * 2 - 1;
      const lx = wx * cos - wz * sin, lz = wx * sin + wz * cos;
      const h = top.h[Math.floor((lz + 1) / 2 * GRID) * GRID + Math.floor((lx + 1) / 2 * GRID)];
      heights[(tz * GRID + j) * N * GRID + tx * GRID + i] = h * S * size;
    }
    const s = top.spot;
    return { x: x + (s.x * cos + s.z * sin) * S * size, y: s.y * S * size, z: z + (-s.x * sin + s.z * cos) * S * size };
  };

  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const roadX = i % 3 === 0, roadZ = j % 3 === 0;
    if (roadX && roadZ) put('road-junction', tileX(i), 0, tileX(j));
    else if (roadX) put('road-straight', tileX(i), 0, tileX(j), 0);
    else if (roadZ) put('road-straight', tileX(i), 0, tileX(j), Math.PI / 2);
  }

  const small = ['building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g', 'building-h'];
  const tall = ['building-c', 'building-d', 'building-g', 'building-h'];
  for (let bi = 0; bi < BLOCKS; bi++) for (let bj = 0; bj < BLOCKS; bj++) {
    const tx = bi * 3 + 1, tz = bj * 3 + 1, cx = tileX(tx) + T / 2, cz = tileX(tz) + T / 2, roll = rnd();
    if (bi === 3 && bj === 3) {
      shop = building('building-a', tx, tz, 0, 2);
    } else if (roll < .2) {      // a park
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * Math.PI * 2 + rnd() * .5, r = T * (.35 + rnd() * .5);
        put(pick(['tree-a', 'tree-b']), cx + Math.cos(a) * r, .7, cz + Math.sin(a) * r, rnd() * 6, 5 + rnd() * 2.5);
        put('bush', cx + Math.cos(a + .4) * r * 1.05, .2, cz + Math.sin(a + .4) * r * 1.05, rnd() * 6, 6);
      }
      put('bench', cx, .3, cz, rnd() * 6, 6);
    } else if (roll < .42) {     // one big building
      roofs.push(building(pick(tall), tx, tz, Math.floor(rnd() * 4), 2));
    } else {                     // four small ones, shop fronts to the street
      for (let k = 0; k < 4; k++) {
        const r = building(pick(small), tx + k % 2, tz + (k >> 1), k < 2 ? 2 : 0, 1);
        if (k === Math.floor(roll * 97) % 4) roofs.push(r);
      }
    }
    for (const side of [-1, 1]) put('streetlight', cx + side * T * 1.12, .4, cz + side * T * .6, side > 0 ? 0 : Math.PI, S);
  }

  // hills and trees around the city
  for (let k = 0; k < 64; k++) {
    const a = k / 64 * Math.PI * 2, r = 170 + rnd() * 34;
    const name = k % 5 === 0 ? 'mountain' : pick(['hills-a', 'hills-b']);
    put(name, Math.cos(a) * r, -1, Math.sin(a) * r, rnd() * 6, 15 + rnd() * 9);
  }
  for (let k = 0; k < 150; k++) {
    const a = rnd() * Math.PI * 2, r = HALF * 1.1 + rnd() * HALF * .4;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF + 5) put(pick(['tree-a', 'tree-b']), x, .7, z, rnd() * 6, 6 + rnd() * 4);
  }

  for (const name in places) {
    const { geometry, material } = solid(name), mesh = new THREE.InstancedMesh(geometry, material, places[name].length);
    places[name].forEach((p, i) => mesh.setMatrixAt(i, p));
    mesh.castShadow = !name.startsWith('road') && !name.startsWith('hills') && name !== 'mountain';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  const grass = new THREE.Mesh(new THREE.CircleGeometry(620, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7fcf5f }));
  grass.position.y = .2;
  grass.receiveShadow = true;
  scene.add(grass);

  // cars that drive along the roads, in their own lane
  for (let k = 0; k < 22; k++) {
    const { geometry, material } = solid(pick(['car-hatchback', 'car-taxi', 'car-sedan'])), mesh = new THREE.Mesh(geometry, material);
    mesh.scale.setScalar(S);
    mesh.castShadow = true;
    const dir = k % 2 ? 1 : -1, alongX = k % 4 < 2, line = tileX(Math.floor(rnd() * (BLOCKS + 1)) * 3);
    cars.push({ mesh, dir, alongX, line: line + (alongX ? dir : -dir) * T * .2, at: (rnd() * 2 - 1) * HALF, speed: 5 + rnd() * 3 });
    mesh.rotation.y = alongX ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI;
    scene.add(mesh);
  }

  for (let k = 0; k < 26; k++) {
    const { geometry, material } = solid(k % 2 ? 'cloud-big' : 'cloud-small'), mesh = new THREE.Mesh(geometry, material);
    const a = rnd() * Math.PI * 2, r = 40 + rnd() * 190;
    mesh.position.set(Math.cos(a) * r, 58 + rnd() * 26, Math.sin(a) * r);
    mesh.scale.setScalar(5 + rnd() * 5);
    mesh.rotation.y = rnd() * 6;
    clouds.push(mesh);
    scene.add(mesh);
  }
}

export function updateCity(dt) {
  for (const c of cars) {
    c.at += c.dir * c.speed * dt;
    if (Math.abs(c.at) > HALF) c.at = -c.dir * HALF;
    if (c.alongX) c.mesh.position.set(c.at, .65, c.line); else c.mesh.position.set(c.line, .65, c.at);
  }
  for (const c of clouds) {
    c.position.x += dt * 1.2;
    if (c.position.x > 230) c.position.x = -230;
  }
}

// The highest thing within r of a spot.
export function heightAt(x, z, r = 1.5) {
  const cell = T / GRID, cells = N * GRID;
  const i0 = Math.max(0, Math.floor((x - r + HALF) / cell)), i1 = Math.min(cells - 1, Math.floor((x + r + HALF) / cell));
  const j0 = Math.max(0, Math.floor((z - r + HALF) / cell)), j1 = Math.min(cells - 1, Math.floor((z + r + HALF) / cell));
  let h = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) h = Math.max(h, heights[j * cells + i]);
  return h;
}
