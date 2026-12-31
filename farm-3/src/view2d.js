// The two flat looks: 16 px pixel art (meadow) and painted pictures (storybook).
import * as M from './map.js';
import { base } from './looks.js';
import { ambient, glow } from './light.js';
import { canvas, loadImage, paintGround, paintSoil, soilKey, trim } from './paint.js';

const HOT = 'rgba(255,196,96,';

class View2D {
  constructor(look, files) {
    this.look = look; this.files = files; this.icons = {}; this.img = {};
    this.canvas = document.createElement('canvas'); this.g = this.canvas.getContext('2d');
    this.lm = canvas(1, 1);
  }
  async load(progress) {
    let done = 0; const list = Object.entries(this.files);
    await Promise.all(list.map(async ([k, f]) => { this.img[k] = await loadImage(base(this.look) + f); progress(++done / list.length); }));
    this.prepare();
  }
  resize(w, h) {
    this.canvas.width = w; this.canvas.height = h;
    this.lm.width = Math.ceil(w / 4); this.lm.height = Math.ceil(h / 4);
    this.setTile(w, h);
  }
  toTile(px, py) { return [Math.floor((px + this.cx) / this.T), Math.floor((py + this.cy) / this.T)]; }

  render(game, now) {
    const { g, T } = this, w = this.canvas.width, h = this.canvas.height, p = game.player;
    const clamp = (v, size, view) => size <= view ? (size - view) / 2 : Math.min(size - view, Math.max(0, v));
    this.cx = Math.round(clamp(p.x * T - w / 2, M.W * T, w)); this.cy = Math.round(clamp((p.y - 0.6) * T - h / 2, M.H * T, h));
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = !this.pixel; g.fillStyle = this.back; g.fillRect(0, 0, w, h);
    g.translate(-this.cx, -this.cy);
    this.drawGround(g, game.s.tiles);

    const a = game.prompt();
    if (a && a.x !== undefined) {
      g.strokeStyle = 'rgba(255,250,220,.9)'; g.lineWidth = Math.max(2, T / 16);
      g.beginPath(); g.roundRect((a.x + 0.05) * T, (a.y + 0.05) * T, 0.9 * T, 0.9 * T, this.pixel ? 0 : T * 0.2); g.stroke();
    }

    const list = this.statics.slice();
    for (const [key, t] of Object.entries(game.s.tiles)) if (t.crop) { const [x, y] = key.split(',').map(Number); list.push({ y: y + 0.86, draw: () => this.crop(g, t.crop, x + 0.5, y + 0.86) }); }
    game.animals.forEach((o) => list.push({ y: o.y, draw: () => this.animal(g, o, now) }));
    game.villagers.forEach((o) => list.push({ y: o.y, draw: () => this.villager(g, o, now) }));
    list.push({ y: p.y, draw: () => this.farmer(g, p) });
    list.sort((m, n) => m.y - n.y);
    for (const o of list) {
      const c = o.cover;   // a tree or roof in front of the farmer turns see-through
      const hide = c && o.y > p.y && p.x > c[0] && p.x < c[2] && p.y > c[1] && p.y - 1 < c[3];
      if (hide) g.globalAlpha = 0.45;
      o.draw(); g.globalAlpha = 1;
    }
    game.fx.forEach((f) => this.effect(g, f));
    this.light(game.s.time, w, h);
  }

