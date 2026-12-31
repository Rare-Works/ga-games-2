// The one map all three looks share. Units are tiles; y grows downward (toward the player).
export const W = 32, H = 22;

export const buildings = [
  { id: 'farmhouse', x: 3, y: 2, w: 4, h: 3 },
  { id: 'shop', x: 15, y: 2, w: 4, h: 3 },
  { id: 'house-1', x: 20, y: 2, w: 4, h: 3 },
  { id: 'house-2', x: 25, y: 2, w: 4, h: 3 },
  { id: 'house-3', x: 26, y: 10, w: 4, h: 3 },
];
export const well = { x: 21, y: 9, w: 2, h: 1 };
export const pond = { x: 15, y: 14, w: 5, h: 4 };
export const fence = { x0: 2, y0: 9, x1: 12, y1: 16, gate: [7, 8] };
export const field = { x0: 3, y0: 10, x1: 11, y1: 15 };
export const signs = [{ id: 'farm-sign', x: 9.5, y: 8.75 }, { id: 'village-sign', x: 14.4, y: 8.6 }];
export const lamps = [{ x: 7.7, y: 5.6 }, { x: 19.5, y: 5.6 }, { x: 24.5, y: 5.6 }, { x: 19.4, y: 11.4 }, { x: 25.4, y: 13.0 }, { x: 13.3, y: 9.6 }];
export const homes = { villagers: [[12.2, 6.9], [24.0, 8.8], [22.6, 11.9]], cow: { x0: 14.5, y0: 10.6, x1: 18.8, y1: 13.2 }, hens: { x0: 8.4, y0: 3.4, x1: 13, y1: 5.6 }, cat: [2.3, 5.75] };

const rects = [
  [4, 6, 29, 7], [4, 5, 5, 5], [7, 8, 8, 9], [16, 5, 17, 5], [21, 5, 22, 5], [26, 5, 27, 5],
  [19, 8, 24, 10], [23, 11, 24, 14], [25, 13, 29, 14],
];
export const path = new Set();
for (const [a, b, c, d] of rects) for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) path.add(x + ',' + y);
export const isPath = (x, y) => path.has(x + ',' + y);
export const inField = (x, y) => x >= field.x0 && x <= field.x1 && y >= field.y0 && y <= field.y1;
export const inPond = (x, y) => x >= pond.x && x < pond.x + pond.w && y >= pond.y && y < pond.y + pond.h;

export function fenceTiles() {
  const out = [], f = fence;
  for (let x = f.x0; x <= f.x1; x++) for (const y of [f.y0, f.y1]) if (!(y === f.y0 && f.gate.includes(x))) out.push([x, y]);
  for (let y = f.y0 + 1; y < f.y1; y++) out.push([f.x0, y], [f.x1, y]);
  return out;
}

// Same random numbers every time, so the map never changes.
let seed = 77;
export const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// kind 0 and 1 are leafy trees, 2 the odd one out (pine, red maple, bamboo)
export const trees = [];
for (let x = 1; x < 32; x += 2.6) trees.push({ x: x + rnd() * 0.8, y: 20.6 + rnd() * 0.8, k: trees.length % 3 });
[[0.7, 9.5, 2], [0.5, 13, 0], [0.8, 17, 1], [31.3, 4.5, 2], [31.4, 9, 0], [31.2, 16.4, 1], [1.2, 3.4, 0], [9.6, 1.9, 1], [12.4, 2.2, 0],
  [30.3, 1.8, 2], [13.6, 18.3, 1], [21.6, 17.6, 0], [28, 17.8, 1], [24.7, 18.6, 2], [5.4, 18.9, 0], [10.2, 18.8, 2]].forEach(([x, y, k]) => trees.push({ x, y, k }));

const nearTree = (x, y) => trees.some((t) => Math.hypot(t.x - x, t.y - y) < 0.9);
export const buildingAt = (x, y) => buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);

export const solid = new Set();
for (const b of [...buildings, well]) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) solid.add(x + ',' + y);
for (let y = 0; y < pond.h; y++) for (let x = 0; x < pond.w; x++) solid.add(pond.x + x + ',' + (pond.y + y));
for (const [x, y] of fenceTiles()) solid.add(x + ',' + y);

export const flowers = [];
const okFlower = (x, y) => {
  const tx = Math.floor(x), ty = Math.floor(y);
  for (let dy = -1; dy <= 0; dy++) for (const dx of [-0.4, 0.4]) if (isPath(Math.floor(x + dx), ty + dy) || isPath(Math.floor(x + dx), ty)) return false;
  return !solid.has(tx + ',' + ty) && !inField(tx, ty) && !inPond(tx, ty) && !buildingAt(tx, ty) && !buildingAt(tx, ty + 1) && !nearTree(x, y) && !flowers.some((f) => Math.hypot(f.x - x, f.y - y) < 1.1);
};
for (let i = 0; i < 900 && flowers.length < 46; i++) {
  const x = 0.8 + rnd() * 30.4, y = 1.5 + rnd() * 18;
  if (okFlower(x, y)) flowers.push({ x, y, k: flowers.length % 3 });
}
// flower beds by the front doors
for (const b of buildings) for (const dx of [0.3, 3.6]) flowers.push({ x: b.x + dx, y: b.y + b.h + 0.55, k: flowers.length % 2 });

export function blocked(x, y, r = 0.26) {
  if (x < 0.5 || y < 1.2 || x > W - 0.5 || y > H - 2.4) return true;
  for (const dx of [-r, r]) for (const dy of [-0.2, 0.08]) if (solid.has(Math.floor(x + dx) + ',' + Math.floor(y + dy))) return true;
  return trees.some((t) => Math.hypot(t.x - x, (t.y - 0.15 - y) * 1.3) < 0.48);
}
