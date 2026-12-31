// Lantern Hollow: hand-painted sprites on ground drawn at an angle.
import { N, TYPES } from './data.js';
import { loadImage, canvas, Puffs } from './looks.js';

const P = 'public/assets/options/spirit/', G = 48; // pixels per cell in the painted ground
const SPR = ['bld-hut', 'bld-house', 'bld-manor', 'bld-market', 'bld-tavern', 'bld-shrine', 'bld-landmark', 'bld-mill', 'bld-quarry', 'bld-well', 'lumber-pile', 'lumber-saw', 'farm-crop', 'farm-scarecrow',
  'tree-a', 'tree-b', 'tree-c', 'rock-a', 'rock-b', 'rock-c', 'decor-flowers', 'decor-lamp', 'decor-pond', 'decor-gate', 'decor-bench', 'folk-a', 'folk-b', 'folk-c', 'folk-d', 'folk-e', 'animal-a', 'animal-b', 'animal-c'];

// parts: [picture, dx, dy from the middle in cells, width in cells, sink in cells]; smoke: [dx, dy, height]; glow: [dx, dy, height, size]
const LOOK = {
  hut: { parts: [['bld-hut', 0, 0, 1.78]], glow: [[0, 0.6, 0.5, 1.7]], smoke: [[0.1, -0.1, 1.35]] },
  house: { parts: [['bld-house', 0, 0, 2.02]], glow: [[0, 0.7, 0.5, 2.1]], smoke: [[0.2, -0.2, 1.55]] },
  manor: { parts: [['bld-manor', 0, 0, 2.0]], glow: [[0, 0.6, 0.6, 2.7]], smoke: [[0.55, -0.55, 1.75]] },
  market: { parts: [['bld-market', 0, 0, 1.75]], glow: [[-0.1, 0.8, 0.4, 2.0]], smoke: [] },
  tavern: { parts: [['bld-tavern', 0, 0, 2.0]], glow: [[0, 0.7, 0.6, 2.8]], smoke: [[-0.3, 0.1, 1.5]] },
  shrine: { parts: [['bld-shrine', 0, 0, 1.85]], glow: [[0, 0.5, 0.6, 1.9]] },
  landmark: { parts: [['bld-landmark', 0, 0, 2.5]], glow: [[0, 0.8, 0.8, 3.6], [0, 0, 2.6, 2.6]] },
  mill: { parts: [['bld-mill', 0, 0, 2.35]], glow: [[0.2, 0.6, 0.4, 1.8]], smoke: [[0.1, -0.2, 1.5]] },
  quarry: { parts: [['bld-quarry', 0, 0, 1.95]], dust: [[0, 0.1, 0.5]] },
  lumber: { parts: [['lumber-pile', -0.35, -0.35, 1.45], ['lumber-saw', 0.52, 0.45, 0.85]], dust: [[0.5, 0.5, 0.4]] },
  well: { parts: [['bld-well', 0, 0, 0.92]] },
  flowers: { parts: [['decor-flowers', 0, 0, 0.8]] },
  lamp: { parts: [['decor-lamp', 0, 0, 0.42]], glow: [[0, 0, 0.62, 3.0]] },
  bench: { parts: [['decor-bench', 0, 0, 0.85]] },
  pond: { parts: [['decor-pond', 0, 0, 1.0]] },
  gate: { parts: [['decor-gate', 0, 0, 1.0]] },
};
const TREES = [['tree-a', 1.05], ['tree-b', 0.95], ['tree-c', 1.3]], ROCKS = [['rock-a', 0.95], ['rock-b', 1.0], ['rock-c', 0.9]];

export class Renderer {
  constructor(el) { this.el = el; this.c = el.getContext('2d'); this.puffs = new Puffs(); this.petals = []; this.minZ = 34; this.maxZ = 110; }

