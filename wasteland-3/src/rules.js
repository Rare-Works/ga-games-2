// Turn rules. No drawing in here: every action changes the state and returns what happened.
import { GRID, START, ROWS, COLS, key, center, neighbors, hexDist, fromWorld } from './map.js';

export const COST = { walk: 1, shoot: 4, melee: 3, aim: 1, reload: 2, heal: 3 };
export const PARTS = {
  eyes: { hit: -50, crit: 45, mult: 1.3 }, head: { hit: -32, crit: 25, mult: 1.2 },
  torso: { hit: 0, crit: 0, mult: 1 },
  'left arm': { hit: -24, crit: 5, mult: 0.8 }, 'right arm': { hit: -24, crit: 5, mult: 0.8 },
  'left leg': { hit: -16, crit: 5, mult: 0.8 }, 'right leg': { hit: -16, crit: 5, mult: 0.8 },
};
const KINDS = {
  hero: { hp: 72, ap: 10, dodge: 6, shot: { aim: 100, dmg: [7, 15] }, melee: { aim: 92, dmg: [8, 16] }, clip: 6, spare: 18, heals: 3 },
  gunner: { hp: 26, ap: 8, dodge: 6, shot: { aim: 82, dmg: [4, 9] }, clip: 5, spare: 99 },
  melee: { hp: 22, ap: 9, dodge: 12, melee: { aim: 76, dmg: [4, 8] } },
  big: { hp: 62, ap: 7, dodge: 0, melee: { aim: 74, dmg: [9, 16] } },
};

export function newGame(rng = Math.random) {
  const unit = (id, kind) => {
    const k = KINDS[kind], [c, r] = START[id];
    return { id, kind, c, r, hp: k.hp, maxHp: k.hp, ap: k.ap, maxAp: k.ap, ammo: k.clip || 0, spare: k.spare || 0, heals: k.heals || 0, blind: false, lame: false, badArm: false, guard: 0, face: 0 };
  };
  const g = { units: [unit('hero', 'hero'), unit('gunner1', 'gunner'), unit('gunner2', 'gunner'), unit('melee', 'melee'), unit('big', 'big')], turn: 'hero', round: 1, over: null, weapon: 'shot', rng };
  const h = g.units[0];
  for (const u of g.units) u.face = u === h ? facing(h, g.units[3]) : facing(u, h);
  return g;
}
export const kindOf = u => KINDS[u.kind];
export const hero = g => g.units[0];
export const foes = g => g.units.filter(u => u.kind !== 'hero' && u.hp > 0);
export const unitAt = (g, c, r) => g.units.find(u => u.hp > 0 && u.c === c && u.r === r);
export function facing(a, b) { const p = center(a.c, a.r), q = center(b.c, b.r); return Math.atan2(q.x - p.x, q.z - p.z); }
const roll = (g, a, b) => a + Math.floor(g.rng() * (b - a + 1));

/** What lies between two hexes: {wall, cover}. Things right next to the shooter don't count, he leans around them. */
export function lineBetween(a, b) {
  const p = center(a.c, a.r), q = center(b.c, b.r), len = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(len * 5);
  let wall = false, near = 0, far = 0;
  const seen = new Set();
  for (let i = 1; i < n; i++) {
    const t = i / n, h = fromWorld(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t);
    if (!h || (h.c === a.c && h.r === a.r) || (h.c === b.c && h.r === b.r)) continue;
    const k = key(h.c, h.r); if (seen.has(k)) continue; seen.add(k);
    if (GRID[k] === 2) wall = true;
    if ((GRID[k] === 1 || GRID[k] === 3) && hexDist(a, h) > 1) { if (hexDist(h, b) === 1) near = 1; else far++; }
  }
  return { wall, cover: near * 25 + Math.min(far, 2) * 8 };
}

