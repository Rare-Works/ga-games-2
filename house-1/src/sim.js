// The rules: what stands where, coins, jobs, visits, the rating, the clock and saving. No drawing in here.
import { W, H, HX0, HX1, HY0, HY1, ROOMS, DOOR, INNER, FRUIT_TREES, BY, def, nameOf, NEIGHBORS } from './data.js';

export const SAVE_KEY = 'nestlewick-house-1';
const DAY = 540; // seconds in a whole day
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], key = (x, y) => x + y * W;

export const roomAt = (x, y) => (y >= HY0 && y < HY1) ? ROOMS.findIndex(r => x >= r.x0 && x < r.x1) : -1;
export const inside = (x, y) => roomAt(x, y) >= 0;
// Is there a wall on the edge between two neighbouring squares?
export function wallBetween(x, y, x2, y2) {
  const a = roomAt(x, y), b = roomAt(x2, y2);
  if (a === b) return false;
  if (a >= 0 && b >= 0) return !INNER.some(d => d.x === Math.max(x, x2) && y >= d.y0 && y < d.y1);
  return !(x === x2 && x === DOOR.x && Math.max(y, y2) === DOOR.y);
}
const KEEP = new Set([key(DOOR.x, DOOR.y - 1), key(DOOR.x, DOOR.y), key(DOOR.x, DOOR.y + 1)]);
for (const d of INNER) for (let y = d.y0; y < d.y1; y++) { KEEP.add(key(d.x, y)); KEEP.add(key(d.x - 1, y)); }

export const dims = (d, r) => (r & 1) ? [d.d, d.w] : [d.w, d.d];
// a square inside a thing, turned with it
const turnCell = (d, r, lx, ly) => r === 0 ? [lx, ly] : r === 1 ? [ly, d.w - 1 - lx] : r === 2 ? [d.w - 1 - lx, d.d - 1 - ly] : [d.d - 1 - ly, lx];
const backCell = (d, r, x, y) => r === 0 ? [x, y] : r === 1 ? [d.w - 1 - y, x] : r === 2 ? [d.w - 1 - x, d.d - 1 - y] : [y, d.d - 1 - x];

export class Sim {
  constructor(emit) { this.emit = emit; this.look = 0; this.t = 0; this.people = []; this.drops = []; this.S = this.load() || this.fresh(); this.index(); this.rate(); }

