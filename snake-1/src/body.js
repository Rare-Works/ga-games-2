// Turns the cells of the snake into a smooth line. The picture runs half a cell behind the rules,
// so a turn is always known before it is drawn and every corner comes out round.
const HALF = 0.5;
const TAPS = 6;

function chunksOf(cells) {
  const chunks = [];
  let u = 0;
  let current = null;
  cells.forEach((c, i) => {
    if (i > 0 && !cells[i - 1].warp) u++;
    if (i === 0 || cells[i - 1].warp) { current = { start: u, pts: [] }; chunks.push(current); }
    current.pts.push(c);
  });
  return chunks;
}

function onLine(chunk, u, out) {
  const p = chunk.pts;
  const v = u - chunk.start;
  if (p.length === 1) { out[0] = p[0].x; out[1] = p[0].y; return; }
  const i = Math.max(0, Math.min(p.length - 2, Math.floor(v)));
  const f = v - i; // below 0 or above 1 runs straight on past the end
  out[0] = p[i].x + (p[i + 1].x - p[i].x) * f;
  out[1] = p[i].y + (p[i + 1].y - p[i].y) * f;
}

const tap = [0, 0];

// Points from head to tail: { x, y, a: heading in radians, s: distance from the head, edge: cells to a portal end }
export function bodyLine(game, spacing = 0.125, sway = 0.07) {
  const chunks = chunksOf(game.cells);
  const total = chunks[chunks.length - 1].start + chunks[chunks.length - 1].pts.length - 1;
  const first = 1 - game.t + HALF;
  const length = Math.min(game.length - 1 + (game.grow > 0 ? game.t : 0), total - first);
  const count = Math.max(2, Math.ceil(length / spacing) + 1);
  const line = [];
  let c = 0;
  for (let n = 0; n < count; n++) {
    const s = Math.min(n * spacing, length);
    const u = first + s;
    while (c < chunks.length - 1 && u > chunks[c + 1].start) c++;
    const chunk = chunks[c];
    const lo = c > 0 ? u - chunk.start : Infinity;
    const hi = c < chunks.length - 1 ? chunks[c + 1].start - u : Infinity;
    let x = 0;
    let y = 0;
    for (let k = 0; k < TAPS; k++) {
      onLine(chunk, u - HALF + (k + 0.5) / TAPS, tap);
      x += tap[0] / TAPS;
      y += tap[1] / TAPS;
    }
    onLine(chunk, u - HALF, tap);
    const ax = tap[0];
    const ay = tap[1];
    onLine(chunk, u + HALF, tap);
    line.push({ x, y, a: Math.atan2(ay - tap[1], ax - tap[0]), s, chunk: c, edge: Math.min(lo, hi) });
  }
  // A light slither: the wave stays where it is on the ground while the body runs through it.
  for (const p of line) {
    const w = Math.sin((p.s - game.travelled) * 1.9) * sway * Math.min(1, p.s / 1.5) * Math.min(1, p.edge);
    p.x += -Math.sin(p.a) * w;
    p.y += Math.cos(p.a) * w;
  }
  return { line, length };
}

// How thick the body is at distance s, as a share of its full thickness: neck, bites going down, tail.
export function thickness(game, s, length) {
  let w = 0.8 + 0.2 * Math.min(1, s / 1.6);
  const tail = Math.min(length * 0.6, 3.2);
  w *= Math.min(1, Math.max(0.04, (length - s) / tail)) ** 0.75;
  for (const b of game.bulges) w += 0.34 * Math.exp(-((s - b.at) ** 2) * 3.5);
  return w;
}

// 0 shut to 1 wide open: opens when food is close in front of the head, snaps shut on the bite.
export function mouth(game) {
  if (game.state === 'dying' || game.state === 'dead') return 0.75;
  const h = game.cells[0];
  const n = [h.x + game.dir[0], h.y + game.dir[1]];
  if (game.foods.some((f) => f.x === h.x && f.y === h.y)) return Math.min(1, 0.6 + game.t * 0.6);
  if (game.foods.some((f) => f.x === n[0] && f.y === n[1])) return game.t * 0.6;
  return 0;
}

// How far the head turns towards food nearby, in radians.
export function gaze(game, p) {
  let best = 4.5;
  let turn = 0;
  for (const f of game.foods) {
    const dx = f.x - p.x;
    const dy = f.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > best || d < 0.6) continue;
    const a = Math.atan2(Math.sin(Math.atan2(dy, dx) - p.a), Math.cos(Math.atan2(dy, dx) - p.a));
    if (Math.abs(a) > 1.4) continue;
    best = d;
    turn = Math.max(-0.45, Math.min(0.45, a)) * Math.min(1, (4.5 - d) / 1.5);
  }
  return turn;
}

// The jolt after a crash: how far the head is pushed along its heading, in cells.
export function recoil(game) {
  if (game.state !== 'dying' && game.state !== 'dead') return 0;
  const t = game.state === 'dead' ? 9 : game.stateTime;
  return t < 0.07 ? (t / 0.07) * 0.22 : -0.28 * Math.min(1, (t - 0.07) * 7) + 0.22 * Math.max(0, 1 - (t - 0.07) * 7);
}