/** Chance to hit in percent, with the reasons. attack: 'shot' or 'melee'. */
export function chance(g, a, b, attack, part = 'torso', from = a) {
  const w = kindOf(a)[attack], d = hexDist(from, b);
  if (!w) return { pct: 0, why: 'no such weapon' };
  if (attack === 'melee') {
    if (d > 1) return { pct: 0, why: 'too far' };
    return finish(w.aim - kindOf(b).dodge - b.guard, 0, d);
  }
  const line = lineBetween(from, b);
  if (line.wall) return { pct: 0, why: 'no clear shot' };
  return finish(w.aim - Math.max(0, d - 2) * 4 - kindOf(b).dodge - b.guard - line.cover, line.cover, d);
  function finish(v, cover, dist) {
    v += PARTS[part].hit - (a.blind ? 25 : 0) - (a.badArm ? 15 : 0);
    return { pct: Math.max(3, Math.min(95, Math.round(v))), cover, dist, why: '' };
  }
}

/** Every hex this unit can walk to, with the path. */
export function reach(g, u, maxSteps = 99) {
  const prev = new Map([[key(u.c, u.r), null]]), dist = new Map([[key(u.c, u.r), 0]]);
  const q = [[u.c, u.r]];
  while (q.length) {
    const [c, r] = q.shift(), d = dist.get(key(c, r));
    if (d >= maxSteps) continue;
    for (const [a, b] of neighbors(c, r)) {
      const k = key(a, b);
      if (dist.has(k) || GRID[k] || unitAt(g, a, b)) continue;
      dist.set(k, d + 1); prev.set(k, key(c, r)); q.push([a, b]);
    }
  }
  return {
    dist: (c, r) => dist.get(key(c, r)),
    path(c, r) { const out = []; let k = key(c, r); if (!dist.has(k)) return null; while (prev.get(k) != null) { out.unshift({ c: k % COLS, r: Math.floor(k / COLS) }); k = prev.get(k); } return out; },
    all: () => [...dist].map(([k, d]) => ({ c: k % COLS, r: Math.floor(k / COLS), d })),
  };
}
export const stepCost = u => COST.walk * (u.lame ? 2 : 1);

export function step(g, u, to) {
  const n = stepCost(u);
  if (u.ap < n || GRID[key(to.c, to.r)] || unitAt(g, to.c, to.r) || hexDist(u, to) !== 1) return null;
  u.ap -= n; u.face = facing(u, to);
  const from = { c: u.c, r: u.r }; u.c = to.c; u.r = to.r;
  return { type: 'step', unit: u, from, to };
}
export const attackCost = (attack, part) => (attack === 'shot' ? COST.shoot : COST.melee) + (part ? COST.aim : 0);

