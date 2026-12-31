// The race track: one closed loop, two shortcuts, and the straight run to the checkouts.
// Everything asks this file two things: "how far along am I" and "am I still in an aisle".
import * as THREE from 'three';

function sample(points, closed) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');
  curve.arcLengthDivisions = 2000;
  const length = curve.getLength();
  const n = Math.round(length);
  const pts = [];
  for (let i = 0; i < (closed ? n : n + 1); i++) {
    const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n);
    pts.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, s: (i / n) * length });
  }
  return { pts, length, closed };
}

export const MAIN = { ...sample([
  [-60, 55], [-25, 55], [15, 55], [42, 54], [60, 45], [67, 26], [69, 6], [82, -20], [85, -44], [71, -62], [46, -66], [24, -60],
  [4, -54], [-18, -58], [-42, -63], [-70, -60], [-85, -48], [-84, -31], [-71, -21], [-54, -18], [-39, -8], [-39, 8],
  [-53, 16], [-70, 18], [-87, 26], [-93, 42], [-80, 54],
], true), hw: 6.5, id: 'main' };

export const CUTS = [
  { ...sample([[67.5, 12], [62, -4], [52, -19], [42, -35], [33, -50], [20, -58.5]], false), hw: 4.4, id: 'freezer' },
  { ...sample([[-32, -61], [-44, -54], [-49, -42], [-48, -30], [-44, -18], [-38, -5]], false), hw: 4.8, id: 'toys' },
];

export const L = MAIN.length;
export const HALL = { z: 55, x0: 46, x1: 78, wide: 19.5, wallX: 106, laneHalf: 2.0, lanes: 7, gap: 5.4, finishX: 116 };
export const laneZ = (i) => HALL.z + (i - (HALL.lanes - 1) / 2) * HALL.gap;
export const hallHalf = (x) => MAIN.hw + (HALL.wide - MAIN.hw) * THREE.MathUtils.smoothstep(x, HALL.x0, HALL.x1);
export const wrap = (d) => ((d + L / 2) % L + L) % L - L / 2;
export const mod = (s) => ((s % L) + L) % L;

export function nearest(c, x, z) {
  let best = 0, bd = 1e9;
  const p = c.pts, n = p.length;
  for (let i = 0; i < n; i += 5) { const d = (p[i].x - x) ** 2 + (p[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  const from = best - 5, to = best + 5;
  for (let i = from; i <= to; i++) {
    const k = c.closed ? (i + n) % n : i;
    if (k < 0 || k >= n) continue;
    const d = (p[k].x - x) ** 2 + (p[k].z - z) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  const q = p[best], dx = x - q.x, dz = z - q.z;
  const along = dx * q.tx + dz * q.tz;
  return { i: best, p: q, dist: Math.sqrt(bd), side: -dx * q.tz + dz * q.tx, s: q.s + (c.closed || (best > 0 && best < n - 1) ? along : 0) };
}

for (const c of CUTS) {
  const a = c.pts[0], b = c.pts[c.pts.length - 1];
  c.sIn = nearest(MAIN, a.x, a.z).s;
  c.sOut = nearest(MAIN, b.x, b.z).s;
}

export function at(s) {
  const n = MAIN.pts.length, f = mod(s) / L * n, i = Math.floor(f) % n, t = f - Math.floor(f);
  const a = MAIN.pts[i], b = MAIN.pts[(i + 1) % n];
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx, tz: a.tz, s: mod(s) };
}
export function place(s, side) { const p = at(s); return { x: p.x - p.tz * side, z: p.z + p.tx * side, tx: p.tx, tz: p.tz, s: p.s }; }
export function cutPlace(c, t, side) {
  const p = c.pts[Math.min(c.pts.length - 1, Math.max(0, Math.round(t * (c.pts.length - 1))))];
  return { x: p.x - p.tz * side, z: p.z + p.tx * side, tx: p.tx, tz: p.tz };
}

// Where along the lap is this spot, and which aisle is it in?
export function locate(x, z) {
  const m = nearest(MAIN, x, z);
  if (m.dist < MAIN.hw - 1.5) return { s: mod(m.s), on: MAIN, near: m };
  let best = { s: mod(m.s), on: MAIN, near: m, over: m.dist - MAIN.hw };
  for (const c of CUTS) {
    const k = nearest(c, x, z), over = k.dist - c.hw;
    if (over < best.over) best = { s: mod(c.sIn + (c.sOut - c.sIn) * (k.p.s / c.length)), on: c, near: k, over };
  }
  return best;
}

// Distance to the closest aisle edge: below 0 is inside an aisle.
export function clearance(x, z, skip) {
  let best = 1e9;
  for (const c of [MAIN, ...CUTS]) { if (c === skip) continue; best = Math.min(best, nearest(c, x, z).dist - c.hw); }
  if (x > 40 && x < HALL.finishX + 24) {
    const dz = Math.abs(z - HALL.z) - hallHalf(x);
    best = Math.min(best, dz);
  }
  return best;
}

export const START_S = nearest(MAIN, -28, 55).s;
// Laps are counted from the start line, so "race distance" 0 is the line itself.
export const fromStart = (s) => mod(s - START_S);

const cut = (id) => CUTS.find((c) => c.id === id);
export const SECTIONS = [
  { id: 'fruit', from: 0, floor: [0xdff2cf, 0xf6fbe9], line: 0x7cc36a },
  { id: 'bakery', from: fromStart(nearest(MAIN, 60, 45).s), floor: [0xffe3bd, 0xfff5e2], line: 0xf0a04b },
  { id: 'drinks', from: fromStart(nearest(MAIN, 85, -44).s), floor: [0xdcd3ff, 0xf3efff], line: 0x9a7fe8 },
  { id: 'toys', from: fromStart(nearest(MAIN, -30, -60.5).s), floor: [0xffd3e4, 0xfff3b8], line: 0xff7fae },
  { id: 'clothes', from: fromStart(nearest(MAIN, -53, -19).s), floor: [0xcdeef0, 0xf0fbfb], line: 0x49b8bd },
];
export function sectionAt(s) { const d = fromStart(s); let r = SECTIONS[0]; for (const k of SECTIONS) if (d >= k.from) r = k; return r; }
export const ICE = { floor: [0xbfe6ff, 0xe4f6ff], line: 0x64b9f0 };
export const toysCut = cut('toys'), iceCut = cut('freezer');
