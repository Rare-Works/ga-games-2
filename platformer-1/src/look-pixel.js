// Gloamfen: 32 px pixel art, drawn small and blown up in whole steps.
import { VIEW_H, ASSETS, Camera, image, loadAll, isGround, kindAt, roomOf, bitPos } from './view.js';

const P = 32, DIR = ASSETS + 'gloamfen/';
const FILES = {
  backgrounds: ['bg-1', 'bg-2', 'bg-3', 'bg-4', 'bg-5', 'bg2-1', 'bg2-2', 'bg2-3', 'bg2-4'],
  effects: ['poof'], tilesets: ['tiles'], ui: ['heart'],
  sprites: ['hero-idle', 'hero-run', 'hero-jump', 'hero-hurt', 'hero-climb', 'dust-run', 'dust-jump', 'walker', 'flyer', 'shooter', 'shooter-fire', 'shot',
    'boss', 'boss-walk', 'boss-attack', 'boss-hurt', 'boss-death', 'boss-shot', 'ladder', 'prop-willow', 'prop-willow2', 'prop-tree', 'prop-log', 'prop-bush', 'prop-bush2',
    'prop-grass', 'prop-stone', 'sign', 'gem', 'checkpoint', 'power-jump', 'power-shield', 'secret', 'goal', 'spikes', 'spring'],
};
const PROPS = { big: ['prop-willow2', 'prop-tree'], tall: ['prop-willow', 'prop-tree'], small: ['prop-stone', 'prop-bush'], low: ['prop-bush2', 'prop-log'] };

export class PixelLook {
  constructor(canvas) { this.canvas = canvas; this.out = canvas.getContext('2d'); this.low = document.createElement('canvas'); this.g = this.low.getContext('2d'); this.cam = new Camera(); }

  async load(tick) {
    const where = {};
    for (const [d, list] of Object.entries(FILES)) for (const n of list) where[n] = `${DIR}${d}/${n}.png`;
    this.art = await loadAll(Object.keys(where), (n) => image(where[n]), tick);
    // the front bushes again, in moonlight, for level 2
    const n = (this.art.night = document.createElement('canvas')); n.width = 576; n.height = 324; const g = n.getContext('2d');
    g.drawImage(this.art['bg-5'], 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(12,16,46,.72)'; g.fillRect(0, 0, 576, 324);
  }

  icons() {
    const cut = (img, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w * 4; c.height = h * 4; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height); return c.toDataURL(); };
    const a = this.art;
    return { heart: cut(a.heart, 0, 0, 16, 16), empty: cut(a.heart, 64, 0, 16, 16), gem: cut(a.gem, 0, 0, 10, 10), secret: cut(a.secret, 0, 8, 32, 24), swift: cut(a['power-jump'], 16, 0, 16, 16), shield: cut(a['power-shield'], 0, 0, 13, 13) };
  }

  resize(w, h) {
    const aspect = w / h; this.aspect = aspect;
    this.low.height = VIEW_H * P; this.low.width = Math.ceil(VIEW_H * P * aspect);
    const k = Math.max(1, Math.ceil((h * devicePixelRatio) / this.low.height));
    this.canvas.width = this.low.width * k; this.canvas.height = this.low.height * k;
  }

  start(s) { this.cam.snap(s, this.aspect); this.level = s.lv; this.base = this.bake(s.lv, false); this.cover = this.bake(s.lv, true); }