  light(time, w, h) {
    const { g, T } = this, n = glow(time), [r, gr, b] = ambient(time), q = this.lm.getContext('2d'), k = 0.25;
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over';
    q.fillStyle = `rgb(${r | 0},${gr | 0},${b | 0})`; q.fillRect(0, 0, this.lm.width, this.lm.height);
    if (n > 0) {
      q.setTransform(k, 0, 0, k, -this.cx * k, -this.cy * k); q.globalCompositeOperation = 'lighter';
      for (const l of this.lights) this.spot(q, l.x * T, l.y * T, l.r * T, 0.75 * n);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true;
    g.drawImage(this.lm, 0, 0, w, h); g.globalCompositeOperation = 'source-over';
    if (n > 0) { g.translate(-this.cx, -this.cy); g.globalCompositeOperation = this.pixel ? 'source-over' : 'screen'; this.windows(g, n); g.globalCompositeOperation = 'source-over'; }
  }
  spot(q, x, y, r, a) {
    const s = q.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, HOT + a + ')'); s.addColorStop(0.45, HOT + a * 0.45 + ')'); s.addColorStop(1, HOT + '0)');
    q.fillStyle = s; q.fillRect(x - r, y - r, r * 2, r * 2);
  }
  effect(g, f) {
    const { T } = this, k = f.t / f.life;
    if (f.kind === 'pick') {
      const i = this.cropPic[f.k], z = T * 0.75; g.globalAlpha = Math.min(1, 2 - 2 * k);
      g.drawImage(i, f.x * T - z / 2, (f.y - 0.6 - k * 1.1) * T - z / 2, z, z * i.height / i.width);
    } else {
      g.fillStyle = f.kind === 'dig' ? this.dirt : f.kind === 'water' ? '#8fd4ff' : '#f4dfa0'; g.globalAlpha = 1 - k;
      const z = this.pixel ? T / 16 * 2 : T * 0.09;
      for (let i = 0; i < 7; i++) {
        const x = (f.x + (i - 3) * 0.12 * (0.5 + k)) * T, y = (f.y - Math.sin(k * 3) * (0.35 + (i % 3) * 0.12) + k * 0.3) * T;
        if (this.pixel) g.fillRect(Math.round(x), Math.round(y), z, z); else { g.beginPath(); g.arc(x, y, z / 2 * (1 + i % 2 * 0.5), 0, 7); g.fill(); }
      }
    }
    g.globalAlpha = 1;
  }
}

/* ---------- Sunny Meadow: pixel art ---------- */
export class Meadow extends View2D {
  constructor() {
    super('meadow', { town: 'tilesets/town-tiles.png', farm: 'tilesets/farm-tiles.png', water: 'tilesets/water-tiles.png', people: 'sprites/people.png', extra: 'sprites/farm-extra.png', cat: 'sprites/cat.png', coin: 'ui/coin.png' });
    this.pixel = true; this.back = '#84c669'; this.dirt = '#c98a5a';
    this.lights = [];
  }
  setTile(w, h) { this.s = Math.max(2, Math.round(h / (15 * 16))); this.T = 16 * this.s; }
  // n: tile number, counted from 1
  tile(g, sheet, n, x, y, cols = 12) { const c = (n - 1) % cols, r = Math.floor((n - 1) / cols); g.drawImage(this.img[sheet], c * 16, r * 16, 16, 16, x, y, 16, 16); }
  pic(list, w, h) { const c = canvas(w * 16, h * 16), g = c.getContext('2d'); list.forEach(([s, n, x, y]) => this.tile(g, s, n, x * 16, y * 16, s === 'water' ? 18 : 12)); return c; }
  put(g, c, x, y) { const s = this.s; g.drawImage(c, Math.round(x * 16) * s, Math.round(y * 16) * s, c.width * s, c.height * s); }

