// The town itself: map, buildings, money, people. No drawing in here, so every look shows the same town.
import { N, DAY, EAT, TAX, TYPES, GOAL, RANKS } from './data.js';

export const T_NONE = 0;
const idx = (x, y) => y * N + x;
export const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function noise(seed) {
  const r = rng(seed), g = new Float32Array(32 * 32).map(() => r());
  const at = (x, y) => g[(y & 31) * 32 + (x & 31)], s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), v = s(y - yi);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
}

export class Sim {
  constructor(seed = 7) {
    this.seed = seed;
    this.rand = rng(seed * 7919 + 1);
    this.time = DAY * 0.3;
    this.res = { wood: 90, stone: 40, gold: 160, food: 40 };
    this.people = 0; this.best = 0;
    this.happy = 60; this.why = [];
    this.buildings = new Map(); this.nextId = 1;
    this.road = new Uint8Array(N * N);
    this.at = new Int32Array(N * N);          // building id on a cell, 0 for none
    this.water = new Uint8Array(N * N);
    this.nature = new Uint8Array(N * N);      // 1-3 trees, 4-6 rocks
    this.walkers = []; this.animals = [];
    this.events = [];
    this.version = 1;                          // goes up when the map changes, so pictures can be redrawn
    this.won = false; this.moveIn = 0; this.think = 0;
    this.stats = { jobs: 0, room: 0, employed: 0, eat: 0, grow: 0 };
    this.makeMap();
  }

