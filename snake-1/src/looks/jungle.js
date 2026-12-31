// Look 1: a pixel-art temple in the jungle, drawn at its real pixel size and scaled up.
import { COLS, ROWS } from '../levels.js';
import { bodyLine, thickness, mouth, recoil, gaze } from '../body.js';
import { artPaths, loadImage, makeCanvas, powerIcons, badge, POWER_COLORS, PORTAL_COLORS } from '../art.js';

const T = 32;
const LEFT = 32;
const TOP = 96;
const W = COLS * T + LEFT * 2;
const H = TOP + ROWS * T + 40;
const FOOD = { food: [32, 0], points: [0, 32], slow: [64, 0], shrink: [96, 96], ghost: [64, 96] };
const PORTAL_ROW = { A: 0, B: 1, C: 2 };
const HEAD = { w: 17, half: 10 };
const BODY_HALF = 9.5;
const pick = (x, y, n) => Math.abs(Math.imul(x * 73856093 ^ y * 19349663, 83492791) >> 7) % n;

export class Jungle {
  id = 'jungle';

  constructor(stage) {
    this.canvas = makeCanvas(W, H);
    this.canvas.className = 'pixels';
    stage.append(this.canvas);
    this.view = this.canvas.getContext('2d');
    this.low = makeCanvas(W, H);
    this.g = this.low.getContext('2d');
    this.back = makeCanvas(W, H);
    this.snake = makeCanvas(W, H);
    this.sg = this.snake.getContext('2d');
    this.pixels = this.sg.createImageData(W, H);
    this.ink = new Uint32Array(this.pixels.data.buffer);
    this.bits = [];
    this.drift = Array.from({ length: 16 }, () => ({ x: Math.random() * W, y: Math.random() * H, p: Math.random() * 7 }));
    this.gateAt = 0;
    this.shake = 0;
  }

  async load() {
    this.at = await artPaths('jungle');
    const names = { tiles: 'tiles', water: 'water', enemy: 'enemy', hunter: 'hunter', portal: 'portal', food: 'food-sheet', skin: 'skin-source', dust: 'dust' };
    await Promise.all(Object.entries(names).map(async ([k, slot]) => { this[k] = await loadImage(this.at(slot)); }));
    const icons = await powerIcons();
    this.badges = Object.fromEntries(Object.entries(icons).map(([p, i]) => [p, badge(i.image, POWER_COLORS[p], 15)]));
    this.readSkin();
    this.enemy = this.outlined(this.enemy, '#ff5a3c');
    this.hunter = this.outlined(this.hunter, '#ffb43c');
    this.panel = this.cut(128, 0, 32, 32).toDataURL();
    this.ground = this.cut(32, 0, 96, 32).toDataURL();
  }

  cut(x, y, w, h) {
    const c = makeCanvas(w, h);
    c.getContext('2d').drawImage(this.tiles, x, y, w, h, 0, 0, w, h);
    return c;
  }

  // A thin bright line round dark sprites, so they stand out on dark stone.
  outlined(img, color) {
    const c = makeCanvas(img.width, img.height);
    const g = c.getContext('2d');
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(img, x, y);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(img, 0, 0);
    return c;
  }