  prepare() {
    const T = 'town', F = 'farm';
    const g0 = canvas(M.W * 16, M.H * 16), g = g0.getContext('2d');
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) this.tile(g, T, (x * 7 + y * 13 + x * y) % 9 ? 1 : 2, x * 16, y * 16);
    for (const key of M.path) {
      const [x, y] = key.split(',').map(Number), P = M.isPath;
      this.tile(g, T, 13 + (!P(x, y - 1) ? 0 : !P(x, y + 1) ? 2 : 1) * 12 + (!P(x - 1, y) ? 0 : !P(x + 1, y) ? 2 : 1), x * 16, y * 16);
    }
    for (let y = 0; y < M.pond.h; y++) for (let x = 0; x < M.pond.w; x++) {
      const c = x === 0 ? 0 : x === M.pond.w - 1 ? 2 : 1, r = y === 0 ? 0 : y === M.pond.h - 1 ? 2 : 1;
      this.tile(g, 'water', 19 + r * 18 + c, (M.pond.x + x) * 16, (M.pond.y + y) * 16, 18);
    }
    for (const f of M.flowers) if (f.k < 2 && !M.isPath(Math.floor(f.x), Math.floor(f.y))) this.tile(g, T, 3, Math.floor(f.x) * 16, Math.floor(f.y) * 16);
    this.ground = g0;

    const roof = (o, d) => [[T, o, 0, 0], [T, o + 1, 1, 0], [T, o + 3, 2, 0], [T, o + 2, 3, 0], [T, o + 12, 0, 1], [T, o + 13, 1, 1], [T, o + 13, 2, 1], [T, o + 14, 3, 1], [T, o + 15, d, 1]];
    const wall = (grey, row, top) => { const e = grey ? [77, 80] : [73, 76]; return [[T, e[0], 0, row], ...top.map((n, i) => [T, n, i + 1, row]), [T, e[1], 3, row]]; };
    const B = M.buildings;
    const make = [
      [[...roof(53, 1), ...wall(false, 2, [85, 85]), ...wall(false, 3, [86, 85])], 4, [[1, 2], [2, 2], [2, 3]]],
      [[...roof(49, 1), ...wall(false, 2, [86, 85])], 3, [[2, 2]]],
      [[...roof(53, 1), ...wall(true, 2, [90, 89])], 3, [[2, 2]]],
      [[...roof(49, 2), ...wall(false, 2, [85, 86])], 3, [[1, 2]]],
      [[...roof(53, 2), ...wall(true, 2, [89, 90])], 3, [[1, 2]]],
    ];
    this.statics = []; this.win = [];
    const add = (c, x, y, baseY, cover) => this.statics.push({ y: baseY, cover: cover && [x, y, x + c.width / 16, y + c.height / 16 - 0.6], draw: () => this.put(this.g, c, x, y) });
    B.forEach((b, i) => {
      const [tiles, h, win] = make[i], y = b.y + b.h - h;
      add(this.pic(tiles, 4, h), b.x, y, b.y + b.h, true);
      win.forEach(([wx, wy]) => { this.win.push([b.x + wx, y + wy]); this.lights.push({ x: b.x + wx + 0.5, y: y + wy + 0.8, r: 2.6 }); });
    });
    const one = (s, n) => this.pic([[s, n, 0, 0]], 1, 1);
    // the shop's boxes of vegetables, its sign, and a few farm things
    [[F, 12, 14, 5], [F, 48, 18.1, 5], [F, 36, 19.1, 5], [T, 84, 15, 5], [F, 97, 1, 7], [F, 98, 1, 8], [T, 95, 13, 13], [F, 74, 7, 4], [F, 111, 9, 3], [F, 112, 10, 3]].forEach(([s, n, x, y]) => add(one(s, n), x, y, y + 0.9));
    M.signs.forEach((s) => add(one(T, 84), s.x - 0.5, s.y - 1, s.y));
    add(this.pic([[T, 93, 0, 0], [T, 105, 0, 1]], 1, 2), M.well.x + 0.5, M.well.y - 1, M.well.y + 1);
    const f = M.fence, last = (x) => x === f.x1;
    for (const [x, y] of M.fenceTiles()) {
      let n;
      if (y === f.y0) n = x === f.x0 ? 45 : last(x) ? 47 : x === f.gate[0] - 1 ? 83 : x === f.gate[1] + 1 ? 81 : 82;
      else if (y === f.y1) n = x === f.x0 ? 69 : last(x) ? 71 : 82;
      else n = x === f.x0 ? 57 : 59;
      add(one(T, n), x, y, y + 0.85);
    }
    const tr = [this.pic([[T, 5, 0, 0], [T, 17, 0, 1]], 1, 2), this.pic([[T, 5, 0, 0], [T, 17, 0, 1]], 1, 2), this.pic([[F, 4, 0, 0], [F, 16, 0, 1]], 1, 2)];
    M.trees.forEach((t) => { add(tr[t.k], t.x - 0.5, t.y - 1.9, t.y, true); if (t.k === 1) add(one(T, 6), t.x + 0.35, t.y - 0.8, t.y + 0.02); });
    M.flowers.forEach((o) => { if (o.k === 2) add(one(F, 79), o.x - 0.5, o.y - 0.9, o.y); });

