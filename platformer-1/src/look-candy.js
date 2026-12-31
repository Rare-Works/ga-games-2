// Sugarspill: painted candy land. Pictures stay large and smooth; single-pose enemies squash and wobble in code.
import { VIEW_H, ASSETS, Camera, image, loadAll, isGround, kindAt, bitPos } from './view.js';

const DIR = ASSETS + 'sugarspill/', P = 64;
const seq = (n, c) => Array.from({ length: c }, (_, i) => `${n}-${String(i).padStart(3, '0')}`);
const HERO = { idle: 18, run: 12, jump: 6, air: 6, fall: 6, hurt: 12 };
const FILES = {
  backgrounds: ['ground-1', 'ground-2', 'bg1-1-sky', 'bg1-2-rocks', 'bg1-3-clouds', 'bg1-4-trees', 'bg1-5-cake', 'bg2-1-sky', 'bg2-2-stars', 'bg2-3-stars', 'bg2-4-castle', 'bg2-5-path', 'bg2-6-clouds', 'bg2-7-clouds', 'bg2-8-clouds'],
  effects: ['poof', 'dust-land'], ui: ['heart', 'star'],
  sprites: ['walker', 'flyer', 'shooter', 'boss', 'platform', 'crumble', 'spikes', 'spring', 'ladder', 'checkpoint', 'goal', 'secret', 'gem', 'power-jump', 'power-shield', 'shot', 'sign', 'thin',
    'prop-lolly', 'prop-cotton', 'prop-pine', 'prop-house', 'prop-lamp', 'prop-bush', 'prop-fence', 'prop-shroom', 'prop-castle',
    ...Object.entries(HERO).flatMap(([n, c]) => seq('hero-' + n, c))],
};
const PROPS = { big: [['prop-house', 3.4], ['prop-lolly', 4.2]], tall: [['prop-pine', 3.6], ['prop-cotton', 3.4], ['prop-lamp', 3]], small: [['prop-shroom', 1.6], ['prop-lamp', 2.6]], low: [['prop-bush', 1.2], ['prop-fence', 1.1]] };
// where the walkable line is in each ground picture, and its plain filling
const GROUND = [{ img: 'ground-1', top: 884, from: 846, fill: [952, 1078] }, { img: 'ground-2', top: 866, from: 843, fill: [952, 1078] }];

