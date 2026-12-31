// Shared by the painted 2D look and the 3D look: one big picture of the ground, with paths and dug soil.
import { W, H, path, rnd } from './map.js';

export const loadImage = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + url)); i.src = url; });
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// Cuts away the empty edge around a picture.
export function trim(img, box) {
  const [bx, by, bw, bh] = box || [0, 0, img.width, img.height];
  const c = canvas(bw, bh), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, bx, by, bw, bh, 0, 0, bw, bh);
  const d = g.getImageData(0, 0, bw, bh).data;
  let x0 = bw, y0 = bh, x1 = 0, y1 = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (d[(y * bw + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return c;
  const o = canvas(x1 - x0 + 1, y1 - y0 + 1);
  o.getContext('2d').drawImage(c, -x0, -y0);
  return o;
}

function pattern(g, img, tilePx, tiles) {
  const p = g.createPattern(img, 'repeat'), k = tilePx * tiles / img.width;
  p.setTransform(new DOMMatrix().scale(k, k));
  return p;
}

export function paintGround(T, grass, stones, o) {
  const c = canvas(W * T, H * T), g = c.getContext('2d');
  g.fillStyle = pattern(g, grass, T, o.grassTiles); g.fillRect(0, 0, c.width, c.height);
  if (o.wash) { g.fillStyle = o.wash; g.fillRect(0, 0, c.width, c.height); }
  const m = canvas(c.width, c.height), q = m.getContext('2d');
  for (const key of path) {
    const [x, y] = key.split(',').map(Number);
    q.beginPath(); q.roundRect((x - 0.06) * T, (y - 0.06) * T, 1.12 * T, 1.12 * T, 0.3 * T); q.fill();
    for (let i = 0; i < 3; i++) { q.beginPath(); q.arc((x + rnd()) * T, (y + rnd()) * T, (0.35 + rnd() * 0.2) * T, 0, 7); q.fill(); }
  }
  g.save(); g.shadowColor = o.edge; g.shadowBlur = T * 0.16; g.drawImage(m, 0, 0); g.restore();
  q.globalCompositeOperation = 'source-in'; q.fillStyle = pattern(q, stones, T, o.pathTiles); q.fillRect(0, 0, m.width, m.height);
  g.drawImage(m, 0, 0);
  return c;
}

export const soilKey = (tiles) => Object.entries(tiles).map(([k, t]) => k + (t.wet ? 'w' : 'd')).join();
export function paintSoil(g, tiles, T, soil, o) {
  const pat = pattern(g, soil, T, o.soilTiles);
  for (const [key, t] of Object.entries(tiles)) {
    const [x, y] = key.split(',').map(Number);
    g.beginPath(); g.roundRect((x + 0.03) * T, (y + 0.05) * T, 0.94 * T, 0.9 * T, 0.22 * T);
    g.fillStyle = pat; g.fill();
    g.fillStyle = t.wet ? o.wet : o.dry; g.fill();
    g.lineWidth = T * 0.05; g.strokeStyle = o.rim; g.stroke();
  }
}