  makeMap() {
    const a = noise(this.seed + 11), b = noise(this.seed + 23), r = this.rand, mid = N / 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y), d = Math.hypot(x - mid, y - mid);
      const bank = 6.5 + Math.sin(y * 0.24 + this.seed) * 2.6 + (a(y * 0.3, 3) - 0.5) * 3;
      const lake = Math.hypot((x - 31) / 1.25, y - 31.5);
      if (Math.abs(x - bank) < 1.7 || lake < 4.2 + (a(x * 0.5, y * 0.5) - 0.5) * 2.4) { this.water[i] = 1; continue; }
      if (d < 5.5) continue;
      const f = a(x * 0.2, y * 0.2), k = b(x * 0.24 + 9, y * 0.24);
      if (k > 0.74 && r() < 0.62) this.nature[i] = 4 + Math.floor(r() * 3);
      else if ((f > 0.56 && r() < 0.72) || r() < 0.045) this.nature[i] = 1 + Math.floor(r() * 3);
    }
    // Always a wood and some rocks a short walk from the middle.
    const clump = (cx, cy, base, n) => { for (let k = 0; k < n; k++) { const x = Math.round(cx + (r() + r() - 1) * 2.6), y = Math.round(cy + (r() + r() - 1) * 2.6); if (inside(x, y) && !this.water[idx(x, y)]) this.nature[idx(x, y)] = base + Math.floor(r() * 3); } };
    clump(mid - 8, mid - 6, 1, 18); clump(mid + 8, mid - 7, 4, 14); clump(mid + 9, mid + 3, 1, 12);
    for (let k = 0; k < 7; k++) this.addAnimal(k);
  }

  addAnimal(k) {
    for (let t = 0; t < 60; t++) {
      const x = Math.floor(this.rand() * N), y = Math.floor(this.rand() * N);
      if (Math.hypot(x - N / 2, y - N / 2) < 14 && this.free(x, y)) { this.animals.push({ id: k, kind: k, x: x + 0.5, y: y + 0.5, tx: x, ty: y, wait: this.rand() * 4, dx: 1, dy: 0, moving: false }); return; }
    }
  }

  free(x, y) { const i = idx(x, y); return inside(x, y) && !this.water[i] && !this.nature[i] && !this.at[i] && !this.road[i]; }
  size(type, rot) { const t = TYPES[type]; return rot % 2 ? [t.h, t.w] : [t.w, t.h]; }
  get rank() { let n = RANKS[0][1]; for (const [p, name] of RANKS) if (this.best >= p) n = name; return n; }
  unlocked(type) { return this.best >= TYPES[type].unlock; }
  get hour() { return ((this.time % DAY) / DAY) * 24; }
  get day() { return Math.floor(this.time / DAY) + 1; }
  // 0 in full day, 1 in deep night
  get night() { const h = this.hour; const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }; return h < 12 ? 1 - s(4.5, 7.5, h) : s(18, 21, h); }

  afford(cost) { return cost.wood <= this.res.wood && cost.stone <= this.res.stone && cost.gold <= this.res.gold; }
  pay(cost, times = 1) { for (const k in cost) this.res[k] -= cost[k] * times; }

  // Why something can't stand here, or '' when it can.
  blocked(type, x, y, rot, ignore = 0) {
    const [w, h] = this.size(type, rot);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!inside(x + i, y + j)) return 'Off the map';
      const k = idx(x + i, y + j);
      if (this.water[k]) return 'There is water here';
      if (this.at[k] && this.at[k] !== ignore) return 'Something stands here already';
      if (this.road[k]) return type === 'road' ? 'There is a road already' : 'A road is in the way';
    }
    return '';
  }

  place(type, x, y, rot = 0) {
    const t = TYPES[type];
    if (!this.unlocked(type)) return this.fail('Not unlocked yet');
    const bad = this.blocked(type, x, y, rot);
    if (bad) return this.fail(bad);
    if (!this.afford(t.cost)) return this.fail('Not enough ' + ['wood', 'stone', 'gold'].filter((k) => t.cost[k] > this.res[k]).join(' and '));
    this.pay(t.cost);
    const [w, h] = this.size(type, rot);
    this.clear(x, y, w, h);
    this.version++;
    if (type === 'road') { this.road[idx(x, y)] = 1; this.linkAll(); this.events.push({ kind: 'place', type, x: x + 0.5, y: y + 0.5 }); return true; }
    const b = { id: this.nextId++, type, x, y, rot, w, h, built: t.build ? 0 : 1, staff: 0, folk: 0, clock: 0, linked: false, near: 1, seed: Math.floor(this.rand() * 1000) };
    this.buildings.set(b.id, b);
    this.stamp(b, b.id);
    this.linkAll();
    this.events.push({ kind: 'place', type, id: b.id, x: x + w / 2, y: y + h / 2 });
    return b;
  }

  fail(text) { this.error = text; this.events.push({ kind: 'error', text }); return false; }
  stamp(b, v) { for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) this.at[idx(b.x + i, b.y + j)] = v; }
  // Trees and rocks under a new building are cut, and give a little back.
  clear(x, y, w, h) {
    let wood = 0, stone = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = idx(x + i, y + j); if (this.nature[k]) { if (this.nature[k] < 4) wood += 2; else stone += 2; this.nature[k] = 0; } }
    this.res.wood += wood; this.res.stone += stone;
    if (wood) this.events.push({ kind: 'gain', what: 'wood', n: wood, x: x + w / 2, y: y + h / 2 });
    if (stone) this.events.push({ kind: 'gain', what: 'stone', n: stone, x: x + w / 2, y: y + h / 2 });
  }

  turn(id) {
    const b = this.buildings.get(id); if (!b) return false;
    const rot = (b.rot + 1) % 4;
    if (this.blocked(b.type, b.x, b.y, rot, id)) { // a long building may only fit the other way round
      const r2 = (b.rot + 2) % 4;
      if (b.w === b.h) return this.fail('No room to turn');
      b.rot = r2; this.version++; this.events.push({ kind: 'turn', x: b.x + b.w / 2, y: b.y + b.h / 2 }); return true;
    }
    return this.put(b, b.x, b.y, rot, 'turn');
  }
  move(id, x, y, rot) {
    const b = this.buildings.get(id); if (!b) return false;
    const bad = this.blocked(b.type, x, y, rot, id);
    return bad ? this.fail(bad) : this.put(b, x, y, rot, 'place');
  }
  put(b, x, y, rot, kind) {
    this.stamp(b, 0);
    [b.w, b.h] = this.size(b.type, rot);
    b.x = x; b.y = y; b.rot = rot;
    this.clear(x, y, b.w, b.h);
    this.stamp(b, b.id); this.linkAll(); this.version++;
    for (const w of this.walkers) if (w.home === b.id || w.goal === b.id) this.sendHome(w);
    this.events.push({ kind, id: b.id, type: b.type, x: x + b.w / 2, y: y + b.h / 2 });
    return true;
  }
  upgrade(id) {
    const b = this.buildings.get(id), up = b && TYPES[b.type].up; if (!up) return false;
    if (!this.unlocked(up)) return this.fail(`Needs ${TYPES[up].unlock} people first`);
    const cost = this.upCost(b);
    if (!this.afford(cost)) return this.fail('Not enough ' + ['wood', 'stone', 'gold'].filter((k) => cost[k] > this.res[k]).join(' and '));
    this.pay(cost); b.type = up; b.built = 0.35; this.version++;
    this.events.push({ kind: 'place', id, type: up, x: b.x + b.w / 2, y: b.y + b.h / 2 });
    return true;
  }
  upCost(b) { const a = TYPES[b.type].cost, u = TYPES[TYPES[b.type].up].cost, o = {}; for (const k in u) o[k] = Math.max(0, u[k] - Math.floor(a[k] / 2)); return o; }

  // Takes away whatever is on a cell. Half of the price comes back.
  remove(x, y) {
    if (!inside(x, y)) return false;
    const i = idx(x, y), id = this.at[i];
    if (id) {
      const b = this.buildings.get(id), cost = TYPES[b.type].cost;
      this.stamp(b, 0); this.buildings.delete(id);
      for (const k in cost) this.res[k] += Math.floor(cost[k] / 2);
      this.walkers = this.walkers.filter((w) => w.home !== id);
      for (const w of this.walkers) if (w.goal === id) this.sendHome(w);
      this.people = Math.min(this.people, this.room());
      this.events.push({ kind: 'remove', type: b.type, x: b.x + b.w / 2, y: b.y + b.h / 2 });
    } else if (this.road[i]) { this.road[i] = 0; this.events.push({ kind: 'remove', type: 'road', x: x + 0.5, y: y + 0.5 }); } else if (this.nature[i]) { this.clear(x, y, 1, 1); this.events.push({ kind: 'remove', type: 'nature', x: x + 0.5, y: y + 0.5 }); } else return false;
    this.linkAll(); this.version++;
    return true;
  }

  // The road cells that touch a building, the ones on its front side first.
  doors(b) {
    const out = [], add = (x, y, side) => { if (inside(x, y) && this.road[idx(x, y)]) out.push([x, y, (side - b.rot + 4) % 4]); };
    for (let i = 0; i < b.w; i++) { add(b.x + i, b.y + b.h, 0); add(b.x + i, b.y - 1, 2); }
    for (let j = 0; j < b.h; j++) { add(b.x + b.w, b.y + j, 1); add(b.x - 1, b.y + j, 3); }
    return out.sort((p, q) => p[2] - q[2]);
  }
  linkAll() {
    for (const b of this.buildings.values()) {
      const d = this.doors(b); b.door = d[0] ? [d[0][0], d[0][1]] : null; b.linked = !!b.door;
      const near = TYPES[b.type].near;
      if (near) { const n = this.count(b, near, 5); b.near = Math.min(1, n / 7); b.nearN = n; }
    }
  }
  count(b, what, r) {
    let n = 0;
    for (let y = b.y - r; y < b.y + b.h + r; y++) for (let x = b.x - r; x < b.x + b.w + r; x++) {
      if (!inside(x, y)) continue;
      const k = idx(x, y), v = this.nature[k];
      if (what === 'tree' ? (v >= 1 && v <= 3) || (this.at[k] && this.buildings.get(this.at[k])?.type === 'tree') : v >= 4) n++;
    }
    return n;
  }

  room() { let n = 0; for (const b of this.buildings.values()) if (b.built >= 1 && b.linked) n += TYPES[b.type].homes || 0; return n; }
  works(b) { return b.built >= 1 && b.linked && (!TYPES[b.type].jobs || b.staff > 0); }

  step(dt) {
    this.time += dt;
    for (const b of this.buildings.values()) {
      const t = TYPES[b.type];
      if (b.built < 1) { b.built = Math.min(1, b.built + dt / (t.build || 1)); if (b.built >= 1) { this.version++; this.events.push({ kind: 'built', type: b.type, id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2 }); } continue; }
      if (t.makes && b.linked && b.staff > 0) {
        b.clock += (dt / t.every) * (b.staff / t.jobs) * (t.near ? b.near : 1);
        if (b.clock >= 1) {
          b.clock -= 1;
          let n = t.amount;
          if (t.makes === 'food') { n *= 1 + 0.35 * this.mills; b.part = (b.part || 0) + n % 1; n = Math.floor(n); if (b.part >= 1) { n++; b.part -= 1; } }
          this.res[t.makes] += n;
          this.events.push({ kind: 'gain', what: t.makes, n, x: b.x + b.w / 2, y: b.y + b.h / 2, id: b.id });
        }
      }
    }
    // food and taxes, a little all the time
    const eat = this.people * EAT;
    this.res.food = Math.max(0, this.res.food - eat * dt);
    this.res.gold += this.people * TAX * (0.4 + this.happy / 100) * dt;
    this.think -= dt;
    if (this.think <= 0) { this.think = 0.5; this.settle(0.5); }
    this.stepWalkers(dt); this.stepAnimals(dt);
  }

  settle(dt) {
    const all = [...this.buildings.values()], done = all.filter((b) => b.built >= 1 && b.linked);
    const room = this.room();
    let left = this.people, jobs = 0;
    // Food first, then the rest in the order it was built.
    const works = done.filter((b) => TYPES[b.type].jobs).sort((p, q) => (q.type === 'farm') - (p.type === 'farm') || p.id - q.id);
    for (const b of all) b.staff = 0;
    for (const b of works) { const j = TYPES[b.type].jobs; jobs += j; b.staff = Math.min(j, left); left -= b.staff; }
    let live = this.people;
    for (const b of all) { const h = b.built >= 1 && b.linked ? TYPES[b.type].homes || 0 : 0; b.folk = Math.min(h, live); live -= b.folk; }
    this.mills = Math.min(2, done.filter((b) => b.type === 'mill' && b.staff > 0).reduce((s, b) => s + b.staff / 3, 0));
    let grow = 0; for (const b of done) if (b.type === 'farm') grow += TYPES.farm.amount / TYPES.farm.every * (b.staff / 3) * (1 + 0.35 * this.mills);
    this.stats = { room, jobs, employed: this.people - left, idle: left, eat: this.people * EAT, grow };
    this.mood(done, dt);

    this.moveIn += dt;
    const openJobs = jobs - this.people;
    if (this.people < room && this.res.food > 2 && this.happy >= 35 && openJobs > -3 && this.moveIn > (this.happy > 65 ? 1.6 : 2.6)) {
      this.moveIn = 0; this.people++;
      this.events.push({ kind: 'movein' });
      if (this.people > this.best) {
        const before = this.best; this.best = this.people;
        for (const k in TYPES) if (TYPES[k].unlock > before && TYPES[k].unlock <= this.best) this.events.push({ kind: 'unlock', type: k });
        for (const [p, name] of RANKS) if (p > before && p <= this.best) this.events.push({ kind: 'rank', name });
      }
    } else if (this.people > 0 && (this.people > room || this.happy < 22) && this.moveIn > 3) { this.moveIn = 0; this.people--; this.events.push({ kind: 'moveout' }); }

    if (!this.won && this.goals().every((g) => g.done)) { this.won = true; this.events.push({ kind: 'win' }); }
    this.staffWalkers(done);
  }

  goals() {
    const lm = [...this.buildings.values()].find((b) => b.type === 'landmark');
    return [
      { key: 'people', text: `${Math.min(this.people, GOAL.people)} of ${GOAL.people} people`, done: this.people >= GOAL.people, part: this.people / GOAL.people },
      { key: 'happy', text: `Happiness ${Math.round(this.happy)} of ${GOAL.happy}`, done: this.happy >= GOAL.happy, part: this.happy / GOAL.happy },
      { key: 'landmark', text: '', done: !!lm && lm.built >= 1 && lm.linked, part: lm ? lm.built : 0 },
    ];
  }

  // Happiness moves slowly to a number made of these parts. The same list is shown to the player.
  mood(done, dt) {
    const homes = done.filter((b) => b.folk > 0), why = [], add = (text, n) => { n = Math.round(n); if (n) why.push([text, n]); return n; };
    let goal = 46;
    const total = homes.reduce((s, b) => s + b.folk, 0) || 1;
    const share = (type) => { const src = done.filter((b) => b.type === type && this.works(b)), r = TYPES[type].reach; let n = 0; for (const h of homes) if (src.some((s) => Math.hypot(s.x + s.w / 2 - h.x - 1, s.y + s.h / 2 - h.y - 1) <= r + 1)) n += h.folk; return n / total; };
    goal += this.res.food > 1 ? add('Enough to eat', 8) : add('No food', -38);
    const water = share('well');
    if (this.people > 5) goal += water > 0.6 ? add('Water close by', 12 * water) : add('Water is far away', -10 + 22 * water);
    if (homes.length) {
      goal += add('Market nearby', 12 * share('market')) + add('A place to meet', 12 * share('tavern')) + add('A quiet place', 12 * share('shrine')) + add('Proud of the town', 10 * share('landmark'));
      let deco = 0, noise = 0;
      const pretty = done.concat([...this.buildings.values()].filter((b) => !b.linked)).filter((b) => TYPES[b.type].deco);
      for (const h of homes) {
        let d = 0; for (const p of pretty) if (Math.hypot(p.x + 0.5 - h.x - 1, p.y + 0.5 - h.y - 1) <= 4.5) d += TYPES[p.type].deco;
        deco += Math.min(16, d) * h.folk;
        if (done.some((b) => (b.type === 'quarry' || b.type === 'lumber') && Math.max(Math.abs(b.x - h.x), Math.abs(b.y - h.y)) <= 3)) noise += h.folk;
      }
      goal += add('Pretty streets', deco / total) + add('Noisy work next door', -8 * noise / total);
      const idle = this.stats.idle / Math.max(1, this.people);
      if (this.stats.idle > 1) goal += add('Not enough work', -34 * idle);
      if (this.people >= 30 && !homes.some((b) => b.type !== 'hut')) goal += add('Everyone still lives in huts', -8);
    }
    goal = Math.max(0, Math.min(100, goal));
    this.why = why; this.happyGoal = goal;
    if (!this.people) return; // nobody here yet to have a mood
    const d = goal - this.happy; this.happy += Math.sign(d) * Math.min(Math.abs(d), dt * (d > 0 ? 0.9 : 0.7));
  }

  // ---- people on the roads ----
  staffWalkers(done) {
    const homes = done.filter((b) => b.folk > 0), want = Math.min(this.people, 46);
    if (this.walkers.length > want) this.walkers.length = want;
    if (this.walkers.length < want && homes.length) {
      const h = homes[Math.floor(this.rand() * homes.length)];
      this.walkers.push({ id: this.nextWalker = (this.nextWalker || 0) + 1, home: h.id, goal: 0, x: 0, y: 0, dx: 0, dy: 1, path: null, i: 0, hidden: true, wait: this.rand() * 5, fade: 0, speed: 0.95 + this.rand() * 0.4 });
    }
  }
  sendHome(w) { w.path = null; w.hidden = true; w.goal = 0; w.wait = 1 + this.rand() * 4; }
  route(a, b) {
    if (!a || !b) return null;
    const s = idx(a[0], a[1]), e = idx(b[0], b[1]), from = new Int32Array(N * N).fill(-1), q = [s]; from[s] = s;
    for (let k = 0; k < q.length; k++) {
      const c = q[k]; if (c === e) break;
      const x = c % N, y = (c - x) / N;
      for (const [dx, dy] of DIRS) { const X = x + dx, Y = y + dy; if (inside(X, Y)) { const n = idx(X, Y); if (this.road[n] && from[n] < 0) { from[n] = c; q.push(n); } } }
    }
    if (from[e] < 0) return null;
    const out = []; for (let c = e; ; c = from[c]) { out.push([c % N, Math.floor(c / N)]); if (c === s) break; }
    return out.reverse();
  }
  // Where a building meets the road: the point on its edge beside the door.
  edge(b) { const [x, y] = b.door; return [Math.max(b.x + 0.25, Math.min(b.x + b.w - 0.25, x + 0.5)), Math.max(b.y + 0.25, Math.min(b.y + b.h - 0.25, y + 0.5))]; }
  setOut(w, fromId, toId) {
    const a = this.buildings.get(fromId), b = this.buildings.get(toId);
    if (!a || !b || !a.door || !b.door || a === b) return false;
    const path = this.route(a.door, b.door); if (!path) return false;
    const p = path.map(([x, y]) => [x + 0.5, y + 0.5]);
    // walk on the right-hand side, so two people can pass
    const pts = p.map(([x, y], i) => { const q = p[i + 1] || p[i], o = p[i + 1] ? p[i] : p[i - 1] || p[i]; const dx = Math.sign(q[0] - o[0]), dy = Math.sign(q[1] - o[1]); return [x - dy * 0.2, y + dx * 0.2]; });
    w.cells = [null, ...path, null];
    w.path = [this.edge(a), ...pts, this.edge(b)]; w.i = 0; w.goal = toId; w.from = fromId; w.hidden = false;
    [w.x, w.y] = w.path[0]; w.fade = 0;
    return true;
  }
  stepWalkers(dt) {
    const night = this.night > 0.6;
    for (const w of this.walkers) {
      if (w.path) {
        w.fade = Math.min(1, w.fade + dt * 3);
        const p = w.path[w.i + 1], cell = w.cells[w.i + 1];
        if (!p) { w.path = null; w.hidden = true; w.wait = w.goal === w.home ? 3 + this.rand() * (night ? 40 : 14) : 5 + this.rand() * 12; w.place = w.goal; continue; }
        if (cell && !this.road[idx(cell[0], cell[1])]) { this.sendHome(w); w.place = w.home; continue; }
        const dx = p[0] - w.x, dy = p[1] - w.y, d = Math.hypot(dx, dy), s = w.speed * dt;
        if (d > 0.001) { const k = Math.min(1, dt * 8); w.dx += (dx / d - w.dx) * k; w.dy += (dy / d - w.dy) * k; }
        if (d <= s) { w.x = p[0]; w.y = p[1]; w.i++; } else { w.x += dx / d * s; w.y += dy / d * s; }
      } else if ((w.wait -= dt) <= 0) {
        const here = w.place && this.buildings.has(w.place) ? w.place : w.home;
        if (here !== w.home && this.rand() < 0.55) { if (!this.setOut(w, here, w.home)) { w.place = w.home; w.wait = 2; } continue; }
        if (night && this.rand() < 0.75) { if (here !== w.home) { if (!this.setOut(w, here, w.home)) w.place = w.home; } w.wait = 6 + this.rand() * 10; continue; }
        const can = [...this.buildings.values()].filter((b) => b.linked && b.built >= 1 && b.id !== here && (night ? b.type === 'tavern' : TYPES[b.type].jobs || b.type === 'well'));
        if (!can.length || !this.setOut(w, here, can[Math.floor(this.rand() * can.length)].id)) { w.place = w.home; w.wait = 3 + this.rand() * 6; }
      }
    }
  }
  stepAnimals(dt) {
    for (const a of this.animals) {
      if ((a.wait -= dt) > 0) { a.moving = false; continue; }
      const dx = a.tx + 0.5 - a.x, dy = a.ty + 0.5 - a.y, d = Math.hypot(dx, dy);
      if (d < 0.05) {
        a.moving = false;
        if (this.rand() < 0.35) { a.wait = 1 + this.rand() * 5; continue; }
        const [ex, ey] = DIRS[Math.floor(this.rand() * 4)];
        if (this.free(a.tx + ex, a.ty + ey)) { a.tx += ex; a.ty += ey; } else a.wait = 0.4;
      } else {
        if (!this.free(a.tx, a.ty)) { // someone built here: hop to the nearest open grass
          let best = null; for (let r = 1; r < 8 && !best; r++) for (let y = -r; y <= r && !best; y++) for (let x = -r; x <= r; x++) if (this.free(a.tx + x, a.ty + y)) { best = [a.tx + x, a.ty + y]; break; }
          if (best) [a.tx, a.ty] = best;
        }
        const s = Math.min(d, 0.55 * dt); a.x += dx / d * s; a.y += dy / d * s; a.dx = dx / d; a.dy = dy / d; a.moving = true;
      }
      if (!this.free(Math.floor(a.x), Math.floor(a.y)) && a.wait <= 0 && !this.free(a.tx, a.ty)) a.wait = 0;
    }
  }

  save() {
    const o = {}; for (const k of ['seed', 'time', 'res', 'people', 'best', 'happy', 'nextId', 'won', 'animals']) o[k] = this[k];
    o.road = [...this.road].join(''); o.nature = [...this.nature].join('');
    o.buildings = [...this.buildings.values()].map(({ id, type, x, y, rot, w, h, built, clock, seed }) => ({ id, type, x, y, rot, w, h, built, clock, seed }));
    return o;
  }
  static load(o) {
    const s = new Sim(o.seed);
    for (const k of ['time', 'res', 'people', 'best', 'happy', 'nextId', 'won', 'animals']) s[k] = o[k];
    s.road = Uint8Array.from(o.road, Number); s.nature = Uint8Array.from(o.nature, Number); s.at.fill(0);
    for (const b of o.buildings) { Object.assign(b, { staff: 0, folk: 0, linked: false, near: 1 }); s.buildings.set(b.id, b); s.stamp(b, b.id); }
    s.linkAll(); s.settle(0); s.events = [];
    return s;
  }
}
