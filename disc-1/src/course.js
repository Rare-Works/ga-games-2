// The nine holes: shape, land, water, trees. All numbers are metres. s = sideways (right +), f = forward from the tee.
const HOLES = [
  { name: 'Welcome Mat', par: 3, path: [[0, 0], [0, 56]], width: 22, wind: [0, 0], hills: [[-26, 40, 16, 3], [28, 20, 14, 2.5]],
    note: 'Short and wide open. Just throw it at the basket!', pets: ['bunny', 'dog'] },
  { name: 'Lazy Left', par: 3, path: [[0, 0], [-3, 42], [-19, 74]], width: 16, wind: [0.5, 0], hills: [[-34, 34, 15, 4], [18, 70, 18, 4]],
    note: 'Bends left. A disc that fades left will follow the grass.', pets: ['deer'] },
  { name: 'Duck Pond', par: 3, path: [[0, 0], [2, 68]], width: 18, wind: [1, 0.5], hills: [[-24, 66, 16, 3]], ponds: [[17, 42, 13, 17]],
    note: 'Water on the right. Aim left and stay dry.', pets: ['chick', 'bunny'] },
  { name: 'Downhill Dash', par: 3, path: [[0, 0], [0, 96]], width: 21, wind: [0, -1], hills: [[0, -4, 30, 9], [-30, 90, 18, 4], [30, 70, 16, 3]],
    note: 'The tee is up high, so discs fly much further.', pets: ['dog', 'deer'] },
  { name: 'Right Turn', par: 3, path: [[0, 0], [2, 40], [21, 74]], width: 16, wind: [0, 0], hills: [[34, 30, 15, 4], [-18, 74, 18, 4]],
    note: 'Bends right. Tilt the disc right, or try a forehand.', pets: ['bunny'] },
  { name: 'The Gate', par: 3, path: [[0, 0], [0, 68]], width: 14, wind: [-1, 0], hills: [[0, 68, 20, 2.5]],
    guards: [[-5.5, 26, 'tall'], [5.5, 26, 'tall'], [-6.5, 34, 'tall'], [6.5, 34, 'tall'], [-7, 44, 'cone'], [7, 44, 'cone']],
    note: 'Thread the gap between the tall trees.', pets: ['chick', 'dog'] },
  { name: 'Big Splash', par: 3, path: [[0, 0], [-2, 84]], width: 22, wind: [0, 1], hills: [[-28, 84, 18, 4]], ponds: [[0, 42, 21, 15]],
    note: 'Over the water! Pick a driver or a fairway driver.', pets: ['chick', 'deer'] },
  { name: 'Windmill Hill', par: 3, path: [[0, 0], [6, 78]], width: 20, wind: [3, 0], hills: [[7, 82, 26, 7], [-26, 30, 16, 3]], windmill: [22, 88],
    note: 'Windy and uphill. Tougher discs hold their line.', pets: ['bunny', 'dog'] },
  { name: 'Grand Finale', par: 4, path: [[0, 0], [6, 60], [-10, 108], [-4, 148]], width: 20, wind: [-1, -1], hills: [[-30, 50, 18, 5], [28, 110, 20, 5]], ponds: [[14, 104, 10, 13]],
    note: 'The long one. Two good throws, then a putt.', pets: ['bunny', 'dog', 'deer', 'chick'] },
];
export const HOLE_COUNT = HOLES.length;
export const holeInfo = i => HOLES[i];

