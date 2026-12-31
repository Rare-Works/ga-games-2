// Buttercup Green: 16 px tiles seen from above, drawn on a small canvas that is blown up in whole steps.
import { N, TYPES } from './data.js';
import { loadImage, canvas, Puffs } from './looks.js';

const P = 'public/assets/options/village/', T = 16, OUT = 9; // OUT: cells of forest drawn around the map
const COLS = { t: 12, f: 12, d: 12, b: 18 };                  // town, farm, dungeon, battle sheets

// Houses are rows of tiles, bottom row last. 't53' is tile 53 of the town sheet; '.' is nothing; a list stacks tiles.
const HOUSE = {
  hut: [['t65', ['t67', 't56']], ['t86', 't85']],
  hutB: [[['t65', 't56'], 't67'], ['t85', 't86']],
  house: [['t53', ['t55', 't56']], ['t65', 't67'], ['t86', 't85']],
  houseB: [['t53', 't55'], ['t65', ['t67', 't68']], ['t85', 't86']],
  manor: [['t49', ['t51', 't52']], ['t61', 't63'], ['t89', 't89'], ['t91', 't92']],
  manorB: [['t49', 't51'], [['t61', 't64'], ['t63', 't64']], ['t89', 't89'], ['t91', 't92']],
  tavern: [['t49', ['t51', 't52']], [['t61', 't64'], 't63'], ['t85', 't85'], ['t87', 't88']],
  mill: [['f94', 'f95', 'f96'], ['f106', 'f107', 'f108'], [['f118'], ['f92', 'f119'], ['f120']], [['f103', 'f130'], 'f127', ['f105', 'f132']]],
  landmark: [['t100', 't101', 't102'], [['t127', 't126'], 't127', ['t127', 't126']], ['t127', 't112', 't113'], ['t127', 't124', 't125']],
};
const PAL = { grass: '#84c669' };

export class Renderer {
  constructor(el) { this.el = el; this.c = el.getContext('2d'); this.puffs = new Puffs(); this.low = canvas(10, 10); this.l = this.low.getContext('2d'); this.minZ = 32; this.maxZ = 112; this.cache = {}; this.now = 0; }