  // one tile put together from four corners, so any shape of ground gets the right edge
  corner(g, lv, x, y, dx, dy) {
    const t = this.art.tiles, qx = x * P, qy = y * P;
    for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const side = !isGround(lv, x + cx, y), end = !isGround(lv, x, y + cy), dia = !isGround(lv, x + cx, y + cy);
      let c = 1, r = 1;
      if (side) c = cx < 0 ? 0 : 2;
      if (end) r = cy < 0 ? 0 : 2;
      if (!side && !end) { if (dia) { c = cx < 0 ? 5 : 3; r = cy < 0 ? 2 : 0; } else { c = 1; r = 1; } }
      const ox = cx < 0 ? 0 : 16, oy = cy < 0 ? 0 : 16;
      g.drawImage(t, c * P + ox, r * P + oy, 16, 16, qx + ox - dx, qy + oy - dy, 16, 16);
    }
  }

  bake(lv, secret) {
    const parts = []; const W = 32;
    for (let x0 = 0; x0 < lv.w; x0 += W) {
      const c = document.createElement('canvas'); c.width = W * P; c.height = lv.h * P; const g = c.getContext('2d');
      for (let y = 0; y < lv.h; y++) for (let x = x0; x < Math.min(lv.w, x0 + W); x++) {
        const k = kindAt(lv, x, y);
        if (secret) { if (k === 6) this.corner(g, lv, x, y, x0 * P, 0); continue; }
        if (k === 1) this.corner(g, lv, x, y, x0 * P, 0);
        if (k === 6) { this.corner(g, lv, x, y, x0 * P, 0); g.fillStyle = 'rgba(14,7,18,.72)'; g.fillRect((x - x0) * P, y * P, P, P); }
        if (k === 2) {
          const l = kindAt(lv, x - 1, y) === 2, r = kindAt(lv, x + 1, y) === 2;
          g.drawImage(this.art.tiles, (l ? (r ? 7 : 8) : 6) * P, 0, P, P, (x - x0) * P, y * P, P, P);
        }
        if (k === 4) g.drawImage(this.art.ladder, (x - x0) * P, y * P);
      }
      parts.push({ x: x0 * P, c });
    }
    return parts;
  }

  strip(name, n, i, x, y, { flip, scale = 1, alpha = 1, ax = 0.5, ay = 1, sy = 1, white, dim } = {}) {
    const img = this.art[name], w = img.width / n, h = img.height, g = this.g;
    g.save(); g.globalAlpha *= alpha;
    g.translate(Math.round(x), Math.round(y)); g.scale(flip ? -scale : scale, scale * sy);
    if (white) g.filter = 'brightness(2.4)';
    if (dim) g.filter = 'saturate(.3) brightness(.65)';
    g.drawImage(img, Math.floor(i % n) * w, 0, w, h, -Math.round(w * ax), -Math.round(h * ay), w, h);
    g.restore();
  }

  layer(name, k, camX, up, mirror) {
    const img = this.art[name], g = this.g, W = this.low.width, H = this.low.height, w = img.width, h = img.height;
    const y = Math.round(H - h + up), off = -(((Math.round(camX * P * k) % w) + w) % w);
    for (let x = off; x < W; x += w) {
      if (y > 0 && mirror) { g.save(); g.translate(x, y); g.scale(1, -1); g.drawImage(img, 0, 0, w, y, 0, 0, w, y); g.restore(); }
      else if (y > 0) g.drawImage(img, 0, 0, w, 1, x, 0, w, y);
      g.drawImage(img, x, y);
      if (y + h < H) g.drawImage(img, 0, h - 1, w, 1, x, y + h, w, H - y - h);
    }
  }

  draw(s, fx, dt) {
    const g = this.g, W = this.low.width, H = this.low.height, a = this.art;
    if (this.level !== s.lv) this.start(s);
    this.cam.follow(s, this.aspect, dt);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H);
    const c = this.cam, left = c.sx - c.w / 2, up = (s.lv.h - VIEW_H / 2 - c.cy) * P;
    if (s.index === 1) {
      this.layer('bg2-1', 0, 0, 0); this.layer('bg2-2', 0.01, left, 10 + up * 0.02); this.layer('bg2-3', 0.05, left + s.t * 0.3, up * 0.04, true); this.layer('bg2-4', 0.01, left, 0);
      this.layer('night', 0.42, left, 10 + up * 0.18);
    } else {
      this.layer('bg-1', 0, 0, 0); this.layer('bg-2', 0.08, left, 0); this.layer('bg-3', 0.2, left, up * 0.06); this.layer('bg-4', 0.32, left, 10 + up * 0.12); this.layer('bg-5', 0.48, left, 24 + up * 0.2);
    }
    g.fillStyle = ['rgba(22,24,44,.34)', 'rgba(10,10,40,.12)', 'rgba(80,12,50,.45)'][s.index]; g.fillRect(0, 0, W, H); // haze, so the play line stands out
    g.translate(-Math.round(left * P), -Math.round((c.sy - VIEW_H / 2) * P));
    const see = (x, m = 3) => Math.abs(x - c.sx) < c.w / 2 + m;

    s.lv.props.forEach((p, i) => { if (see(p.x, 5)) { const n = PROPS[p.kind][i % 2]; this.strip(n, 1, 0, p.x * P, p.y * P + 1, { flip: i % 3 === 0 }); } });
    for (const p of s.lv.signs) if (see(p.x)) this.strip('sign', 1, 0, p.x * P, p.y * P, { scale: 2, flip: true });
    for (const p of s.lv.spikes) for (let x = 0; x < p.w; x++) if (see(p.x + x)) g.drawImage(a.spikes, 0, 0, 64, 21, (p.x + x) * P, p.y * P - 15, 32, 16);
    for (const part of this.base) if (part.x < (c.sx + c.w) * P && part.x + 1024 > (c.sx - c.w) * P) g.drawImage(part.c, part.x, 0);

    if (s.goal && see(s.goal.x, 4)) this.strip('goal', 4, s.done ? 3 : Math.floor(s.t * 3) % 2, s.goal.x * P, s.goal.y * P + 1);
    for (const p of s.checks) if (see(p.x)) this.strip('checkpoint', 4, p.on ? s.t * 7 : 0, p.x * P, p.y * P, { dim: !p.on });
    for (const p of s.springs) if (see(p.x)) { const k = p.t < 0.45 ? [1, 3, 4, 3, 5, 0][Math.floor(p.t / 0.075)] : 0; this.strip('spring', 6, k, p.x * P, p.y * P, { scale: 2 }); }
    for (const p of s.plats) {
      if (!see(p.x, 5) || p.st === 2) continue;
      const j = p.st === 1 ? Math.sin(p.ct * 80) * 1.4 : 0, x = Math.round(p.x * P + j), y = Math.round(p.y * P);
      for (let i = 0; i < p.w; i++) {
        if (p.kind === 'crumble') g.drawImage(a.tiles, 4 * P, P, P, 20, x + i * P, y, P, 20);
        else g.drawImage(a.tiles, (i === 0 ? 1 : i === p.w - 1 ? 3 : 2) * P, 3 * P, P, P, x + i * P, y, P, P);
      }
    }
    for (const it of s.items) {
      if (it.got || !see(it.x)) continue;
      const y = it.y * P + Math.sin(s.t * 3 + it.x) * 2;
      if (it.type === 'gem') this.strip('gem', 4, s.t * 8 + it.x, it.x * P, y, { ay: 0.5, scale: 2 });
      else if (it.type === 'heart') this.strip('heart', 5, 0, it.x * P, y, { ay: 0.5, scale: 2 });
      else if (it.type === 'swift') this.strip('power-jump', 4, s.t * 8, it.x * P, y, { ay: 0.5, scale: 2 });
      else if (it.type === 'shield') this.strip('power-shield', 1, 0, it.x * P, y, { ay: 0.5, scale: 2 });
      else this.strip('secret', 4, 0, it.x * P, (it.y + 0.5) * P);
    }
    for (const f of s.foes) {
      if (!see(f.x)) continue;
      const o = { flip: f.face > 0 };
      if (f.dead) { if (f.dead < 0.25) this.strip(f.type === 'shooter' ? 'shooter' : f.type, 4, 0, f.x * P, f.y * P, { ...o, sy: 0.35, scale: 1 }); continue; }
      if (f.type === 'walker') this.strip('walker', 4, f.t * 8, f.x * P, f.y * P, { ...o, scale: 1 });
      else if (f.type === 'flyer') this.strip('flyer', 4, f.t * 9, f.x * P, f.y * P + 6, { ...o, scale: 1 });
      else if (f.wind || f.fire < 0.25) this.strip('shooter-fire', 4, f.wind ? (0.45 - f.cd) * 6 : 3, f.x * P, f.y * P, { ...o, white: f.wind && f.t % 0.15 < 0.07 });
      else this.strip('shooter', 4, f.t * 5, f.x * P, f.y * P, o);
    }
    if (s.boss) this.boss(s);
    for (const b of s.shots) {
      if (b.kind === 'wave') this.strip('dust-run', 6, 1 + (b.t * 14) % 3, b.x * P, b.y * P, { scale: 2, flip: b.vx < 0 });
      else if (b.kind === 'big') this.strip('boss-shot', 1, 0, b.x * P, b.y * P, { ay: 0.5, flip: b.vx < 0, scale: 2 });
      else this.strip('shot', 1, 0, b.x * P, b.y * P, { ay: 0.5, flip: b.vx > 0, scale: 2 });
    }
    this.hero(s);
    this.fx(fx);
    s.lv.rooms.forEach((r, i) => {
      if (s.reveal[i] >= 1 || !see((r.x0 + r.x1) / 2, 12)) return;
      g.globalAlpha = 1 - s.reveal[i];
      for (const part of this.cover) g.drawImage(part.c, r.x0 * P - part.x, r.y0 * P, (r.x1 - r.x0) * P, (r.y1 - r.y0) * P, r.x0 * P, r.y0 * P, (r.x1 - r.x0) * P, (r.y1 - r.y0) * P);
      g.globalAlpha = 1;
    });
    this.out.imageSmoothingEnabled = false;
    this.out.drawImage(this.low, 0, 0, this.canvas.width, this.canvas.height);
  }

  hero(s) {
    const h = s.h;
    if (h.inv > 0 && h.hurt <= 0 && s.dead <= 0 && !s.done && !s.still && Math.floor(s.t * 14) % 2) return;
    let n = 'hero-idle', c = 4, i = h.animT * 5;
    if (h.anim === 'run') { n = 'hero-run'; c = 6; i = h.animT * 15; }
    else if (h.anim === 'jump') { n = 'hero-jump'; c = 8; i = h.vy < -11 ? 2 : 3; }
    else if (h.anim === 'fall') { n = 'hero-jump'; c = 8; i = h.vy < 6 ? 4 : 5; }
    else if (h.anim === 'climb') { n = 'hero-climb'; i = h.vy ? s.t * 9 : 0; }
    else if (h.anim === 'hurt') { n = 'hero-hurt'; i = Math.min(3, h.animT * 12); }
    else if (h.landT < 0.12) { n = 'hero-jump'; c = 8; i = 6; }
    this.strip(n, c, i, h.x * P, h.y * P + 1, { flip: h.face < 0, scale: 1 });
    if (h.shield) this.strip('power-shield', 1, 0, h.x * P, h.y * P - 15, { ay: 0.5, scale: 3, alpha: 0.45 });
  }

  boss(s) {
    const b = s.boss, x = b.x * P, y = b.y * P + 1, o = { flip: b.face > 0, scale: 2, ax: 0.58 };
    if (b.st === 'gone') return;
    if (b.st === 'dying') return this.strip('boss-death', 4, Math.min(3, b.t * 2), x, y, o);
    if (b.st === 'hit') return this.strip('boss-hurt', 2, b.t * 10, x, y, { ...o, sy: 0.85 });
    if (b.st === 'wind') return this.strip('boss-attack', 4, b.t * 8, x + Math.sin(b.t * 60) * 2, y, { ...o, white: b.t % 0.16 < 0.08 });
    if (b.st === 'volley' || b.st === 'leap') return this.strip('boss-attack', 4, b.t * 8, x, y, o);
    if (b.st === 'charge' || b.st === 'idle') return this.strip('boss-walk', 4, b.t * (b.st === 'charge' ? 18 : 7), x, y, o);
    this.strip('boss', 4, b.t * 5, x, y, { ...o, sy: b.st === 'tired' ? 0.92 : 1 });
  }

  fx(fx) {
    const g = this.g;
    for (const f of fx.list) {
      const k = f.t / f.life, x = f.x * P, y = f.y * P;
      if (f.type === 'run') this.strip('dust-run', 6, k * 6, x, y, { flip: f.face < 0, alpha: 0.7 });
      else if (f.type === 'jump' || f.type === 'djump' || f.type === 'land') this.strip('dust-jump', 5, k * 5, x, y, { scale: f.big ? 2 : 1, alpha: 0.85 });
      else if (f.type === 'poof' || f.type === 'puff') this.strip('poof', 7, k * 6, x, y, { ay: 0.5, scale: f.big ? 2 : 1 });
      else if (f.type === 'ring') { g.strokeStyle = `rgba(255,248,214,${1 - k})`; g.lineWidth = 2; g.strokeRect(Math.round(x - 6 - k * 14), Math.round(y - 6 - k * 14), Math.round(12 + k * 28), Math.round(12 + k * 28)); }
      else if (f.type === 'spark') { g.fillStyle = f.big ? '#d9f24a' : '#ffd977'; for (let i = 0; i < 6; i++) { const r = (f.big ? 26 : 14) * k, z = k < 0.6 ? 3 : 2; g.fillRect(Math.round(x + Math.cos(i * 1.047) * r), Math.round(y + Math.sin(i * 1.047) * r), z, z); } }
      else if (f.type === 'trail') { g.fillStyle = `rgba(200,240,40,${0.5 * (1 - k)})`; g.fillRect(Math.round(x - 7), Math.round(y - 9), 14, 20); }
      else { const p = bitPos(f); g.fillStyle = f.type === 'bit' ? ['#8c9a1f', '#5d6e57', '#3d2539'][f.n % 3] : ['#ffd977', '#c8f028', '#ff6a5e', '#7fd6ff'][f.hue % 4]; g.fillRect(Math.round(p.x * P), Math.round(p.y * P), 4, 4); }
    }
  }
}