// Trees: model height and crown shape measured from the models.
const KINDS = {
  default: { mh: 1.66, r: 0.36, low: 0.34 }, fat: { mh: 1.1, r: 0.36, low: 0.08 }, detailed: { mh: 1.28, r: 0.38, low: 0.4 },
  oak: { mh: 1.18, r: 0.33, low: 0.34 }, cone: { mh: 1.38, r: 0.25, low: 0.27 }, tall: { mh: 1.64, r: 0.2, low: 0.1 },
};
function rng(seed) { let a = seed * 7919 + 13; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildHole(index) {
  const H = HOLES[index], R = rng(index + 1);
  const path = H.path.map(([s, f]) => ({ x: s, z: -f }));
  const end = path[path.length - 1];
  const pathDist = (x, z) => {
    let best = 1e9;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
  };
  const hills = H.hills.map(([s, f, r, h]) => ({ x: s, z: -f, r, h }));
  const base = (x, z) => {
    let y = 0.35 * Math.sin(x * 0.07 + index) + 0.35 * Math.sin(z * 0.06 + index * 2);
    for (const h of hills) y += h.h * Math.exp(-((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r));
    return y;
  };
  const ponds = (H.ponds || []).map(([s, f, rx, rz]) => {
    let y = 1e9; const x = s, z = -f;
    for (let a = 0; a < 6.28; a += 0.4) y = Math.min(y, base(x + Math.cos(a) * rx, z + Math.sin(a) * rz));
    return { x, z, rx, rz, y: y - 0.25 };
  });
  const land = (x, z) => {
    let y = base(x, z);
    for (const p of ponds) {
      const e = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz);
      if (e < 1.7) { const shore = p.y + Math.max(-1.1, (e - 0.98) * 3.2); y = shore + (y - shore) * smooth(1, 1.7, e); }
    }
    return y;
  };
  // Playable rectangle, fenced. The land mesh runs on well past it.
  const xs = path.map(p => p.x), zs = path.map(p => p.z);
  const bounds = { x0: Math.min(...xs) - 34, x1: Math.max(...xs) + 34, z0: Math.min(...zs) - 26, z1: 14 };
  const C = 2, pad = 70, gx0 = bounds.x0 - pad, gz0 = bounds.z0 - pad;
  const nx = Math.ceil((bounds.x1 + pad - gx0) / C) + 1, nz = Math.ceil((bounds.z1 + pad - gz0) / C) + 1;
  const heights = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) heights[j * nx + i] = land(gx0 + i * C, gz0 + j * C);
  // Exact height of the drawn triangles, so nothing floats or sinks.
  const ground = (x, z) => {
    let u = (x - gx0) / C, v = (z - gz0) / C;
    u = Math.min(nx - 1.001, Math.max(0, u)); v = Math.min(nz - 1.001, Math.max(0, v));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
    const h00 = heights[k], h10 = heights[k + 1], h01 = heights[k + nx], h11 = heights[k + nx + 1];
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  };
  const normal = (x, z) => {
    const e = 0.6, a = ground(x - e, z) - ground(x + e, z), b = ground(x, z - e) - ground(x, z + e), l = Math.hypot(a, 2 * e, b);
    return [a / l, 2 * e / l, b / l];
  };
  const inPond = (x, z, m = 1) => ponds.some(p => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) < m);

  const basket = { x: end.x, z: end.z, y: ground(end.x, end.z) };
  const trees = [], names = Object.keys(KINDS);
  const addTree = (x, z, kind, H0) => {
    const K = KINDS[kind], sc = H0 / K.mh, y = ground(x, z), low = K.low * H0;
    trees.push({ x, z, y, kind, sc, rot: R() * 6.28, h: H0, trunkR: kind === 'tall' || kind === 'cone' ? 0.24 : 0.3, trunkTop: low + 0.5,
      crownLow: low, crownMid: (low + H0) / 2, crownH: (H0 - low) / 2 * 1.08, crownR: K.r * sc });
  };
  for (const [s, f, k] of H.guards || []) addTree(s, -f, k, 9.5);
  for (let n = 0; n < 2600 && trees.length < 230; n++) {
    const x = bounds.x0 - 45 + R() * (bounds.x1 - bounds.x0 + 90), z = bounds.z0 - 45 + R() * (bounds.z1 - bounds.z0 + 75);
    const d = pathDist(x, z), half = H.width / 2;
    if (d < half + 2.5 || inPond(x, z, 1.25) || (H.windmill && Math.hypot(x - H.windmill[0], z + H.windmill[1]) < 9)) continue;
    if (Math.hypot(x, z - 6) < 9) continue;
    if (z > 2 && Math.abs(x) < 7) continue;                       // keep the view behind the tee clear
    const inside = x > bounds.x0 && x < bounds.x1 && z > bounds.z0 && z < bounds.z1;
    if (inside && R() > 0.5) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 5.2)) continue;
    const kind = names[R() * names.length | 0];
    addTree(x, z, kind, kind === 'fat' ? 4.5 + R() * 2 : 6 + R() * 3.5);
  }
  // Grid lookup so the flight only tests trees that are close.
  const cell = 6, cells = new Map(), none = [];
  const solids = [...trees];
  if (H.windmill) { const [x, f] = H.windmill, y = ground(x, -f); solids.push({ x, z: -f, y, trunkR: 2.9, trunkTop: 8, crownLow: 99, h: 0 }); }
  for (const t of solids) for (let i = Math.floor((t.x - 3) / cell); i <= Math.floor((t.x + 3) / cell); i++) for (let j = Math.floor((t.z - 3) / cell); j <= Math.floor((t.z + 3) / cell); j++) {
    const k = i * 1000 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t);
  }
  const near = (x, z) => cells.get(Math.floor(x / cell) * 1000 + Math.floor(z / cell)) || none;

  const props = [];
  const scatter = (slot, count, sc, ok) => { for (let n = 0, c = 0; n < count * 12 && c < count; n++) {
    const x = bounds.x0 + R() * (bounds.x1 - bounds.x0), z = bounds.z0 + R() * (bounds.z1 - bounds.z0);
    if (inPond(x, z, 1.1) || Math.hypot(x, z) < 3 || Math.hypot(x - end.x, z - end.z) < 3 || !ok(pathDist(x, z))) continue;
    props.push({ slot, x, z, y: ground(x, z), sc: sc * (0.8 + R() * 0.5), rot: R() * 6.28 }); c++;
  } };
  const rough = d => d > H.width / 2, edge = d => d > H.width / 2 - 2 && d < H.width / 2 + 5;
  scatter('grass', 130, 2, rough); scatter('bush', 30, 3, d => d > H.width / 2 + 2); 
  scatter('flower-red', 24, 2.6, edge); scatter('flower-yellow', 26, 2.8, edge); scatter('flower-purple', 24, 2.6, edge);
  scatter('rock-a', 7, 1.4, d => d > H.width / 2 + 3); scatter('rock-c', 7, 1.3, d => d > H.width / 2 + 3); scatter('log', 4, 1.8, d => d > H.width / 2 + 3);
  for (const p of ponds) for (let i = 0; i < 9; i++) { const a = R() * 6.28, q = 0.35 + R() * 0.5; props.push({ slot: 'lily', x: p.x + Math.cos(a) * p.rx * q, z: p.z + Math.sin(a) * p.rz * q, y: p.y + 0.02, sc: 3 + R() * 2.5, rot: a }); }
  const w = 3.2;
  const fence = (x, z, rot) => props.push({ slot: 'fence', x, z, y: ground(x, z), sc: w, rot });
  for (let x = bounds.x0 + w / 2; x < bounds.x1; x += w) { fence(x, bounds.z0, 0); fence(x, bounds.z1, 0); }
  for (let z = bounds.z0 + w / 2; z < bounds.z1; z += w) { fence(bounds.x0, z, Math.PI / 2); fence(bounds.x1, z, Math.PI / 2); }
  const put = (slot, x, z, sc, rot) => props.push({ slot, x, z, y: ground(x, z), sc, rot });
  put('sign', -3.4, -1.2, 5, 0.35); put('bench', 4.6, 2.6, 1.7, -2.2); put('tent', -11, 7, 5, 0.9);
  if (H.windmill) put('windmill', H.windmill[0], -H.windmill[1], 7, 0.3);
  const pets = H.pets.map((k, i) => {
    const near = i % 2 === 0, side = i % 4 < 2 ? -1 : 1;
    const x = near ? end.x + side * 4.5 : side * -5.5, z = near ? end.z - 4 - i : -4 - i;
    return { slot: 'pet-' + k, x, z, y: ground(x, z), sc: 0.5, rot: near ? 0.3 * -side : -1.2 };
  });
  const wind = [H.wind[0], 0, -H.wind[1]];
  return {
    index, name: H.name, par: H.par, note: H.note, width: H.width, path, pathDist, basket, ponds, trees, props, pets, bounds,
    ground, normal, near, wind, inPond,
    grid: { nx, nz, C, gx0, gz0, heights },
    length: path.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - path[i].x, p.z - path[i].z), 0),
  };
}
