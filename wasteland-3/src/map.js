// The one battlefield every look shares. Hexes are pointy-top, "odd rows shifted right".
// World units: x to the right on screen, z towards the viewer, one hex is one unit wide.
export const COLS = 22, ROWS = 20, ROW_H = Math.sqrt(3) / 2;
const R2 = Math.SQRT1_2;

export const center = (c, r) => ({ x: c + (r & 1 ? 0.5 : 0), z: r * ROW_H });
export const key = (c, r) => r * COLS + c;
export const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;

export function neighbors(c, r) {
  const o = r & 1;
  return [[c + 1, r], [c - 1, r], [c + o, r - 1], [c + o - 1, r - 1], [c + o, r + 1], [c + o - 1, r + 1]]
    .filter(([a, b]) => inside(a, b));
}
export function hexDist(a, b) {
  const q1 = a.c - (a.r - (a.r & 1)) / 2, q2 = b.c - (b.r - (b.r & 1)) / 2;
  const dq = q1 - q2, dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
export function fromWorld(x, z) {
  let best = null, bd = 1e9;
  const r0 = Math.round(z / ROW_H);
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    const c = Math.round(x - (r & 1 ? 0.5 : 0));
    const p = center(c, r), d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) { bd = d; best = { c, r }; }
  }
  return inside(best.c, best.r) ? best : null;
}

// Boxes stand at 45 degrees to the grid: hu = half length towards bottom right, hv = towards top right.
export const BUILDINGS = [
  { slot: 'building-1', x: 5.2, z: 3.4, hu: 3.2, hv: 2.05 },
  { slot: 'building-2', x: 16.3, z: 2.8, hu: 1.65, hv: 2.0 },
];
export const CAR = { slot: 'cover-3', x: 11.6, z: 8.7, hu: 0.65, hv: 1.3 };
const at = (slot, ...hexes) => {
  const p = hexes.map(([c, r]) => center(c, r));
  return { slot, hexes, x: p.reduce((s, q) => s + q.x, 0) / p.length, z: p.reduce((s, q) => s + q.z, 0) / p.length };
};
export const COVER = [
  at('cover-2', [6, 13], [7, 13]), at('cover-2', [14, 11], [15, 11]), at('cover-2', [16, 16], [17, 16]), at('cover-2', [2, 11], [3, 11]),
  at('cover-1', [10, 16]), at('cover-1', [13, 6]), at('cover-1', [19, 9]), at('cover-1', [8, 9]), at('cover-1', [11, 13]),
];
export const TREES = [at('tree', [1, 14]), at('tree', [20, 6]), at('tree', [13, 18]), at('tree', [20, 14])];
export const START = { hero: [3, 16], gunner1: [16, 9], gunner2: [12, 4], melee: [10, 7], big: [18, 11] };

export const local = (b, x, z) => ({ u: ((x - b.x) + (z - b.z)) * R2, v: ((x - b.x) - (z - b.z)) * R2 });
const inBox = (b, x, z, pad) => { const l = local(b, x, z); return Math.abs(l.u) <= b.hu + pad && Math.abs(l.v) <= b.hv + pad; };

// 0 free, 1 low cover (blocks walking), 2 wall (blocks walking and sight), 3 tree (blocks walking, some cover)
export const GRID = new Uint8Array(COLS * ROWS);
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const p = center(c, r);
  for (const b of BUILDINGS) {
    if (inBox(b, p.x, p.z, 0.15)) GRID[key(c, r)] = 2;
    // the strip behind a building can't be seen, so nobody may stand there
    else if (p.z < b.z + 0.6 && Math.abs(p.x - b.x) < (b.hu + b.hv) * R2 + 0.3) GRID[key(c, r)] = 2;
  }
  if (inBox(CAR, p.x, p.z, 0.2)) GRID[key(c, r)] = 1;
}
for (const o of COVER) for (const [c, r] of o.hexes) GRID[key(c, r)] = 1;
for (const o of TREES) for (const [c, r] of o.hexes) GRID[key(c, r)] = 3;
