// Where each look keeps its files. The game-assets tool writes asset-paths.json beside them.
const ROOT = 'public/assets/';

export async function artPaths(look) {
  const base = look ? `${ROOT}options/${look}/` : ROOT;
  const list = await (await fetch(`${base}asset-paths.json`)).json();
  return (slot, end = '') => {
    const found = (list[slot] || []).find((f) => f.includes(end));
    if (!found) throw new Error(`No art in slot ${slot} ${end} of ${look || 'the shared set'}`);
    return base + found;
  };
}

export function loadImage(url) {
  return new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(`Can't load ${url}`));
    i.src = url;
  });
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export const POWER_COLORS = { points: '#ffc531', slow: '#5bb8ff', shrink: '#6fdc6a', ghost: '#c58bff' };
export const PORTAL_COLORS = { A: '#3aa0f0', B: '#f0503c', C: '#f5a623' };

let icons;
// The four power icons, shared by every look.
export function powerIcons() {
  icons ||= artPaths('').then(async (at) => {
    const out = {};
    for (const p of Object.keys(POWER_COLORS)) out[p] = { url: at(`icon-${p}`), image: await loadImage(at(`icon-${p}`)) };
    return out;
  });
  return icons;
}

// A round badge with the icon of a power on it.
export function badge(icon, color, size) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  g.fillStyle = '#1b1420';
  g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, 7); g.fill();
  g.fillStyle = color;
  g.beginPath(); g.arc(size / 2, size / 2, size * 0.43, 0, 7); g.fill();
  const i = makeCanvas(size, size);
  const k = i.getContext('2d');
  k.drawImage(icon, size * 0.17, size * 0.17, size * 0.66, size * 0.66);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = '#1b1420';
  k.fillRect(0, 0, size, size);
  g.drawImage(i, 0, 0);
  return c;
}