  // The viper is drawn from the side. Mirrored along its crown it gives a head and a skin seen from above.
  readSkin() {
    const n = 56;
    const c = makeCanvas(n, n);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(this.skin, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data;
    const at = (x, y) => { const i = (y * n + x) * 4; return d[i + 3] < 128 ? null : [d[i], d[i + 1], d[i + 2]]; };
    this.headArt = [];
    for (let i = 0; i < HEAD.w; i++) {
      const x = 26 + i;
      let y = 6;
      while (y < 20 && !at(x, y)) y++;
      const row = [];
      for (let k = y + 1; k < 20; k++) { const p = at(x, k); if (!p) break; row.push(p); }
      this.headArt.push(row);
    }
    this.bodyArt = [];
    for (let i = 0; i < 10; i++) {
      const row = [];
      for (let k = 0; k < 11; k++) row.push(at(13 + i, Math.min(46, 38 + k)) || [40, 80, 40]);
      this.bodyArt.push(row);
    }
  }

  // Everything that stands still is drawn once per level.
  start(game) {
    this.game = game;
    this.gateAt = 0;
    this.bits.length = 0;
    this.sway = [];
    this.pads = [];
    const g = this.back.getContext('2d');
    g.clearRect(0, 0, W, H);
    const put = (sx, sy, w, h, x, y) => g.drawImage(this.tiles, sx, sy, w, h, x, y, w, h);
    for (let x = 0; x < W; x += T) for (let y = 0; y < H; y += T) put(32 + pick(x, y, 3) * 32, 0, 32, 32, x, y);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const n = pick(x, y, 23);
      const [sx, sy] = n === 0 ? [160, 0] : n === 1 ? [160, 352] : n < 12 ? [128, 0] : [192, 0];
      put(sx, sy, 32, 32, LEFT + x * T, TOP + y * T);
      if (n === 5) put(224, 256, 32, 32, LEFT + x * T, TOP + y * T);
    }
    g.fillStyle = 'rgba(24,20,34,.34)';
    g.fillRect(LEFT, TOP, COLS * T, ROWS * T);
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
      if ((x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) && pick(x, y, 5) === 0) put(128 + pick(y, x, 3) * 32, 256, 32, 32, LEFT + x * T, TOP + y * T);
    }
    // The temple wall, with its gold edge, and the stone rim round the floor.
    for (let x = 0; x < W; x += 96) { put(0, 192, 96, 64, x, 32); put(160, 160, 96, 32, x, 0); }
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(LEFT, TOP, COLS * T, 7);
    for (let y = TOP; y < H; y += T) for (const x of [0, W - LEFT]) put(224, 32, 32, 32, x, y);
    for (let x = 0; x < W; x += 96) put(0, 41, 95, 22, x, H - 40);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(LEFT, TOP, 5, ROWS * T);
    const gate = game.def.gate;
    const taken = gate === null ? -9 : gate;
    for (const x of [1, 6, 11, 17]) if (Math.abs(x - taken) > 3) put(192, 96, 64, 64, LEFT + x * T, 32);
    for (const x of [3, 8, 13]) if (Math.abs(x + 1 - taken) > 3 && Math.abs(x + 2 - taken) > 2) put(100, 34, 82, 22, LEFT + x * T + 8, 58);
    if (gate !== null) {
      put(176, 990, 64, 60, LEFT + gate * T, 34);
      put(32, 290, 17, 100, LEFT + gate * T - 17, -4);
      put(32, 290, 17, 100, LEFT + gate * T + 64, -4);
    }
    // Water, joined up from the corner, edge and middle pieces of its sheet.
    this.wet = [...game.slide].map((k) => {
      const x = k % COLS;
      const y = Math.floor(k / COLS);
      const n = (dx, dy) => game.isSlide(x + dx, y + dy);
      const col = !n(-1, 0) && !n(1, 0) ? 0 : !n(-1, 0) ? 8 : !n(1, 0) ? 11 : 9;
      const row = !n(0, -1) && !n(0, 1) ? 3 : !n(0, -1) ? 0 : !n(0, 1) ? 3 : 2;
      if (col === 9 && row === 2 && pick(x, y, 3) === 0) this.pads.push({ x, y, p: x * 2 + y });
      return { x, y, col, row };
    });
    this.placeRocks(g, game);
    this.plants();
  }

  placeRocks(g, game) {
    const done = new Set();
    for (const k of [...game.rocks].sort((a, b) => a - b)) {
      if (done.has(k)) continue;
      const x = k % COLS;
      const y = Math.floor(k / COLS);
      const px = LEFT + x * T;
      const py = TOP + y * T;
      const up = game.isRock(x, y - 1) || game.isRock(x, y + 1);
      const pair = game.isRock(x + 1, y) && !done.has(k + 1) && !up && !game.isRock(x + 1, y - 1) && !game.isRock(x + 1, y + 1);
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fillRect(px + 1, py + 24, pair ? 63 : 32, 11);
      if (pair) { done.add(k + 1); g.drawImage(this.tiles, 97, 1804, 60, 45, px + 2, py - 12, 60, 45); }
      else if (up || game.isRock(x - 1, y) || game.isRock(x + 1, y)) {
        // The carved blocks are as grey as the floor, so they get a warm light and an edge.
        g.drawImage(this.tiles, 224, 32, 32, 32, px, py, 32, 32);
        g.fillStyle = 'rgba(240,196,96,.24)';
        g.fillRect(px, py, 32, 32);
        g.fillStyle = 'rgba(255,232,170,.5)';
        g.fillRect(px, py, 32, 1);
      } else g.drawImage(this.tiles, 4, 1740, 29, 50, px + 2, py - 18, 29, 50);
    }
  }

  // Leaves that hang and stand round the floor; they sway in frame().
  plants() {
    const add = (sx, sy, w, h, x, y, hang = false) => this.sway.push({ sx, sy, w, h, x, y, hang, p: x * 0.7 });
    for (const x of [40, 232, 470, 610]) add(x % 3 ? 160 : 224, 288, x % 3 ? 64 : 32, 64, x, 6, true);
    for (let i = 0; i < 6; i++) {
      add(192 + (i % 2) * 32, 352, 32, 32, i % 2 ? 2 : -4, TOP + 30 + i * 68);
      add(192 + ((i + 1) % 2) * 32, 352, 32, 32, W - (i % 2 ? 30 : 34), TOP + 10 + i * 70);
    }
    for (let i = 0; i < 9; i++) add(i % 3 ? 192 : 224, 352, 32, 32, 10 + i * 79, H - 38);
    add(0, 1824, 64, 64, 0, H - 72);
    add(178, 1738, 66, 100, W - 66, -10);
  }

  resize(box) {
    const s = Math.min(box.w / W, box.h / H);
    this.k = Math.max(1, Math.ceil(s * (window.devicePixelRatio || 1)));
    this.canvas.width = W * this.k;
    this.canvas.height = H * this.k;
    this.scale = s;
    this.box = { x: box.x + (box.w - W * s) / 2, y: box.y + (box.h - H * s) / 2 };
    Object.assign(this.canvas.style, { width: `${W * s}px`, height: `${H * s}px`, left: `${this.box.x}px`, top: `${this.box.y}px` });
  }

  show(on) { this.canvas.hidden = !on; }

  toScreen(x, y) {
    return [this.box.x + (LEFT + (x + 0.5) * T) * this.scale, this.box.y + (TOP + (y + 0.5) * T) * this.scale];
  }

  picture(type) {
    const c = makeCanvas(32, 32);
    const [x, y] = FOOD[type];
    c.getContext('2d').drawImage(this.food, x, y, 32, 32, 0, 0, 32, 32);
    return c.toDataURL();
  }

  event(type, data) {
    const px = LEFT + (data.x + 0.5) * T;
    const py = TOP + (data.y + 0.5) * T;
    if (type === 'eat') {
      const [sx, sy] = FOOD[data.type];
      for (let i = 0; i < 16; i++) this.bits.push(this.bit(px, py, sx + 8 + Math.random() * 14, sy + 8 + Math.random() * 14, 4));
    }
    if (type === 'crash') {
      this.shake = 1;
      const h = this.nose || [px, py];
      for (let i = 0; i < 18; i++) this.bits.push(this.bit(h[0], h[1], -1, 0, 16));
    }
    if (type === 'gate') this.shake = 0.5;
    if (type === 'portal') for (const c of [data.from, data.to]) for (let i = 0; i < 8; i++) this.bits.push(this.bit(LEFT + (c.x + 0.5) * T, TOP + (c.y + 0.5) * T, -1, 0, 16));
    if (type === 'rock') { this.placeRocks(this.back.getContext('2d'), { rocks: new Set([data.y * COLS + data.x]), isRock: () => false }); this.shake = 0.3; }
  }

  bit(x, y, sx, sy, size) {
    const a = Math.random() * 7;
    const v = 30 + Math.random() * 70;
    return { x, y, sx, sy, size, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.5 + Math.random() * 0.4, age: 0 };
  }

  frame(dt, time) {
    const { g, game } = this;
    const dead = game.state === 'dying' || game.state === 'dead';
    g.drawImage(this.back, 0, 0);
    this.drawGate(dt, time);
    const wave = Math.floor(time * 5) % 4;
    for (const w of this.wet) g.drawImage(this.water, (w.col + wave * 12) * T, w.row * T, T, T, LEFT + w.x * T, TOP + w.y * T, T, T);
    for (const p of this.pads) g.drawImage(this.tiles, 64, 1856, 32, 32, LEFT + p.x * T + Math.round(Math.sin(time + p.p) * 3), TOP + p.y * T + Math.round(Math.cos(time * 1.3 + p.p) * 2), 32, 32);
    for (const p of game.portals.values()) this.drawPortal(p, time);
    for (const f of game.foods) this.drawFood(f, time);
    for (const e of game.enemies) this.drawEnemy(e, time);
    this.drawSnake(time, dead);
    for (const b of this.bits) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 220 * dt;
      if (b.sx < 0) { g.globalAlpha = Math.max(0, 1 - b.age / b.life); g.drawImage(this.dust, b.x - 8 | 0, b.y - 8 | 0); g.globalAlpha = 1; }
      else g.drawImage(this.food, b.sx | 0, b.sy | 0, 4, 4, b.x | 0, b.y | 0, 4, 4);
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
    this.drawLeaves(time);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const s = this.shake * 7;
    const v = this.view;
    v.imageSmoothingEnabled = false;
    v.setTransform(this.k, 0, 0, this.k, 0, 0);
    v.drawImage(this.low, Math.round((Math.random() - 0.5) * s), Math.round((Math.random() - 0.5) * s));
  }

  drawGate(dt, time) {
    const { g, game } = this;
    if (game.def.gate === null) return;
    const x = LEFT + game.def.gate * T;
    if (game.gateOpen) this.gateAt = Math.min(1, this.gateAt + dt / 1.1);
    const up = Math.round(this.gateAt * 64);
    if (up < 64) g.drawImage(this.tiles, 128, 1600 + up, 64, 64 - up, x, 32, 64, 64 - up);
    if (this.gateAt > 0) {
      const light = g.createLinearGradient(0, 40, 0, TOP + 70);
      const a = (0.45 + 0.2 * Math.sin(time * 5)) * this.gateAt;
      light.addColorStop(0, `rgba(255,214,90,${a})`);
      light.addColorStop(1, 'rgba(255,214,90,0)');
      g.fillStyle = light;
      g.fillRect(x, 40, 64, TOP + 30);
    }
  }

  drawPortal(p, time) {
    const { g } = this;
    const x = LEFT + p.x * T;
    const y = TOP + p.y * T;
    g.globalAlpha = 0.3 + 0.12 * Math.sin(time * 4 + p.x);
    g.fillStyle = PORTAL_COLORS[p.name];
    g.beginPath(); g.ellipse(x + 16, y + 17, 20, 18, 0, 0, 7); g.fill();
    g.globalAlpha = 1;
    // The sheet is a standing ring; laid flat it fills one cell.
    g.drawImage(this.portal, (Math.floor(time * 7) % 4) * 32, PORTAL_ROW[p.name] * 48, 32, 48, x - 1, y, 34, 34);
  }

  drawFood(f, time) {
    const { g } = this;
    const x = LEFT + f.x * T;
    const pop = this.game.state === 'ready' ? 1 : Math.min(1, f.age * 5);
    const hop = Math.abs(Math.sin(time * 3 + f.x)) * 4;
    const y = TOP + f.y * T;
    if (f.type !== 'food' && f.age > 10 && Math.floor(time * 8) % 2) return;
    const color = POWER_COLORS[f.type] || '#000000';
    g.globalAlpha = 0.4;
    g.fillStyle = color;
    g.beginPath(); g.ellipse(x + 16, y + 25, 14, 7, 0, 0, 7); g.fill();
    g.globalAlpha = 1;
    const s = Math.round(32 * pop);
    g.drawImage(this.food, ...FOOD[f.type], 32, 32, x + 16 - s / 2 | 0, y + 28 - s - hop | 0, s, s);
    if (this.badges[f.type]) g.drawImage(this.badges[f.type], x + 20, y - 8 - hop | 0);
  }

  drawEnemy(e, time) {
    const { g } = this;
    const x = LEFT + (e.px + (e.x - e.px) * Math.min(1, e.t)) * T;
    const y = TOP + (e.py + (e.y - e.py) * Math.min(1, e.t)) * T;
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath(); g.ellipse(x + 16, y + 24, 14, 7, 0, 0, 7); g.fill();
    if (e.hunter) {
      g.save();
      g.translate(Math.round(x + 16), Math.round(y + 16));
      g.rotate(Math.atan2(e.dy, e.dx) + Math.PI / 2);
      g.drawImage(this.hunter, (Math.floor(time * 9) % 4) * 64, 0, 64, 64, -25, -25, 50, 50);
      g.restore();
    } else {
      const row = e.dy > 0 ? 0 : e.dx < 0 ? 1 : e.dx > 0 ? 2 : 3;
      g.drawImage(this.enemy, (Math.floor(time * 9) % 3) * 32, row * 32, 32, 32, x | 0, y - 3 | 0, 32, 32);
    }
  }

  dot(x, y, c, tint) {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    this.ink[y * W + x] = 0xff000000 | Math.min(255, c[2] * tint[2]) << 16 | Math.min(255, c[1] * tint[1]) << 8 | Math.min(255, c[0] * tint[0]);
  }

  drawSnake(time, dead) {
    const { g, game } = this;
    this.ink.fill(0);
    const { line, length } = bodyLine(game, 1 / 56, 0.06);
    const push = recoil(game);
    const OUT = [22, 40, 26];
    let mood = [1, 1, 1];
    if (game.power.slow > 0) mood = [0.6, 0.95, 1.9];
    if (game.power.ghost > 0) mood = [1.35, 0.8, 1.9];
    const cold = dead ? game.stateTime * 9 + (game.state === 'dead' ? 99 : 0) : -1;
    const at = (p) => [LEFT + (p.x + 0.5) * T, TOP + (p.y + 0.5) * T];
    for (let i = line.length - 1; i >= 0; i--) {
      const p = line[i];
      const [cx, cy] = at(p);
      let half = BODY_HALF * thickness(game, p.s, length) * Math.min(1, p.edge * 3);
      if (dead) half += 2.2 * Math.exp(-((p.s - game.stateTime * 16) ** 2));
      const nx = -Math.sin(p.a);
      const ny = Math.cos(p.a);
      const step = Math.floor(p.s * T) % 20;
      const art = this.bodyArt[step < 10 ? step : 19 - step];
      const stone = p.s < cold; // after a crash it turns to stone from the head down
      for (let k = -half; k <= half; k += 0.6) {
        const e = Math.abs(k);
        const light = 1.08 - 0.34 * (nx * k * 0.5 + ny * k) / BODY_HALF;
        let c = e > half - 1.3 ? OUT : art[Math.min(10, e * (BODY_HALF / Math.max(half, 5)) | 0)];
        if (stone) { const m = (c[0] + c[1] + c[2]) / 3; c = [m, m, m + 6]; }
        this.dot(cx + nx * k, cy + ny * k, c, [light * mood[0], light * mood[1], light * mood[2]]);
      }
    }
    // Head
    const p = line[0];
    const a0 = p.a + (dead ? 0 : gaze(game, p));
    const a = Math.round(a0 / (Math.PI / 16)) * (Math.PI / 16);
    const open = mouth(game);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const hx = Math.round(at(p)[0] + Math.cos(p.a) * push * T);
    const hy = Math.round(at(p)[1] + Math.sin(p.a) * push * T);
    this.nose = [hx + cos * 12, hy + sin * 12];
    const flick = !dead && open === 0 && time % 1.7 < 0.28;
    const size = 1.18;
    for (let y = -26; y <= 26; y++) for (let x = -26; x <= 26; x++) {
      const u = (x * cos + y * sin) / size + 6;
      const v = Math.abs(-x * sin + y * cos) / size;
      const i = Math.floor(u);
      if (flick && u >= HEAD.w - 1 && u < HEAD.w + 7 && (u < HEAD.w + 4 ? v < 0.6 : Math.abs(v - (u - HEAD.w - 3) * 0.7) < 0.6)) this.dot(hx + x, hy + y, [226, 52, 58], [1, 1, 1]);
      if (i < 0 || i >= HEAD.w) continue;
      const gap = open * Math.max(0, u - 7) * 0.5;
      const row = this.headArt[i];
      const j = Math.floor(v - gap);
      let c = null;
      if (v < gap) c = v < 1.2 && u < 14 ? [236, 92, 96] : [112, 22, 38];
      else if (j < row.length) c = row[j];
      else if (j < row.length + 1.2) c = OUT;
      if (!c) continue;
      if (cold > 0) { const m = (c[0] + c[1] + c[2]) / 3; c = [m, m, m + 6]; }
      this.dot(hx + x, hy + y, c, [1.1 * mood[0], 1.1 * mood[1], 1.1 * mood[2]]);
    }
    this.sg.putImageData(this.pixels, 0, 0);
    // Shadow, then the snake. As a ghost it can be seen through.
    g.save();
    if (game.state === 'leaving') { g.beginPath(); g.rect(0, 36, W, H); g.clip(); }
    g.globalAlpha = 0.35;
    g.filter = 'brightness(0)';
    g.drawImage(this.snake, 2, 4);
    g.filter = 'none';
    g.globalAlpha = game.power.ghost > 0 ? 0.55 + 0.15 * Math.sin(time * 10) : 1;
    g.drawImage(this.snake, 0, 0);
    g.restore();
  }

  drawLeaves(time) {
    const { g } = this;
    for (const s of this.sway) for (let i = 0; i < s.h; i += 2) {
      const far = s.hang ? i / s.h : 1 - i / s.h;
      g.drawImage(this.tiles, s.sx, s.sy + i, s.w, 2, s.x + Math.round(Math.sin(time * 1.4 + s.p + i * 0.03) * far * 4), s.y + i, s.w, 2);
    }
    // Fireflies
    for (const d of this.drift) {
      const x = (d.x + Math.sin(time * 0.5 + d.p) * 40 + time * 6) % W;
      const y = (d.y + Math.cos(time * 0.7 + d.p) * 26 + H) % H;
      g.globalAlpha = 0.35 + 0.35 * Math.sin(time * 3 + d.p);
      g.drawImage(this.food, 14, 44, 2, 2, x | 0, y | 0, 2, 2);
      g.globalAlpha = 1;
    }
  }
}