  async load(tell) {
    let n = 0; const get = async (f) => { const i = await loadImage(P + f); tell(++n / 7); return i; };
    const [t, f, d, b, smoke, glow, torch] = await Promise.all(['tilesets/tiles-town.png', 'tilesets/tiles-farm.png', 'tilesets/tiles-dungeon.png', 'tilesets/tiles-battle.png', 'effects/fx-smoke.png', 'effects/fx-glow.png', 'sprites/decor-lamp.png'].map(get));
    this.sheet = { t, f, d, b }; this.smoke = canvas(smoke.width, smoke.height); const w = this.smoke.getContext('2d'); w.drawImage(smoke, 0, 0); w.globalCompositeOperation = 'source-atop'; w.fillStyle = 'rgba(255,250,240,.62)'; w.fillRect(0, 0, 96, 12); this.torch = torch;
    this.warm = canvas(64, 64); const g = this.warm.getContext('2d'); g.drawImage(glow, 0, 0, 64, 64); const m = g.getImageData(0, 0, 64, 64); for (let i = 0; i < m.data.length; i += 4) { const v = Math.round(m.data[i] * m.data[i + 3] / 255 / 255 * 5) / 5; m.data[i] = 255; m.data[i + 1] = 176; m.data[i + 2] = 82; m.data[i + 3] = v * 255; } g.putImageData(m, 0, 0);
  }

  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.el.width = w * dpr; this.el.height = h * dpr; }
  get s() { return Math.max(2, Math.round(this.cam.z / T)); }                    // whole screen pixels per art pixel
  get org() { const s = this.s; return [Math.round(this.cam.x * T - this.w / s / 2), Math.round(this.cam.y * T - this.h / s / 2)]; }
  project(x, y, u = 0) { const s = this.s, [ox, oy] = this.org; return { x: (x * T - ox) * s, y: (y * T - u * T - oy) * s }; }
  pick(sx, sy) { const s = this.s, [ox, oy] = this.org; return { x: (sx / s + ox) / T, y: (sy / s + oy) / T }; }

  tile(c, id, x, y, flip = false, sx = 0, sy = 0, w = T, h = T) {
    const k = id[0], n = +id.slice(1) - 1, X = (n % COLS[k]) * T + sx, Y = Math.floor(n / COLS[k]) * T + sy;
    if (flip) { c.save(); c.translate(x + w, y); c.scale(-1, 1); c.drawImage(this.sheet[k], X, Y, w, h, 0, 0, w, h); c.restore(); } else c.drawImage(this.sheet[k], X, Y, w, h, x, y, w, h);
  }

  // ---- ground ----
  paint(sim) {
    if (this.mapOf === sim && this.drawn === sim.version) return;
    const S = (N + OUT * 2) * T; if (!this.ground) this.ground = canvas(S, S);
    this.mapOf = sim; this.drawn = sim.version; const c = this.ground.getContext('2d'); c.imageSmoothingEnabled = false;
    const at = (a, x, y) => x >= 0 && y >= 0 && x < N && y < N && a[y * N + x];
    for (let y = -OUT; y < N + OUT; y++) for (let x = -OUT; x < N + OUT; x++) { const r = hash(x, y); this.tile(c, r < 0.72 ? 't1' : r < 0.93 ? 't2' : 't3', (x + OUT) * T, (y + OUT) * T); }
    // Each cell is four quarters; a quarter takes its edge from the two neighbours it touches.
    const auto = (a, set, inner) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (at(a, x, y)) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const sx = i ? 1 : -1, sy = j ? 1 : -1, H = at(a, x + sx, y), V = at(a, x, y + sy), D = at(a, x + sx, y + sy);
      const col = H ? 1 : i * 2, row = V ? 1 : j * 2; const id = H && V && !D ? inner[j * 2 + i] : set[row][col];
      if (id) this.tile(c, id, (x + OUT) * T + i * 8, (y + OUT) * T + j * 8, false, i * 8, j * 8, 8, 8);
    } };
    auto(sim.water, [['b19', 'b20', 'b21'], ['b37', 'b38', 'b39'], ['b55', 'b56', 'b57']], ['b91', 'b92', 'b38', 'b38']);
    auto(sim.road, [['t13', 't14', 't15'], ['t25', 't26', 't27'], ['t37', 't38', 't39']], ['t40', 't41', 't43', 't42']);
    for (const b of sim.buildings.values()) { const X = (b.x + OUT) * T, Y = (b.y + OUT) * T;
      if (b.type === 'farm') for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) this.tile(c, i === 0 ? 'f49' : i === b.w - 1 ? 'f51' : 'f50', X + i * T, Y + j * T);
      if (b.type === 'quarry' || b.type === 'market') for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) this.tile(c, 't44', X + i * T, Y + j * T);
      if (b.type === 'lumber') for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) this.tile(c, ['t13', 't15', 't37', 't39'][j * 2 + i], X + i * T, Y + j * T); }
  }

  // A building as one picture. night = with yellow windows.
  art(type, rot, night) {
    const key = type + rot + night; if (this.cache[key]) return this.cache[key];
    const back = rot % 2 === 1, flip = rot >= 2, rows = HOUSE[type + (back ? 'B' : '')] || HOUSE[type]; let c, d;
    if (rows) {
      const w = rows[0].length * T, h = rows.length * T; c = canvas(w, h + 14); d = c.getContext('2d'); d.imageSmoothingEnabled = false;
      if (type === 'landmark') { d.fillStyle = '#3f2631'; d.fillRect(20, 56, 24, 22); } // the dark behind the gate
      rows.forEach((r, j) => r.forEach((q, i) => { for (const id of [].concat(q)) if (id !== '.') { const pair = flip && !/t(87|88|91|92|112|113|124|125)$|^f/.test(id); this.tile(d, id, i * T, j * T + 14, pair && !/t(49|51|53|55|61|63|65|67)$/.test(id)); if (night && /t(85|89)$/.test(id)) glass(d, i * T, j * T + 14); } }));
      if (flip && /hut|house/.test(type)) { const m = canvas(c.width, c.height), e = m.getContext('2d'); e.translate(c.width, 0); e.scale(-1, 1); e.drawImage(c, 0, 0); c = m; d = c.getContext('2d'); }
      // black outline at the sides, which the roof tiles have and the wall tiles lack
      d.fillStyle = '#3f2631'; if (/hut|house|manor|tavern|landmark/.test(type)) { const y = 14 + (type === 'landmark' ? 1 : type === 'hut' ? 1 : 2) * T; d.fillRect(0, y, 1, c.height - y); d.fillRect(c.width - 1, y, 1, c.height - y); d.fillRect(0, c.height - 1, c.width, 1); }
      if (type === 'mill') d.fillRect(16, 14, 16, 1); // closes the outline at the tip of the roof
      if (type === 'tavern') this.tile(d, 't84', 0, c.height - 15);
      if (type === 'landmark') { this.tile(d, 'b71', 0, 1); this.tile(d, 'b89', 32, 1); }
    } else if (type === 'shrine') {
      c = canvas(32, 62); d = c.getContext('2d'); this.tile(d, 't64', 8, 0); d.fillStyle = '#c0cbdc'; for (const y of [16]) { this.tile(d, 't89', 8, y); if (night) glass(d, 8, y); }
      this.tile(d, 't61', 0, 30); this.tile(d, 't63', 16, 30); this.tile(d, 't89', 0, 46); this.tile(d, 't90', 16, 46); if (night) glass(d, 0, 46);
      d.fillStyle = '#3f2631'; d.fillRect(0, 46, 1, 16); d.fillRect(31, 46, 1, 16); d.fillRect(0, 61, 32, 1); d.fillRect(7, 14, 1, 18); d.fillRect(24, 14, 1, 18); this.tile(d, 't64', 8, 1);
    } else if (type === 'market') {
      c = canvas(32, 44); d = c.getContext('2d'); d.fillStyle = '#8a4836'; d.fillRect(2, 14, 2, 26); d.fillRect(28, 14, 2, 26); this.tile(d, 't65', 0, 2); this.tile(d, 't67', 16, 2);
      this.tile(d, flip ? 'f48' : 'f12', 0, 20); this.tile(d, flip ? 'f36' : 'f60', 16, 20); this.tile(d, back ? 'f24' : 'f72', back ? 0 : 16, 28); this.tile(d, 'f75', back ? 16 : 0, 28);
    } else if (type === 'lumber') {
      c = canvas(32, 40); d = c.getContext('2d'); const a = flip ? 16 : 0; this.tile(d, 't107', 16 - a, 6); this.tile(d, 't107', 20 - a * 1.25, 13); this.tile(d, 't107', 14 - a * 0.75, 20); this.tile(d, 't68', a, 4); this.tile(d, 't86', a, 20); this.tile(d, 't128', back ? 16 - a : 18 - a * 0.9, 26);
    } else if (type === 'quarry') {
      c = canvas(32, 40); d = c.getContext('2d'); const a = flip ? 16 : 0; this.tile(d, 'f90', a, 3); this.tile(d, 'f90', 16 - a, 6, true); this.tile(d, 'f90', a, 14, true); this.tile(d, 'f78', 16 - a, 24); this.tile(d, 't116', back ? a : 16 - a, back ? 25 : 16); this.tile(d, 'f90', back ? 16 - a : a, 24);
    } else {
      c = canvas(16, 32); d = c.getContext('2d'); const m = { flowers: 'f84', bench: 't95', gate: rot % 2 ? 'b53' : 'b71' }[type];
      if (type === 'well') { this.tile(d, 't93', 0, 0); this.tile(d, 't105', 0, 16); } else if (type === 'pond') { this.tile(d, 'f111', 0, 14, false, 0, 0, 8, 16); this.tile(d, 'f112', 8, 14, false, 8, 0, 8, 16); } else if (m) this.tile(d, m, 0, 15, flip);
    }
    return (this.cache[key] = c);
  }

  // ---- one frame ----
  draw(sim, view, dt) {
    this.paint(sim); this.now += dt; const s = this.s, W = Math.ceil(this.w / s) + 1, H = Math.ceil(this.h / s) + 1, night = sim.night;
    if (this.low.width !== W || this.low.height !== H) { this.low.width = W; this.low.height = H; }
    const c = this.l, [ox, oy] = this.org; c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = PAL.grass; c.fillRect(0, 0, W, H); c.translate(-ox, -oy);
    c.drawImage(this.ground, -OUT * T, -OUT * T);
    for (let i = 0; i < 60; i++) { const q = this.now * 0.4 + i * 0.31, k = (i * 397 + Math.floor(q) * 71) % (N * N); if (sim.water[k] && sim.water[k + 1]) { c.fillStyle = '#dff6ff'; const a = q % 1; c.fillRect((k % N) * T + 5 + Math.round(a * 4), Math.floor(k / N) * T + 8, a < 0.5 ? 3 : 2, 1); } }
    if (view.ghost) { const g = view.ghost, r = TYPES[g.type].reach; c.fillStyle = 'rgba(255,255,255,.10)'; for (let y = -5; y < g.h + 5; y++) for (let x = -5; x < g.w + 5; x++) if ((g.x + x + g.y + y) % 2) c.fillRect((g.x + x) * T, (g.y + y) * T, T, T);
      if (r && r < 30) { c.strokeStyle = '#fff3b0'; c.lineWidth = 1; c.setLineDash([4, 3]); c.beginPath(); c.arc((g.x + g.w / 2) * T, (g.y + g.h / 2) * T, (r + 1) * T, 0, 7); c.stroke(); c.setLineDash([]); } }
    for (const m of view.marks) { c.fillStyle = m.ok ? 'rgba(130,240,110,.5)' : 'rgba(230,50,50,.5)'; c.fillRect(m.x * T, m.y * T, m.w * T, m.h * T); c.strokeStyle = m.ok ? '#eaffd0' : '#ffd0d0'; c.strokeRect(m.x * T + 0.5, m.y * T + 0.5, m.w * T - 1, m.h * T - 1); }

    const things = [], put = (x, y, d) => { if (x * T > ox - 60 && x * T < ox + W + 60 && y * T > oy - 20 && y * T < oy + H + 80) things.push([y, d]); };
    for (let y = -OUT; y < N + OUT; y++) for (let x = -OUT; x < N + OUT; x++) {
      const on = x >= 0 && y >= 0 && x < N && y < N, v = on ? sim.nature[y * N + x] : hash(x * 3, y) < 0.8 ? 1 + Math.floor(hash(x, y * 5) * 3) : 0; if (!v) continue;
      const jx = Math.round((hash(x, y) - 0.5) * 4); put(x, y + 1, () => this.nature(v, x * T + jx, (y + 1) * T, hash(y, x)));
    }
    for (const b of sim.buildings.values()) if (view.hide !== b.id) this.building(b, sim, put, night);
    for (const w of sim.walkers) if (!w.hidden) put(w.x, w.y, () => this.person(['f109', 'd100', 'd86', 'f110', 'd101', 'd87', 'd89', 'd113'][w.id % 8], w, true));
    for (const a of sim.animals) put(a.x, a.y, () => this.person(['f121', 'f122', 'f123'][a.kind % 3], a, a.moving));
    if (view.ghost && view.ghost.type !== 'road') { const g = view.ghost; this.building({ ...g, built: 1, clock: 0.9, seed: 0, folk: 0, staff: 0 }, sim, (x, y, d) => things.push([y + 0.01, () => { c.globalAlpha = 0.75; d(); c.globalAlpha = 1; }]), 0); }
    things.sort((a, b) => a[0] - b[0]); for (const q of things) q[1]();

    this.emit(sim, dt); this.puffs.step(dt);
    for (const p of this.puffs.list) { const f = Math.min(7, Math.floor(p.t / p.life * 8)); c.globalAlpha = p.kind === 'smoke' ? 0.95 : 0.8; const z = p.kind === 'smoke' ? 12 : 9; c.drawImage(this.smoke, f * 12, 0, 12, 12, Math.round(p.x * T - z / 2), Math.round(p.y * T - p.u * T - z / 2), z, z); } c.globalAlpha = 1;
    this.dark(sim, night, c, ox, oy, W, H);

    const o = this.c; o.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); o.imageSmoothingEnabled = false; o.drawImage(this.low, 0, 0, W * s, H * s);
  }

  nature(v, x, y, r) {
    const c = this.l;
    if (v < 4) { c.fillStyle = 'rgba(40,60,50,.25)'; c.fillRect(x + 4, y - 2, 9, 2); if (v === 1) { this.tile(c, 't5', x, y - 32); this.tile(c, 't17', x, y - 16); } else if (v === 2) this.tile(c, r < 0.5 ? 't29' : 'f28', x, y - 16); else if (r < 0.35) { this.tile(c, 't4', x, y - 32); this.tile(c, 't16', x, y - 16); } else { this.tile(c, 'f4', x, y - 32); this.tile(c, 'f16', x, y - 16); } } else this.tile(c, v === 5 ? 'f78' : 'f90', x, y - 16, v === 6);
  }
  building(b, sim, put, night) {
    const c = this.l, X = b.x * T, Y = (b.y + b.h) * T;
    if (b.type === 'tree') return put(b.x, b.y + 1, () => this.nature([1, 2, 3][(b.seed + b.rot) % 3], X, Y, 0.2));
    if (b.type === 'farm') {
      const kinds = [['f65', 'f66', 'f67'], ['f5', 'f6', 'f7'], ['f29', 'f30', 'f31'], ['f41', 'f42', 'f43'], ['f17', 'f18', 'f19']], g = Math.min(2, Math.floor(b.clock * 3));
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) put(b.x + i, b.y + j + 0.9, () => { if (b.built < 1 && (i + j * b.w) / (b.w * b.h) > b.built) return; this.tile(c, kinds[(b.seed + j) % 5][g], X + i * T, (b.y + j) * T - 2); });
      return;
    }
    if (b.type === 'lamp') return put(b.x, b.y + 1, () => { const f = night > 0.3 ? Math.floor(this.now * 8 + b.seed) % 5 : 0; c.drawImage(this.torch, (f % 3) * T, Math.floor(f / 3) * T, T, T, X, Y - 17, T, T); });
    const on = night > 0.35 && (b.folk > 0 || b.staff > 0), a = this.art(b.type, b.rot, on);
    // wide art stands in the middle of the cells it covers
    put(b.x, b.y + b.h - 0.02, () => {
      const dx = X + Math.round((b.w * T - a.width) / 2), h = Math.max(2, Math.round(a.height * b.built));
      if (TYPES[b.type].group !== 'decor') { c.fillStyle = 'rgba(40,40,60,.22)'; c.fillRect(dx + 1, Y - 1, a.width, 3); }
      if (b.built < 1) { c.globalAlpha = 0.25; c.drawImage(a, dx, Y - a.height); c.globalAlpha = 1; }
      c.drawImage(a, 0, a.height - h, a.width, h, dx, Y - h, a.width, h);
      if (b.built < 1) { c.fillStyle = '#e8a56c'; for (let i = 0; i <= b.w * 2; i++) c.fillRect(X + Math.min(b.w * T - 1, i * 8), Y - h - 3, 1, h + 3); for (let y = 6; y < h; y += 10) c.fillRect(X, Y - y, b.w * T, 1); }
    });
  }
  person(id, w, walk) {
    const c = this.l, f = walk ? Math.floor(this.now * 7 + w.id) % 4 : 0, x = Math.round(w.x * T) - 8, y = Math.round(w.y * T) - 14; if ((w.fade ?? 1) < 0.5) return;
    c.fillStyle = 'rgba(40,40,60,.25)'; c.fillRect(x + 4, y + 14, 8, 2); this.tile(c, id, x, y - (f % 2), w.dx < 0);
  }
  emit(sim, dt) {
    const at = { hut: null, house: [0.5, 2.75], manor: [0.5, 3.7], tavern: [0.5, 3.7] };
    for (const b of sim.buildings.values()) {
      if (b.built < 1) continue; const p = at[b.type];
      if (p && (b.folk || b.staff) && b.rot % 2 === 0 || (b.type === 'tavern' && b.staff)) { const [dx, u] = p; if (Math.random() < dt * 1.3) this.puffs.add({ kind: 'smoke', x: b.x + 1 + (b.rot >= 2 && b.type === 'house' ? -dx : dx), y: b.y + b.h, u, vx: 0.18, vu: 0.55, life: 1.9 }); }
      if (b.type === 'hut' && b.folk && Math.random() < dt * 0.7) this.puffs.add({ kind: 'smoke', x: b.x + (b.rot === 0 || b.rot === 3 ? 1.5 : 0.5), y: b.y + b.h, u: 2, vx: 0.18, vu: 0.5, life: 1.6 });
      if ((b.type === 'quarry' || b.type === 'lumber') && b.staff && Math.random() < dt * 0.6) this.puffs.add({ kind: 'dust', x: b.x + 0.5 + Math.random(), y: b.y + b.h, u: 0.5, vu: 0.3, life: 0.8 });
    }
  }
  dark(sim, night, c, ox, oy, W, H) {
    if (night < 0.02) return; if (!this.lm) this.lm = canvas(W, H); const L = this.lm; if (L.width !== W || L.height !== H) { L.width = W; L.height = H; }
    const l = L.getContext('2d'), v = (a) => Math.round(255 + (a - 255) * night); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.fillStyle = `rgb(${v(70)},${v(78)},${v(150)})`; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'lighter'; l.globalAlpha = night; l.imageSmoothingEnabled = false;
    for (const b of sim.buildings.values()) { if (b.built < 1 || TYPES[b.type].makes === 'food' || !(b.type === 'lamp' || b.folk || (b.staff && !/quarry|lumber/.test(b.type)))) continue; const r = b.type === 'lamp' ? 44 : b.w * 15, x = Math.round((b.x + b.w / 2) * T - ox), y = Math.round((b.y + b.h - (b.type === 'lamp' ? 0.6 : 0.2)) * T - oy); if (x > -60 && y > -60 && x < W + 60 && y < H + 60) l.drawImage(this.warm, x - r, y - r, r * 2, r * 2); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.drawImage(L, 0, 0); c.restore();
    // yellow panes again on top, so they stay bright
    if (night > 0.35) for (const b of sim.buildings.values()) { if (!(b.folk || b.staff) || b.built < 1) continue; const g = this.panes(b); for (const [px, py] of g) { c.globalAlpha = 0.9; c.fillStyle = '#ffe08a'; c.fillRect(px, py, 2, 5); c.fillRect(px + 4, py, 2, 5); } c.globalAlpha = 1; }
  }
  panes(b) {
    const a = this.art(b.type, b.rot, true); if (!a.panes) { const d = a.getContext('2d').getImageData(0, 0, a.width, a.height).data; a.panes = []; const hit = (x, y) => { const i = (y * a.width + x) * 4; return d[i] === 255 && d[i + 1] === 214 && d[i + 2] === 102; }; for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width - 5; x++) if (hit(x, y) && !hit(x - 1, y) && !hit(x, y - 1) && hit(x + 4, y)) a.panes.push([x, y]); }
    const dx = b.x * T + Math.round((b.w * T - a.width) / 2), dy = (b.y + b.h) * T - a.height; return a.panes.map(([x, y]) => [x + dx, y + dy]);
  }

  icon(type) {
    const S = 128, out = canvas(S, S), c = out.getContext('2d'); c.imageSmoothingEnabled = false; let a;
    if (type === 'road') { a = canvas(32, 32); const d = a.getContext('2d');['t13', 't15', 't37', 't39'].forEach((q, i) => this.tile(d, q, (i % 2) * T, (i >> 1) * T)); } else if (type === 'farm') { a = canvas(32, 32); const d = a.getContext('2d'); this.tile(d, 'f49', 0, 0); this.tile(d, 'f51', 16, 0); this.tile(d, 'f49', 0, 16); this.tile(d, 'f51', 16, 16); this.tile(d, 'f67', 0, -2); this.tile(d, 'f67', 16, -2); this.tile(d, 'f7', 0, 14); this.tile(d, 'f7', 16, 14); } else if (type === 'tree') { a = canvas(16, 32); const d = a.getContext('2d'); this.tile(d, 't5', 0, 0); this.tile(d, 't17', 0, 16); } else if (type === 'lamp') { a = canvas(16, 16); a.getContext('2d').drawImage(this.torch, 0, 0, 16, 16, 0, 0, 16, 16); } else a = crop(this.art(type, 0, false));
    const z = Math.max(1, Math.floor(S / Math.max(a.width, a.height))); c.drawImage(a, Math.round((S - a.width * z) / 2), Math.round((S - a.height * z) / 2), a.width * z, a.height * z); return out;
  }
  resIcons() { const one = (id) => { const c = canvas(48, 48), d = c.getContext('2d'); d.imageSmoothingEnabled = false; d.scale(3, 3); this.tile(d, id, 0, 0); return c; }; return { wood: one('t107'), stone: one('f90'), gold: one('t94'), food: one('f69'), people: one('f109'), happy: one('b196') }; }
}
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Recolours the panes of a window tile.
function glass(d, x, y) { const m = d.getImageData(x, y, T, T), a = m.data; for (let i = 0; i < a.length; i += 4) if (a[i + 2] > 170 && a[i + 2] > a[i]) { a[i] = 255; a[i + 1] = 214; a[i + 2] = 102; } d.putImageData(m, x, y); }
function crop(a) { const d = a.getContext('2d').getImageData(0, 0, a.width, a.height).data; let x0 = 99, y0 = 99, x1 = 0, y1 = 0; for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) if (d[(y * a.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const c = canvas(x1 - x0 + 1, y1 - y0 + 1); c.getContext('2d').drawImage(a, -x0, -y0); return c; }
