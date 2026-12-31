// Draws a look made of ready-rendered isometric sprites.
import { base, SCENE2D as S } from './looks.js';
import { BUILDINGS, CAR, COVER, TREES, COLS, ROWS, ROW_H, center, local } from './map.js';
import { scatter, Bodies } from './bodies.js';

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture missing: ' + src)); i.src = src; });
export class View2D extends Bodies {
  constructor(look, cam) { super(S.units); this.look = look; this.cam = cam; this.el = document.createElement('canvas'); this.g = this.el.getContext('2d'); }
  async load() {
    const b = base(this.look), names = [...new Set(Object.values(S.units).flatMap(u => [...u.layers, ...Object.values(u.weapon || {})])), ...Object.keys(S.props)];
    this.img = {};
    await Promise.all([...names.map(async n => { this.img[n] = await load(`${b}sprites/${n}.png`); }), load(b + 'textures/ground.png').then(i => { this.img.ground = i; }), load(b + 'effects/fx-snow.png').then(i => { this.img.snow = i; })]);
    // the glow mask is white on black or see-through: turn it into a soft white flake
    const f = this.flake = document.createElement('canvas'); f.width = f.height = 32; const g = f.getContext('2d'); g.drawImage(this.img.snow, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i] * d.data[i + 3] / 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; } g.putImageData(d, 0, 0);
    this.flakes = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), w: Math.random() * 6 }));
    const put = (slot, x, z, box) => ({ slot, x, z, box });
    this.things = [...BUILDINGS.map(b => put(b.slot, b.x, b.z, b)), put('cover-3', CAR.x, CAR.z, CAR), ...COVER.map(c => put(c.slot, c.x, c.z)),
      ...TREES.map((t, i) => put(S.trees[i % 4], t.x, t.z)), ...S.outer.map(o => put(...o)),
      ...scatter(11, 26, true).map((p, i) => put(S.trees[(i * 7) % 4], p.x, p.z))].sort((a, b) => a.z - b.z);
  }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.el.width = Math.round(w * dpr); this.el.height = Math.round(h * dpr); }
  dispose() {}
  image(name, x, z, sx = 1) {
    const p = S.props[name], i = this.img[name], k = p.k * this.cam.s / 64, q = this.cam.project(x, 0, z);
    this.g.drawImage(i, q.x - p.px[0] * k, q.y - p.px[1] * k, i.width * k * sx, i.height * k);
  }
  frame(u) { const a = u.anim, c = a.clip; let f = Math.floor(a.t * 1000 / c.ms); if (c.pong) { f %= c.n * 2 - 2; if (f >= c.n) f = c.n * 2 - 2 - f; } else if (a.loop) f %= c.n; else f = Math.min(f, c.n - 1); return c.from + f; }
  sprite(g, u, x, y, k, row, col) {
    const layers = [...u.def.layers]; if (u.def.weapon) layers.push(u.def.weapon[u.weapon]);
    for (const l of layers) g.drawImage(this.img[l], col * 128, row * 128, 128, 128, x - 64 * k, y - S.footY * k, 128 * k, 128 * k);
  }
  drawUnit(u) {
    const q = this.cam.project(u.x, 0, u.z), k = u.def.scale * this.cam.s / 64;
    // the way it faces on screen: 0 is left, then clockwise in steps of 45 degrees
    const a = Math.atan2(Math.cos(u.face), Math.sin(u.face)), row = ((Math.round((a + Math.PI) / (Math.PI / 4)) % 8) + 8) % 8;
    this.sprite(this.g, u, q.x, q.y, k, row, this.frame(u));
  }
  render(dt, overlay) {
    this.advance(dt);
    const g = this.g, { cam, w, h } = this, s = cam.s;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const o = cam.project(0, 0, 0), t = s * 5 / this.img.ground.width; // one ground picture covers 5 hexes
    g.save(); g.translate(o.x, o.y); g.scale(1, 0.5); g.rotate(Math.PI / 4); g.scale(t, t);
    this.pat ||= g.createPattern(this.img.ground, 'repeat'); g.fillStyle = this.pat; const far = 60 * s / t; g.fillRect(-far, -far, far * 2, far * 2); g.restore();
    g.fillStyle = 'rgba(22,34,66,.50)'; g.fillRect(0, 0, w, h);
    overlay(g);
    for (const u of this.units.values()) if (u.dead) this.drawUnit(u);
    const list = [...this.things.filter(t => !t.box), ...[...this.units.values()].filter(u => !u.dead)].sort((a, b) => a.z - b.z);
    for (const t of this.things.filter(t => t.box)) {
      const front = a => { const l = local(t.box, a.x, a.z); return l.u > t.box.hu || l.v < -t.box.hv; }, reach = t.box.hu + t.box.hv + 1.5;
      let i = list.findIndex(a => Math.abs(a.x - t.x) < reach && Math.abs(a.z - t.z) < reach && front(a) && !a.box);
      if (i < 0) i = list.findIndex(a => a.z > t.z + reach); if (i < 0) i = list.length;
      list.splice(i, 0, t);
    }
    for (const a of list) { if (a.def) this.drawUnit(a); else this.image(a.slot, a.x, a.z); }
    // night: cold dark edges, a small warm light around the hero
    const hero = this.units.get('hero');
    g.globalCompositeOperation = 'multiply'; let v = g.createRadialGradient(w / 2, h * .5, h * .3, w / 2, h * .5, Math.max(w, h) * .72); v.addColorStop(0, '#d3dcf4'); v.addColorStop(1, '#3c4a78'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    if (hero && !hero.dead) { const q = cam.project(hero.x, 0.8, hero.z), r = s * 4; g.globalCompositeOperation = 'soft-light'; v = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); v.addColorStop(0, 'rgba(255,196,120,.75)'); v.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = v; g.fillRect(q.x - r, q.y - r, r * 2, r * 2); }
    g.globalCompositeOperation = 'source-over';
    this.time = (this.time || 0) + dt;
    for (const f of this.flakes) { f.y += dt * 0.055 * (0.6 + f.s); f.x += dt * 0.02 * Math.sin(this.time * 0.7 + f.w) - dt * 0.012; if (f.y > 1) f.y -= 1.05; if (f.x < 0) f.x += 1; if (f.x > 1) f.x -= 1; g.globalAlpha = 0.25 + f.s * 0.35; const z = 3 + f.s * 5; g.drawImage(this.flake, f.x * w, f.y * h, z, z); }
    g.globalAlpha = 1;
  }
  portrait(id) {
    const c = document.createElement('canvas'); c.width = 260; c.height = 300; const g = c.getContext('2d'), u = this.units.get(id); g.imageSmoothingEnabled = true;
    const k = 215 / (u.def.h * 64 / u.def.scale); this.sprite(g, u, 130, 262, k * (u.kind === 'big' ? .8 : 1), 6, 0); return c.toDataURL();
  }
}
