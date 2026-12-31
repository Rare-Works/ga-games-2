// Hand signs. Each trick has its own easy check, so a wobbly line from a small hand still counts.
const span = (p, k) => { const v = p.map((q) => q[k]); return Math.max(...v) - Math.min(...v); };
function measure(p, size) {
  const w = span(p, 0), h = span(p, 1), a = p[0], b = p.at(-1), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
  let wind = 0, turns = 0, dir = 0, edge = a[0], first = 0;
  for (let i = 1; i < p.length; i++) {
    let d = Math.atan2(p[i][1] - cy, p[i][0] - cx) - Math.atan2(p[i - 1][1] - cy, p[i - 1][0] - cx);
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; wind += d;
    const m = p[i][0] - edge; // side to side changes, small shakes left out
    if (!dir) { if (Math.abs(m) > size * .06) { dir = Math.sign(m); edge = p[i][0]; } } else if (Math.sign(m) === dir) edge = p[i][0]; else if (Math.abs(m) > size * .06) { turns++; dir = -dir; edge = p[i][0]; }
  }
  const top = Math.min(...p.map((q) => q[1]));
  return { w, h, dx: b[0] - a[0], dy: b[1] - a[1], wind: Math.abs(wind) * 180 / Math.PI, turns, rise: a[1] - top, fall: b[1] - top, big: Math.max(w, h) > size * .09 };
}
const is = {
  spin: (m) => m.wind > 215 && Math.min(m.w, m.h) > Math.max(m.w, m.h) * .3 && m.turns < 4,
  dance: (m) => m.turns >= 2 && m.w > m.h * .9,
  jump: (m) => m.rise > .5 * m.h && m.fall > .45 * m.h && m.h > m.w * .5 && m.h > 0,
  sit: (m) => m.dy < 0 && -m.dy > Math.abs(m.dx) * .8 && m.fall < m.h * .45,
  down: (m) => m.dy > 0 && m.dy > Math.abs(m.dx) * .8 && m.rise < m.h * .45,
  roll: (m) => Math.abs(m.dx) > Math.abs(m.dy) && m.turns < 2,
};
export class Gestures {
  // want(): the trick asked for; hit(ok): a sign was made
  constructor(el, { on, want, hit }) { Object.assign(this, { on, want, hit, p: null, lastTap: 0 });
    el.addEventListener('pointerdown', (e) => { if (!on() || this.p) return; this.id = e.pointerId; this.p = [[e.clientX, e.clientY]]; this.t = performance.now(); this.held = setTimeout(() => this.hold(), 480); el.setPointerCapture?.(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!this.p || e.pointerId !== this.id) return; const l = this.p.at(-1); if (Math.hypot(e.clientX - l[0], e.clientY - l[1]) > 4) this.p.push([e.clientX, e.clientY]); });
    const up = (e) => { if (this.p && e.pointerId === this.id) this.end(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => this.clear());
  }
  get size() { return Math.min(innerWidth, innerHeight); }
  clear() { clearTimeout(this.held); this.p = null; }
  hold() { if (!this.p || !this.on()) return; if (measure(this.p, this.size).big) return; this.clear(); this.hit(this.want() === 'paw'); }
  end() {
    const p = this.p, want = this.want(); this.clear(); if (!this.on()) return;
    const m = measure(p, this.size), now = performance.now();
    if (!m.big) { // a tap: two in a row mean speak, one alone is never wrong
      if (now - this.lastTap < 900) { this.lastTap = 0; if (want === 'speak') this.hit(true); } else this.lastTap = now;
      return;
    }
    this.hit(!!is[want]?.(m));
  }
}
// How the helping hand moves for each sign: u from 0 to 1 gives x, y and if the finger is down.
export const HINT = {
  sit: (u) => [0, .8 - 1.6 * u, 1], down: (u) => [0, -.8 + 1.6 * u, 1], roll: (u) => [-.9 + 1.8 * u, 0, 1],
  spin: (u) => [Math.sin(u * Math.PI * 2) * .75, -Math.cos(u * Math.PI * 2) * .75, 1],
  speak: (u) => [0, 0, (u > .15 && u < .32) || (u > .5 && u < .67) ? 1 : 0], paw: (u) => [0, 0, u > .15 && u < .85 ? 1 : 0],
  jump: (u) => [-.55 + 1.1 * u, .7 - 1.4 * (1 - Math.abs(2 * u - 1)), 1],
  dance: (u) => { const k = u * 3, i = Math.min(2, Math.floor(k)), f = k - i; return [(i % 2 ? 1 - 2 * f : -1 + 2 * f) * .8, -.3 + u * .6, 1]; },
};
export const KEYS = { sit: 'ArrowUp', down: 'ArrowDown', roll: 'ArrowRight', spin: 'KeyO', speak: 'KeyB', paw: 'KeyP', jump: 'KeyJ', dance: 'KeyD' };
export const KEYCAP = { sit: 'up key', down: 'down key', roll: 'right key', spin: 'O', speak: 'B', paw: 'P', jump: 'J', dance: 'D' };