  async load(tell) {
    let done = 0; const all = [...SPR.map((s) => ['sprites/' + s, s]), ...['grass', 'road', 'water', 'soil'].map((s) => ['textures/ground-' + s, s]), ['effects/fx-smoke', 'smoke'], ['effects/fx-glow', 'glow']];
    this.img = {};
    await Promise.all([...all.map(async ([f, k]) => { this.img[k] = await loadImage(`${P}${f}.webp`); tell(++done / all.length); }), loadImage(P + 'effects/fx-petal/sprite.png').then((i) => { this.img.petal = i; })]);
    this.spr = {}; for (const k of SPR) this.spr[k] = trim(this.img[k], k);
    this.warm = tint(this.img.glow, '#ffb45a'); this.smoke = tint(this.img.smoke, '#f3ebe0'); this.dust = tint(this.img.smoke, '#cdb491');
    this.petal = tintLight(this.img.petal);
  }

  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.el.width = w * dpr; this.el.height = h * dpr; this.light = canvas(w / 3, h / 3); }
  get tw() { return this.cam.z * 1.75; }
  project(x, y, u = 0) { const t = this.tw / 2, X = x - this.cam.x, Y = y - this.cam.y; return { x: this.w / 2 + (X - Y) * t, y: this.h / 2 + (X + Y) * t / 2 - u * this.tw * 0.62 }; }
  pick(sx, sy) { const t = this.tw / 2, a = (sx - this.w / 2) / t, b = (sy - this.h / 2) / (t / 2); return { x: this.cam.x + (a + b) / 2, y: this.cam.y + (b - a) / 2 }; }

  // ---- ground: painted once flat, then laid at an angle every frame ----
  makeBase(sim) {
    const s = N * G, base = canvas(s, s), c = base.getContext('2d');
    const fill = (img, cells) => { const p = c.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().scale(cells * G / img.width)); c.fillStyle = p; c.fillRect(0, 0, s, s); };
    fill(this.img.grass, 7);
    // soft shades of light and dark so the repeat doesn't show
    for (let i = 0; i < 90; i++) { const x = (Math.sin(i * 12.9 + sim.seed) * 0.5 + 0.5) * s, y = (Math.sin(i * 7.3 + 2) * 0.5 + 0.5) * s, r = G * (3 + (i % 5)); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? 'rgba(255,240,170,.10)' : 'rgba(30,70,50,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const layer = (grow, img, cells, over) => { const m = this.blob(sim.water, grow), l = canvas(s, s), d = l.getContext('2d'); d.drawImage(m, 0, 0); d.globalCompositeOperation = 'source-in'; const p = d.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().scale(cells * G / img.width)); d.fillStyle = p; d.fillRect(0, 0, s, s); if (over) { d.globalCompositeOperation = 'source-atop'; d.fillStyle = over; d.fillRect(0, 0, s, s); } c.drawImage(l, 0, 0); };
    layer(0.36, this.img.soil, 4, 'rgba(214,184,132,.72)'); layer(0.5, this.img.water, 9, 'rgba(70,150,150,.28)'); layer(0.72, this.img.water, 9, 'rgba(28,96,116,.32)');
    this.base = base; this.ground = canvas(s, s); this.mapOf = sim; this.drawn = -1;
  }
  // The water cells as one smooth shape. A higher cut gives a smaller shape.
  blob(cells, cut) {
    const k = 12, small = canvas(N, N), a = small.getContext('2d'), d = a.createImageData(N, N); for (let i = 0; i < N * N; i++) { d.data[i * 4 + 3] = cells[i] ? 255 : 0; } a.putImageData(d, 0, 0);
    const mid = canvas(N * k, N * k), b = mid.getContext('2d'); b.filter = 'blur(6px)'; b.imageSmoothingEnabled = false; b.drawImage(small, 0, 0, N * k, N * k); b.filter = 'none';
    const m = b.getImageData(0, 0, N * k, N * k); for (let i = 3; i < m.data.length; i += 4) m.data[i] = Math.max(0, Math.min(255, (m.data[i] / 255 - cut) * 1400)); b.putImageData(m, 0, 0);
    const out = canvas(N * G, N * G); out.getContext('2d').drawImage(mid, 0, 0, N * G, N * G); return out;
  }
  paint(sim) {
    if (this.mapOf !== sim) this.makeBase(sim);
    if (this.drawn === sim.version) return; this.drawn = sim.version;
    const c = this.ground.getContext('2d'), road = (x, y) => x >= 0 && y >= 0 && x < N && y < N && sim.road[y * N + x];
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.base, 0, 0);
    const pat = (img, cells) => { const p = c.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().scale(cells * G / img.width)); return p; };
    for (const b of sim.buildings.values()) { // trodden earth under buildings
      const t = TYPES[b.type]; if (t.group === 'decor') continue;
      c.globalAlpha = b.type === 'farm' ? 1 : 0.75; c.fillStyle = b.type === 'farm' ? pat(this.img.soil, 2.5) : '#b9a274'; c.beginPath(); c.roundRect(b.x * G + 3, b.y * G + 3, b.w * G - 6, b.h * G - 6, 12); c.fill();
    }
    c.globalAlpha = 1;
    const shape = (e) => { const p = new Path2D(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (road(x, y)) { p.roundRect(x * G + e, y * G + e, G - 2 * e, G - 2 * e, 13); if (road(x + 1, y)) p.rect(x * G + G / 2, y * G + e, G, G - 2 * e); if (road(x, y + 1)) p.rect(x * G + e, y * G + G / 2, G - 2 * e, G); if (road(x + 1, y) && road(x, y + 1) && road(x + 1, y + 1)) p.rect(x * G + G / 2, y * G + G / 2, G, G); } return p; };
    c.fillStyle = 'rgba(72,60,40,.55)'; c.fill(shape(3)); c.fillStyle = pat(this.img.road, 2.6); c.fill(shape(6)); c.fillStyle = 'rgba(255,238,205,.18)'; c.fill(shape(6));
  }

  // ---- one frame ----
  draw(sim, view, dt) {
    this.paint(sim);
    const c = this.c, t = this.tw / 2, night = sim.night; this.night = night; this.now = (this.now || 0) + dt;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, this.h); sky.addColorStop(0, '#e9dcc6'); sky.addColorStop(1, '#cfc7ae'); c.fillStyle = sky; c.fillRect(0, 0, this.w, this.h);
    const o = this.project(0, 0); c.save(); c.transform(t / G, t / 2 / G, -t / G, t / 2 / G, o.x, o.y); c.imageSmoothingQuality = 'high';
    c.drawImage(this.ground, 0, 0);
    if (view.ghost || view.tool === 'remove') this.grid(c, view);
    this.edge(c); c.restore();
    this.glints(c, sim);

    const things = []; const put = (x, y, draw) => { const p = this.project(x, y); if (p.x > -260 && p.x < this.w + 260 && p.y > -120 && p.y < this.h + 420) things.push([x + y, draw]); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = sim.nature[y * N + x]; if (v) { const [k, w] = v < 4 ? TREES[v - 1] : ROCKS[v - 4], f = (x * 7 + y * 13) % 10 / 10, j = ((x * 31 + y * 17) % 7 - 3) / 22; put(x + 0.5 + j, y + 0.5 - j, () => this.sprite(k, x + 0.5 + j, y + 0.5 - j, w * (0.85 + f * 0.3), f > 0.5, 1, v < 4 ? Math.sin(this.now * 1.1 + x + y * 2) * 0.012 : 0)); } }
    for (const b of sim.buildings.values()) { if (view.hide === b.id) continue; this.house(b.type, b.x, b.y, b.rot, b, put); }
    for (const w of sim.walkers) if (!w.hidden) put(w.x, w.y, () => this.folk(['folk-a', 'folk-b', 'folk-c', 'folk-d', 'folk-e'][w.id % 5], w, 0.72, true));
    for (const a of sim.animals) put(a.x, a.y, () => this.folk(['animal-a', 'animal-b', 'animal-c'][a.kind % 3], a, 0.42, a.moving));
    if (view.ghost) { const g = view.ghost; c.globalAlpha = 1; if (g.type !== 'road') this.house(g.type, g.x, g.y, g.rot, { built: 1, ghost: true, seed: 0, clock: 0.9, w: g.w, h: g.h }, (x, y, d) => things.push([x + y + 0.01, () => { c.globalAlpha = 0.72; d(); c.globalAlpha = 1; }])); }
    // While drawing, a second small picture keeps the lit windows, minus whatever stands in front of them.
    this.panes = null; if (night > 0.02) { const m = this.lit ||= canvas(1, 1), k = 0.6, w = Math.ceil(this.w * k), h = Math.ceil(this.h * k); if (m.width !== w || m.height !== h) { m.width = w; m.height = h; } this.panes = m.getContext('2d'); this.panes.setTransform(1, 0, 0, 1, 0, 0); this.panes.clearRect(0, 0, w, h); this.panes.setTransform(k, 0, 0, k, 0, 0); }
    things.sort((a, b) => a[0] - b[0]); for (const q of things) q[1]();

    this.emit(sim, dt); this.puffs.step(dt); this.drawPuffs(c);
    this.dark(sim, night); this.drift(c, dt, night);
  }

  grid(c, view) {
    const g = view.ghost;
    if (g) {
      c.strokeStyle = 'rgba(255,250,235,.32)'; c.lineWidth = 1; c.beginPath(); for (let i = -6; i <= 9; i++) { c.moveTo((g.x + i) * G, (g.y - 6) * G); c.lineTo((g.x + i) * G, (g.y + 9) * G); c.moveTo((g.x - 6) * G, (g.y + i) * G); c.lineTo((g.x + 9) * G, (g.y + i) * G); } c.stroke();
      const r = TYPES[g.type].reach; if (r && r < 30) { c.fillStyle = 'rgba(255,236,170,.16)'; c.strokeStyle = 'rgba(255,240,190,.7)'; c.lineWidth = 3; c.beginPath(); c.arc((g.x + g.w / 2) * G, (g.y + g.h / 2) * G, (r + 1) * G, 0, 7); c.fill(); c.stroke(); }
    }
    for (const m of view.marks) { c.fillStyle = m.ok ? 'rgba(120,210,110,.5)' : 'rgba(220,60,50,.5)'; c.fillRect(m.x * G + 2, m.y * G + 2, m.w * G - 4, m.h * G - 4); }
  }
  // The map fades into mist at its borders.
  edge(c) { const s = N * G, f = 3.2 * G, col = 'rgba(226,215,192,'; for (const [x0, y0, x1, y1, a, b, w, h] of [[0, 0, f, 0, 0, 0, f, s], [s, 0, s - f, 0, s - f, 0, f, s], [0, 0, 0, f, 0, 0, s, f], [0, s, 0, s - f, 0, s - f, s, f]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, col + '1)'); g.addColorStop(1, col + '0)'); c.fillStyle = g; c.fillRect(a - 1, b - 1, w + 2, h + 2); } }
  glints(c, sim) {
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) { const k = (i * 397 + Math.floor(this.now * 0.35 + i * 0.37) * 71) % (N * N); if (!sim.water[k]) continue; const a = Math.sin((this.now * 0.35 + i * 0.37) % 1 * Math.PI), p = this.project(k % N + 0.5, Math.floor(k / N) + 0.5), s = this.tw * 0.35; c.globalAlpha = a * 0.55 * (1 - this.night * 0.5); c.drawImage(this.img.glow, p.x - s, p.y - s * 0.12, s * 2, s * 0.24); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }

  sprite(name, x, y, cells, flip, tall = 1, lean = 0, cut = 1) {
    const s = this.spr[name], c = this.c, w = cells * this.tw, h = w * s.h / s.w * tall, p = this.project(x, y);
    const foot = p.y + s.base * w; // the front corner of the base sits a little under the middle
    c.drawImage(this.shade, p.x - w * 0.5, foot - w * 0.30, w, w * 0.36);
    const paint = (d, pic) => { d.save(); d.translate(p.x, foot); if (lean) d.transform(1, 0, lean * 6, 1, 0, 0); if (flip) d.scale(-1, 1); d.drawImage(pic, 0, s.pic.height * (1 - cut), s.pic.width, s.pic.height * cut, -w / 2, -h * cut, w, h * cut); d.restore(); };
    paint(c, s.pic); const o = this.panes; if (o) { o.globalCompositeOperation = 'destination-out'; paint(o, s.pic); o.globalCompositeOperation = 'source-over'; if (s.lit && this.home) paint(o, s.lit); }
    return { x: p.x - w / 2, y: foot - h, w, h, flip };
  }
  get shade() { if (!this._shade) { const c = canvas(64, 24), d = c.getContext('2d'), g = d.createRadialGradient(32, 12, 2, 32, 12, 30); g.addColorStop(0, 'rgba(32,30,24,.42)'); g.addColorStop(1, 'rgba(32,30,24,0)'); d.setTransform(1, 0, 0, 0.375, 0, 7.5); d.fillStyle = g; d.fillRect(0, -20, 64, 64); this._shade = c; } return this._shade; }

  house(type, x, y, rot, b, put) {
    const cx = x + b.w / 2, cy = y + b.h / 2, flip = rot % 2 === 1, c = this.c;
    if (type === 'tree') { const [k, w] = TREES[(b.seed + rot) % 3]; return put(cx, cy, () => this.sprite(k, cx, cy, w, rot > 1)); }
    if (type === 'farm') {
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const X = x + i + 0.5, Y = y + j + 0.5, man = rot < 2 ? i === b.w - 1 && j === b.h - 1 : i === 0 && j === 0; put(X, Y, () => (man ? this.sprite('farm-scarecrow', X, Y, 0.62, flip, b.built) : this.sprite('farm-crop', X, Y, 0.98, (i + j) % 2 === 1, b.built * (0.55 + 0.45 * Math.min(1, b.clock * 1.2))))); }
      return;
    }
    const l = LOOK[type], home = b.built >= 1 && !b.ghost && (TYPES[type].homes ? b.folk > 0 : b.staff > 0);
    for (const [k, dx, dy, w] of l.parts) { const a = flip ? dy : dx, e = flip ? dx : dy; put(cx + a, cy + e, () => { if (b.built < 1 && !b.ghost) { c.globalAlpha = 0.28; this.sprite(k, cx + a, cy + e, w, flip); c.globalAlpha = 1; } this.home = home; this.sprite(k, cx + a, cy + e, w, flip, 1, 0, Math.max(0.04, b.built)); this.home = false; }); }
  }
  folk(k, w, size, walk) {
    const c = this.c, s = this.spr[k], p = this.project(w.x, w.y), h = size * this.tw * 0.62, wd = h * s.w / s.h, right = w.dx - w.dy, hop = walk ? Math.abs(Math.sin(this.now * 7 + w.id * 2)) : 0;
    c.globalAlpha = w.fade ?? 1; c.drawImage(this.shade, p.x - h * 0.36, p.y - h * 0.1, h * 0.72, h * 0.26);
    c.save(); c.translate(p.x, p.y + h * 0.05 - hop * h * 0.09); c.rotate(walk ? Math.sin(this.now * 7 + w.id * 2) * 0.09 : 0); if (right > 0) c.scale(-1, 1); c.drawImage(s.pic, -wd / 2, -h, wd, h); c.restore(); c.globalAlpha = 1;
  }

  emit(sim, dt) {
    for (const b of sim.buildings.values()) {
      const l = LOOK[b.type]; if (!l || b.built < 1) continue; const f = b.rot % 2, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (l.smoke && (b.folk > 0 || b.staff > 0)) for (const [dx, dy, u] of l.smoke) if (Math.random() < dt * 1.5) this.puffs.add({ kind: 'smoke', x: cx + (f ? dy : dx), y: cy + (f ? dx : dy), u, vx: 0.16, vy: -0.1, vu: 0.42, size: 0.2, grow: 0.24, life: 3.4, alpha: 0.6, spin: 0.3 });
      if (l.dust && b.staff > 0 && Math.random() < dt * 0.7) for (const [dx, dy, u] of l.dust) this.puffs.add({ kind: 'dust', x: cx + dx, y: cy + dy, u, vu: 0.2, size: 0.2, grow: 0.4, life: 1.2, alpha: 0.5 });
    }
  }
  drawPuffs(c) { for (const p of this.puffs.list) { const q = this.project(p.x, p.y, p.u), s = (p.size + p.grow * p.t) * this.tw * 0.7, k = p.t / p.life; c.globalAlpha = p.alpha * Math.min(1, p.t * 4) * (1 - k); c.save(); c.translate(q.x, q.y); c.rotate(p.rot); c.drawImage(p.kind === 'smoke' ? this.smoke : this.dust, -s / 2, -s / 2, s, s); c.restore(); } c.globalAlpha = 1; }

  // Night: a small picture of where the light falls, laid over the whole scene.
  dark(sim, night) {
    const c = this.c, L = this.light, l = L.getContext('2d'), k = L.width / this.w, dusk = Math.sin(Math.min(1, night) * Math.PI);
    if (night < 0.01 && !(sim.hour > 16)) return;
    const mix = (a, b) => Math.round(a + (b - a) * night); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.fillStyle = `rgb(${mix(255, 52)},${mix(255, 62) - Math.round(dusk * 26)},${mix(255, 112) - Math.round(dusk * 34)})`; l.fillRect(0, 0, L.width, L.height);
    l.globalCompositeOperation = 'lighter'; const lamps = [];
    for (const b of sim.buildings.values()) { const g = LOOK[b.type]?.glow; if (!g || b.built < 1 || (TYPES[b.type].homes && !b.folk) || (TYPES[b.type].jobs && !b.staff)) continue; for (const [dx, dy, u, s] of g) { const f = b.rot % 2, p = this.project(b.x + b.w / 2 + (f ? dy : dx), b.y + b.h / 2 + (f ? dx : dy), u); if (p.x > -200 && p.x < this.w + 200 && p.y > -200 && p.y < this.h + 200) lamps.push([p, s * this.tw * (1 + Math.sin(this.now * 3 + b.id) * 0.03)]); } }
    l.globalAlpha = night; for (const [p, s] of lamps) l.drawImage(this.warm, (p.x - s) * k, (p.y - s * 0.7) * k, 2 * s * k, 1.4 * s * k);
    c.globalCompositeOperation = 'multiply'; c.drawImage(L, 0, 0, this.w, this.h);
    c.globalCompositeOperation = 'lighter'; // paper windows and lanterns shine by themselves
    if (this.panes) { c.globalAlpha = night * 0.85; c.drawImage(this.lit, 0, 0, this.w, this.h); }
    for (const b of sim.buildings.values()) if (b.type === 'lamp') { const p = this.project(b.x + 0.5, b.y + 0.5, 0.62), s = this.tw * 0.32; c.globalAlpha = night; c.drawImage(this.warm, p.x - s, p.y - s, 2 * s, 2 * s); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  // Petals by day, fireflies by night.
  drift(c, dt, night) {
    while (this.petals.length < 46) this.petals.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() * 0.7, r: Math.random() * 6, v: 0.02 + Math.random() * 0.03 });
    for (const p of this.petals) { p.x += dt * p.v * 0.9; p.y += dt * p.v; p.r += dt * 1.2; if (p.x > 1.05) p.x = -0.05; if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
      const x = p.x * this.w, y = (p.y + Math.sin(p.r) * 0.012) * this.h;
      if (night < 0.7) { c.save(); c.globalAlpha = 0.85 * (1 - night); c.translate(x, y); c.rotate(p.r); c.scale(1, Math.cos(p.r * 1.7)); c.drawImage(this.petal, -8 * p.s, -5 * p.s, 16 * p.s, 10 * p.s); c.restore(); }
      if (night > 0.4 && p.s < 0.85) { const f = Math.max(0, Math.sin(p.r * 1.4)) * (night - 0.4), s = 9 * p.s; c.globalCompositeOperation = 'lighter'; c.globalAlpha = f; c.drawImage(this.warm, x - s, y - s, 2 * s, 2 * s); c.globalCompositeOperation = 'source-over'; } }
    c.globalAlpha = 1;
  }

  icon(type) {
    const S = 128, out = canvas(S, S), c = out.getContext('2d'); c.imageSmoothingQuality = 'high';
    const fit = (k, x = 0, y = 0, z = 1) => { const s = this.spr[k], m = Math.min(S / s.w, S / s.h) * z * 0.94, w = s.w * m, h = s.h * m; c.drawImage(s.pic, (S - w) / 2 + x, (S - h) / 2 + y, w, h); };
    if (type === 'road') { c.save(); c.transform(0.7, 0.35, -0.7, 0.35, 64, 20); c.beginPath(); c.roundRect(0, 0, 90, 90, 16); c.clip(); c.drawImage(this.img.road, 0, 0, 170, 170); c.restore(); } else if (type === 'farm') { fit('farm-crop', 6, 8, 0.9); fit('farm-scarecrow', -34, 4, 0.72); } else if (type === 'lumber') { fit('lumber-pile', 0, 0, 1); } else if (type === 'tree') fit('tree-c'); else fit(LOOK[type].parts[0][0]);
    return out;
  }
  resIcons() { return { wood: this.spr['lumber-pile'].pic, people: this.spr['folk-a'].pic, gold: P + 'ui/icon-gold.webp', stone: P + 'ui/icon-stone.webp', food: P + 'ui/icon-food.webp', happy: P + 'ui/icon-happy.webp' }; }
}

