import * as M from './map.js';
import { CROPS } from './looks.js';

export const MIN_PER_SEC = 4.6;      // one day (6:00 to 22:00) lasts about three and a half minutes
export const CAN_FULL = 16;
const MORNING = 360, LATE = 1440, FULL_DAY = 1440;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SAVE = 'pennywhistle-patch';

export function newState() {
  const s = { day: 1, time: MORNING + 60, coins: 20, seeds: [6, 1, 0], crops: [0, 0, 0], water: CAN_FULL, tool: 0, tiles: {} };
  const put = (x, y, k, g, wet) => { s.tiles[x + ',' + y] = { wet, crop: k < 0 ? null : { k, g } }; };
  put(4, 11, 0, 1, true); put(5, 11, 0, 0.75, true); put(6, 11, 0, 0.4, false);
  put(4, 12, 1, 0.75, true); put(5, 12, 1, 0.4, false); put(6, 12, -1, 0, false);
  put(4, 13, 2, 0.45, true); put(5, 13, 2, 0.1, false); put(6, 13, -1, 0, false);
  return s;
}

export class Game {
  constructor(on) {
    this.on = on;                     // on(event, data): sounds and messages
    this.s = newState();
    this.player = { x: 6.6, y: 7.4, dir: 'down', moving: false, walk: 0, act: null, actT: 0 };
    this.villagers = M.homes.villagers.map(([x, y], i) => ({ i, home: [x, y], x, y, tx: x, ty: y, dir: 'down', moving: false, walk: 0, wait: 2 + i, talk: 0, line: 0 }));
    const h = M.homes.hens, c = M.homes.cow;
    this.animals = [
      { kind: 'cow', area: c, x: 16.5, y: 11.8, sp: 0.45 },
      { kind: 'hen', area: h, x: 9.6, y: 4.6, sp: 0.8 }, { kind: 'hen', alt: true, area: h, x: 11.2, y: 5.1, sp: 0.8 }, { kind: 'hen', area: h, x: 12.2, y: 4.2, sp: 0.8 },
      { kind: 'cat', x: M.homes.cat[0], y: M.homes.cat[1], sp: 0 },
    ].map((a, i) => ({ dir: i % 2 ? 'left' : 'right', tx: a.x, ty: a.y, moving: false, walk: 0, wait: 1 + i, peck: 0, ...a }));
    this.fx = [];
    this.mouseTile = null;
    this.load();
  }