export class CandyLook {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.cam = new Camera(); }

  async load(tick) {
    const where = {};
    for (const [d, list] of Object.entries(FILES)) for (const n of list) where[n] = `${DIR}${d}/${n}.webp`;
    this.art = await loadAll(Object.keys(where), (n) => image(where[n]), tick);
    this.box = {};
    for (const n of [...FILES.sprites, ...FILES.ui, ...FILES.effects]) if (!n.startsWith('hero')) this.box[n] = trim(this.art[n]);
  }

  icons() {
    const pic = (n) => { const b = this.box[n], c = document.createElement('canvas'), k = 96 / Math.max(b.w, b.h); c.width = c.height = 96; c.getContext('2d').drawImage(this.art[n], b.x, b.y, b.w, b.h, (96 - b.w * k) / 2, (96 - b.h * k) / 2, b.w * k, b.h * k); return c.toDataURL(); };
    return { heart: pic('heart'), empty: pic('heart'), gem: pic('gem'), secret: pic('secret'), swift: pic('power-jump'), shield: pic('power-shield') };
  }

  resize(w, h) { this.aspect = w / h; const k = Math.min(devicePixelRatio, 1.5); this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k); }

  start(s) {
    this.cam.snap(s, this.aspect); this.level = s.lv;
    this.look = s.index === 1 ? 1 : 0;
    this.base = this.bake(s.lv, false); this.cover = this.bake(s.lv, true);
  }

  // ground in chunks: chocolate filling, soft edges, icing over every open top
  bake(lv, secret) {
    const G = GROUND[this.look], src = this.art[G.img], parts = [], W = 16, UP = 1;
    const want = (x, y) => (secret ? kindAt(lv, x, y) === 6 : isGround(lv, x, y));
    const fh = G.fill[1] - G.fill[0];
    for (let x0 = 0; x0 < lv.w; x0 += W) {
      const c = document.createElement('canvas'); c.width = W * P; c.height = (lv.h + UP) * P; const g = c.getContext('2d');
      g.translate(-x0 * P, UP * P);
      g.beginPath();
      for (let y = 0; y < lv.h; y++) for (let x = x0 - 1; x <= x0 + W; x++) {
        if (!want(x, y)) continue;
        const u = !isGround(lv, x, y - 1), d = !isGround(lv, x, y + 1), l = !isGround(lv, x - 1, y), r = !isGround(lv, x + 1, y), q = 20;
        g.roundRect(x * P - 0.5, y * P - 0.5, P + 1, P + 1, [u && l ? q : 0, u && r ? q : 0, d && r ? q : 0, d && l ? q : 0]);
      }
      g.save(); g.clip();
      const plain = this.filling(src, G);
      for (let y = 0, i = 0; y < lv.h * P; y += fh, i++) for (let x = Math.floor((x0 * P) / 1920) * 1920; x < (x0 + W + 1) * P; x += 1920) {
        g.save(); g.translate(x, i % 2 ? y + fh : y); g.scale(1, i % 2 ? -1 : 1); g.drawImage(plain, 0, 0, 1920.5, fh + 0.6); g.restore();
      }
      // a darker rim along the open sides
      for (let y = 0; y < lv.h; y++) for (let x = x0 - 1; x <= x0 + W; x++) {
        if (!want(x, y)) continue;
        g.fillStyle = 'rgba(50,16,20,.35)';
        if (!isGround(lv, x - 1, y)) g.fillRect(x * P, y * P, 7, P);
        if (!isGround(lv, x + 1, y)) g.fillRect(x * P + P - 7, y * P, 7, P);
        if (!isGround(lv, x, y + 1)) g.fillRect(x * P, y * P + P - 9, P, 9);
        if (secret === false && kindAt(lv, x, y) === 6) { g.fillStyle = 'rgba(40,10,24,.62)'; g.fillRect(x * P, y * P, P, P); }
      }
      g.restore();
      for (let y = 0; y < lv.h; y++) for (let x = x0 - 1; x <= x0 + W; x++) {
        if (!want(x, y) || isGround(lv, x, y - 1) || (x > x0 - 1 && want(x - 1, y) && !isGround(lv, x - 1, y - 1))) continue;
        let e = x; while (e < x0 + W + 1 && want(e + 1, y) && !isGround(lv, e + 1, y - 1)) e++;
        const l = isGround(lv, x - 1, y) || x === x0 - 1 ? 0 : 9, r = isGround(lv, e + 1, y) || e >= x0 + W ? 0 : 9;
        const h = Math.min(this.look ? 116 : 172, thick(lv, x, e, y) * P + 6);
        g.save(); g.beginPath(); g.roundRect(x * P - l, y * P - 40, (e - x + 1) * P + l + r, h + 40, [0, 0, r ? 26 : 0, l ? 26 : 0]); g.clip();
        for (let q = x * P - l - ((((x * P - l) % 1920) + 1920) % 1920); q < (e + 2) * P; q += 1920) this.icing(g, src, G, q, y * P, h);
        g.restore();
      }
      parts.push({ x: x0, c });
    }
    this.up = UP;
    return parts;
  }

  icy(p, i) { return this.look ? p[i + 1] > p[i] + 8 : p[i] > 190 && p[i + 2] > 105; }

  // plain chocolate: the drips in the picture are painted over with the chocolate around them
  filling(src, G) {
    this.plain ??= {};
    if (this.plain[G.img]) return this.plain[G.img];
    const h = G.fill[1] - G.fill[0], c = document.createElement('canvas'); c.width = 1920; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, -G.fill[0]);
    const d = g.getImageData(0, 0, 1920, h), p = d.data, hit = new Uint8Array(1920 * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < 1920; x++) if (this.icy(p, (y * 1920 + x) * 4)) for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) if (y + v >= 0 && y + v < h && x + u >= 0 && x + u < 1920) hit[(y + v) * 1920 + x + u] = 1;
    for (let y = 0; y < h; y++) { // each row has its own shade
      const mid = [0, 1, 2].map((k) => { const v = []; for (let x = 0; x < 1920; x += 3) if (!hit[y * 1920 + x]) v.push(p[(y * 1920 + x) * 4 + k]); return v.sort((m, n) => m - n)[v.length >> 1]; });
      for (let x = 0; x < 1920; x++) if (hit[y * 1920 + x]) for (let k = 0; k < 3; k++) p[(y * 1920 + x) * 4 + k] = mid[k];
    }
    g.putImageData(d, 0, 0); return (this.plain[G.img] = c);
  }

  // the icing without the chocolate under it: brown pixels are cut away once, then reused
  icing(g, src, G, x, y, h) {
    this.ice ??= {};
    if (!this.ice[G.img]) {
      const c = document.createElement('canvas'); c.width = 1920; c.height = 1080 - G.from; const k = c.getContext('2d', { willReadFrequently: true });
      k.drawImage(src, 0, G.from, 1920, c.height, 0, 0, 1920, c.height);
      const d = k.getImageData(0, 0, 1920, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) if (!this.icy(p, i)) p[i + 3] = 0;
      k.putImageData(d, 0, 0); this.ice[G.img] = c;
    }
    const c = this.ice[G.img], hh = Math.min(c.height, h + (G.top - G.from));
    g.drawImage(c, 0, 0, 1920, hh, x, y - (G.top - G.from), 1920, hh);
  }

  put(name, x, y, height, { rot = 0, sx = 1, sy = 1, alpha = 1, mid = false, width, bright, dim } = {}) {
    const b = this.box[name], g = this.g, k = width ? width / b.w : height / b.h;
    g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(rot); g.scale(sx, sy);
    if (bright) g.filter = 'brightness(1.5)';
    if (dim) g.filter = 'saturate(.35) brightness(.85)';
    g.drawImage(this.art[name], b.x, b.y, b.w, b.h, (-b.w * k) / 2, mid ? (-b.h * k) / 2 : -b.h * k, b.w * k, b.h * k);
    g.restore();
  }

  layer(name, k, left, up = 0, drift = 0) {
    const g = this.g, W = VIEW_H * this.aspect, img = this.art[name], h = VIEW_H * 1.12, w = (h * 1920) / 1080;
    const off = -((((left * k + drift) % w) + w) % w);
    for (let x = off; x < W; x += w) g.drawImage(img, x, VIEW_H - h + up, w + 0.02, h);
  }

  draw(s, fx, dt) {
    const g = this.g;
    if (this.level !== s.lv) this.start(s);
    this.cam.follow(s, this.aspect, dt);
    const c = this.cam, k = this.canvas.height / VIEW_H, left = c.sx - c.w / 2, up = Math.min(1.4, (s.lv.h - VIEW_H / 2 - c.cy) * 0.12);
    g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingQuality = 'high';
    if (s.index === 1) {
      this.layer('bg2-1-sky', 0, 0); this.layer('bg2-2-stars', 0.01, left); this.layer('bg2-3-stars', 0.03, left); this.layer('bg2-4-castle', 0.06, left, up * 0.3);
      this.layer('bg2-6-clouds', 0.1, left, up * 0.4, s.t * 0.12); this.layer('bg2-5-path', 0.14, left, up * 0.4, s.t * 0.05); this.layer('bg2-7-clouds', 0.24, left, up * 0.7); this.layer('bg2-8-clouds', 0.42, left, up);
    } else {
      this.layer('bg1-1-sky', 0, 0); this.layer('bg1-2-rocks', 0.06, left, up * 0.3); this.layer('bg1-3-clouds', 0.1, left, 0, s.t * 0.1); this.layer('bg1-5-cake', 0.17, left, up * 0.6); this.layer('bg1-4-trees', 0.32, left, up);
      g.fillStyle = s.boss ? 'rgba(92,16,40,.42)' : 'rgba(255,214,214,.2)'; g.fillRect(0, 0, c.w + 1, VIEW_H);
    }
    g.translate(-left, -(c.sy - VIEW_H / 2));
    const see = (x, m = 3) => Math.abs(x - c.sx) < c.w / 2 + m;

    s.lv.props.forEach((p, i) => { if (see(p.x, 4)) { const l = PROPS[p.kind], [n, h] = l[i % l.length]; this.put(n, p.x, p.y + 0.12, h, { sx: i % 2 ? -1 : 1 }); } });
    if (s.goal && see(s.goal.x, 4)) this.put('goal', s.goal.x, s.goal.y + 0.1, 3.4, { sy: 1 + Math.sin(s.t * 3) * 0.015 });
    for (const p of s.lv.spikes) for (let x = 0; x < p.w; x++) if (see(p.x + x)) this.put('spikes', p.x + x + 0.5, p.y + 0.14, 0.78, { width: 1.16 });
    for (const y of ladders(s.lv)) if (see(y.x)) for (let r = y.y1 + 1; r > y.y0; r -= 1.9) { const h = Math.min(1.95, r - y.y0 + 0.1); g.save(); g.beginPath(); g.rect(y.x - 0.6, y.y0 - 0.12, 1.2, y.y1 - y.y0 + 1.12); g.clip(); this.put('ladder', y.x, r, 1.95, { alpha: h > 0 ? 1 : 0 }); g.restore(); }
    for (const part of this.base) if (part.x < c.sx + c.w && part.x + 16 > c.sx - c.w) g.drawImage(part.c, part.x, -this.up, 16.01, s.lv.h + this.up);
    for (const t of thins(s.lv)) if (see(t.x0 + 2, 6)) { const n = t.x1 - t.x0 + 1; this.put('thin', t.x0 + n / 2, t.y + 0.72, 0, { width: n + 0.35, sy: Math.min(1, 1.9 / n) }); }
    for (const p of s.lv.signs) if (see(p.x)) this.put('sign', p.x, p.y + 0.08, 1.35);

    for (const p of s.checks) if (see(p.x)) this.put('checkpoint', p.x + 0.35, p.y + 0.08, 2.1, { sx: p.on ? 1 + Math.sin(s.t * 6) * 0.05 : 1, dim: !p.on });
    for (const p of s.springs) if (see(p.x)) { const q = p.t < 0.5 ? Math.sin(p.t * 26) * (0.5 - p.t) : 0; this.put('spring', p.x, p.y + 0.06, 0, { width: 1.25, sy: 1 + q, sx: 1 - q * 0.5 }); }
    for (const p of s.plats) {
      if (!see(p.x, 5) || p.st === 2) continue;
      const j = p.st === 1 ? Math.sin(p.ct * 80) * 0.04 : 0;
      if (p.kind === 'mover') this.put('platform', p.x + p.w / 2, p.y + 1.05, 0, { width: p.w + 0.2, sy: 0.78 });
      else { g.save(); g.filter = 'saturate(.75) brightness(.86)'; this.put('crumble', p.x + p.w / 2 + j, p.y + 0.62, 0, { width: p.w + 0.1, rot: j, sy: 0.86 }); g.restore(); }
    }
    for (const it of s.items) {
      if (it.got || !see(it.x)) continue;
      const y = it.y + Math.sin(s.t * 3 + it.x) * 0.06;
      if (it.type === 'gem') this.put('gem', it.x, y, 0.6, { mid: true, sx: Math.cos(s.t * 3.5 + it.x * 0.5) || 0.05 });
      else if (it.type === 'chest') this.put('secret', it.x, it.y + 0.52, 0.95);
      else { this.glow(it.x, y, s.t); this.put({ heart: 'heart', swift: 'power-jump', shield: 'power-shield' }[it.type], it.x, y, 0.85, { mid: true }); }
    }
    for (const f of s.foes) {
      if (!see(f.x)) continue;
      const sq = f.dead ? Math.max(0.15, 1 - f.dead * 7) : 1;
      if (f.dead > 0.25) continue;
      if (f.type === 'walker') { const w = Math.sin(f.t * 11); this.put('walker', f.x, f.y + 0.06 - Math.abs(w) * 0.07, 1.25, { rot: w * 0.09, sx: f.face > 0 ? 1 : -1, sy: sq * (1 + Math.abs(w) * 0.05) }); }
      else if (f.type === 'flyer') { const w = Math.sin(f.t * 34); this.put('flyer', f.x, f.y + 0.12, 1.15, { sx: f.face > 0 ? -1 : 1, sy: sq * (1 + w * 0.07), rot: Math.sin(f.t * 2.2) * 0.12 }); }
      else { const a = f.wind ? 0.22 * Math.sin((0.45 - f.cd) * 7) : f.fire < 0.2 ? -0.2 : Math.sin(f.t * 5) * 0.04; const air = f.y < f.oy - 0.02 ? 0.15 : 0; this.put('shooter', f.x, f.y + 0.06, 1.25, { sx: (f.face > 0 ? -1 : 1) * (1 + a - air), sy: sq * (1 - a + air), bright: f.wind && f.t % 0.15 < 0.07 }); }
    }
    if (s.boss) this.boss(s);
    for (const b of s.shots) {
      if (b.kind === 'wave') this.put('dust-land', b.x, b.y + 0.1, 0, { width: 1.5, sy: 1.5 + Math.sin(b.t * 20) * 0.2 });
      else this.put('shot', b.x, b.y, b.kind === 'big' ? 0.8 : 0.52, { mid: true, rot: b.t * 9 });
    }
    this.hero(s);
    this.fx(fx);
    s.lv.rooms.forEach((r, i) => {
      if (s.reveal[i] >= 1 || !see((r.x0 + r.x1) / 2, 12)) return;
      g.save(); g.globalAlpha = 1 - s.reveal[i]; g.beginPath(); g.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); g.clip();
      for (const part of this.cover) if (part.x < r.x1 && part.x + 16 > r.x0) g.drawImage(part.c, part.x, -this.up, 16.01, s.lv.h + this.up);
      g.restore();
    });
  }

  glow(x, y, t) { const g = this.g, q = g.createRadialGradient(x, y, 0.1, x, y, 0.95); q.addColorStop(0, 'rgba(255,250,210,.85)'); q.addColorStop(1, 'rgba(255,250,210,0)'); g.fillStyle = q; g.globalAlpha = 0.75 + Math.sin(t * 5) * 0.2; g.fillRect(x - 1, y - 1, 2, 2); g.globalAlpha = 1; }

  hero(s) {
    const h = s.h, g = this.g;
    if (h.inv > 0 && h.hurt <= 0 && s.dead <= 0 && !s.done && !s.still && Math.floor(s.t * 14) % 2) return;
    let n = 'idle', i = h.animT * 18;
    if (h.anim === 'run') { n = 'run'; i = h.animT * 24; }
    else if (h.anim === 'jump') { n = h.jumpT < 0.12 ? 'jump' : 'air'; i = n === 'jump' ? Math.min(5, h.jumpT * 50) : h.animT * 14; }
    else if (h.anim === 'fall') { n = 'air'; i = h.animT * 14; }
    else if (h.anim === 'hurt') { n = 'hurt'; i = Math.min(11, h.animT * 30); }
    else if (h.anim === 'climb') { n = 'run'; i = h.vy ? s.t * 16 : 3; }
    const c = HERO[n], img = this.art[`hero-${n}-${String(Math.floor(i) % c).padStart(3, '0')}`];
    let sx = 1, sy = 1, rot = 0;
    if (h.landT < 0.16) { const q = 1 - h.landT / 0.16; sx += q * 0.24; sy -= q * 0.24; }
    else if (h.anim === 'jump') { const q = Math.min(1, -h.vy / 18); sx -= q * 0.12; sy += q * 0.14; }
    else if (h.anim === 'fall') { const q = Math.min(1, h.vy / 19); sx -= q * 0.08; sy += q * 0.1; rot = 0.1 * q; }
    if (h.dj2 < 0.3) rot = -(h.dj2 / 0.3) * Math.PI * 2;
    if (h.anim === 'climb') rot = Math.sin(s.t * 14) * (h.vy ? 0.1 : 0);
    const k = 1.32 / 180; // the drawn goblin is 180 of 300 px tall
    g.save(); g.translate(h.x, h.y + 0.05); g.scale(h.face * sx, sy); g.translate(0, -0.66); g.rotate(rot); g.translate(0, 0.66);
    g.drawImage(img, -142 * k, -253 * k, 300 * k, 300 * k); g.restore();
    if (h.shield) { this.put('power-shield', h.x + Math.cos(s.t * 4) * 0.85, h.y - 0.6 + Math.sin(s.t * 4) * 0.25, 0.55, { mid: true }); g.strokeStyle = 'rgba(255,240,190,.75)'; g.lineWidth = 0.05; g.beginPath(); g.ellipse(h.x, h.y - 0.6, 0.85, 0.9, 0, 0, 7); g.stroke(); }
  }

  boss(s) {
    const b = s.boss, w = Math.sin(b.t * 7);
    if (b.st === 'gone') return;
    const o = { sx: b.face > 0 ? -1 : 1 }; let y = b.y + 0.08, x = b.x;
    if (b.st === 'sleep') o.sy = 0.96 + Math.sin(s.t * 2) * 0.02;
    else if (b.st === 'idle' || b.st === 'intro') { o.rot = w * 0.05; y -= Math.abs(w) * 0.08; }
    else if (b.st === 'wind') { o.sy = 0.86; o.bright = b.t % 0.16 < 0.08; x += Math.sin(b.t * 60) * 0.06; }
    else if (b.st === 'charge') { o.rot = b.face * 0.24; y -= Math.abs(Math.sin(b.t * 16)) * 0.18; }
    else if (b.st === 'leap') { o.sy = b.vy < 0 ? 1.14 : 1.05; }
    else if (b.st === 'volley') { o.rot = -b.face * 0.12 * Math.sin(b.t * 10); }
    else if (b.st === 'tired') { o.sy = 0.88 + Math.sin(b.t * 12) * 0.03; }
    else if (b.st === 'hit') { o.sy = 0.62 + b.t * 0.6; o.bright = b.t < 0.2; }
    else if (b.st === 'dying') { o.sy = Math.max(0.2, 1 - b.t * 0.36); x += Math.sin(b.t * 50) * 0.08; o.alpha = Math.min(1, 2.4 - b.t); }
    this.put('boss', x, y, 2.95, o);
  }

  fx(fx) {
    const g = this.g;
    for (const f of fx.list) {
      const k = f.t / f.life, a = 1 - k;
      if (['run', 'jump', 'puff'].includes(f.type)) this.put('poof', f.x, f.y - 0.12 - k * 0.25, 0.3 + k * 0.4, { mid: true, alpha: a * 0.8 });
      else if (f.type === 'land' || f.type === 'djump') this.put('dust-land', f.x, f.y + 0.1, 0, { width: (f.big ? 2.4 : 1) * (0.7 + k * 0.9), alpha: a });
      else if (f.type === 'poof') this.put('poof', f.x, f.y, (f.big ? 2.2 : 1.2) * (0.6 + k * 0.7), { mid: true, alpha: a });
      else if (f.type === 'ring') { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 0.09 * a + 0.01; g.beginPath(); g.arc(f.x, f.y, 0.25 + k * 0.9, 0, 7); g.stroke(); }
      else if (f.type === 'spark') for (let i = 0; i < 5; i++) this.put('star', f.x + Math.cos(i * 1.257 + 0.3) * k * (f.big ? 1.2 : 0.7), f.y + Math.sin(i * 1.257 + 0.3) * k * (f.big ? 1.2 : 0.7), 0.3 * a + 0.05, { mid: true, alpha: a, rot: k * 3 });
      else if (f.type === 'trail') { g.fillStyle = ['#ff8fc0', '#ffe08a', '#8fe3ff'][f.n % 3]; g.globalAlpha = a * 0.45; g.beginPath(); g.arc(f.x, f.y, 0.4 * a + 0.05, 0, 7); g.fill(); g.globalAlpha = 1; }
      else { const p = bitPos(f); g.save(); g.translate(p.x, p.y); g.rotate(f.t * 8 + f.n); g.fillStyle = f.type === 'bit' ? ['#7a4a35', '#ff8fc0', '#c98a5a'][f.n % 3] : ['#ff5f9e', '#ffd34d', '#4dd4c4', '#5aa0ff'][f.hue % 4]; g.globalAlpha = Math.min(1, a * 2); g.beginPath(); g.roundRect(-0.12, -0.05, 0.24, 0.1, 0.05); g.fill(); g.restore(); }
    }
  }
}

function trim(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function thick(lv, x0, x1, y) { let t = 9; for (let x = Math.max(0, x0); x <= Math.min(lv.w - 1, x1); x++) { let n = 0; while (n < 4 && isGround(lv, x, y + n)) n++; t = Math.min(t, n); } return t; }
function runs(lv, kind, across) {
  lv.cache ??= {}; const id = kind + '' + across; if (lv.cache[id]) return lv.cache[id];
  const out = [];
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
    if (kindAt(lv, x, y) !== kind) continue;
    if (across) { if (kindAt(lv, x - 1, y) === kind) continue; let e = x; while (kindAt(lv, e + 1, y) === kind) e++; out.push({ x0: x, x1: e, y }); }
    else { if (kindAt(lv, x, y - 1) === kind) continue; let e = y; while (kindAt(lv, x, e + 1) === kind) e++; out.push({ x: x + 0.5, y0: y, y1: e }); }
  }
  return (lv.cache[id] = out);
}
export const ladders = (lv) => runs(lv, 4, false);
export const thins = (lv) => runs(lv, 2, true);