  fresh() {
    const S = { v: 1, coins: 220, time: .16, uid: 1, items: [], store: {}, paper: ['wall-1', 'wall-3', 'wall-1'], floor: ['floor-1', 'floor-3', 'floor-1'],
      own: ['wall-1', 'wall-3', 'floor-1', 'floor-3'], trees: [3, 3], regrow: [0, 0], weeds: [], quest: null, done: [], visits: 0, visitIn: 10, look: 0, earned: 0, best: 0, seenHelp: false,
      player: { x: 10.5, y: 10.6 } };
    this.S = S; this.index();
    const p = (id, x, y, r = 0) => this.put({ id, r }, x, y);
    p('rug-round', 9, 4); p('sofa', 9, 2); p('table-round', 10, 4); p('plant-small', 10, 4); p('lamp-floor', 11, 2); p('chair', 13, 3, 3);
    p('stove', 14, 2); p('sink-kitchen', 15, 2); p('fridge', 16, 2); p('toilet', 17, 8, 3); p('bathtub', 15, 8, 2);
    p('bed-single', 19, 2); p('table-side', 20, 2); p('lamp-table', 20, 2); p('wardrobe', 22, 2);
    this.putWall('window', 10, 0); this.putWall('window', 21, 0); this.putWall('wall-clock', 12, 0);
    for (let y = 10; y < 18; y++) p('path-stone', 10, y);
    for (let x = 12; x < 19; x++) p('fence', x, 17);
    p('fence', 7, 17); p('fence', 8, 17); p('mailbox', 11, 16); p('bench', 14, 11); p('lamp-post', 12, 12);
    p('flower-a', 8, 10); p('flower-c', 9, 10); p('flower-b', 12, 10); p('bush-a', 7, 10); p('tree-b', 27, 10); p('tree-c', 20, 12);
    for (let i = 0; i < 5; i++) this.weed();
    return S;
  }
  load() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) { s.items = s.items.filter(i => BY[i.id]); this.look = s.look; return s; } } catch (e) { console.warn('The saved house could not be read', e); } return null; }
  save() { if (this.noSave) return; this.S.look = this.look; try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.S)); } catch (e) { console.warn('Saving failed', e); } }

  // ---- what stands where ----
  index() {
    this.floorMap = new Map(); this.mainMap = new Map(); this.wallMap = new Map(); this.byU = new Map();
    for (const it of this.S.items) this.byU.set(it.u, it);
    for (const it of this.S.items) for (const k of this.cells(it)) {
      const d = def(it.id, this.look);
      if (it.host) { it.x = k[0]; it.y = k[1]; } else (d.layer === 'floor' ? this.floorMap : d.layer === 'wall' ? this.wallMap : this.mainMap).set(key(...k), it);
    }
    this.rev = (this.rev || 0) + 1;
  }
  cells(it) {
    const d = def(it.id, this.look);
    if (d.layer === 'wall') { const o = []; for (let x = 0; x < d.w; x++) for (let y = 0; y < d.d; y++) o.push([it.x + x, it.y + y]); return o; }
    if (it.host) { const h = this.byU.get(it.host); if (h) { const [cx, cy] = turnCell(def(h.id), h.r, it.lx, it.ly); return [[h.x + cx, h.y + cy]]; } }
    const [w, dd] = dims(d, it.r), o = []; for (let y = 0; y < dd; y++) for (let x = 0; x < w; x++) o.push([it.x + x, it.y + y]); return o;
  }
  topsOf(u) { return this.S.items.filter(i => i.host === u); }
  // Can this go here? Gives {ok, host, why}
  check(what, x, y) {
    const d = def(what.id, this.look), [w, dd] = dims(d, what.r), no = why => ({ ok: false, why });
    if (x < 0 || y < 0 || x + w > W || y + dd > H) return no('That is outside your land.');
    const room = roomAt(x, y);
    if (d.small && !what.tops?.length) { const h = this.mainMap.get(key(x, y));
      if (h && def(h.id, this.look).surf) { const c = backCell(def(h.id), h.r, x - h.x, y - h.y); return this.S.items.some(i => i.host === h.u && i.lx === c[0] && i.ly === c[1]) ? no('There is already something on that spot.') : { ok: true, host: h, c }; } }
    if (d.where === 'out' && room >= 0) return no('That one belongs in the garden.');
    for (let yy = y; yy < y + dd; yy++) for (let xx = x; xx < x + w; xx++) {
      if (roomAt(xx, yy) !== room) return no('A wall is in the way.');
      if (room < 0 && yy < HY1 && xx >= HX0 && xx < HX1) return no('That is behind the house.');
      const k = key(xx, yy);
      if (d.layer === 'floor') { if (this.floorMap.has(k)) return no(d.tile ? 'There is already a path here.' : 'There is already a rug here.'); }
      else {
        if (this.mainMap.has(k)) return no('Something already stands there.');
        if (KEEP.has(k) && !d.walk) return no('That would block a door.');
        if (FRUIT_TREES.some(t => t.x === xx && t.y === yy)) return no('The fruit tree stands there.');
      }
    }
    return { ok: true };
  }
  checkWall(what, x, row) {
    const d = def(what.id, this.look), no = why => ({ ok: false, why }), room = ROOMS.findIndex(r => x >= r.x0 && x < r.x1);
    if (room < 0 || x + d.w > ROOMS[room].x1) return no('Hang it on a wall inside the house.');
    if (row < 0 || row + d.d > 2) return no('It does not fit that high.');
    for (let i = 0; i < d.w; i++) for (let j = 0; j < d.d; j++) if (this.wallMap.has(key(x + i, row + j))) return no('Something already hangs there.');
    return { ok: true };
  }
  put(what, x, y) {
    const c = this.check(what, x, y); if (!c.ok) return c;
    const it = { u: this.S.uid++, id: what.id, x, y, r: what.r }; if (what.off) it.off = 1;
    if (c.host) Object.assign(it, { host: c.host.u, lx: c.c[0], ly: c.c[1] });
    this.S.items.push(it);
    for (const t of what.tops || []) this.S.items.push({ ...t, u: this.S.uid++, host: it.u });
    const lost = this.S.weeds.length; this.index(); if (def(it.id).layer === 'main') this.S.weeds = this.S.weeds.filter(w => !this.mainMap.has(key(w.x, w.y)));
    if (lost !== this.S.weeds.length) this.rev++;
    this.changed(); return { ok: true, it };
  }
  putWall(id, x, row) { const c = this.checkWall({ id }, x, row); if (!c.ok) return c; const it = { u: this.S.uid++, id, x, y: row, r: 0 }; this.S.items.push(it); this.index(); this.changed(); return { ok: true, it }; }
  // Take it up, with what stands on it
  lift(u) {
    const it = this.byU.get(u); if (!it) return null; const tops = this.topsOf(u);
    this.S.items = this.S.items.filter(i => i !== it && i.host !== u); this.index(); this.changed();
    return { id: it.id, r: it.r, off: it.off, tops: tops.map(t => ({ id: t.id, r: t.r, lx: t.lx, ly: t.ly, off: t.off })), from: { x: it.x, y: it.y } };
  }
  stash(what) { for (const t of [what, ...(what.tops || [])]) this.S.store[t.id] = (this.S.store[t.id] || 0) + 1; this.changed(); }
  take(id) { // from the shed for free, or from the shop for coins
    const s = this.S; if (s.store[id]) { s.store[id]--; if (!s.store[id]) delete s.store[id]; this.changed(); return 'store'; }
    const p = BY[id].price; if (s.coins < p) return null; s.coins -= p; this.changed(); return 'bought';
  }
  sell(id) { if (!this.S.store[id]) return 0; this.S.store[id]--; if (!this.S.store[id]) delete this.S.store[id]; const c = Math.ceil(BY[id].price / 2); this.S.coins += c; this.changed(); return c; }
  paper(id, room) {
    const kind = BY[id].layer === 'paper' ? 'paper' : 'floor', s = this.S; if (!s.own.includes(id)) { if (s.coins < BY[id].price) return null; s.coins -= BY[id].price; s.own.push(id); }
    s[kind][room] = id; this.rev++; this.changed(); return true;
  }
  toggle(u) { const it = this.byU.get(u); if (!it || !def(it.id, this.look).light) return false; it.off = it.off ? 0 : 1; this.rev++; this.changed(); return true; }
  changed() { this.dirty = true; }

  // ---- walking ----
  blocked(x, y) { // a square nobody can stand on
    if (x < 0 || y < 0 || x >= W || y >= H) return true; if (y < HY1 && !inside(x, y) && x >= HX0 && x < HX1) return true;
    const it = this.mainMap.get(key(x, y)); if (it && !def(it.id).walk) return true; return FRUIT_TREES.some(t => t.x === x && t.y === y);
  }
  canStep(x, y, x2, y2) { return !this.blocked(x2, y2) && !wallBetween(x, y, x2, y2); }
  move(p, dx, dy, dt, speed) { // slide along things
    const R = .26, sx = dx * speed * dt, sy = dy * speed * dt, cx = Math.floor(p.x), cy = Math.floor(p.y);
    const free = (x, y) => { for (const ax of [-R, R]) for (const ay of [-R, R]) { const x2 = Math.floor(x + ax), y2 = Math.floor(y + ay); if (x2 === cx && y2 === cy) continue; if (this.blocked(x2, y2)) return false;
      if (x2 !== cx && y2 !== cy) { if ((wallBetween(cx, cy, x2, cy) || wallBetween(x2, cy, x2, y2)) && (wallBetween(cx, cy, cx, y2) || wallBetween(cx, y2, x2, y2))) return false; if (wallBetween(cx, cy, x2, cy) || wallBetween(cx, cy, cx, y2) || wallBetween(x2, cy, x2, y2) || wallBetween(cx, y2, x2, y2)) return false; }
      else if (wallBetween(cx, cy, x2, y2)) return false; } return true; };
    const ox = p.x, oy = p.y; if (sx && free(p.x + sx, p.y)) p.x += sx; if (sy && free(p.x, p.y + sy)) p.y += sy;
    // help through doorways: drift to the middle of the opening
    if (sy && p.y === oy && !sx && Math.abs(sy) > 0) { const c = Math.floor(p.x) + .5, d = Math.sign(c - p.x) * Math.min(Math.abs(c - p.x), speed * dt * .7), ny = cy + Math.sign(sy); if (this.canStep(cx, cy, cx, ny) && free(p.x + d, p.y)) p.x += d; }
    if (sx && p.x === ox && !sy) { const c = Math.floor(p.y) + .5, d = Math.sign(c - p.y) * Math.min(Math.abs(c - p.y), speed * dt * .7), nx = cx + Math.sign(sx); if (this.canStep(cx, cy, nx, cy) && free(p.x, p.y + d)) p.y += d; }
    return Math.hypot(p.x - ox, p.y - oy) > 1e-4;
  }
  route(fx, fy, tx, ty, near = false) { // shortest way over squares; near: a square beside it will do
    const s = key(fx, fy), from = new Map([[s, -1]]), q = [s]; let end = -1;
    for (let i = 0; i < q.length; i++) { const k = q[i], x = k % W, y = k / W | 0;
      if ((x === tx && y === ty) || (near && Math.abs(x - tx) + Math.abs(y - ty) === 1 && !wallBetween(x, y, tx, ty))) { end = k; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x2 = x + dx, y2 = y + dy; if (!this.canStep(x, y, x2, y2)) continue; const n = key(x2, y2); if (!from.has(n)) { from.set(n, k); q.push(n); } } }
    if (end < 0) return null; const out = []; for (let k = end; k !== s; k = from.get(k)) out.push({ x: k % W + .5, y: (k / W | 0) + .5 }); return out.reverse();
  }
  unstick(p) { const x = Math.floor(p.x), y = Math.floor(p.y); if (!this.blocked(x, y)) return; for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!this.blocked(x + dx, y + dy)) { p.x = x + dx + .5; p.y = y + dy + .5; return; } }

  // ---- jobs ----
  weed() { for (let i = 0; i < 40; i++) { const x = rnd(1, W - 1) | 0, y = rnd(HY1 + 1, H - 1) | 0; if (this.mainMap.has(key(x, y)) || this.floorMap.has(key(x, y)) || KEEP.has(key(x, y)) || this.S?.weeds.some(w => w.x === x && w.y === y) || FRUIT_TREES.some(t => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2)) continue; this.S.weeds.push({ x, y }); this.rev++; return; } }
  earn(n, x, y) { this.S.coins += n; this.S.earned += n; this.changed(); this.emit('earn', { n, x, y }); }
  // What can the player do here?
  near(p) {
    let best = null, bd = 1.55; const see = (kind, x, y, o, r = 1.55) => { const d = Math.hypot(p.x - x, p.y - y); if (d < r && d < bd && !wallBetween(Math.floor(p.x), Math.floor(p.y), Math.floor(p.x), Math.floor(p.y))) { bd = d; best = { kind, x, y, ...o }; } };
    for (const n of this.people) if (n.state !== 'gone') see('talk', n.x, n.y, { n }, 1.9);
    this.S.weeds.forEach(w => see('weed', w.x + .5, w.y + .5, { w }));
    FRUIT_TREES.forEach((t, i) => this.S.trees[i] && see('tree', t.x + .5, t.y + .5, { i }, 1.75));
    if (!best) for (const it of this.S.items) { const d = def(it.id, this.look); if (d.light && d.layer !== 'wall') { const c = this.centre(it); if (roomAt(Math.floor(c[0]), Math.floor(c[1])) === roomAt(Math.floor(p.x), Math.floor(p.y))) see('lamp', c[0], c[1], { it }, 1.4); } }
    return best;
  }
  centre(it) { const c = this.cells(it); if (def(it.id).layer === 'wall') return [it.x + def(it.id).w / 2, HY0 + .3]; return [c.reduce((a, b) => a + b[0], 0) / c.length + .5, c.reduce((a, b) => a + b[1], 0) / c.length + .5]; }
  act(a) {
    const S = this.S;
    if (a.kind === 'weed') { S.weeds.splice(S.weeds.indexOf(a.w), 1); this.rev++; this.emit('weed', a); this.earn(4, a.x, a.y); }
    else if (a.kind === 'tree') { const n = S.trees[a.i]; S.trees[a.i] = 0; S.regrow[a.i] = 75; this.rev++; this.emit('shake', a);
      for (let i = 0; i < n; i++) { let x, y, k = 0; do { const g = rnd(0, 6.28); x = a.x + Math.cos(g) * rnd(1, 1.5); y = a.y + Math.sin(g) * rnd(1, 1.5); } while (k++ < 20 && this.blocked(Math.floor(x), Math.floor(y))); this.drops.push({ x, y, h: 1.8 + i * .25, v: 0, fx: a.x, fy: a.y, age: 0 }); } this.changed(); }
    else if (a.kind === 'talk') this.talk(a.n);
    else if (a.kind === 'lamp') { this.toggle(a.it.u); this.emit('lamp', a); }
  }

  // ---- wishes ----
  has(test, room = null) { return this.S.items.filter(i => { const d = def(i.id, this.look); if (!test(d, i)) return false; if (room === null) return true; const c = this.centre(i); return roomAt(Math.floor(c[0]), Math.floor(c[1])) === room; }); }
  together(tests, dist = 3.6) { // one of each, close together in one room
    const lists = tests.map(t => this.has(t)); return lists[0].some(a => { const ca = this.centre(a), ra = roomAt(Math.floor(ca[0]), Math.floor(ca[1])); return lists.every(l => l.some(b => { const c = this.centre(b); return roomAt(Math.floor(c[0]), Math.floor(c[1])) === ra && Math.hypot(c[0] - ca[0], c[1] - ca[1]) <= dist; })); });
  }
  wishDone(q) { const w = WISHES.find(w => w.id === q.id); return !!w && w.ok(this); }
  newWish() { const left = WISHES.filter(w => !this.S.done.includes(w.id) && !w.ok(this)); if (!left.length) { this.S.done = []; return null; } return pick(left.slice(0, 5)); }
  claim() { const q = this.S.quest; if (!q || !this.wishDone(q)) return false; const w = WISHES.find(w => w.id === q.id); this.S.done.push(q.id); this.S.quest = null; const p = this.player; this.earn(w.pay, p.x, p.y); this.emit('thanks', { q, w }); return true; }

  // ---- visitors ----
  arrive(idx) {
    const taken = this.people.map(p => p.id), free = NEIGHBORS.filter(n => !taken.includes(n.id)); if (!free.length) return; const nb = idx !== undefined ? NEIGHBORS[idx] : free[this.S.visits % free.length];
    const n = { id: nb.id, nb, x: 10.5, y: H - .6, dir: [0, -1], state: 'come', wait: 0, path: [], saw: 0, seen: new Set(), moving: false, say: null };
    this.S.visits++; this.people.push(n); this.go(n, DOOR.x, DOOR.y - 1); this.emit('arrive', n); return n;
  }
  go(n, x, y, near = false) { const r = this.route(Math.floor(n.x), Math.floor(n.y), x, y, near); n.path = r || []; return !!r; }
  sayAs(n, text, secs = 5) { n.say = { text, until: this.t + secs }; this.emit('say', n); }
  opinion(n, it) {
    const d = def(it.id, this.look), nm = nameOf(it.id, this.look).toLowerCase(), like = n.nb.likes.includes(d.tag) || n.nb.cats.includes(d.cat), head = nm.split(/ of | with /)[0], many = /s$/.test(head) && !/(ss|us)$/.test(head), v = (one, more) => many ? more : one;
    if (like) return pick([`Oh, the ${nm}! ${v('That is', 'Those are')} just my taste.`, `I could look at the ${nm} all day.`, `${v(/^[aeiou]/.test(nm) ? 'An ' : 'A ', 'Oh, ') + nm}! Now I want ${v('one', 'some')} too.`, `${n.nb.cheer} And there ${v('is', 'are')} the ${nm}!`]);
    if (d.light && this.dark() > .3 && !it.off) return `The ${nm} ${v('makes', 'make')} such a warm light.`;
    return pick([`The ${nm} ${v('looks', 'look')} nice there.`, `${v('Is', 'Are')} the ${nm} new? ${v('It suits', 'They suit')} you.`, `Hm, the ${nm}. I would have turned ${v('it', 'them')} a little, but I like ${v('it', 'them')}.`, `What a neat place for the ${nm}.`]);
  }
  verdict(n) {
    const r = this.rating, miss = r.parts.filter(p => p.got < p.max).sort((a, b) => (b.max - b.got) - (a.max - a.got))[0];
    const a = r.stars >= 4.5 ? 'This is the loveliest house around!' : r.stars >= 3.5 ? 'What a lovely home. I did not want to leave.' : r.stars >= 2.5 ? 'It is getting really cozy here.' : 'A sweet start! I see what it could be.';
    return miss ? `${a} ${miss.tip}` : a;
  }
  talk(n) {
    const S = this.S; n.wait = Math.max(n.wait, 4); n.face = [this.player.x - n.x, this.player.y - n.y]; this.emit('talk', n);
    if (S.quest && this.wishDone(S.quest)) { this.sayAs(n, 'You did it! It turned out even better than I pictured. Here, take this.', 6); this.claim(); return; }
    if (!S.quest && !n.asked) { const w = this.newWish(); n.asked = true; if (w) { S.quest = { id: w.id, from: n.id }; this.changed(); this.sayAs(n, w.ask, 8); this.emit('quest', { w, n }); return; } }
    if (S.quest && Math.random() < .4) { this.sayAs(n, 'I keep thinking about it: ' + WISHES.find(w => w.id === S.quest.id).short.toLowerCase() + '.', 5); return; }
    this.sayAs(n, this.verdict(n), 7);
  }
  person(n, dt) {
    if (n.say && this.t > n.say.until) n.say = null;
    if (n.path.length) { const g = n.path[0], dx = g.x - n.x, dy = g.y - n.y, d = Math.hypot(dx, dy), sp = 1.7 * dt; n.moving = true; n.dir = [dx / (d || 1), dy / (d || 1)]; n.face = null;
      if (this.blocked(Math.floor(g.x), Math.floor(g.y))) { n.path = []; if (this.blocked(Math.floor(n.x), Math.floor(n.y))) this.unstick(n); }
      else if (d <= sp) { n.x = g.x; n.y = g.y; n.path.shift(); } else { n.x += dx / d * sp; n.y += dy / d * sp; } return; }
    n.moving = false; if ((n.wait -= dt) > 0) return;
    if (n.state === 'leave') { if (Math.floor(n.y) < H - 1 && !n.tried) { n.tried = true; if (this.go(n, 10, H - 1)) return; } n.state = 'gone'; this.emit('left', n); return; }
    if (n.looking) { const it = this.byU.get(n.looking); n.looking = null; if (it) { n.face = [this.centre(it)[0] - n.x, this.centre(it)[1] - n.y]; this.sayAs(n, this.opinion(n, it)); this.emit('happy', n); } n.wait = 5.5; return; }
    if (n.state === 'come') { n.state = 'look'; this.sayAs(n, pick(['Hello! May I look around?', 'Knock knock! I was just passing by.', 'Good to see you! Show me everything.']), 4); n.wait = 3; return; }
    if (n.saw++ >= 5) { this.sayAs(n, this.verdict(n), 7); n.state = 'leave'; n.wait = 6; if (!n.gift) { n.gift = true; this.earn(10 + Math.round(this.rating.stars * 8), n.x, n.y); } return; }
    const like = this.S.items.filter(i => { const d = def(i.id, this.look); return !n.seen.has(i.u) && !d.tile && d.id !== 'fence' && (n.nb.cats.includes(d.cat) || n.nb.likes.includes(d.tag)); });
    const pool = like.length && Math.random() < .65 ? like : this.S.items.filter(i => !n.seen.has(i.u) && !def(i.id).tile && i.id !== 'fence');
    for (let k = 0; k < 6 && pool.length; k++) { const it = pick(pool), c = def(it.id).layer === 'wall' ? [it.x, HY0] : this.cells(it)[0]; n.seen.add(it.u); if (this.go(n, c[0], c[1], true)) { n.looking = it.u; n.wait = .4; return; } }
    n.wait = 1;
  }

  // ---- rating ----
  rate() {
    const S = this.S, look = this.look, D = S.items.map(i => [def(i.id, look), i]), inRoom = this.has(() => true).reduce((m, i) => { const c = this.centre(i), r = roomAt(Math.floor(c[0]), Math.floor(c[1])); (m[r] ||= []).push(def(i.id, look)); return m; }, {});
    const kinds = new Set(D.filter(([d]) => !d.tile).map(([d]) => d.id)).size, ind = D.filter(([d, i]) => i.host || d.layer === 'wall' || inside(i.x, i.y)).length;
    const out = D.filter(([d, i]) => d.layer !== 'wall' && !i.host && !inside(i.x, i.y)), gard = new Set(out.map(([d]) => d.id)).size, lights = D.filter(([d]) => d.light).length, walls = D.filter(([d]) => d.layer === 'wall').length, tops = D.filter(([, i]) => i.host).length;
    const any = f => D.some(([d]) => f(d)), need = [[d => d.cat === 'bed', 'a bed'], [d => d.tag === 'cook', 'a stove'], [d => d.tag === 'bathe', 'a bath or shower'], [d => d.cat === 'seat', 'a seat'], [d => d.surf, 'a table'], [d => d.id === 'toilet', 'a toilet']], lack = need.filter(([f]) => !any(f)).map(n => n[1]);
    const full = ROOMS.filter((r, i) => (inRoom[i] || []).length >= 7).length, part = (name, got, max, tip) => ({ name, got: Math.min(max, Math.round(got * 10) / 10), max, tip });
    const parts = [
      part('Everything a home needs', (need.length - lack.length) / need.length, 1, lack.length ? `But where is ${lack[0]}?` : ''),
      part('Rooms that feel full', full / 3 * .6 + Math.min(ind, 34) / 34 * .4, 1, 'One of the rooms still feels a little empty.'),
      part('Lots of different things', kinds / 42, 1, 'I would love to see a few more different things.'),
      part('Garden', Math.min(gard, 14) / 14 * .8 + (any(d => d.tag === 'water') ? .2 : 0), 1, 'The garden could use some more love.'),
      part('Finishing touches', Math.min(lights, 6) / 6 * .3 + Math.min(walls, 7) / 7 * .3 + Math.min(tops, 7) / 7 * .25 + (S.weeds.length < 4 ? .15 : 0), 1, S.weeds.length > 5 ? 'Those weeds outside, though!' : walls < 5 ? 'The walls look a bit bare.' : 'Some small things on the tables would finish it.'),
    ];
    const sum = parts.reduce((a, p) => a + p.got, 0), stars = Math.max(.5, Math.round(sum * 2) / 2), old = this.rating?.stars; this.rating = { stars, parts, sum };
    if (old !== undefined && stars > old && stars > S.best) { S.best = stars; this.emit('stars', { stars, old }); } else if (old === undefined) S.best = Math.max(S.best, stars);
    if (S.quest && this.wishDone(S.quest) !== !!S.quest.ready) { S.quest.ready = this.wishDone(S.quest); this.emit('wish', S.quest); }
  }

  // ---- time ----
  dark() { const t = this.S.time; return t < .06 ? 1 - t / .06 * .5 : t < .1 ? .5 - (t - .06) / .04 * .5 : t < .6 ? 0 : t < .74 ? (t - .6) / .14 * .75 : t < .82 ? .75 + (t - .74) / .08 * .25 : 1; }
  clock() { const t = this.S.time, h = (t < .6 ? 6 + t / .6 * 11 : t < .82 ? 17 + (t - .6) / .22 * 3.5 : 20.5 + (t - .82) / .18 * 9.5) % 24, m = Math.floor(h % 1 * 6) * 10; return `${Math.floor(h)}:${String(m).padStart(2, '0')}`; }
  skip() { this.S.time = this.S.time < .6 ? .66 : .1; this.changed(); }
  step(dt, busy) {
    const S = this.S; this.t += dt; S.time = (S.time + dt / DAY) % 1;
    S.trees.forEach((n, i) => { if (!n && (S.regrow[i] -= dt) <= 0) { S.trees[i] = 3; this.rev++; } });
    if ((this.weedIn = (this.weedIn ?? 30) - dt) <= 0) { this.weedIn = rnd(28, 50); if (S.weeds.length < 8) this.weed(); }
    if (!busy && (S.visitIn -= dt) <= 0) { if (this.people.length < 2) this.arrive(); S.visitIn = rnd(55, 90); }
    for (const n of this.people) this.person(n, dt); this.people = this.people.filter(n => n.state !== 'gone');
    for (const f of this.drops) { f.age += dt; if (f.h > 0) { f.v -= 9 * dt; f.h = Math.max(0, f.h + f.v * dt); if (!f.h) this.emit('thump', f); } const p = this.player; if (!f.h && p && Math.hypot(p.x - f.x, p.y - f.y) < .75) { f.got = true; this.emit('fruit', f); this.earn(6, f.x, f.y); } } this.drops = this.drops.filter(f => !f.got);
    if (this.dirty) { this.dirty = false; this.rate(); this.emit('changed'); this.saveIn = Math.min(this.saveIn ?? 1, 1); }
    if ((this.saveIn = (this.saveIn ?? 10) - dt) <= 0) { this.saveIn = 10; this.save(); }
  }
}

