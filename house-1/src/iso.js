// The painted look: a flat drawing seen from a corner. Everything is a picture laid on the grid.
import { W, H, HX0, HX1, HY0, HY1, ROOMS, DOOR, INNER, WALL_H, FRUIT_TREES, def, slotOf } from './data.js';
import { files, loadImage, texture } from './assets.js';
import { dims, inside } from './sim.js';
const TW = 96, TH = 48, HU = 59, M = 9; // width and height of a square, one square up, margin of forest around the plot
const LOW = .32, T = .07;
const X = (x, y) => (x - y) * TW / 2, Y = (x, y, h = 0) => (x + y) * TH / 2 - h * HU;
// cut: part of the drawing to use. wide: width in squares' widths. flat: drawn from the front, so it is slanted to lie on the wall
const ART = {
  fence: { cut: [0, 0.05, .4, .95], wide: .56 }, gate: { wide: 1.5 }, hedge: { wide: 1.5 }, window: { flat: 1 }, 'wall-clock': { flat: 1 }, 'wall-mirror': { flat: 1 }, 'wall-map': { flat: 1 }, 'wall-lamp': { flat: 1 },
  curtains: { slant: 1 }, 'wall-shelf': { slant: 1 }, 'pic-set': { slant: 1 }, pond: { wide: 2.95 }, fountain: { wide: 2 }, stool: { wide: .85 }, firepit: { wide: .95 }, 'garden-table': { wide: .98 }, hammock: { wide: 1.7 }, 'lights-row': { wide: 1.4 },
  'tree-a': { wide: 2.6 }, 'tree-b': { wide: 1.6 }, 'tree-c': { wide: 2.5 }, 'tree-back-a': { wide: 2.5 }, 'tree-fruit': { wide: 1.9 }, 'rug-round': { wide: 1.95 }, 'rug-big': { wide: 2.45 }, 'rug-small': { wide: 1.4 }, 'rug-bath': { wide: .95 }, 'bed-canopy': { wide: 1.95 }, chair: { wide: .6 }, parasol: { wide: 1.4 },
};
const seed = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

// Takes away the bright pink and green that the cut-out left on the edges and in the glows, and trims the empty border
function clean(img, id) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const D = g.getImageData(0, 0, c.width, c.height), d = D.data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  const glow = /^(lamp-|lantern|lights|table-side|gate|tree|weed)/.test(id), flower = /^(flower-d|gate|tree-c)$/.test(id);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { if (d[i + 3] < 12) { d[i + 3] = 0; continue; }
    const r = d[i], gr = d[i + 1], b = d[i + 2], pink = Math.min(r, b) - gr, green = gr - Math.max(r, b);
    if (id === 'weed') { if (pink > 8) { const v = Math.max(r, gr, b); d[i] = v; d[i + 1] = v * .97; d[i + 2] = v * .88; } }
    else if (id === 'lamp-post' && r > 185 && b > 90 && gr < 185 && r - gr > 40) { d[i] = 255; d[i + 1] = 214; d[i + 2] = 130; d[i + 3] *= .3; }
    else if (glow && !flower && pink > 22 && r > 150) { d[i] = 255; d[i + 1] = 214; d[i + 2] = 130; d[i + 3] *= .3; } else if (pink > 24 && d[i + 3] < 235) { const m = (r + b) / 2 - pink * .8; d[i] = Math.max(gr, r - pink * .8); d[i + 2] = Math.min(b, m); }
    else if (glow && green > 90 && gr > 190) { d[i] = 255; d[i + 1] = 214; d[i + 2] = 130; d[i + 3] *= .3; }
    if (d[i + 3] > 40) { const x = p % c.width, y = p / c.width | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  g.putImageData(D, 0, 0); const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0); return o;
}
function frame(img, w, h) { // a painting in a wooden frame with a pale border
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), f = 12, m = 12; g.fillStyle = '#6d4322'; g.fillRect(0, 0, w, h); g.fillStyle = '#a5713c'; g.fillRect(3, 3, w - 6, h - 6); g.fillStyle = '#5a371b'; g.fillRect(f - 2, f - 2, w - 2 * f + 4, h - 2 * f + 4); g.fillStyle = '#f5ecd6'; g.fillRect(f, f, w - 2 * f, h - 2 * f);
  const iw = w - 2 * f - 2 * m, ih = h - 2 * f - 2 * m, k = Math.max(iw / img.width, ih / img.height), sw = iw / k, sh = ih / k; g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, f + m, f + m, iw, ih); return c;
}