// Cuts off the empty border, cleans leftover screen green, and finds the parts that glow at night.
function trim(img, name) {
  const c = canvas(img.width, img.height), d = c.getContext('2d', { willReadFrequently: true }); d.drawImage(img, 0, 0); const m = d.getImageData(0, 0, c.width, c.height), a = m.data; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (a[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, pic = canvas(w, h); pic.getContext('2d').drawImage(c, -x0, -y0);
  const out = { pic, w, h, base: base(name) };
  if (name.startsWith('bld-') && !/quarry|well|mill/.test(name)) {
    const lit = canvas(w, h), e = lit.getContext('2d'), n = e.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y + y0) * c.width + x + x0) * 4, o = (y * w + x) * 4, r = a[i], g = a[i + 1], b = a[i + 2]; if (a[i + 3] > 200 && r > 196 && g > 160 && r - b > 14 && y > h * 0.25) { n.data[o] = 255; n.data[o + 1] = 176; n.data[o + 2] = 74; n.data[o + 3] = Math.min(255, (r - 170) * 2.6); } }
    e.putImageData(n, 0, 0); out.lit = lit;
  }
  return out;
}
// How far under the middle of its cells the lowest point of a picture sits, as a part of its width.
function base(k) { return { 'decor-lamp': 0.2, 'decor-flowers': 0.12, 'farm-crop': 0.25, 'farm-scarecrow': 0.05, 'tree-a': 0.07, 'tree-b': 0.05, 'tree-c': 0.06, 'rock-a': 0.2, 'rock-b': 0.2, 'rock-c': 0.2, 'lumber-saw': 0.2 }[k] ?? 0.24; }
function tint(img, color) { const c = canvas(img.width, img.height), d = c.getContext('2d'); d.drawImage(img, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = color; d.fillRect(0, 0, c.width, c.height); return lum(img, c); }
// The glow and smoke pictures may be white on black or white on nothing: use brightness as the see-through part.
function lum(img, c) { const s = canvas(img.width, img.height), e = s.getContext('2d'); e.drawImage(img, 0, 0); const a = e.getImageData(0, 0, s.width, s.height), d = c.getContext('2d'), m = d.getImageData(0, 0, s.width, s.height); for (let i = 0; i < a.data.length; i += 4) m.data[i + 3] = a.data[i + 3] * a.data[i] / 255; d.putImageData(m, 0, 0); return c; }
function tintLight(img) { const c = canvas(img.width, img.height), d = c.getContext('2d'); d.drawImage(img, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#ffc4d2'; d.fillRect(0, 0, c.width, c.height); return c; }
