// What both kinds of view share: where every fighter stands, which move it is making, and when that move ends.
import { center, COLS, ROWS, ROW_H, GRID, key, fromWorld } from './map.js';
export class Bodies {
  constructor(defs) { this.defs = defs; this.units = new Map(); this.jobs = new Set(); }
  sync(g) {
    for (const u of g.units) {
      const p = center(u.c, u.r); let b = this.units.get(u.id);
      if (!b) { b = { id: u.id, kind: u.kind, def: this.defs[u.kind], face: u.face, weapon: 'shot' }; this.units.set(u.id, b); this.made?.(b); }
      b.x = p.x; b.z = p.z; b.face = b.want = u.face; b.dead = u.hp <= 0; b.weapon = u.kind === 'hero' ? g.weapon : 'shot'; this.armed?.(b);
      this.pose(b, b.dead ? 'die' : 'idle', { end: b.dead });
    }
  }
  clipName(b, name) { const c = b.def.clips; return (b.weapon === 'melee' && c[name + 'Melee'] !== undefined) ? name + 'Melee' : name; }
  pose(b, name, { end = false } = {}) {
    const n = this.clipName(b, name), clip = b.def.clips[n], loop = /^(idle|walk)/.test(n);
    if (b.anim?.name === n && loop) return;
    b.anim = { name: n, clip, loop, t: end ? 99 : 0 }; this.posed?.(b, end);
  }
  arm(id, weapon) { const b = this.units.get(id); b.weapon = weapon; this.armed?.(b); b.anim = null; this.pose(b, 'idle'); }
  job(time, tick, end) { return new Promise(ok => this.jobs.add({ t: 0, time, tick, end: () => { end?.(); ok(); } })); }
  advance(dt) {
    for (const j of [...this.jobs]) { j.t += dt; j.tick?.(Math.min(1, j.t / j.time)); if (j.t >= j.time) { this.jobs.delete(j); j.end(); } }
    for (const b of this.units.values()) { b.anim.t += dt; let d = ((b.want - b.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI; b.face += d * Math.min(1, dt * 14); }
  }
  finish() { for (const j of [...this.jobs]) { this.jobs.delete(j); j.end(); } }
  walk(id, to, time, last) {
    const b = this.units.get(id), p = center(to.c, to.r), x = b.x, z = b.z; b.want = Math.atan2(p.x - x, p.z - z); this.pose(b, 'walk');
    return this.job(time, t => { b.x = x + (p.x - x) * t; b.z = z + (p.z - z) * t; }, () => { b.x = p.x; b.z = p.z; if (last) this.pose(b, 'idle'); });
  }
  idle(id) { const b = this.units.get(id); if (!b.dead) this.pose(b, 'idle'); }
  /** Plays a one-time move; `at` fires part of the way in, when the blow lands or the shot goes off. */
  async act(id, name, { face, at = 0.5, on } = {}) {
    const b = this.units.get(id); if (face != null) b.want = face;
    b.anim = null; this.pose(b, name); const time = this.length(b); let done = false;
    await this.job(time, t => { if (t >= at && !done) { done = true; on?.(); } }, () => { if (!done) on?.(); });
    if (name === 'die') b.dead = true; else if (!b.dead) this.pose(b, 'idle');
  }
  length(b) { const c = b.anim.clip; return c ? c.n * c.ms / 1000 + 0.08 : 0.35; }
}
/** The same loose stuff on every visit. outside: only beyond the battlefield, else only on free hexes. */
export function scatter(seed, n, outside) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, out = [];
  const W = COLS + 0.5, H = ROWS * ROW_H;
  for (let guard = 0; out.length < n && guard < 5000; guard++) {
    const x = outside ? -9 + rnd() * (W + 18) : rnd() * W, z = outside ? -9 + rnd() * (H + 20) : rnd() * H;
    if (outside ? (x > -1.2 && x < W + 0.4 && z > -0.5 && z < H + 2.2) : (() => { const h = fromWorld(x, z); return !h || GRID[key(h.c, h.r)] > 0; })()) continue;
    if (out.some(o => Math.hypot(o.x - x, o.z - z) < (outside ? 2.2 : 1.2))) continue;
    out.push({ x, z, a: rnd() * 6.28, k: 0.8 + rnd() * 0.45 });
  }
  return out;
}
