// What the three looks share: how much of the world is on screen, the camera, small effects, loading.
export const VIEW_H = 11.25; // tiles from top to bottom
export const ASSETS = 'public/assets/options/';

export class Camera {
  snap(s, aspect) { this.look = s.h.face * 1.6; this.y = null; this.follow(s, aspect, 1, true); }
  follow(s, aspect, dt, now) {
    const h = s.h, w = VIEW_H * aspect;
    const ease = (from, to, k) => (now ? to : from + (to - from) * (1 - Math.exp(-k * dt)));
    this.look = ease(this.look ?? 0, h.face * 1.6 + h.vx * 0.12, 2.2);
    const tx = h.x + this.look;
    // up and down: only move when the hero stands somewhere new or nears the edge
    const rest = h.y - 2.1;
    if (this.y == null) { this.y = this.aim = rest; }
    if (h.ground || h.climb) this.aim = rest;
    else if (rest < this.aim - 3.2) this.aim = rest + 3.2;
    else if (rest > this.aim + 1) this.aim = rest - 1;
    this.y = ease(this.y, this.aim, h.vy > 10 ? 9 : 5);
    this.x = ease(this.x ?? tx, tx, 7);
    if (s.boss) { this.x = ease(this.x, (h.x * 1.2 + s.boss.x * 0.8) / 2, 5); }
    const lw = s.lv.w, lh = s.lv.h;
    this.cx = lw <= w ? lw / 2 : Math.min(lw - w / 2, Math.max(w / 2, this.x));
    this.cy = Math.min(lh - VIEW_H / 2, Math.max(VIEW_H / 2, this.y));
    this.shake = Math.max(0, (this.shake || 0) - dt);
    const a = this.shake > 0 ? this.shake * 0.5 : 0;
    this.sx = this.cx + Math.sin(this.shake * 90) * a; this.sy = this.cy + Math.cos(this.shake * 71) * a;
    this.w = w;
  }
}

// Short-lived effects in world space. Every look draws them its own way.
export class Fx {
  list = [];
  add(type, x, y, life, more) { this.list.push({ type, x, y, t: 0, life, n: (this.n = ((this.n || 0) + 1) % 997), ...more }); }
  step(dt) { for (const f of this.list) f.t += dt; this.list = this.list.filter((f) => f.t < f.life); }
  runDust(s, dt) {
    const h = s.h;
    this.wait = (this.wait || 0) - dt;
    if (h.ground && Math.abs(h.vx) > 5 && this.wait <= 0) { this.wait = 0.2; this.add('run', h.x - h.face * 0.3, h.y, 0.35, { face: h.face }); }
    if (h.swift > 0) { this.wait2 = (this.wait2 || 0) - dt; if (this.wait2 <= 0) { this.wait2 = 0.05; this.add('trail', h.x, h.y - 0.45, 0.3); } }
  }
  on(e) {
    const { x, y } = e;
    switch (e.type) {
      case 'jump': this.add('jump', x, y, 0.3); break;
      case 'djump': this.add('djump', x, y, 0.35); break;
      case 'land': this.add('land', x, y, 0.35); break;
      case 'coin': this.add('spark', x, y, 0.4); break;
      case 'heart': case 'power': case 'checkpoint': case 'secret': this.add('spark', x, y, 0.55, { big: true }); this.add('ring', x, y, 0.45); break;
      case 'stomp': this.add('poof', x, y, 0.5); this.add('ring', x, y, 0.25); break;
      case 'crumble': for (let i = 0; i < e.w * 3; i++) this.add('bit', x - e.w / 2 + 0.2 + i / 3, y + 0.2, 0.7, { vx: ((i * 37) % 11 - 5) * 0.25, vy: -1 - (i % 3) }); break;
      case 'shake': case 'fizzle': this.add('puff', x, y, 0.3); break;
      case 'hurt': case 'shieldbreak': this.add('ring', x, y, 0.35); for (let i = 0; i < 6; i++) this.add('bit', x, y, 0.5, { vx: Math.cos(i * 1.05) * 4, vy: Math.sin(i * 1.05) * 4 - 2 }); break;
      case 'bosshit': this.add('poof', x, y, 0.6, { big: true }); this.add('ring', x, y, 0.4); break;
      case 'slam': this.add('land', x - 1, y, 0.45, { big: true }); this.add('land', x + 1, y, 0.45, { big: true }); break;
      case 'burst': this.add('poof', x, y, 0.5, { big: true }); break;
      case 'bossdie': case 'goal': for (let i = 0; i < 26; i++) this.add('confetti', x, y, 1.4, { vx: Math.cos(i * 2.4) * (2 + i % 4), vy: -6 - (i * 7) % 6, hue: i }); break;
      case 'spring': this.add('jump', x, y, 0.35); break;
      default:
    }
  }
}

export const bitPos = (f, g = 14) => ({ x: f.x + f.vx * f.t, y: f.y + f.vy * f.t + 0.5 * g * f.t * f.t });

export function image(url) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture missing: ' + url)); i.src = url; });
}

export async function loadAll(names, one, tick) {
  const out = {}; let n = 0;
  await Promise.all(names.map(async (k) => { out[k] = await one(k); tick?.(++n / names.length); }));
  return out;
}

export const isGround = (lv, x, y) => {
  if (x < 0 || x >= lv.w) return true;
  if (y >= lv.h) return isGround(lv, x, lv.h - 1);
  if (y < 0) return false;
  const k = lv.grid[y * lv.w + x];
  return k === 1 || k === 6;
};
export const kindAt = (lv, x, y) => (x < 0 || y < 0 || x >= lv.w || y >= lv.h ? 0 : lv.grid[y * lv.w + x]);
export const roomOf = (lv, x, y) => lv.rooms.findIndex((r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1);
