// The three looks: what things are called, how the panels look, and which files each one loads.
// Every file sits in the slot the game-assets tool gave it: public/assets/options/<look>/<kind>/<slot>.<ext>
const dir = (look) => `public/assets/options/${look}/`;

const sounds = (look) => Object.fromEntries(['music', 'amb-day', 'amb-night', 'sfx-place', 'sfx-build', 'sfx-coin', 'sfx-click', 'sfx-error', 'sfx-remove', 'sfx-unlock', 'sfx-win']
  .map((k) => [k, `${dir(look)}audio/${k}.mp3`]));

export const LOOKS = {
  spirit: {
    title: 'Lantern Hollow', tag: 'Painted old Japan', mood: 'Animal spirits build a quiet mountain town under the cherry trees.',
    font: dir('spirit') + 'fonts/ui-font.otf', panel: dir('spirit') + 'ui/ui-panel.webp', sounds: sounds('spirit'), volume: 0.42,
    names: { road: 'Stone path', hut: 'Bamboo hut', house: 'Timber house', manor: 'Hot spring house', farm: 'Grain field', lumber: 'Lumber camp', quarry: 'Quarry', market: 'Market', mill: 'Water mill', tavern: 'Teahouse', shrine: 'Fox shrine', landmark: 'Great pagoda',
      well: 'Well', tree: 'Garden tree', flowers: 'Poppies', lamp: 'Stone lantern', bench: 'Stone bench', pond: 'Koi pond', gate: 'Red gate' },
    people: 'spirits', shadow: '#2b2622',
  },
  village: {
    title: 'Buttercup Green', tag: 'Pixel farm village', mood: 'A sunny little village with a barn, sheep and very tidy vegetable beds.',
    font: dir('village') + 'fonts/ui-font.ttf', panel: dir('village') + 'ui/ui-panel.png', sounds: sounds('village'), volume: 0.42,
    names: { road: 'Dirt road', hut: 'Hut', house: 'Cottage', manor: 'Stone house', farm: 'Farm', lumber: 'Lumber camp', quarry: 'Quarry', market: 'Market', mill: 'Barn', tavern: 'Tavern', shrine: 'Chapel', landmark: 'Castle',
      well: 'Well', tree: 'Tree', flowers: 'Sunflowers', lamp: 'Torch', bench: 'Beehive', pond: 'Water trough', gate: 'Banner' },
    people: 'villagers', shadow: '#3f2631',
  },
  colony: {
    title: 'Juniper Station', tag: '3D alien planet', mood: 'The first settlers on a strange world, far from home, making it theirs.',
    font: dir('colony') + 'fonts/ui-font.otf', panel: dir('colony') + 'ui/ui-panel.webp', sounds: sounds('colony'), volume: 0.42,
    names: { road: 'Deck road', hut: 'Pod', house: 'Cabin block', manor: 'Dome house', farm: 'Greenhouse farm', lumber: 'Lumber camp', quarry: 'Drill quarry', market: 'Trade market', mill: 'Food plant', tavern: 'Canteen', shrine: 'Star chapel', landmark: 'Spaceport',
      well: 'Water pump', tree: 'Blob tree', flowers: 'Glowbulbs', lamp: 'Floodlight', bench: 'Solar roof', pond: 'Ribbon bush', gate: 'Rover' },
    people: 'settlers', shadow: '#05060f',
  },
};

export const loadImage = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Could not load ' + src)); i.src = src; });

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

// Light puffs that rise from chimneys, dust under a new building, petals and sparks. Same for the two flat looks.
export class Puffs {
  constructor() { this.list = []; }
  add(p) { if (this.list.length < 420) this.list.push({ t: 0, vx: 0, vy: 0, vu: 0, size: 0.4, grow: 0.3, life: 2.5, alpha: 0.5, spin: 0, rot: Math.random() * 6, ...p }); }
  step(dt) { for (const p of this.list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.u += p.vu * dt; p.rot += p.spin * dt; } this.list = this.list.filter((p) => p.t < p.life); }
  burst(x, y, w, n = 10) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.add({ kind: 'dust', x: x + Math.cos(a) * w * 0.4, y: y + Math.sin(a) * w * 0.4, u: 0.05, vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.9, vu: 0.25, size: 0.35, grow: 0.5, life: 0.7 + Math.random() * 0.4, alpha: 0.55 }); } }
}
