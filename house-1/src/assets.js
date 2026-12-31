// Where every picture, model and sound lies. The game-assets tool writes the lists.
import { LOOKS, slotOf } from './data.js';
let shared = null; const looks = [];
// Models thinned out by tools/thin.sh, because the originals have up to 300,000 triangles each
const MADE = { ashgrove: ['player', 'neighbor-a', 'neighbor-b', 'neighbor-c', 'plant-big'] };
const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
export async function lists(i) { shared ||= await json('assets/asset-paths.json'); looks[i] ||= await json(`assets/options/${LOOKS[i].id}/asset-paths.json`); }
export const own = slot => 'assets/' + shared[slot][0];
export function files(look, slot) {
  if (MADE[LOOKS[look].id]?.includes(slot)) return [`made/${LOOKS[look].id}/${slot}.glb`];
  const f = looks[look][slot]; return f ? f.map(p => `assets/options/${LOOKS[look].id}/${p}`) : null;
}
export const has = (look, slot) => !!looks[look][slot];
export const texture = (look, slot, part = 'color') => { const f = files(look, slot); if (!f) return null; return f.length === 1 ? (part === 'color' ? f[0] : null) : f.find(p => p.includes(`/${part}.`)) || null; };
export const icon = (look, id) => LOOKS[look].kind === '3d' ? (/^(wall|floor)-\d$|^path-/.test(id) ? texture(look, id) : `made/thumbs/${LOOKS[look].id}/${id}.png`)
  : ({ 'pic-landscape': files(look, 'pic-a'), 'pic-portrait': files(look, 'pic-b') }[id] || files(look, slotOf(id, look)))[0];
export const loadImage = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Picture missing: ' + u)); i.src = u; });