    const cut = (k, x, y, w, h) => { const c = canvas(w, h); c.getContext('2d').drawImage(this.img[k], x, y, w, h, 0, 0, w, h); return c; };
    this.can = cut('extra', 86, 2, 22, 14); this.drop = cut('extra', 91, 22, 7, 10); this.seed = cut('extra', 53, 6, 11, 13); this.hoe = one(F, 88);
    this.stages = [[5, 6, 7], [41, 42, 43], [29, 30, 31]].map((r) => [this.seed, ...r.map((n) => one(F, n))]);
    this.cropPic = [9, 45, 33].map((n) => one(F, n));
    const icon = (c) => { const k = Math.floor(96 / Math.max(c.width, c.height)), o = canvas(c.width * k, c.height * k), q = o.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL(); };
    Object.assign(this.icons, { hoe: icon(this.hoe), can: icon(this.can), coin: trim(this.img.coin).toDataURL() });
    [11, 47, 35].forEach((n, i) => { this.icons['seed' + i] = icon(one(F, n)); this.icons['crop' + i] = icon(this.cropPic[i]); });
  }
  drawGround(g, tiles) {
    g.drawImage(this.ground, 0, 0, M.W * this.T, M.H * this.T);
    for (const [key, t] of Object.entries(tiles)) { const [x, y] = key.split(',').map(Number), n = t.wet ? 2 : 1; g.drawImage(this.img.farm, (n - 1) * 16, 0, 16, 16, x * this.T, y * this.T, this.T, this.T); }
  }
  crop(g, c, x, y) { const i = this.stages[c.k][Math.min(3, Math.floor(c.g * 3 + 1e-6))]; this.put(g, i, x - i.width / 32, y - i.height / 16 + (i === this.seed ? -0.02 : 0.06)); }
  // rows on the sheet: back, right side, front; left is the right side mirrored
  person(g, n, o, col) {
    const s = this.s, row = o.dir === 'up' ? 0 : o.dir === 'down' ? 2 : 1, x = Math.round(o.x * 16) * s, y = Math.round(o.y * 16) * s;
    g.fillStyle = 'rgba(40,60,30,.25)'; g.fillRect(x - 6 * s, y - 2 * s, 12 * s, 3 * s);
    g.save(); g.translate(x, y); if (o.dir === 'left') g.scale(-1, 1);
    g.drawImage(this.img.people, col * 24, n * 72 + row * 24, 24, 24, -12 * s, -23 * s, 24 * s, 24 * s); g.restore();
  }
  step(o) { return o.moving ? [0, 1, 2, 1][Math.floor(o.walk * 7) % 4] : 1; }
  farmer(g, p) {
    const a = p.act, s = this.s, k = p.actT / 0.55;
    const tool = a && (a.kind === 'dig' ? this.hoe : a.kind === 'water' ? this.can : null);
    const draw = () => {
      if (!tool) return;
      const side = p.dir === 'left' ? -1 : 1, off = { up: [5, -12], down: [-5, -5], left: [-9, -7], right: [9, -7] }[p.dir];
      g.save(); g.translate(Math.round(p.x * 16 + off[0]) * s, Math.round(p.y * 16 + off[1]) * s); g.scale(side, 1);
      if (tool === this.hoe) { const down = Math.min(1, Math.max(0, (k - 0.3) / 0.25)); g.rotate(-0.9 + down * 1.9); g.scale(-1, 1); g.drawImage(tool, -8 * s, -13 * s, 16 * s, 16 * s); }
      else {
        g.rotate(0.35); g.drawImage(tool, -6 * s, -5 * s, 15.4 * s, 9.8 * s); g.rotate(-0.35);
        for (let i = 0; i < 3; i++) { const f = (k * 2.4 + i * 0.33) % 1; g.globalAlpha = 1 - f; g.drawImage(this.drop, (7 + i * 2) * s, (3 + f * 9) * s, 7 * s * 0.6, 10 * s * 0.6); }
        g.globalAlpha = 1;
      }
      g.restore();
    };
    if (p.dir === 'up') draw();
    this.person(g, 3, p, a ? 3 + Math.min(2, Math.floor(k * 3)) : this.step(p));
    if (p.dir !== 'up') draw();
  }
  villager(g, v) { this.person(g, [24, 45, 46][v.i], v, this.step(v)); }
  animal(g, a, now) {
    const s = this.s, x = Math.round(a.x * 16) * s, y = Math.round(a.y * 16) * s, hop = a.moving && Math.floor(a.walk * 6) % 2 ? s : 0;
    g.fillStyle = 'rgba(40,60,30,.22)'; g.fillRect(x - 6 * s, y - 2 * s, 12 * s, 3 * s);
    g.save(); g.translate(x, y - hop);
    if (a.kind === 'cat') { const f = Math.floor(now / 0.35) % 12; g.drawImage(this.img.cat, f % 4 * 16, Math.floor(f / 4) * 16, 16, 16, -8 * s, -15 * s, 16 * s, 16 * s); }
    else {
      if (a.dir === 'left' || a.dir === 'up') g.scale(-1, 1);
      const peck = a.kind === 'hen' && !a.moving && a.peck % 1.4 < 0.5 ? s : 0, n = a.kind === 'cow' ? 122 : 123;
      g.drawImage(this.img.farm, (n - 1) % 12 * 16, Math.floor((n - 1) / 12) * 16, 16, 16, -8 * s, -15 * s + peck, 16 * s, 16 * s);
    }
    g.restore();
  }
  windows(g, n) {
    const s = this.s, T = this.T;
    for (const [x, y] of this.win) {
      g.fillStyle = `rgba(255,214,110,${0.92 * n})`;
      g.fillRect(x * T + 4 * s, y * T + 4 * s, 3 * s, 7 * s); g.fillRect(x * T + 9 * s, y * T + 4 * s, 3 * s, 7 * s);
    }
  }
}