  save() { try { localStorage.setItem(SAVE, JSON.stringify(this.s)); } catch { /* playing without saving is fine */ } }
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE));
      if (d && d.tiles && Array.isArray(d.seeds) && Number.isFinite(d.time)) this.s = { ...newState(), ...d };
    } catch { /* no save, or a broken one: start fresh */ }
  }
  restart() { this.s = newState(); Object.assign(this.player, { x: 6.6, y: 7.4, dir: 'down', act: null }); this.save(); }

  update(dt, input) {
    const p = this.player, s = this.s;
    s.time = Math.min(LATE, s.time + dt * MIN_PER_SEC);
    if (s.time < LATE) this.grow(dt * MIN_PER_SEC);

    if (p.act) {
      p.actT += dt;
      if (!p.done && p.actT > 0.28) { p.done = true; this.finish(p.act); }
      if (p.actT > 0.55) p.act = null;
      p.moving = false;
    } else {
      let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0), dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      p.moving = !!(dx || dy);
      if (p.moving) {
        this.mouseTile = null;
        p.dir = dx && (!dy || p.dir === 'left' || p.dir === 'right') ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : dy < 0 ? 'up' : dx > 0 ? 'right' : 'left');
        const n = Math.hypot(dx, dy), sp = 3.6 * dt;
        const nx = p.x + dx / n * sp, ny = p.y + dy / n * sp;
        if (!M.blocked(nx, p.y)) p.x = nx;
        if (!M.blocked(p.x, ny)) p.y = ny;
        p.walk += dt;
      } else p.walk = 0;
      if (input.use) this.use();
    }
    this.villagers.forEach((v) => this.wander(v, dt, { x0: v.home[0] - 1.5, x1: v.home[0] + 1.5, y0: v.home[1] - 0.5, y1: v.home[1] + 0.5 }, 0.9));
    this.animals.forEach((a) => a.sp && this.wander(a, dt, a.area, a.sp));
    this.fx = this.fx.filter((f) => (f.t += dt) < f.life);
  }

  wander(v, dt, area, sp) {
    const p = this.player;
    if (v.talk > 0) v.talk -= dt;
    if (v.home && (v.talk > 0 || Math.hypot(p.x - v.x, p.y - v.y) < 1.7)) {
      v.moving = false; v.walk = 0;
      const dx = p.x - v.x, dy = p.y - v.y;
      v.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      return;
    }
    if (v.wait > 0) {
      v.wait -= dt; v.moving = false; v.walk = 0; v.peck = (v.peck || 0) + dt;
      if (v.wait <= 0) { v.tx = area.x0 + Math.random() * (area.x1 - area.x0); v.ty = area.y0 + Math.random() * (area.y1 - area.y0); }
      return;
    }
    const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy);
    if (d < 0.06) { v.wait = 2 + Math.random() * 4; v.peck = 0; return; }
    const nx = v.x + dx / d * sp * dt, ny = v.y + dy / d * sp * dt;
    if (M.blocked(nx, ny, 0.2)) { v.wait = 0.8; return; }
    v.x = nx; v.y = ny; v.moving = true; v.walk += dt;
    v.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }

  grow(min) {
    for (const t of Object.values(this.s.tiles)) if (t.crop && t.wet) t.crop.g = Math.min(1, t.crop.g + min / (CROPS[t.crop.k].days * FULL_DAY));
  }

  sleep() {
    const s = this.s;
    this.grow(FULL_DAY - s.time + MORNING);
    for (const t of Object.values(s.tiles)) t.wet = false;
    s.day++; s.time = MORNING; s.water = CAN_FULL;
    Object.assign(this.player, { x: 5.6, y: 5.7, dir: 'down', act: null });
    this.save();
  }

  // The tile the tools work on: the clicked one when it is close enough, else the one in front.
  target() {
    const p = this.player, m = this.mouseTile;
    if (m && Math.hypot(m[0] + 0.5 - p.x, m[1] + 0.5 - p.y) < 2.1) return m;
    const [dx, dy] = DIRS[p.dir];
    return [Math.floor(p.x + dx * 0.8), Math.floor(p.y - 0.15 + dy * 0.75)];
  }

  // What the use key would do now: {kind, text}
  prompt() {
    const p = this.player, s = this.s;
    const v = this.villagers.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < 1.45).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (v) return { kind: 'talk', v, text: 'Talk' };
    const front = (b) => p.x > b.x + 0.2 && p.x < b.x + b.w - 0.2 && p.y >= b.y + b.h && p.y < b.y + b.h + 1.25;
    if (front(M.buildings[1])) return { kind: 'shop', text: 'Open the shop' };
    if (front(M.buildings[0])) return { kind: 'sleep', text: 'Go to sleep' };
    const near = (b) => p.x > b.x - 0.8 && p.x < b.x + b.w + 0.8 && p.y > b.y - 0.8 && p.y < b.y + b.h + 0.9;
    if ((near(M.well) || near(M.pond)) && s.water < CAN_FULL) return { kind: 'refill', well: near(M.well), text: 'Fill the watering can' };
    const [x, y] = this.target();
    if (!M.inField(x, y)) return null;
    const t = s.tiles[x + ',' + y], tool = s.tool;
    if (t && t.crop && t.crop.g >= 1) return { kind: 'pick', x, y, text: 'Pick' };
    if (tool === 0) return t ? null : { kind: 'dig', x, y, text: 'Dig' };
    if (!t) return { kind: 'hint', text: 'Dig here first (1)' };
    if (tool === 1) return t.wet ? null : s.water > 0 ? { kind: 'water', x, y, text: 'Water' } : { kind: 'hint', text: 'The can is empty. Fill it at the well or the pond' };
    if (t.crop) return t.wet ? null : { kind: 'hint', text: 'This one is thirsty (2)' };
    return s.seeds[tool - 2] > 0 ? { kind: 'plant', x, y, text: 'Plant' } : { kind: 'hint', text: 'No seeds left. The shop has more' };
  }

  use() {
    const a = this.prompt(), p = this.player;
    if (!a) return;
    if (a.x !== undefined) {
      const dx = a.x + 0.5 - p.x, dy = a.y + 0.65 - p.y;
      if (Math.hypot(dx, dy) > 0.45) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      p.act = a; p.actT = 0; p.done = false;
      return;
    }
    if (a.kind === 'talk') { a.v.talk = 6; this.on('talk', a.v); }
    else if (a.kind === 'refill') { this.s.water = CAN_FULL; this.on('refill', a); }
    else this.on(a.kind, a);
  }

  finish(a) {
    const s = this.s, key = a.x + ',' + a.y, t = s.tiles[key];
    if (a.kind === 'dig' && !t) s.tiles[key] = { wet: false, crop: null };
    else if (a.kind === 'water' && t && s.water > 0) { t.wet = true; s.water--; }
    else if (a.kind === 'plant' && t && !t.crop && s.seeds[s.tool - 2] > 0) { t.crop = { k: s.tool - 2, g: 0 }; s.seeds[s.tool - 2]--; }
    else if (a.kind === 'pick' && t && t.crop) { a.k = t.crop.k; s.crops[a.k]++; t.crop = null; }
    else return;
    this.fx.push({ kind: a.kind, x: a.x + 0.5, y: a.y + 0.6, k: a.k, t: 0, life: 0.9 });
    this.on(a.kind, a);
  }

  buy(k) { const s = this.s, c = CROPS[k]; if (s.coins < c.cost) return false; s.coins -= c.cost; s.seeds[k]++; this.save(); return true; }
  sell(k, n) { const s = this.s; n = Math.min(n, s.crops[k]); if (!n) return false; s.crops[k] -= n; s.coins += n * CROPS[k].sell; this.save(); return true; }
}