const is = id => d => d.id === id, cat = c => d => d.cat === c, tag = t => d => d.tag === t, indoor = (s, f) => s.has(f).some(i => i.host || inside(i.x, i.y)), count = (s, f) => s.has(f).length;
const seat = d => d.cat === 'seat';
export const WISHES = [
  { id: 'reading', pay: 110, short: 'A reading corner', hint: 'A seat, a lamp and books close together in one room', ask: "I'd love to see a reading corner. A seat, a light and something to read, all close together!", ok: s => s.together([seat, d => d.light, tag('books')]) },
  { id: 'flowers', pay: 80, short: 'A bright flower bed', hint: 'Six flowers in the garden', ask: 'Could you plant some more flowers? Six would be a real flower bed.', ok: s => count(s, d => d.cat === 'flower' && d.tag === 'flower') >= 6 },
  { id: 'tea', pay: 90, short: 'Tea at the table', hint: 'A teapot and a cake or fruit on tables in one room', ask: 'I am dreaming of tea at your table. A teapot, and something sweet beside it?', ok: s => s.together([d => d.id === 'teapot', d => d.id === 'cake' || d.id === 'fruit', d => d.surf]) },
  { id: 'gallery', pay: 100, short: 'A little gallery', hint: 'Three pictures or maps on the walls', ask: 'Your walls could tell a story! How about three pictures up there?', ok: s => count(s, d => d.layer === 'wall' && d.tag === 'art') >= 3 },
  { id: 'water', pay: 130, short: 'The sound of water', hint: 'A pond, a fountain or a well in the garden', ask: 'I miss the sound of water. A pond or a fountain would be so nice in your garden.', ok: s => count(s, tag('water')) >= 1 },
  { id: 'music', pay: 120, short: 'A music corner', hint: 'Something that plays music, with a seat and a rug close by', ask: 'Do you like music? I would sit and listen, if there was a rug and a seat next to it.', ok: s => s.together([tag('music'), seat, cat('rug')]) },
  { id: 'evening', pay: 100, short: 'A garden that glows', hint: 'Three lights in the garden', ask: 'I walk by in the evening and it is so dark. Three lights in the garden would be lovely.', ok: s => count(s, cat('glow')) >= 3 },
  { id: 'sit-out', pay: 90, short: 'Somewhere to sit outside', hint: 'A garden table with two garden seats close by', ask: 'It is so nice outside. Do you have a garden table, and seats for two?', ok: s => { const t = s.has(is('garden-table')); return t.some(a => { const c = s.centre(a); return s.has(tag('gseat')).filter(b => { const e = s.centre(b); return Math.hypot(e[0] - c[0], e[1] - c[1]) < 3.6; }).length >= 2; }); } },
  { id: 'jungle', pay: 85, short: 'A room full of green', hint: 'Four plants in the house', ask: 'Plants make a room breathe. Could you get four of them indoors?', ok: s => s.has(tag('plant')).filter(i => i.host || inside(i.x, i.y)).length >= 4 },
  { id: 'kitchen', pay: 120, short: 'A proper kitchen', hint: 'Stove, fridge, sink, counter and cupboard', ask: 'I smell nothing cooking! A proper kitchen has a stove, fridge, sink, counter and cupboard.', ok: s => ['stove', 'fridge', 'sink-kitchen', 'counter', 'cupboard'].every(id => indoor(s, is(id))) },
  { id: 'bath', pay: 110, short: 'A nice bathroom', hint: 'Bath or shower, basin, towels and a bath mat', ask: 'After a long day I would love a real bathroom: a tub, a basin, towels and a soft mat.', ok: s => [tag('bathe'), is('basin'), is('towel-rack'), is('rug-bath')].every(f => indoor(s, f)) },
  { id: 'toys', pay: 75, short: 'A corner to play', hint: 'A teddy bear, a rug and a chest close together', ask: 'Where do little visitors play? A bear, a rug and a chest for the toys would do.', ok: s => s.together([tag('toy'), cat('rug'), is('chest')]) },
  { id: 'studio', pay: 100, short: "A painter's corner", hint: 'An easel, a stool and a lamp close together', ask: 'You have an eye for colour! Set up an easel with a stool and good light.', ok: s => s.together([is('easel'), is('stool'), d => d.light]) },
  { id: 'path', pay: 70, short: 'A long garden path', hint: 'Fifteen path stones', ask: 'My shoes get wet in the grass. Could your path be longer? Fifteen squares, maybe?', ok: s => count(s, d => d.tile) >= 15 },
];