/* ---------- Autumn Storybook: painted pictures ---------- */
const names = (list) => Object.fromEntries(list.map((n) => [n, `sprites/${n}.webp`]));
export class Storybook extends View2D {
  constructor() {
    super('storybook', {
      ...names(['farmhouse', 'shop', 'house-1', 'house-2', 'house-3', 'well', 'fence', 'tree-1', 'tree-2', 'tree-3', 'flowers-1', 'flowers-2', 'bush', 'pond', 'hay', 'lamp', 'signpost', 'notice',
        'farmer-down-idle', 'farmer-down-1', 'farmer-down-2', 'farmer-up-idle', 'farmer-up-1', 'farmer-up-2', 'farmer-side-1', 'farmer-side-2', 'farmer-water', 'farmer-hoe-1', 'farmer-hoe-2',
        'villager-1', 'villager-2', 'villager-3', 'cow-1', 'cow-2', 'hen-1', 'hen-2', 'hen-b1', 'hen-b2', 'cat', 'seed-a', 'seed-b', 'seed-c', 'tool-hoe', 'tool-can',
        'crop-a-1', 'crop-a-2', 'crop-a-3', 'crop-a-4', 'crop-b-1', 'crop-b-2', 'crop-b-3', 'crop-b-4', 'crop-c-1', 'crop-c-2', 'crop-c-3', 'crop-c-4']),
      ground: 'textures/ground.webp', path: 'textures/path.webp', soil: 'textures/soil.webp', leaves: 'textures/leaves.webp', coin: 'ui/coin.webp', bag: 'ui/seed-bag.webp',
    });
    this.back = '#a9a45c'; this.dirt = '#7a5230'; this.scaled = new Map();
  }
  setTile(w, h) { this.T = Math.max(40, Math.round(h / 12.6)); this.scaled.clear(); this.ground = null; }
  // Draws a picture w tiles wide with the middle of its foot at x, y. A copy at the right size is kept, so big pictures stay sharp and quick.
  put(g, name, x, y, w, o = {}) {
    const i = this.pics[name], T = this.T, pw = Math.round(w * T), ph = Math.round(pw * i.height / i.width * (o.squash || 1)), key = name + pw + 'x' + ph;
    let c = this.scaled.get(key);
    if (!c) { c = canvas(pw, ph); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(i, 0, 0, pw, ph); this.scaled.set(key, c); }
    if (o.shade !== 0) { g.fillStyle = 'rgba(60,40,20,.22)'; g.beginPath(); g.ellipse(x * T, y * T - 1, pw * (o.shade || 0.4), pw * (o.shade || 0.4) * 0.3, 0, 0, 7); g.fill(); }
    g.save(); g.translate(Math.round(x * T), Math.round((y + (o.sink || 0)) * T)); if (o.flip) g.scale(-1, 1); if (o.sy) g.scale(1, o.sy);
    g.drawImage(c, -pw >> 1, -ph); g.restore();
  }
  prepare() {
    this.pics = {};
    for (const [k, i] of Object.entries(this.img)) if (!['ground', 'path', 'soil'].includes(k)) this.pics[k] = trim(i);
    const ratio = (k) => this.pics[k].height / this.pics[k].width;
    this.statics = []; this.lights = []; this.win = [];
    const add = (name, x, y, w, o = {}) => this.statics.push({ y, cover: o.cover && [x - w / 2, y - w * ratio(name), x + w / 2, y - 0.6], draw: () => this.put(this.g, name, x, y, w, o) });
    const lit = {
      farmhouse: [[0.21, 0.75], [0.51, 0.79], [0.78, 0.53]], shop: [[0.4, 0.77], [0.57, 0.77], [0.78, 0.8], [0.27, 0.47]], 'house-1': [[0.22, 0.72], [0.5, 0.78], [0.76, 0.5]],
      'house-2': [[0.28, 0.42], [0.4, 0.77], [0.78, 0.77], [0.69, 0.41]], 'house-3': [[0.29, 0.45], [0.41, 0.78], [0.65, 0.73], [0.7, 0.42], [0.06, 0.68]],
    };
    M.buildings.forEach((b) => {
      const w = 4.7, h = w * ratio(b.id), x = b.x + b.w / 2, y = b.y + b.h + 0.12;
      add(b.id, x, y, w, { cover: true, shade: 0.45 });
      lit[b.id].forEach(([fx, fy]) => { const l = { x: x - w / 2 + fx * w, y: y - h + fy * h, r: 2.3 }; this.lights.push(l); this.win.push({ ...l, r: 0.5 }); });
    });
    add('well', M.well.x + 1, M.well.y + 1.05, 2.1);
    const p = M.pond; this.statics.push({ y: p.y + 0.4, draw: () => this.put(this.g, 'pond', p.x + p.w / 2, p.y + p.h - 0.15, 5.5, { shade: 0 }) });
    M.trees.forEach((t) => add(['tree-1', 'tree-2', 'tree-3'][t.k], t.x, t.y, 3.1, { cover: true, shade: 0.3 }));
    M.flowers.forEach((f) => f.k === 2 ? add('bush', f.x, f.y, 1.25) : add(f.k ? 'flowers-2' : 'flowers-1', f.x, f.y, 0.95, { shade: 0 }));
    M.lamps.forEach((l) => { add('lamp', l.x, l.y, 0.95, { shade: 0.2 }); this.lights.push({ x: l.x + 0.25, y: l.y - 1.1, r: 3 }); this.win.push({ x: l.x + 0.24, y: l.y - 1.08, r: 0.6 }); });
    add('signpost', M.signs[0].x, M.signs[0].y, 1.1); add('notice', M.signs[1].x, M.signs[1].y, 1.45);
    add('hay', 1.1, 7.7, 1.5); add('hay', 13.6, 13.2, 1.5);
    // The fence picture is seen from the front, so the sides of the field are berry hedges.
    const f = M.fence, seg = (x0, x1, y) => { const n = Math.round((x1 - x0) / 1.25), w = (x1 - x0) / n; for (let i = 0; i < n; i++) add('fence', x0 + (i + 0.5) * w, y, w + 0.06, { shade: 0 }); };
    seg(f.x0, f.gate[0], f.y0 + 0.8); seg(f.gate[1] + 1, f.x1 + 1, f.y0 + 0.8); seg(f.x0, f.x1 + 1, f.y1 + 0.8);
    for (let y = f.y0 + 1.75; y < f.y1; y += 0.85) { add('bush', f.x0 + 0.5, y, 1.15); add('bush', f.x1 + 0.5, y, 1.15); }

    this.stages = ['a', 'b', 'c'].map((c) => ['seed-' + c, 1, 2, 3, 4].map((n) => typeof n === 'string' ? n : `crop-${c}-${n}`));
    this.sizes = [[0.42, 0.42, 0.75, 0.88, 1], [0.42, 0.45, 0.72, 0.85, 0.95], [0.42, 0.6, 0.95, 1.05, 1.12]];
    this.cropPic = ['crop-a-4', 'crop-b-4', 'crop-c-4'].map((n) => this.pics[n]);
    const icon = (c, over) => {
      const o = canvas(112, 112), q = o.getContext('2d'); q.imageSmoothingQuality = 'high';
      const fit = (i, x, y, s) => { const k = s / Math.max(i.width, i.height); q.drawImage(i, x + (s - i.width * k) / 2, y + (s - i.height * k) / 2, i.width * k, i.height * k); };
      fit(c, over ? 0 : 4, over ? 0 : 4, over ? 100 : 104); if (over) fit(over, 48, 48, 64); return o.toDataURL();
    };
    Object.assign(this.icons, { hoe: icon(this.pics['tool-hoe']), can: icon(this.pics['tool-can']), coin: icon(this.pics.coin) });
    this.cropPic.forEach((c, i) => { this.icons['seed' + i] = icon(this.pics.bag, c); this.icons['crop' + i] = icon(c); });
  }
  drawGround(g, tiles) {
    const T = this.T, key = soilKey(tiles);
    if (!this.ground) {
      this.plain = paintGround(T, this.img.ground, this.img.path, { grassTiles: 7, pathTiles: 4.6, wash: 'rgba(214,190,96,.16)', edge: 'rgba(90,70,30,.7)' });
      const q = this.plain.getContext('2d'); q.globalAlpha = 0.85;
      for (const t of M.trees) if (t.k !== 1) { const l = this.pics.leaves; q.drawImage(l, (t.x - 1.3) * T, (t.y - 0.75) * T, 2.6 * T, 2.6 * T * 0.55); }
      this.ground = canvas(this.plain.width, this.plain.height); this.soilNow = null;
    }
    if (this.soilNow !== key) {
      const q = this.ground.getContext('2d'); q.drawImage(this.plain, 0, 0);
      paintSoil(q, tiles, T, this.img.soil, { soilTiles: 4, wet: 'rgba(46,24,10,.52)', dry: 'rgba(170,110,60,.12)', rim: 'rgba(84,52,26,.55)' }); this.soilNow = key;
    }
    g.drawImage(this.ground, 0, 0);
  }
  crop(g, c, x, y) { const n = Math.min(4, Math.floor(c.g * 4 + 1e-6)); this.put(g, this.stages[c.k][n], x, y, this.sizes[c.k][n], { shade: 0 }); }
  farmer(g, p) {
    const f = Math.floor(p.walk * 6) % 4; let n, w = 1.08, flip = p.dir === 'left', bob = p.moving && f % 2 ? 0.03 : 0;
    if (p.act && p.act.kind === 'dig') { const hit = p.actT > 0.26; n = hit ? 'farmer-hoe-2' : 'farmer-hoe-1'; w = hit ? 2.0 : 1.55; }
    else if (p.act && p.act.kind === 'water') { n = 'farmer-water'; w = 1.14; }
    else if (p.dir === 'left' || p.dir === 'right') { n = p.moving ? (f < 2 ? 'farmer-side-1' : 'farmer-side-2') : 'farmer-side-1'; w = 0.98; }
    else n = `farmer-${p.dir}-${p.moving ? (f % 2 ? 'idle' : f ? 2 : 1) : 'idle'}`;
    const bend = p.act && (p.act.kind === 'plant' || p.act.kind === 'pick') ? 1 - 0.13 * Math.sin(Math.PI * p.actT / 0.55) : 0;
    this.put(g, n, p.x, p.y + 0.06, w, { flip, sink: -bob, sy: bend, shade: 0.36 });
    if (p.act && p.act.kind === 'water') {
      g.fillStyle = '#a9dcf5'; const side = flip ? -1 : 1;
      for (let i = 0; i < 6; i++) { const k = (p.actT * 3 + i / 6) % 1; g.globalAlpha = 1 - k * 0.7; g.beginPath(); g.ellipse((p.x + side * (0.56 + k * 0.2 + i % 2 * 0.08)) * this.T, (p.y - 0.62 + k * 0.6) * this.T, this.T * 0.03, this.T * 0.05, 0, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
  }
  villager(g, v, now) { this.put(g, 'villager-' + (v.i + 1), v.x, v.y, [1.22, 1.0, 1.02][v.i], { flip: v.dir === 'left', shade: 0.34, sink: v.moving ? -Math.abs(Math.sin(v.walk * 8)) * 0.05 : 0, sy: v.moving ? 0 : 1 + Math.sin(now * 2 + v.i) * 0.008 }); }
  animal(g, a, now) {
    if (a.kind === 'cat') return this.put(g, 'cat', a.x, a.y, 0.95, { sy: 1 + Math.sin(now * 1.6) * 0.025, sink: 0 });
    if (a.kind === 'cow') return this.put(g, a.moving || a.peck % 9 < 3 ? 'cow-1' : 'cow-2', a.x, a.y, 2.2, { flip: a.dir === 'right', sink: a.moving ? -Math.abs(Math.sin(a.walk * 5)) * 0.04 : 0 });
    const peck = !a.moving && a.peck % 1.6 < 0.7;
    this.put(g, `hen-${a.alt ? 'b' : ''}${peck ? 2 : 1}`, a.x, a.y, peck ? 0.82 : 0.7, { flip: a.dir === 'left' || a.dir === 'up', sink: a.moving ? -Math.abs(Math.sin(a.walk * 12)) * 0.05 : 0 });
  }
  windows(g, n) { const T = this.T; for (const l of this.win) this.spot(g, l.x * T, l.y * T, l.r * T, 0.85 * n); }
}