export class Iso {
  constructor(sim, box, look) { this.sim = sim; this.look = look; this.box = box; this.cam = { x: X(10, 10), y: Y(10, 10) }; this.zoom = .85; this.t = 0; this.shell = 1; this.img = {}; this.parts = []; this.small = new Map(); this.steps = 0;
    this.cv = document.createElement('canvas'); box.append(this.cv); this.g = this.cv.getContext('2d'); this.light = document.createElement('canvas'); this.base = document.createElement('canvas'); this.lg = this.light.getContext('2d'); }
  async load(slots, progress) {
    const L = this.look; let n = 0; const tex = ['ground', 'path-stone', 'path-gravel', 'path-wood', 'roof', 'outside-wall', ...[1, 2, 3, 4, 5].flatMap(i => ['wall-' + i, 'floor-' + i])];
    const all = [...new Set([...slots.map(s => slotOf(s, L)).filter(s => !/^(path|wall-\d|floor-\d|pic-(land|port))/.test(s)), 'player', 'neighbor-a', 'neighbor-b', 'neighbor-c', 'tree-fruit', 'tree-back-a', 'weed', 'fruit-pick', 'house-door', 'coin'])];
    const tick = () => progress(++n / (all.length + tex.length + 2));
    await Promise.all([...all.map(async s => { this.img[s] = clean(await loadImage(files(L, s)[0]), s); tick(); }), ...tex.map(async s => { const i = await loadImage(texture(L, s)), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); this.img[s] = c; tick(); }),
      loadImage(files(L, 'pic-a')[0]).then(i => { this.img['pic-landscape'] = frame(i, 300, 170); tick(); }), loadImage(files(L, 'pic-b')[0]).then(i => { this.img['pic-portrait'] = frame(i, 170, 200); tick(); })]);
  }
  resize() { const r = this.box.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); this.k = k; this.w = r.width; this.h = r.height; this.cv.width = r.width * k; this.cv.height = r.height * k; this.cv.style.cssText = `width:${r.width}px;height:${r.height}px`; this.light.width = Math.ceil(r.width / 4); this.light.height = Math.ceil(r.height / 4); }
  dispose() { this.cv.remove(); this.img = {}; }
  zoomBy(f) { this.zoom = Math.max(.42, Math.min(1.9, this.zoom * f)); }
  orbit() {} pan(dx, dy) { this.cam.x -= dx / this.zoom; this.cam.y -= dy / this.zoom; this.cam.x = Math.max(X(0, H), Math.min(X(W, 0), this.cam.x)); this.cam.y = Math.max(0, Math.min(Y(W, H), this.cam.y)); }
  dir(sx, sy) { const x = sx + sy * 1, y = sy - sx, l = Math.hypot(x, y) || 1; return [x / l, y / l]; } // screen direction to ground direction
  screen(x, y, h = 0) { return [(X(x, y) - this.cam.x) * this.zoom + this.w / 2, (Y(x, y, h) - this.cam.y) * this.zoom + this.h / 2]; }
  ground(px, py) { const a = ((px - this.w / 2) / this.zoom + this.cam.x) / (TW / 2), b = ((py - this.h / 2) / this.zoom + this.cam.y) / (TH / 2); return { x: (a + b) / 2, y: (b - a) / 2 }; }
  wallAt(px, py) { const wx = (px - this.w / 2) / this.zoom + this.cam.x, wy = (py - this.h / 2) / this.zoom + this.cam.y, x = wx / (TW / 2) + HY0, h = (Y(x, HY0) - wy) / HU; if (x < HX0 || x >= HX1 || h < .1 || h > WALL_H) return null; return { x: Math.floor(x), row: h > 1.55 ? 0 : 1, fx: x }; }

  // where a thing's drawing goes: {im, sx,sy,sw,sh, x,y,w,h, flip}
  sprite(id, r, cx, cy, h0 = 0) {
    const s = slotOf(id, this.look), im = this.img[s], a = ART[s] || {}, d = def(id, this.look) || { w: 1, d: 1, ht: 1 }, cut = a.cut || [0, 0, 1, 1], sw = im.width * (cut[2] - cut[0]), sh = im.height * (cut[3] - cut[1]), foot = (d.w + d.d) * TW / 2;
    let k; if (a.wide) k = a.wide * TW / sw; else { const cap = d.small ? TW * .46 : foot * .96; k = Math.min(cap / sw, (d.ht * HU + (d.small ? 6 : foot / 4)) / sh); }
    const w = sw * k, h = sh * k, base = d.layer === 'floor' ? h / 2 : Math.min(w, foot) / 4 * (d.small ? .6 : 1); return { im, sx: im.width * cut[0], sy: im.height * cut[1], sw, sh, x: X(cx, cy) - w / 2, y: Y(cx, cy, h0) + base - h, w, h, flip: !(r & 1) };
  }
  // Drawing a big picture small every frame is slow, so each one is made ready once at the size it is shown
  blit(g, s, alpha = 1) {
    const k = g === this.g ? this.zoom * this.k : 1, [x, y] = this.screen0(s.x, s.y); if (g === this.g && (x > this.w || y > this.h || x + s.w * this.zoom < 0 || y + s.h * this.zoom < 0)) return;
    const w = Math.max(1, Math.round(s.w * k)), key = w + '|' + s.sx; let m = this.small.get(s.im); if (!m) this.small.set(s.im, m = new Map()); let c = m.get(key); if (!c) { if (m.size > 10) m.clear(); c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, Math.round(s.h * k)); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s.im, s.sx, s.sy, s.sw, s.sh, 0, 0, c.width, c.height); m.set(key, c); }
    g.globalAlpha = alpha; if (s.flip) { g.save(); g.translate(s.x * 2 + s.w, 0); g.scale(-1, 1); g.drawImage(c, s.x, s.y, s.w, s.h); g.restore(); } else g.drawImage(c, s.x, s.y, s.w, s.h); g.globalAlpha = 1;
  }
  screen0(x, y) { return [(x - this.cam.x) * this.zoom + this.w / 2, (y - this.cam.y) * this.zoom + this.h / 2]; }
  wallItem(g, id, x, row, alpha = 1) { // on the back wall, which runs down to the right
    const d = def(id, this.look), im = this.img[slotOf(id, this.look)], a = ART[id] || { flat: 1 }, cx = x + d.w / 2, mid = d.d === 2 ? 1.42 : row === 0 ? 2.02 : 1.12; g.globalAlpha = alpha;
    if (a.slant) { const w = d.w * TW / 2 * .96, k = Math.min(w / im.width, (d.ht * HU + w / 2) / im.height), ww = im.width * k, h = im.height * k; g.save(); g.translate(X(cx, HY0), Y(cx, HY0, mid)); g.scale(-1, 1); g.drawImage(im, -ww / 2, -h / 2, ww, h); g.restore(); }
    else { const k = Math.min(d.w * TW / 2 * .92 / im.width, d.ht * HU / im.height), w = im.width * k, h = im.height * k; g.save(); g.translate(X(cx, HY0), Y(cx, HY0, mid)); g.transform(1, .5, 0, 1, 0, 0); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); }
    g.globalAlpha = 1;
  }
  // textured face: origin, then the two directions in squares (dx,dy,dh)
  face(g, slot, o, u, v, tile, shade = 0) {
    const im = this.img[slot], ax = X(u[0], u[1]), ay = Y(u[0], u[1], u[2]), bx = X(v[0], v[1]), by = Y(v[0], v[1], v[2]), lu = Math.hypot(...u), lv = Math.hypot(...v), px = im.width / tile; g.save(); g.transform(ax / lu, ay / lu, bx / lv, by / lv, X(o[0], o[1]), Y(o[0], o[1], o[2])); g.scale(1 / px, 1 / px);
    g.fillStyle = this.pat[slot] ||= g.createPattern(im, 'repeat'); g.fillRect(0, 0, lu * px, lv * px); if (shade) { g.fillStyle = shade > 0 ? `rgba(30,16,30,${shade})` : `rgba(255,240,200,${-shade})`; g.fillRect(0, 0, lu * px, lv * px); } g.restore();
  }
  poly(g, pts, fill) { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0], p[1]), Y(p[0], p[1], p[2] || 0))); g.closePath(); g.fillStyle = fill; g.fill(); }

  bake() { // ground, floors, paths and rugs only change when something is moved
    const S = this.sim.S, b = this.base, ox = X(-M, H + M), oy = Y(-M, -M); this.ox = ox; this.oy = oy; if (!b.width || b.width < 2000) { b.width = X(W + M, -M) - ox; b.height = Y(W + M, H + M) - oy; } const g = b.getContext('2d'); this.pat = {}; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, b.width, b.height); g.translate(-ox, -oy);
    this.face(g, 'ground', [-M, -M, 0], [W + 2 * M, 0, 0], [0, H + 2 * M, 0], 6);
    // darker forest floor outside the plot
    for (const [x, y, w, h] of [[-M, -M, W + 2 * M, M], [-M, H, W + 2 * M, M], [-M, 0, M, H], [W, 0, M, H]]) this.poly(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 'rgba(24,42,40,.34)');
    this.poly(g, [[HX0, HY1], [HX1, HY1], [HX1 + .5, HY1 + .5], [HX0 + .5, HY1 + .5]], 'rgba(20,20,40,.2)');
    ROOMS.forEach((r, i) => this.face(g, S.floor[i], [r.x0, HY0, 0], [r.x1 - r.x0, 0, 0], [0, HY1 - HY0, 0], 3));
    this.poly(g, [[HX0, HY0], [HX1, HY0], [HX1, HY0 + .35], [HX0, HY0 + .35]], 'rgba(30,14,30,.25)');
    for (const it of S.items) { const d = def(it.id); if (d.tile) this.face(g, it.id, [it.x, it.y, 0], [1, 0, 0], [0, 1, 0], 2.02); }
    for (const it of S.items) { const d = def(it.id); if (d.layer !== 'floor' || d.tile) continue; const [w, dd] = dims(d, it.r); this.blit(g, this.sprite(it.id, it.r, it.x + w / 2, it.y + dd / 2)); }
    this.backTrees ||= this.forest();
  }
  forest() { const o = []; for (let i = -M + 1; i < W + M - 1; i += 1.9) for (let j = -M + 1; j < H + M - 1; j += 1.9) { const x = i + seed(i, j) * 1.1, y = j + seed(j, i) * 1.1; if (x > -1.4 && y > -1.4 && x < W + 1.4 && y < H + 1.4) continue; if (x > W + 3.5 || y > H + 3.5) continue; if (x > 8.5 && x < 12.5 && y > H) continue; const k = seed(i * 3, j * 7); if (k < .16) continue; const front = x > W || y > H; o.push({ x, y, id: front ? (k < .6 ? 'bush-a' : 'bush-b') : ['tree-b', 'tree-a', 'tree-back-a', 'tree-b', 'tree-c'][Math.floor(k * 4.99)], s: .8 + seed(j, i * 2) * .45, r: k * 10 | 0 }); } return o; }

  // everything that stands up, sorted from back to front
  standing(view) {
    const S = this.sim.S, o = [], rooms = [], box = (x0, y0, x1, y1, draw) => (x0 > HX0 - .2 && y0 > HY0 - .2 && x1 < HX1 + .2 && y1 < HY1 + .1 ? rooms : o).push({ x0, y0, x1, y1, draw }), g = this.g, tall = view.mode === 'walk' ? WALL_H : LOW * 1.6;
    for (const f of this.backTrees) box(f.x - .3, f.y - .3, f.x + .3, f.y + .3, () => { const s = this.sprite(f.id, f.r, f.x, f.y); const k = f.s; s.x += s.w * (1 - k) / 2; s.y += s.h * (1 - k); s.w *= k; s.h *= k; this.blit(g, s); });
    FRUIT_TREES.forEach((t, i) => box(t.x + .1, t.y + .1, t.x + .9, t.y + .9, () => { const s = this.sprite('tree-fruit', i, t.x + .5, t.y + .5), sh = this.shake?.i === i ? Math.sin(this.t * 40) * 4 * Math.max(0, this.shake.t) : 0; s.x += sh; this.blit(g, s, this.veil(s, t.x + t.y + 1, view)); }));
    for (const w of S.weeds) box(w.x + .3, w.y + .3, w.x + .7, w.y + .7, () => { const im = this.img.weed, h = 46, ww = h * im.width / im.height; g.save(); g.translate(X(w.x + .5, w.y + .5), Y(w.x + .5, w.y + .5) + 4); g.rotate(Math.sin(this.t * 1.4 + w.x) * .06); g.drawImage(im, -ww / 2, -h, ww, h); g.restore(); });
    for (const it of S.items) { const d = def(it.id, this.look); if (d.layer !== 'main' || it.host) continue; const [w, dd] = dims(d, it.r); box(it.x + .04, it.y + .04, it.x + w - .04, it.y + dd - .04, () => this.thing(it, view)); }
    // walls: back wall and left wall stand tall, the others are cut low so you can look in
    if (this.shell < .99) {
      ROOMS.forEach((r, i) => box(r.x0, HY0 - T, r.x1, HY0, () => { this.ready('back' + i + S.paper[i], X(r.x0, HY0), Y(r.x0, HY0, WALL_H), X(r.x1, HY0), Y(r.x1, HY0), q => { this.face(q, S.paper[i], [r.x0, HY0, WALL_H], [r.x1 - r.x0, 0, 0], [0, 0, -WALL_H], 2.7, .06); this.face(q, 'path-wood', [r.x0, HY0, .16], [r.x1 - r.x0, 0, 0], [0, 0, -.16], 2, .25); }); this.poly(g, [[r.x0, HY0, WALL_H], [r.x1, HY0, WALL_H], [r.x1, HY0 - .16, WALL_H], [r.x0, HY0 - .16, WALL_H]], '#7b5534'); for (const it of S.items) if (def(it.id).layer === 'wall' && it.x >= r.x0 && it.x < r.x1) this.wallItem(g, it.id, it.x, it.y, view.hover === it.u ? .72 : 1); }));
      for (let y = HY0; y < HY1; y++) { box(HX0 - T, y, HX0, y + 1, () => { this.ready('left' + y + S.paper[0] + tall, X(HX0, y + 1), Y(HX0, y, tall), X(HX0, y), Y(HX0, y + 1), q => { q.save(); q.beginPath(); [[y + 1, tall], [y, tall], [y, 0], [y + 1, 0]].forEach(([b, h], i) => q[i ? 'lineTo' : 'moveTo'](X(HX0, b), Y(HX0, b, h))); q.clip(); this.face(q, S.paper[0], [HX0, HY1, tall], [0, HY0 - HY1, 0], [0, 0, -tall], 2.7, .2); q.restore(); }); this.poly(g, [[HX0, y, tall], [HX0, y + 1, tall], [HX0 - .16, y + 1, tall], [HX0 - .16, y, tall]], '#7b5534'); });
        for (const d of INNER) if (y < d.y0 || y >= d.y1) box(d.x - T, y, d.x + T, y + 1, () => this.low(d.x, y, 0)); box(HX1 - T, y, HX1 + T, y + 1, () => this.low(HX1, y, 0)); }
      for (let x = HX0; x < HX1; x++) if (x !== DOOR.x) box(x, HY1 - T, x + 1, HY1 + T, () => this.low(x, HY1, 1));
    }
    for (const f of this.sim.drops) box(f.x - .1, f.y - .1, f.x + .1, f.y + .1, () => { const im = this.img['fruit-pick'], h = 26, w = h * im.width / im.height; g.drawImage(im, X(f.x, f.y) - w / 2, Y(f.x, f.y, f.h) - h + 4, w, h); });
    for (const n of this.sim.people) box(n.x - .16, n.y - .16, n.x + .16, n.y + .16, () => this.person('neighbor-' + n.id, n, n.moving, n.face || n.dir, n.id === 'c' ? 74 : 96));
    if (view.mode === 'walk') { const p = view.player; box(p.x - .16, p.y - .16, p.x + .16, p.y + .16, () => this.person('player', p, p.moving, p.dir, 88)); }
    if (view.hand && view.hand.spot && !view.hand.wall && !def(view.hand.id).tile) { const h = view.hand, d = def(h.id, this.look), [w, dd] = dims(d, h.r); box(h.spot.x + .02, h.spot.y + .02, h.spot.x + w - .02, h.spot.y + dd - .02, () => this.ghost(h, d, w, dd)); }
    o.push({ x0: HX0, y0: HY0, x1: HX1, y1: HY1, draw: () => { if (this.shell < .99) for (const r of sort(rooms)) r.draw(); if (this.shell > 0) this.house(view); } }); return sort(o);
  }
  // draws something that costs time once, and copies it from then on
  ready(name, x0, y0, x1, y1, draw) {
    const q = this.zoom * this.k; if (this.readyQ !== q) { this.readyQ = q; this.done = {}; } let c = this.done[name];
    if (!c) { c = this.done[name] = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * q) + 2; c.height = Math.ceil((y1 - y0) * q) + 2; const g = c.getContext('2d'), p = this.pat; this.pat = {}; g.scale(q, q); g.translate(-x0, -y0); draw(g); this.pat = p; } this.g.drawImage(c, x0, y0, c.width / q, c.height / q);
  }
  // one square of cut-off wall, drawn once and then copied
  low(x, y, along) {
    const o = [X(x, y) - TW, Y(x, y) - TH], q = this.zoom * this.k; if (this.lowQ !== q) { this.lowQ = q; this.lowC = []; } const [sx, sy] = this.screen0(...o); if (sx > this.w || sy > this.h || sx + 2 * TW * this.zoom < 0 || sy + 2 * TW * this.zoom < 0) return; const odd = along ? 0 : (x + y) % 2, i = along + odd * 2;
    let c = this.lowC[i]; if (!c) { c = this.lowC[i] = document.createElement('canvas'); c.width = Math.ceil(2 * TW * q); c.height = Math.ceil(2 * TH * 1.5 * q); const g = c.getContext('2d'), p = this.pat; this.pat = {}; g.scale(q, q); g.translate(-o[0], -o[1]); if (along) { this.face(g, 'outside-wall', [x, y + T, LOW], [1, 0, 0], [0, 0, -LOW], 2, .1); this.poly(g, [[x, y - T, LOW], [x + 1, y - T, LOW], [x + 1, y + T, LOW], [x, y + T, LOW]], '#8a6240'); } else { this.face(g, 'outside-wall', [x + T, y + 1, LOW], [0, -1, 0], [0, 0, -LOW], 2, .25); this.poly(g, [[x - T, y, LOW], [x + T, y, LOW], [x + T, y + 1, LOW], [x - T, y + 1, LOW]], '#8a6240'); } this.pat = p; }
    this.g.drawImage(c, o[0], o[1], c.width / q, c.height / q);
  }
  thing(it, view) {
    const d = def(it.id, this.look), [w, dd] = dims(d, it.r), g = this.g, cx = it.x + w / 2, cy = it.y + dd / 2; if (d.where !== 'out' || !/tree|flower|bush|pond|fence|gate/.test(it.id)) this.shadow(cx, cy, w * .46, dd * .46);
    const s = this.sprite(it.id, it.r, cx, cy), a = view.hover === it.u ? .72 : d.cat === 'tree' ? this.veil(s, cx + cy, view) : 1; if (this.pop?.u === it.u) { const k = 1 + Math.sin(Math.min(1, this.pop.t * 4) * Math.PI) * .09; s.y -= s.h * (k - 1); s.h *= k; } this.blit(g, s, a); this.tops(it, d, a, view);
  }
  // a tree in front of the player turns see-through
  veil(s, depth, view) { const p = view.player; if (view.mode !== 'walk' || p.x + p.y > depth) return 1; const x = X(p.x, p.y), y = Y(p.x, p.y, .6); return x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h ? .4 : 1; }
  tops(it, d, a, view) { const t = this.sim.topsOf(it.u).sort((p, q) => p.x + p.y - q.x - q.y); for (const i of t) this.blit(this.g, this.sprite(i.id, i.r, i.x + .5, i.y + .5, this.surface(it.id)), view.hover === i.u ? .6 : a); }
  surface(id) { return { 'table-dining': .72, 'table-round': .9, 'table-coffee': .46, counter: .8, 'garden-table': .5, 'table-side': .7, desk: .66, dresser: .92 }[id] ?? def(id, this.look).ht * .86; }
  shadow(x, y, a, b) { const g = this.g; g.fillStyle = 'rgba(28,18,40,.17)'; g.beginPath(); g.ellipse(X(x, y), Y(x, y), (a + b) * TW / 2 * .78, (a + b) * TH / 2 * .78, 0, 0, 7); g.fill(); }
  ghost(h, d, w, dd) {
    const g = this.g, cx = h.spot.x + w / 2, cy = h.spot.y + dd / 2, z = h.spot.host ? this.surface(h.spot.host.id) : 0, s = this.sprite(h.id, h.r, cx, cy, z); s.y -= 5 + Math.sin(this.t * 4) * 2; this.blit(g, s, h.spot.ok ? .9 : .5);
    for (const t of h.tops || []) { const q = [[t.lx, t.ly], [t.ly, d.w - 1 - t.lx], [d.w - 1 - t.lx, d.d - 1 - t.ly], [d.d - 1 - t.ly, t.lx]][h.r]; const p = this.sprite(t.id, t.r, h.spot.x + q[0] + .5, h.spot.y + q[1] + .5, this.surface(h.id)); p.y -= 5; this.blit(g, p, .8); }
  }
  person(slot, p, moving, dir, h) {
    const im = this.img[slot], w = h * im.width / im.height, g = this.g, hop = moving ? Math.abs(Math.sin(this.t * 9 + p.y)) * 7 : Math.sin(this.t * 2 + p.x) * 1.6 + 1.6, sx = X(dir[0], dir[1]); if (Math.abs(sx) > 4) p.flip = sx < 0; this.shadow(p.x, p.y, .2, .2);
    g.save(); g.translate(X(p.x, p.y), Y(p.x, p.y) + 5 - hop); g.rotate(moving ? Math.sin(this.t * 9) * .035 : 0); if (p.flip) g.scale(-1, 1); g.drawImage(im, -w / 2, -h, w, h); g.restore();
  }
  // the outside of the house, shown while you are in the garden
  house(view) {
    const g = this.g, h = 2.55, top = 5.1, o = .55, mid = (HY0 + HY1) / 2, x0 = HX0, x1 = HX1; g.save(); const p = view.player, back = p.x < HX0 && p.y < HY1 + 1; this.behind = (this.behind ?? 1) + ((back ? .35 : 1) - (this.behind ?? 1)) * .1;
    const a = this.shell * this.behind, q = this.zoom * this.k; if (this.faceQ !== q) { this.faceQ = q; const c = this.fc ||= document.createElement('canvas'), ox = X(x0 - 1, HY1 + 1), oy = Y(x0 - 1, HY0 - 1, top + .5); this.fo = [ox, oy, X(x1 + 1, HY0 - 1) - ox, Y(x1 + 1, HY1 + 1) - oy]; c.width = Math.ceil(this.fo[2] * q); c.height = Math.ceil(this.fo[3] * q); const p = this.pat; this.pat = {}; const f = c.getContext('2d'); f.imageSmoothingQuality = 'high'; f.scale(q, q); f.translate(-ox, -oy); this.facade(f, h, top, o, mid, x0, x1); this.pat = p; }
    g.globalAlpha = a; g.drawImage(this.fc, ...this.fo); g.restore();
  }
  facade(g, h, top, o, mid, x0, x1) {
    this.face(g, 'outside-wall', [x0, HY1, h], [x1 - x0, 0, 0], [0, 0, -h], 3); this.face(g, 'outside-wall', [x1, HY1, h], [0, HY0 - HY1, 0], [0, 0, -h], 3, .2);
    g.save(); g.beginPath(); [[x1, HY0, h], [x1, HY1, h], [x1, mid, top - .3]].forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0], q[1]), Y(...q))); g.closePath(); g.clip(); this.face(g, 'outside-wall', [x1, HY1, top], [0, HY0 - HY1, 0], [0, 0, -(top - h)], 3, .2); g.restore();
    const front = (id, x, w, hh, z) => { const im = this.img[id], ww = w * TW / 2, H2 = hh * HU; g.save(); g.translate(X(x, HY1), Y(x, HY1, z)); g.transform(1, .5, 0, 1, 0, 0); g.drawImage(im, -ww / 2, -H2, ww, H2); g.restore(); }; front('house-door', DOOR.x + .5, 1.75, 2.15, 0); for (const x of [8.4, 13.2, 16, 19.2, 21.6]) front('window', x, 1.25, 1.3, .75);
    { const im = this.img.window; for (const y of [7.2, 3.9]) { g.save(); g.translate(X(x1, y), Y(x1, y, .75)); g.transform(1, -.5, 0, 1, 0, 0); g.drawImage(im, -TW * .31, -HU * 1.3, TW * .62, HU * 1.3); g.restore(); } }
    this.face(g, 'roof', [x0 - o, mid, top], [x1 - x0 + 2 * o, 0, 0], [0, HY1 + o - mid, h - .25 - top], 3.2, -.02); this.poly(g, [[x1 + o, mid, top], [x1 + o, HY1 + o, h - .25], [x1 + o, HY1 + o, h - .5], [x1 + o, mid, top - .28]], '#5b3d27'); this.poly(g, [[x1 + o, mid, top], [x1 + o, HY0 - o, h - .25], [x1 + o, HY0 - o, h - .5], [x1 + o, mid, top - .28]], '#6e4a2e'); this.poly(g, [[x0 - o, HY1 + o, h - .25], [x1 + o, HY1 + o, h - .25], [x1 + o, HY1 + o, h - .42], [x0 - o, HY1 + o, h - .42]], '#6e4a2e');
  }
  grid(view) {
    const g = this.g; g.lineWidth = 1; const r = view.room, hand = view.hand; g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); for (let x = 0; x <= W; x++) { g.moveTo(X(x, 0), Y(x, 0)); g.lineTo(X(x, H), Y(x, H)); } for (let y = 0; y <= H; y++) { g.moveTo(X(0, y), Y(0, y)); g.lineTo(X(W, y), Y(W, y)); } g.stroke();
    if (r !== undefined && r >= 0) { const q = ROOMS[r]; this.poly(g, [[q.x0, HY0], [q.x1, HY0], [q.x1, HY1], [q.x0, HY1]], 'rgba(255,230,140,.28)'); }
    if (hand?.spot && !hand.wall && !hand.spot.host) { const [w, d] = dims(def(hand.id), hand.r), s = hand.spot; this.poly(g, [[s.x, s.y], [s.x + w, s.y], [s.x + w, s.y + d], [s.x, s.y + d]], s.ok ? 'rgba(120,255,150,.42)' : 'rgba(255,90,80,.42)'); if (def(hand.id).tile) { g.globalAlpha = .8; this.face(g, hand.id, [s.x, s.y, 0], [1, 0, 0], [0, 1, 0], 2.02); g.globalAlpha = 1; } else if (def(hand.id).layer === 'floor') this.blit(g, this.sprite(hand.id, hand.r, s.x + w / 2, s.y + d / 2), .85); }
  }
  draw(dt, view) {
    this.t += dt; const g = this.g, sim = this.sim; if (this.rev !== sim.rev) { this.rev = sim.rev; this.bake(); } if (this.shake && (this.shake.t -= dt) <= 0) this.shake = null; if (this.pop && (this.pop.t += dt) > .3) this.pop = null;
    const p = view.player; if (view.mode === 'walk') { const e = 1 - Math.exp(-dt * 5); this.cam.x += (X(p.x, p.y) - this.cam.x) * e; this.cam.y += (Y(p.x, p.y, .7) - this.cam.y) * e; }
    const show = view.mode === 'walk' && !inside(Math.floor(p.x), Math.floor(p.y)) ? 1 : 0; this.shell += Math.sign(show - this.shell) * Math.min(Math.abs(show - this.shell), dt * 3.2);
    const z = this.zoom * this.k; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1d2f2c'; g.fillRect(0, 0, this.cv.width, this.cv.height); g.setTransform(z, 0, 0, z, this.cv.width / 2 - this.cam.x * z, this.cv.height / 2 - this.cam.y * z); g.imageSmoothingQuality = 'low';
    g.drawImage(this.base, this.ox, this.oy); if (view.mode !== 'walk') this.grid(view);
    for (const o of this.standing(view)) o.draw();
    if (view.hand?.wall && view.hand.spot) { const h = view.hand, d = def(h.id); const s = h.spot, a = d.d === 2 ? .45 : s.row === 0 ? 1.58 : .68, b = d.d === 2 ? 2.45 : a + .9; this.poly(g, [[s.x, HY0, a], [s.x + d.w, HY0, a], [s.x + d.w, HY0, b], [s.x, HY0, b]], s.ok ? 'rgba(120,255,150,.4)' : 'rgba(255,90,80,.4)'); this.wallItem(g, h.id, s.x, s.row, .85); }
    this.lights(view); this.motes(dt, view, z);
  }
  lights(view) { // a small dark layer with holes of light, laid over everything
    const k = this.sim.dark(), l = this.lg, s = this.zoom / 4, w = this.light.width, h = this.light.height; const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), warm = Math.max(0, 1 - Math.abs(k - .45) / .45), base = mix([255, 252, 244], [66, 70, 128], k), col = mix(base, [255, 196, 150], warm * .35); l.globalCompositeOperation = 'source-over'; l.fillStyle = `rgb(${col})`; l.fillRect(0, 0, w, h);
    const glows = []; if (k > .02) { l.globalCompositeOperation = 'lighter'; const spot = (x, y, z, r, a, c = '255,186,104') => { const [px, py] = this.screen(x, y, z); if (px < -400 || py < -400 || px > this.w + 400 || py > this.h + 400) return; const R = r * TW * this.zoom, q = l.createRadialGradient(px / 4, py / 4, 0, px / 4, py / 4, R / 4); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.45, `rgba(${c},${a * .45})`); q.addColorStop(1, `rgba(${c},0)`); l.fillStyle = q; l.save(); l.translate(0, py / 4 * .4); l.scale(1, .6); l.fillRect(px / 4 - R / 4, py / 4 - R / 4 * 1.7, R / 2, R / 2 * 1.7); l.restore(); glows.push([x, y, z, a]); };
      for (const it of this.sim.S.items) { const d = def(it.id, this.look); if (!d.light || it.off) continue; const c = this.sim.centre(it), ins = d.layer === 'wall' || inside(Math.floor(c[0]), Math.floor(c[1])); if (this.shell > .5 && ins) continue; const host = it.host && this.sim.byU.get(it.host), z = d.layer === 'wall' ? (it.y === 0 ? 2 : 1.1) : d.light[0] + (host ? this.surface(host.id) : 0), f = /candle|fire|stove/.test(it.id) ? 1 + Math.sin(this.t * 11 + it.u) * .05 : 1; spot(c[0], c[1], z, 1.9 + d.light[1] * 1.3, Math.min(1, d.light[1] * .85) * k * f, it.id === 'lights-row' ? '110,190,255' : undefined); }
      if (this.shell > .5) for (const x of [8.4, 13.2, 16, 19.2, 21.6]) spot(x, HY1, 1.3, 1.5, .6 * k); spot(view.player.x, view.player.y, .8, 1.6, .22 * k, '255,220,170'); }
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(this.light, 0, 0, this.cv.width, this.cv.height); g.globalCompositeOperation = 'lighter';
    for (const [x, y, z, a] of glows) { const [px, py] = this.screen(x, y, z), R = 34 * this.zoom * this.k, q = g.createRadialGradient(px * this.k, py * this.k, 0, px * this.k, py * this.k, R); q.addColorStop(0, `rgba(255,205,120,${a * .4})`); q.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = q; g.fillRect(px * this.k - R, py * this.k - R, R * 2, R * 2); } g.globalCompositeOperation = 'source-over';
  }
  motes(dt, view, z) { // petals by day, fireflies in the evening
    const k = this.sim.dark(), g = this.g, L = this.parts; while (L.length < 46) L.push({ x: Math.random() * W, y: Math.random() * H, h: Math.random() * 4, s: Math.random() * 9 }); if (this.shell < .5 && view.mode === 'walk') return; g.setTransform(z, 0, 0, z, this.cv.width / 2 - this.cam.x * z, this.cv.height / 2 - this.cam.y * z);
    for (const p of L) { p.s += dt; if (k < .5) { p.h -= dt * .28; p.x += dt * .35; if (p.h < 0 || p.x > W || inside(Math.floor(p.x), Math.floor(p.y))) { p.h = 4; p.x = Math.random() * W - 2; p.y = Math.random() * H; } g.globalAlpha = .8 * (1 - k * 2); g.fillStyle = '#ffc6da'; g.beginPath(); g.ellipse(X(p.x, p.y) + Math.sin(p.s * 2) * 9, Y(p.x, p.y, p.h), 3.4, 1.8, p.s * 1.7, 0, 7); g.fill(); } else { p.x += Math.sin(p.s * .7) * dt * .4; p.y += Math.cos(p.s * .9) * dt * .4; const a = Math.max(0, Math.sin(p.s * 1.6)) * (k - .5) * 2; if (a <= 0 || inside(Math.floor(p.x), Math.floor(p.y))) continue; g.globalCompositeOperation = 'lighter'; const x = X(p.x, p.y), y = Y(p.x, p.y, .5 + p.h * .4); g.globalAlpha = a; g.fillStyle = 'rgba(190,255,120,.25)'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = '#efffb0'; g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; } } g.globalAlpha = 1;
  }
  // what is under the mouse, frontmost first
  pick(px, py) {
    const wx = (px - this.w / 2) / this.zoom + this.cam.x, wy = (py - this.h / 2) / this.zoom + this.cam.y, hit = s => { if (wx < s.x || wx > s.x + s.w || wy < s.y || wy > s.y + s.h) return false; let u = (wx - s.x) / s.w; if (s.flip) u = 1 - u; const g = this.pk ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 1, 1); g.drawImage(s.im, -(s.sx + u * s.sw), -(s.sy + (wy - s.y) / s.h * s.sh)); return g.getImageData(0, 0, 1, 1).data[3] > 40; };
    const S = this.sim.S.items, M2 = sort(S.filter(i => def(i.id).layer === 'main' && !i.host).map(it => { const [w, d] = dims(def(it.id), it.r); return { it, x0: it.x, y0: it.y, x1: it.x + w, y1: it.y + d }; })).reverse();
    for (const { it, x0, y0, x1, y1 } of M2) { for (const t of this.sim.topsOf(it.u)) if (hit(this.sprite(t.id, t.r, t.x + .5, t.y + .5, this.surface(it.id)))) return t; if (hit(this.sprite(it.id, it.r, (x0 + x1) / 2, (y0 + y1) / 2))) return it; }
    const w = this.wallAt(px, py); if (w) { const it = this.sim.wallMap.get(w.x + w.row * W); if (it) return it; } const c = this.ground(px, py); return this.sim.floorMap.get(Math.floor(c.x) + Math.floor(c.y) * W) || null;
  }
}
// back to front: a comes first if it lies wholly behind b along x or along y
function sort(o) {
  const n = o.length, out = [], state = new Uint8Array(n); o.sort((a, b) => a.x0 + a.y0 + a.x1 + a.y1 - b.x0 - b.y0 - b.x1 - b.y1);
  const span = o.map(a => [a.x0 - a.y1 - 1.4, a.x1 - a.y0 + 1.4]); const visit = i => { if (state[i]) return; state[i] = 1; for (let j = 0; j < n; j++) { if (state[j] || j === i || span[j][1] < span[i][0] || span[j][0] > span[i][1]) continue; const a = o[j], b = o[i]; if ((a.x1 <= b.x0 && a.y0 < b.y1) || (a.y1 <= b.y0 && a.x0 < b.x1)) visit(j); } out.push(o[i]); }; for (let i = 0; i < n; i++) visit(i); return out;
}

