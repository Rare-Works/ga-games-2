// Flashes, blood, flying arrows and numbers: drawn over the scene, the same way for all looks.
import { base } from './looks.js';
const pic = src => { const i = new Image(); i.src = src; return i; };
const LIST = {
  saltpan: { shot: 'effects/fx-shot.jpg', hit: 'effects/fx-hit.png', dust: 'effects/fx-dust.png' },
  gloop: { shot: 'effects/fx-shot.png', hit: 'effects/fx-hit.png' },
  hollowmere: { hit: 'effects/fx-hit.png', arrow: 'sprites/fx-arrow.png' },
};
export class Fx {
  constructor(cam) { this.cam = cam; this.list = []; this.pics = {}; this.dust = Array.from({ length: 9 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random(), r: Math.random() * 6 })); }
  use(look) { this.look = look; this.pics[look] ||= Object.fromEntries(Object.entries(LIST[look]).map(([k, f]) => [k, pic(base(look) + f)])); this.list = []; }
  add(o) { o.t = 0; this.list.push(o); return o; }
  text(x, y, z, text, color, big) { this.add({ kind: 'text', x, y, z, text, color, big, life: 1.25 }); }
  hit(x, y, z, big) { this.add({ kind: 'hit', x, y, z, big, a: Math.random() * 6.28, life: this.look === 'gloop' ? 0.35 : 0.5 }); }
  flash(a, b) { this.add({ kind: 'flash', a, b, life: 0.13, n: Math.floor(Math.random() * 4) }); }
  shot(a, b, time) { return new Promise(ok => this.add({ kind: 'shot', a, b, life: time, end: ok })); }
  clear() { for (const f of this.list) f.end?.(); this.list = []; }
  render(g, dt, w, h) {
    const P = this.pics[this.look], flash = P?.shot?.naturalWidth && (P.glow ||= glow(P.shot)), c = this.cam, s = c.s; if (!P) return;
    if (this.look === 'saltpan' && P.dust.complete) { // dust drifting over the pan
      if (!this.puff && P.dust.naturalWidth) this.puff = tint(P.dust, 225, 180, 120);
      for (const d of this.dust) { d.x += dt * 0.035 * d.s; if (d.x > 1.3) d.x = -0.4; const z = 420 * d.s; g.globalAlpha = 0.09; g.save(); g.translate(d.x * w, d.y * h); g.scale(1.8, 0.7); g.rotate(d.r + d.x); if (this.puff) g.drawImage(this.puff, -z / 2, -z / 2, z, z); g.restore(); } g.globalAlpha = 1;
    }
    for (const f of [...this.list]) {
      f.t += dt; const t = Math.min(1, f.t / f.life);
      if (f.kind === 'text') {
        const q = c.project(f.x, f.y, f.z), y = q.y - t * 34; g.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1; g.font = `${f.big ? 30 : 21}px look-${this.look}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(10,6,14,.85)'; g.strokeText(f.text, q.x, y); g.fillStyle = f.color; g.fillText(f.text, q.x, y); g.globalAlpha = 1;
      } else if (f.kind === 'hit' && P.hit.naturalWidth) {
        const q = c.project(f.x, f.y, f.z), z = s * (f.big ? 1.9 : 1.35); g.save(); g.translate(q.x, q.y); g.rotate(f.a);
        if (this.look === 'gloop') { const k = z * (0.35 + 0.65 * Math.sin(t * Math.PI)); g.drawImage(P.hit, -k / 2, -k / 2, k, k); }
        else { const n = Math.min(15, Math.floor(t * 16)); for (let i = 0; i < 2; i++) g.drawImage(P.hit, (n % 4) * 128, (n >> 2) * 128, 128, 128, -z * .75, -z * .75, z * 1.5, z * 1.5); }
        g.restore();
      } else if (f.kind === 'flash' && flash) {
        const a = c.project(...f.a), b = c.project(...f.b); g.save(); g.translate(a.x, a.y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x)); g.globalCompositeOperation = 'lighter';
        if (this.look === 'gloop') { const z = s * 0.9; g.drawImage(flash, f.n * P.shot.width / 4, 0, P.shot.width / 4, P.shot.height, -z / 2, -z / 2, z, z); }
        else { g.scale(-1, 1); const L = s * 0.95; g.drawImage(flash, 0, 0, P.shot.width, P.shot.height, -L, -L * 0.18, L, L * 0.5); }
        g.restore();
      } else if (f.kind === 'shot') {
        const a = c.project(...f.a), b = c.project(...f.b), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; g.save(); g.translate(x, y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        if (P.arrow) { g.rotate(Math.PI / 2); const L = s * 0.62, W = L * 17 / 137; if (P.arrow.naturalWidth) g.drawImage(P.arrow, -W / 2, 0, W, L); }
        else if (this.look === 'gloop') { g.globalCompositeOperation = 'lighter'; const z = s * 0.62; g.rotate(f.t * 14); if (!this.zap && P.shot.naturalWidth) this.zap = tint(P.shot, 90, 255, 190); if (this.zap) g.drawImage(this.zap, 0, 0, P.shot.width / 4, P.shot.height, -z / 2, -z / 2, z, z); }
        else { g.globalCompositeOperation = 'lighter'; const l = g.createLinearGradient(-s * 1.1, 0, 0, 0); l.addColorStop(0, 'rgba(255,190,90,0)'); l.addColorStop(1, 'rgba(255,240,190,.95)'); g.fillStyle = l; g.fillRect(-s * 1.1, -1.2, s * 1.1, 2.4); }
        g.restore();
      }
      if (f.t >= f.life) { this.list.splice(this.list.indexOf(f), 1); f.end?.(); }
    }
  }
}
function tint(img, r, g, b) { const v = document.createElement('canvas'); v.width = img.naturalWidth; v.height = img.naturalHeight; const c = v.getContext('2d'); c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, v.width, v.height); for (let i = 0; i < d.data.length; i += 4) { const a = d.data[i] * d.data[i + 3] / 255; d.data[i] = r; d.data[i + 1] = g; d.data[i + 2] = b; d.data[i + 3] = a; } c.putImageData(d, 0, 0); return v; }

/** A flash painted on black becomes see-through where it is black. */
function glow(img) { const v = document.createElement('canvas'); v.width = img.naturalWidth; v.height = img.naturalHeight; const c = v.getContext('2d'); c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, v.width, v.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const m = Math.max(p[i], p[i + 1], p[i + 2]); if (m) { p[i] *= 255 / m; p[i + 1] *= 255 / m; p[i + 2] *= 255 / m; } p[i + 3] = Math.max(0, m - 14) * 255 / 241 * p[i + 3] / 255; } c.putImageData(d, 0, 0); return v; }