export function attack(g, a, b, kind, part) {
  const cost = attackCost(kind, part), ch = chance(g, a, b, kind, part || 'torso');
  if (a.ap < cost) return { type: 'no', reason: 'ap' };
  if (kind === 'shot' && a.ammo < 1) return { type: 'no', reason: 'empty' };
  if (ch.why) return { type: 'no', reason: ch.why };
  a.ap -= cost; if (kind === 'shot') a.ammo--;
  a.face = facing(a, b);
  const p = PARTS[part || 'torso'], e = { type: 'attack', kind, unit: a, target: b, part, pct: ch.pct, hit: g.rng() * 100 < ch.pct, dmg: 0, crit: false, effect: null, killed: false };
  if (!e.hit) return e;
  const w = kindOf(a)[kind];
  e.crit = g.rng() * 100 < 6 + p.crit;
  e.dmg = Math.max(1, Math.round(roll(g, ...w.dmg) * p.mult * (e.crit ? 1.7 : 1)));
  b.hp = Math.max(0, b.hp - e.dmg);
  if (b.hp > 0 && part && (e.crit || g.rng() < 0.45)) {
    if (part === 'eyes' && !b.blind) { b.blind = true; e.effect = 'blind'; }
    if (part === 'head') { b.stun = true; e.effect = 'stun'; }
    if (part.includes('leg') && !b.lame) { b.lame = true; e.effect = 'lame'; }
    if (part.includes('arm') && !b.badArm) { b.badArm = true; e.effect = 'arm'; }
  }
  if (b.hp === 0) { e.killed = true; if (b.kind === 'hero') g.over = 'lose'; else if (!foes(g).length) g.over = 'win'; }
  return e;
}
export function reload(g, u) {
  const clip = kindOf(u).clip;
  if (!clip || u.ap < COST.reload) return { type: 'no', reason: 'ap' };
  if (u.ammo >= clip) return { type: 'no', reason: 'full' };
  if (!u.spare) return { type: 'no', reason: 'no ammo left' };
  const n = Math.min(clip - u.ammo, u.spare); u.ammo += n; if (u.kind === 'hero') u.spare -= n; u.ap -= COST.reload;
  return { type: 'reload', unit: u, n };
}
export function heal(g, u) {
  if (!u.heals) return { type: 'no', reason: 'no heals' };
  if (u.ap < COST.heal) return { type: 'no', reason: 'ap' };
  if (u.hp >= u.maxHp) return { type: 'no', reason: 'healthy' };
  u.heals--; u.ap -= COST.heal; const n = Math.min(u.maxHp - u.hp, roll(g, 14, 22)); u.hp += n;
  return { type: 'heal', unit: u, n };
}
/** Points left over when a turn ends make you harder to hit until your next one. */
export function endTurn(u) { u.guard = u.ap * 2; u.ap = 0; }
export function startTurn(u) { u.guard = 0; u.ap = u.maxAp; if (u.stun) { u.stun = false; u.ap = Math.ceil(u.maxAp / 2); return true; } return false; }

/** One action of an enemy, or null when it is done. */
export function think(g, u) {
  if (g.over || u.hp <= 0) return null;
  const h = hero(g), k = kindOf(u);
  if (k.shot) {
    if (!u.ammo) { const e = reload(g, u); return e.type === 'no' ? null : e; }
    const now = chance(g, u, h, 'shot').pct;
    const spare = u.ap - COST.shoot;
    if (spare >= 0 && (now >= 45 || u.moved)) { if (now >= 15) return attack(g, u, h, 'shot'); }
    if (!u.moved) {
      const steps = Math.floor((spare >= 0 && now ? Math.max(spare, 0) : u.ap) / stepCost(u)), rc = reach(g, u, steps);
      let best = null, bs = now - 0.01 + shelter(u);
      for (const p of rc.all()) {
        if (!p.d) continue;
        const c = chance(g, u, h, 'shot', 'torso', p).pct, d = hexDist(p, h);
        const s = c + shelter(p) - (d < 3 ? 15 : 0) - p.d * 0.5 - (c ? 0 : d * 2);
        if (s > bs) { bs = s; best = p; }
      }
      u.moved = true;
      if (best) u.plan = rc.path(best.c, best.r);
    }
    if (u.plan?.length) { const e = step(g, u, u.plan.shift()); if (e) return e; u.plan = null; }
    if (u.ap >= COST.shoot && chance(g, u, h, 'shot').pct >= 15) return attack(g, u, h, 'shot');
    return null;
    function shelter(p) { return lineBetween(h, p).cover * 0.5; }
  }
  if (hexDist(u, h) === 1) { const e = attack(g, u, h, 'melee'); return e.type === 'no' ? null : e; }
  if (u.ap < stepCost(u)) return null;
  const rc = reach(g, u);
  let best = null;
  for (const [c, r] of neighbors(h.c, h.r)) { const d = rc.dist(c, r); if (d != null && (!best || d < best.d)) best = { c, r, d }; }
  if (!best) for (const p of rc.all()) { const d = hexDist(p, h) * 10 + p.d; if (p.d && hexDist(p, h) < hexDist(u, h) && (!best || d < best.s)) best = { ...p, s: d }; }
  if (!best) return null;
  return step(g, u, rc.path(best.c, best.r)[0]);
}
export function beginThink(u) { u.moved = false; u.plan = null; }
