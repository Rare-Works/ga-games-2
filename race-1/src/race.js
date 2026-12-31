// The rules of the race: driving, rivals, groceries, tricks, and the dash to the open checkout.
import * as THREE from 'three';
import { model, still } from './assets.js';
import { FOODS, FOOD_IDS } from './cast.js';
import { MAIN, CUTS, L, HALL, START_S, at, place, cutPlace, locate, nearest, hallHalf, laneZ, wrap, mod, iceCut, toysCut } from './track.js';
import { inPit } from './world.js';

export const LAPS = 3;
const R = 0.85, TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const angle = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const any = (a) => a[Math.floor(Math.random() * a.length)];

const ROWS = [44, 138, 212, 262, 330, 432, 492, 548];
const COINS = [[14, 6, 0, 2.5], [88, 7, 1, 2], [170, 8, 2, 3], [228, 6, -2, 2], [300, 7, 0, 3], [375, 7, 1, 3], [410, 6, -1, 2], [462, 8, 0, 3], [520, 6, 2, 2]];
const THINGS = [['cans', 74, -2.6], ['cans', 80, 2.8], ['cans', 196, 1], ['cans', 243, -3], ['cans', 356, 2.6], ['cans', 448, -2], ['cans', 532, 2.4],
  ['wet', 108, 1.5], ['wet', 318, -2], ['wet', 505, -1.5], ['clerk', 124, 0], ['clerk', 400, 0], ['cone', 56, 5.6], ['cone', 150, -5.4], ['cone', 470, 5.4]];
const RAMPS = [[284, 0], [574, -1.8]];

export class Race {
  constructor(scene, world, fx, looks, order, playerId, level, on) {
    Object.assign(this, { scene, world, fx, level, on });
    this.group = new THREE.Group(); scene.add(this.group);
    this.time = 0; this.clock = 0; this.go = false; this.lane = -1; this.finished = []; this.shots = []; this.peels = []; this.bits = [];
    this.racers = order.map((who, k) => {
      const look = looks[who.id], p = place(START_S - 4.5 - k * 2.5, k % 2 ? 2.7 : -2.7);
      const r = { who, look, k, x: p.x, z: p.z, y: 0, vy: 0, h: Math.atan2(p.tx, p.tz), vx: 0, vz: 0, speed: 0, steer: 0, mode: 'race', me: who.id === playerId,
        items: [], meter: 0.35, coins: 0, boost: 0, boostTo: 1.5, spin: 0, twirl: 0, safe: 0, fly: 0, shield: 0, bread: 0, pied: 0, tangle: 0, hook: null, hookT: 0, slow: 0, wet: 0,
        squeal: 0, bad: 3 + Math.random() * 5, badSide: any([-1, 1]), turnT: 0, total: -4.5 - k * 2.5, lap: 0, final: false, done: 0, place: k + 1, stuck: 0, back: 0,
        lastS: mod(START_S - 4.5 - k * 2.5), on: MAIN, inPit: false, route: null, off: k % 2 ? 2.4 : -2.4, offT: 0, think: Math.random(), hold: 1.5, trickT: 4 + Math.random() * 5, pace: 0.97 + Math.random() * 0.05, laneWait: 0, laneGoal: -1 };
      look.setSlots([]); look.donut.visible = false; look.twist = 0;
      return r;
    });
    this.me = this.racers.find((r) => r.me);
    this.build();
    world.openLane(-1); world.closed.visible = true; world.final.visible = false;
  }

  build() {
    this.picks = [];
    const spot = (x, z, only) => {
      const g = new THREE.Group(); g.position.set(x, 0.35, z);
      for (const id of FOOD_IDS) { const m = model(FOODS[id].model, FOODS[id].size * 1.35); m.visible = false; g.add(m); }
      this.group.add(g);
      const p = { x, z, g, only, kind: null, cool: 0 }; this.stock(p); this.picks.push(p);
    };
    for (const d of ROWS) for (const side of [-4.6, -1.6, 1.6, 4.6]) { const p = place(START_S + d, side); spot(p.x, p.z); }
    for (const side of [-1.6, 1.6]) { const a = cutPlace(iceCut, 0.8, side); spot(a.x, a.z, 'soda'); const b = cutPlace(toysCut, 0.9, side); spot(b.x, b.z); }
    for (const z of [-10, -5, 0, 5, 10]) spot(72, HALL.z + z);

    this.coins = [];
    const coin = (p) => this.coins.push({ x: p.x, z: p.z, cool: 0 });
    for (const [d, n, side, wave] of COINS) for (let i = 0; i < n; i++) coin(place(START_S + d + i * 2.4, side + Math.sin(i / n * Math.PI) * wave));
    for (let i = 0; i < 9; i++) coin(cutPlace(iceCut, 0.16 + i * 0.065, Math.sin(i * 0.9) * 2));
    for (let i = 0; i < 9; i++) coin(cutPlace(toysCut, 0.32 + i * 0.05, Math.sin(i * 0.8) * 1.8));
    this.coinMeshes = still.coin.parts.map((p) => { const m = new THREE.InstancedMesh(p.geometry.clone().translate(0.132, -0.132, -0.05), p.material, this.coins.length); m.frustumCulled = false; this.group.add(m); return m; });
    this.dummy = new THREE.Object3D();

    this.things = THINGS.map(([type, d, side]) => {
      const p = place(START_S + d, side), g = new THREE.Group(); g.position.set(p.x, 0, p.z); this.group.add(g);
      const o = { type, x: p.x, z: p.z, r: 1.3, g, cool: 0, p, side, t: Math.random() * 6 };
      if (type === 'cans') g.add(model('display-cans', 2.1));
      if (type === 'cone') { g.add(model('cone', 1.2)); o.r = 0.6; }
      if (type === 'wet') {
        const s = model('wet-sign', 1.7); const away = place(START_S + d, side > 0 ? 5.7 : -5.7); s.position.set(away.x - p.x, 0, away.z - p.z); s.rotation.y = Math.atan2(-p.tx, -p.tz); g.add(s);
        const w = model('floor'); w.scale.set(4.6, 1, 4.6); w.position.y = 0.03; w.rotation.y = 0.5;
        w.children.forEach((m) => { m.material = m.material.clone(); m.material.color.setHex(0x8fdcff); m.material.transparent = true; m.material.opacity = 0.75; m.castShadow = false; }); g.add(w); o.r = 2.4;
      }
      if (type === 'clerk') { o.clerk = this.on('clerk'); o.clerk.root.visible = true; g.add(o.clerk.root); const c = model('hand-truck', 1.7); c.position.z = 1.1; g.add(c); o.r = 1.2; }
      return o;
    });
    this.ramps = RAMPS.map(([d, side]) => { const p = place(START_S + d, side), m = model('ramp'); m.scale.set(5.6, 3.6, 5); m.position.set(p.x, 0, p.z); m.rotation.y = Math.atan2(p.tx, p.tz); this.group.add(m); return { ...p, h: 1.13 }; });
  }
  stock(p) {
    const old = p.kind; p.kind = p.only || any(FOOD_IDS.filter((k) => k !== old));
    p.g.children.forEach((m, i) => { m.visible = FOOD_IDS[i] === p.kind; }); p.g.visible = true; p.cool = 0;
  }
  dispose() { this.things.forEach((o) => { if (o.clerk) o.g.remove(o.clerk.root); }); this.scene.remove(this.group); this.coinMeshes.forEach((m) => { m.geometry.dispose(); m.dispose(); }); }

  // ------------------------------------------------------------ one step of time
  step(dt, input) {
    this.time += dt; if (this.go) this.clock += dt;
    for (const r of this.racers) this.drive(r, dt, input);
    this.bump(dt);
    this.goods(dt); this.fly(dt); this.moveThings(dt); this.finale();
    const rank = [...this.racers].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.total - a.total));
    rank.forEach((r, i) => { r.place = i + 1; });
    this.rank = rank;
  }

  drive(r, dt, input) {
    for (const k of ['boost', 'spin', 'twirl', 'safe', 'fly', 'shield', 'bread', 'pied', 'tangle', 'slow', 'wet', 'squeal', 'hookT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt);
    if (!this.go) { r.speed = 0; return; }
    r.meter = Math.min(1, r.meter + dt * (0.018 + r.place * 0.0035));
    let want = 0, thrust = 1;
    if (r.done) [want, thrust] = this.park(r);
    else if (r.me && !this.auto) {
      want = input.steer; thrust = input.brake ? 0.35 : 1;
      const help = this.level.assist, ai = this.aim(r, 0);
      if (Math.abs(want) < 0.1) want = clamp(ai * 1.4, -1, 1) * (0.25 + help * 0.65); else if (help > 0.5) want = clamp(want * 0.85 + ai * 0.3, -1, 1);
    } else want = this.rival(r, dt);
    r.steer += (want - r.steer) * Math.min(1, dt * (r.me ? 11 : 7));

    // the bad wheel: every few seconds it squeals and pulls to one side for a moment
    if (!r.done && (r.bad -= dt) < 0) { r.bad = 5 + Math.random() * 6; r.squeal = 1.1; if (Math.random() < 0.35) r.badSide *= -1; if (r.me) this.on('squeak', r); }
    const pull = r.squeal > 0 && r.fly <= 0 ? r.badSide * 0.32 * Math.sin(Math.min(1, r.squeal) * Math.PI) : 0;

    const ice = r.on === iceCut && r.y < 0.1 && r.fly <= 0, slick = ice || r.wet > 0;
    const spinning = r.spin > 0;
    if (!spinning) r.h -= (r.steer * (r.speed < 6 ? 1.5 : 2.05) * Math.min(1, r.speed / 5) + pull) * dt;

    // hold a hard turn and the bad wheel sparks: let go for a little push
    if (Math.abs(r.steer) > 0.8 && r.speed > 12 && !spinning && r.y < 0.2) {
      r.turnT += dt;
      if (r.turnT > 0.8 && Math.random() < 0.6) this.fx.add('spark', r.x - Math.sin(r.h) * 0.5 + (Math.random() - 0.5), 0.25, r.z - Math.cos(r.h) * 0.5, { vy: 3, vx: (Math.random() - 0.5) * 6, vz: (Math.random() - 0.5) * 6, g: 14, size: 0.7, life: 0.35, color: 0xffc94a });
    } else { if (r.turnT > 0.8 && Math.abs(r.steer) < 0.5 && !spinning) { this.push(r, 0.55, 1.28); if (r.me) this.on('zip', r); } if (Math.abs(r.steer) < 0.5) r.turnT = 0; }

    let top = this.level.speed;
    if (!r.me) top *= this.level.rival * r.pace * this.elastic(r);
    if (r.inPit && r.y < 0.6 && r.fly <= 0) top *= 0.62;
    if (r.pied > 0) top *= 0.6; if (r.tangle > 0) top *= 0.5; if (r.slow > 0) top *= 0.72;
    if (r.boost > 0) top *= r.boostTo; if (r.fly > 0) top *= 1.4; if (r.hook) top *= 1.75;
    if (spinning) top *= 0.22;
    if (r.done) top = 13;
    top *= thrust;
    const acc = top > r.speed ? (r.boost > 0 || r.hook ? 40 : 11) : (spinning ? 30 : 9);
    r.speed += clamp(top - r.speed, -acc * dt, acc * dt);

    const grip = r.y > 0.1 ? 1.2 : slick ? 1.7 : spinning ? 2 : 8.5, k = 1 - Math.exp(-grip * dt);
    r.vx += (Math.sin(r.h) * r.speed - r.vx) * k; r.vz += (Math.cos(r.h) * r.speed - r.vz) * k;
    r.x += r.vx * dt; r.z += r.vz * dt;

    // up and down: ramps, and flying
    if (r.fly > 0) { r.y += (3 + Math.sin(this.time * 4) * 0.25 - r.y) * Math.min(1, dt * 4); r.vy = 0; } else if (r.y > 0 || r.vy > 0) {
      r.vy -= 21 * dt; r.y += r.vy * dt;
      if (r.y <= 0) { r.y = 0; r.vy = 0; r.look.squash = 1; this.fx.burst('puff', r.x, 0.3, r.z, 6, { life: 0.5, size: 0.9, color: 0xfff6e2 }, 3); if (r.me) this.on('land', r); }
    }
    for (const m of this.ramps) {
      const dx = r.x - m.x, dz = r.z - m.z, along = dx * m.tx + dz * m.tz, side = -dx * m.tz + dz * m.tx;
      if (r.fly <= 0 && Math.abs(side) < 2.9 && along > -2.6 && along < 1 && r.vy <= 0.01 && r.y < 1.3) {
        const h = clamp((along + 2.5) / 1.8, 0, 1) * m.h; if (h > r.y) r.y = h;
        if (along > -0.4 && r.vx * m.tx + r.vz * m.tz > 6) { r.vy = 8.4; r.y = Math.max(r.y, m.h); this.push(r, 0.9, 1.3); this.say(r, 0.5); if (r.me) this.on('jump', r); }
      }
    }
    this.walls(r, dt);

    if (r.boost > 0 && Math.random() < 0.8) this.fx.add('circle', r.x - Math.sin(r.h) * 1.6 + (Math.random() - 0.5) * 0.9, r.y + 0.5 + Math.random() * 0.5, r.z - Math.cos(r.h) * 1.6 + (Math.random() - 0.5) * 0.9, { vx: -r.vx * 0.15, vz: -r.vz * 0.15, vy: 1.5, size: 0.5, life: 0.5, color: any([0xffffff, 0xffe3a0, 0xffb27a]) });
    if (r.fly > 0 && Math.random() < 0.7) this.fx.add('puff', r.x + (Math.random() - 0.5), r.y - 0.2, r.z + (Math.random() - 0.5), { vy: -2, size: 1.1, life: 0.5, color: 0xd9ecff });
    if (ice && Math.random() < 0.3) this.fx.add('puff', r.x, 0.2, r.z, { size: 0.7, life: 0.5, vy: 0.6, color: 0xd8f3ff });
    if (spinning && Math.random() < 0.3) this.fx.add('star', r.x + (Math.random() - 0.5) * 2, 2.2, r.z + (Math.random() - 0.5) * 2, { vy: 1.5, size: 0.6, life: 0.6, color: 0xffd84a });
    if (r.hook) {
      const h = r.hook, ahead = (r.x - h.x) * Math.sin(h.h) + (r.z - h.z) * Math.cos(h.h);
      if (r.hookT <= 0 || ahead > 2.5 || h.done) { r.hook = null; this.push(r, 0.5, 1.3); }
      else { const d = Math.hypot(h.x - r.x, h.z - r.z); for (let i = 0; i < 2; i++) { const f = Math.random(); this.fx.add('star', lerp(r.x, h.x, f), 1.2, lerp(r.z, h.z, f), { size: 0.35, life: 0.15, color: 0xffe27a }); } if (d > 60) r.hook = null; }
    }
  }

  // rivals far behind hurry a bit, rivals far ahead stop to compare prices
  elastic(r) {
    if (r.done || this.me.done) return 1;
    const gap = r.total - this.me.total;
    return gap > 0 ? 1 - clamp((gap - 6) / 90, 0, 1) * 0.2 : 1 + clamp((-gap - 10) / 90, 0, 1) * 0.16;
  }

  walls(r, dt) {
    if (r.final) return this.hallWalls(r, dt);
    const l = locate(r.x, r.z);
    let ds = wrap(l.s - r.lastS); if (Math.abs(ds) > 40 && l.on === MAIN && r.on === MAIN) ds = 0;
    r.total += ds; r.lastS = l.s; r.on = l.on; r.inPit = inPit(l) && r.y < 0.8 && r.fly <= 0;
    const lap = Math.max(0, Math.floor(r.total / L));
    if (lap > r.lap) { r.lap = lap; if (lap >= LAPS) { r.final = true; r.route = null; r.off = clamp(r.off, -4, 4); } this.on('lap', r); }
    const over = l.near.dist - (l.on.hw - R);
    if (over > 0) {
      const nx = (r.x - l.near.p.x) / l.near.dist, nz = (r.z - l.near.p.z) / l.near.dist;
      r.x -= nx * over; r.z -= nz * over; this.scrape(r, nx, nz);
    }
    // facing the wrong way or not getting anywhere: turn her around gently
    const t = l.near.p, off = angle(Math.atan2(t.tx, t.tz) - r.h);
    if (Math.abs(off) > 1.75) r.back += dt; else r.back = 0;
    if (r.back > 0.7 && r.spin <= 0) r.h += clamp(off, -3.2 * dt, 3.2 * dt);
    if (r.speed < 4 && r.spin <= 0 && this.clock > 4) r.stuck += dt; else r.stuck = 0;
    if (r.stuck > 2) { r.stuck = 0; r.h = Math.atan2(t.tx, t.tz); r.x = lerp(r.x, t.x, 0.6); r.z = lerp(r.z, t.z, 0.6); this.push(r, 0.6, 1.2); }
  }
  scrape(r, nx, nz) {
    const out = r.vx * nx + r.vz * nz; if (out <= 0) return;
    r.vx -= nx * out * 1.25; r.vz -= nz * out * 1.25;
    const along = Math.sin(r.h) * nx + Math.cos(r.h) * nz; // turn along the shelf
    if (along > 0) { const tx = -nz, tz = nx, s = Math.sign(tx * Math.sin(r.h) + tz * Math.cos(r.h)) || 1; r.h += clamp(angle(Math.atan2(tx * s, tz * s) - r.h), -0.09, 0.09); }
    if (out > 6) { r.speed *= 0.82; this.fx.burst('star', r.x + nx, 1, r.z + nz, 5, { life: 0.4, size: 0.6, color: 0xfff0a0, g: 8 }, 4); if (r.me) this.on('wall', r); }
  }
  hallWalls(r, dt) {
    r.on = MAIN; r.inPit = false; r.total = LAPS * L + Math.max(0, r.x - at(START_S).x);
    const half = hallHalf(r.x) - R, dz = r.z - HALL.z;
    if (r.x < HALL.wallX && Math.abs(dz) > half) { r.z = HALL.z + Math.sign(dz) * half; this.scrape(r, 0, Math.sign(dz)); }
    if (r.x >= HALL.wallX && !r.done) {
      const z = laneZ(Math.max(0, this.lane));
      if (this.lane >= 0 && Math.abs(r.z - z) < HALL.laneHalf) { r.through = true; }
      if (r.through) { r.z = clamp(r.z, z - 0.7, z + 0.7); r.h += angle(Math.PI / 2 - r.h) * Math.min(1, dt * 8); r.vx = Math.max(r.vx, 6); } else {
        if (r.vx > 5) { r.look.squash = 0.8; if (r.me) this.on('closed', r); }
        r.x = HALL.wallX - 0.05; r.vx = Math.min(r.vx, 0) - 1; r.speed = Math.max(4, r.speed * 0.9);
        const way = Math.sign(z - r.z); r.vz = way * 9; r.h = Math.atan2(0.45, way); // slide along to the open one
      }
      if (r.x > HALL.finishX) this.finish(r);
    }
    if (r.done) { r.x = Math.min(r.x, 143); r.z = clamp(r.z, HALL.z - 24, HALL.z + 24); }
    if (!r.done && r.x < HALL.wallX - 3 && Math.cos(r.h - Math.PI / 2) < -0.2) r.h += angle(Math.PI / 2 - r.h) * dt * 2;
  }
  finish(r) {
    this.finished.push(r); r.done = this.finished.length; r.at = this.clock; r.hook = null; r.mode = 'race'; r.shield = r.bread = r.boost = 0; r.items.length = 0; r.look.setSlots([]);
    r.slot = [128 + ((r.done - 1) % 3) * 4.5, laneZ(this.lane) + (r.done % 2 ? 3 : -3)];
    this.on('finish', r);
    this.fx.burst('circle', r.x, 2, r.z, 24, { life: 1.2, size: 0.5, g: 6, color: [0xff6f7d, 0xffd23f, 0x4f8df0, 0x7ccb52] }, 7);
  }
  park(r) {
    const [x, z] = r.slot, d = Math.hypot(x - r.x, z - r.z);
    if (d < 1.6 || r.parked) { r.parked = true; r.mode = 'win'; r.speed *= 0.8; r.vx *= 0.8; r.vz *= 0.8; r.h += angle(-Math.PI / 2 - r.h) * 0.06; return [0, 0]; }
    return [clamp(-angle(Math.atan2(x - r.x, z - r.z) - r.h) * 2, -1, 1), clamp(d / 8, 0.25, 1)];
  }

  // The lane light: one checkout opens, and just before the first granny gets there it moves.
  finale() {
    const lead = this.racers.reduce((a, b) => (a.total > b.total ? a : b));
    if (this.lane < 0 && lead.final && lead.x > -8) { this.lane = 1 + Math.floor(Math.random() * 5); this.moved = false; this.world.openLane(this.lane); this.on('lane', this.lane); }
    if (this.lane >= 0 && !this.moved && lead.x > 62) {
      this.moved = true; const step = any([-2, 2, -1, 1]); let n = this.lane + step; if (n < 0 || n > 6) n = this.lane - step;
      this.lane = n; this.world.openLane(n); this.on('lane2', n);
      for (const r of this.racers) r.laneWait = 0.25 + Math.random() * 0.8;
    }
    if (this.me.final !== this.world.final.visible) { this.world.final.visible = this.me.final; this.world.closed.visible = !this.me.final; }
  }

  // ------------------------------------------------------------ rivals
  aim(r, off) {
    let p; const look = 6 + r.speed * 0.42;
    if (r.final) {
      if (r.laneWait > 0) r.laneWait -= 1 / 60; else r.laneGoal = this.lane;
      const z = r.x > 30 && r.laneGoal >= 0 ? laneZ(r.laneGoal) : HALL.z + off;
      p = { x: r.x + (r.x > 84 ? 8 : look), z };
    } else {
      const c = r.route || (r.me && r.on !== MAIN ? r.on : null);
      if (c && fromTo(c.sIn - 8, r.lastS) && (r.on === c || r.lastS < c.sIn + 28)) {
        const n = nearest(c, r.x, r.z), i = n.i + Math.round(look * 0.8);
        if (i < c.pts.length) { const q = c.pts[i], o = clamp(off, -2, 2) * 0.6; p = { x: q.x - q.tz * o, z: q.z + q.tx * o }; } else p = place(c.sOut + (i - c.pts.length) + 3, off * 0.5);
      } else p = place(r.lastS + look, clamp(off, -5, 5));
    }
    return clamp(-angle(Math.atan2(p.x - r.x, p.z - r.z) - r.h) * 2.1, -1, 1);
  }
  rival(r, dt) {
    const clever = r.me ? 0.6 : this.level.clever;
    // choose a shortcut some of the time
    if (!r.final) for (const c of CUTS) {
      const d = wrap(c.sIn - r.lastS);
      if (d > 0 && d < 26 && r.asked !== c.id + r.lap) { r.asked = c.id + r.lap; r.route = Math.random() < 0.15 + clever * 0.5 ? c : null; }
      if (r.route === c && r.on === MAIN && wrap(r.lastS - c.sIn) > 28) r.route = null;
    }
    if ((r.think -= dt) < 0) {
      r.think = 0.25 + Math.random() * 0.2;
      let goal = r.offT;
      if (Math.random() < 0.12) goal = (Math.random() * 2 - 1) * 4;
      const see = (x, z) => { const n = nearest(MAIN, x, z), d = wrap(n.s - r.lastS); return { d, side: n.side }; };
      if (r.items.length < 2) for (const p of this.picks) { if (p.cool > 0 || Math.abs(p.x - r.x) + Math.abs(p.z - r.z) > 30) continue; const v = see(p.x, p.z); if (v.d > 4 && v.d < 24 && Math.abs(v.side - r.off) < 2.4) goal = v.side; }
      const dodge = (o, wide) => { if (Math.abs(o.x - r.x) + Math.abs(o.z - r.z) > 22) return; const v = see(o.x, o.z); if (v.d > 1 && v.d < 17 && Math.abs(v.side - goal) < wide && Math.random() < 0.35 + clever * 0.6) goal = v.side + (v.side > 0 ? -1 : 1) * (wide + 0.8); };
      for (const o of this.things) if (!(o.cool > 0)) dodge(o, 2.2);
      for (const o of this.peels) dodge(o, 1.8);
      r.offT = clamp(goal, -4.9, 4.9);
    }
    r.off += clamp(r.offT - r.off, -5 * dt, 5 * dt);
    if (this.clock > 2.5) this.shop(r, dt, clever);
    return this.aim(r, r.off);
  }
  shop(r, dt, clever) { // rivals using their groceries and trick
    if (r.spin > 0 || r.fly > 0) return;
    if (r.items.length && (r.hold -= dt) < 0) {
      const ahead = this.ahead(r), behind = this.behind(r), da = ahead ? ahead.total - r.total : 99, db = behind ? r.total - behind.total : 99;
      const beside = this.racers.some((o) => o !== r && Math.hypot(o.x - r.x, o.z - r.z) < 3.6);
      const ok = { soda: Math.abs(r.steer) < 0.35, banana: db < 12, baguette: beside, watermelon: da < 30, pie: da < 35, donut: true };
      const i = r.items.findIndex((k) => ok[k]); r.old = (r.old || 0) + dt;
      if (i >= 0 || r.old > 5) { this.use(r, Math.max(0, i)); r.old = 0; r.hold = 1.6 + Math.random() * (5 - clever * 3); }
    }
    if (r.meter >= 1 && (r.trickT -= dt) < 0 && !r.final) { r.trickT = 2 + Math.random() * (9 - clever * 6); this.trick(r); }
  }
  ahead(r) { return this.racers.filter((o) => o !== r && !o.done && o.total > r.total).sort((a, b) => a.total - b.total)[0]; }
  behind(r) { return this.racers.filter((o) => o !== r && !o.done && o.total <= r.total).sort((a, b) => b.total - a.total)[0]; }

  // ------------------------------------------------------------ groceries
  push(r, t, to) { if (r.boost < t) r.boost = t; r.boostTo = Math.max(to, r.boost > t ? r.boostTo : 0); }
  say(r, chance = 1, text) { if (Math.random() < chance) this.on('say', { r, text: text || any(r.who.lines) }); }
  take(r, kind) {
    r.items.push(kind); r.look.setSlots(r.items); this.fx.burst('star', r.x, 1.5, r.z, 6, { life: 0.5, size: 0.5, color: 0xffe27a }, 3);
    this.on('grab', r);
  }
  use(r, i = 0) {
    if (!this.go || r.done || r.spin > 0 || !r.items[i]) return;
    const kind = r.items.splice(i, 1)[0]; r.look.setSlots(r.items);
    const fx = Math.sin(r.h), fz = Math.cos(r.h);
    if (kind === 'soda') { this.push(r, 1.7, 1.6); this.fx.burst('circle', r.x - fx, 1, r.z - fz, 14, { life: 0.6, size: 0.5, color: [0xffffff, 0xffb27a], g: 5 }, 5); }
    if (kind === 'banana') { const m = model('food-banana', 1.1); const x = r.x - fx * 2.8, z = r.z - fz * 2.8; m.position.set(x, 0.05, z); m.rotation.y = Math.random() * 6; this.group.add(m); this.peels.push({ x, z, m, age: 0, by: r }); if (this.peels.length > 14) this.group.remove(this.peels.shift().m); }
    if (kind === 'baguette') r.bread = 5;
    if (kind === 'donut') r.shield = 9;
    if (kind === 'watermelon') this.shoot(r, 'melon', 0);
    if (kind === 'pie') this.shoot(r, 'pie', 0, this.ahead(r) || this.behind(r));
    this.on('use', { r, kind }); this.say(r, r.me ? 0.35 : 0.3);
  }
  shoot(r, type, turn, target) {
    const name = { melon: 'food-watermelon', cheese: 'food-cheese', pie: 'food-pie', yarn: 'yarn' }[type], m = new THREE.Group(), in1 = model(name, { melon: 1.7, cheese: 1.9, pie: 1.3, yarn: 1.1 }[type], type === 'melon' ? 'y' : 'x');
    if (type === 'melon') in1.position.y = -0.85;
    if (type === 'cheese') { in1.rotation.z = Math.PI / 2; }
    const roll = new THREE.Group(); roll.add(in1); m.add(roll); this.group.add(m);
    const h = r.h + turn, sp = type === 'melon' ? 33 : type === 'cheese' ? 31 : 40;
    this.shots.push({ type, x: r.x + Math.sin(h) * 2.4, z: r.z + Math.cos(h) * 2.4, y: type === 'melon' || type === 'cheese' ? 0.9 : 1.6, h, sp, m, roll, by: r, target, life: type === 'pie' || type === 'yarn' ? 3 : 4, side: turn * 9 });
  }
  hit(r, how, by) {
    if (r.done || r.safe > 0 || r.fly > 0 || r.spin > 0) return false;
    if (r.shield > 0) { r.shield = 0; r.safe = 1; this.fx.burst('puff', r.x, 1, r.z, 10, { life: 0.6, size: 1, color: 0xffc4dc }, 5); this.on('shielded', r); return false; }
    r.hook = null; r.boost = 0;
    if (how === 'pie') { r.pied = 1.5; r.safe = 2.6; } else if (how === 'yarn') { r.tangle = 1.9; r.safe = 3; } else { r.spin = 0.95; r.safe = 2.6; r.squeal = 0; }
    this.fx.burst(how === 'pie' ? 'puff' : 'star', r.x, 1.4, r.z, 9, { life: 0.7, size: 0.8, color: how === 'pie' ? 0xffffff : 0xffd84a, g: 5 }, 5);
    this.on('hit', { r, how, by }); return true;
  }
  goods(dt) {
    for (const p of this.picks) {
      if (p.cool > 0) { if ((p.cool -= dt) <= 0) this.stock(p); continue; }
      p.g.rotation.y = this.time * 2 + p.x; p.g.position.y = 0.45 + Math.sin(this.time * 3 + p.z) * 0.16;
      for (const r of this.racers) if (!r.done && r.items.length < 3 && r.y < 1.8 && (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < 2.9) { this.take(r, p.kind); p.g.visible = false; p.cool = 3.2; break; }
    }
    const d = this.dummy;
    this.coins.forEach((c, i) => {
      if (c.cool > 0) c.cool -= dt;
      else for (const r of this.racers) if (!r.done && r.y < 2 && (r.x - c.x) ** 2 + (r.z - c.z) ** 2 < (r.me ? 3.2 : 2)) { c.cool = 7; r.coins++; r.meter = Math.min(1, r.meter + 0.035); this.fx.add('star', c.x, 1.4, c.z, { vy: 3, size: 0.9, life: 0.4, color: 0xffe27a }); if (r.me) this.on('coin', r); break; }
      d.position.set(c.x, 1, c.z); d.rotation.set(0, this.time * 3 + i * 0.4, 0); d.scale.setScalar(c.cool > 0 ? 0 : 3.8); d.updateMatrix(); this.coinMeshes.forEach((m) => m.setMatrixAt(i, d.matrix));
    });
    this.coinMeshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    this.peels = this.peels.filter((b) => {
      b.age += dt; if (b.age > 45) { this.group.remove(b.m); return false; }
      for (const r of this.racers) if (r.y < 0.6 && (b.age > 0.8 || r !== b.by) && (r.x - b.x) ** 2 + (r.z - b.z) ** 2 < 1.9) { this.group.remove(b.m); this.hit(r, 'banana', b.by); this.bit('food-banana', 1, b.x, b.z, r); return false; }
      return true;
    });
    for (const r of this.racers) {
      if (r.bread > 0 || r.twirl > 0) for (const o of this.racers) {
        if (o === r || o.done || o.y > 1.5) continue;
        const dx = o.x - r.x, dz = o.z - r.z, d2 = Math.hypot(dx, dz);
        if (r.twirl > 0) { if (d2 < 5.5) this.hit(o, 'twirl', r); continue; }
        const f = dx * Math.sin(r.h) + dz * Math.cos(r.h), s = -dx * Math.cos(r.h) + dz * Math.sin(r.h);
        if (Math.abs(f) < 2 && Math.abs(s) < 3.8 && !(o.poked > this.time)) {
          o.poked = this.time + 0.9; const w = Math.sign(s) || 1, px = -Math.cos(r.h) * w, pz = Math.sin(r.h) * w;
          if (o.shield > 0) { o.shield = 0; this.on('shielded', o); continue; }
          o.vx += px * 15; o.vz += pz * 15; o.slow = 1; o.squeal = 0.9; o.look.squash = 0.8; this.on('poke', { r: o, by: r });
          this.fx.burst('star', o.x, 1.2, o.z, 6, { life: 0.4, size: 0.6, color: 0xffe27a }, 4);
        }
      }
    }
  }
  fly(dt) { // things rolling and flying up the aisle
    this.shots = this.shots.filter((b) => {
      b.life -= dt; let gone = b.life <= 0;
      if (b.type === 'melon' || b.type === 'cheese') {
        if (b.by.final) { b.h += clamp(angle(Math.PI / 2 - b.h), -3 * dt, 3 * dt); if (b.x > HALL.wallX) gone = true; } else {
          const l = locate(b.x, b.z), n = l.on === MAIN ? nearest(MAIN, b.x, b.z) : l.near, pts = l.on.pts, q = pts[l.on.closed ? (n.i + 7) % pts.length : Math.min(pts.length - 1, n.i + 7)];
          const o = clamp(n.side, -l.on.hw + 1.2, l.on.hw - 1.2), gx = q.x - q.tz * o, gz = q.z + q.tx * o;
          b.h += clamp(angle(Math.atan2(gx - b.x, gz - b.z) - b.h), -5 * dt, 5 * dt);
        }
        b.x += Math.sin(b.h) * b.sp * dt; b.z += Math.cos(b.h) * b.sp * dt; b.roll.rotation.x += dt * b.sp / 0.9; b.m.rotation.y = b.h;
        for (const o of this.things) if (o.type === 'cans' && !(o.cool > 0) && (o.x - b.x) ** 2 + (o.z - b.z) ** 2 < 4) this.topple(o, b);
      } else {
        const t = b.target;
        if (t && !t.done) { const d = Math.hypot(t.x - b.x, t.z - b.z), sp = Math.min(48, Math.max(b.sp, t.speed + 13)); b.h = Math.atan2(t.x - b.x, t.z - b.z); b.y = 1.5 + Math.min(2.2, d * 0.09); b.x += Math.sin(b.h) * sp * dt; b.z += Math.cos(b.h) * sp * dt; } else { b.x += Math.sin(b.h) * b.sp * dt; b.z += Math.cos(b.h) * b.sp * dt; b.y -= dt * 1.5; if (b.y < 0) gone = true; }
        b.roll.rotation.y += dt * 9; b.roll.rotation.x = 0.5;
      }
      b.m.position.set(b.x, b.y, b.z);
      if (!gone) for (const r of this.racers) {
        if (r === b.by || (b.target && r !== b.target) || r.y > 2 || (r.x - b.x) ** 2 + (r.z - b.z) ** 2 > 3) continue;
        this.hit(r, b.type, b.by); if (b.type !== 'cheese') gone = true;
      }
      if (gone) { this.group.remove(b.m); this.fx.burst('puff', b.x, b.y, b.z, 6, { life: 0.5, size: 0.8, color: { melon: 0xff8a8a, cheese: 0xffd76a, pie: 0xffffff, yarn: 0xcbb7ee }[b.type] }, 4); }
      return !gone;
    });
    this.bits = this.bits.filter((b) => { b.t += dt; b.vy -= 22 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.m.rotation.x += dt * 9; b.m.rotation.z += dt * 7; if (b.m.position.y < 0.2 && b.vy < 0) { b.vy *= -0.45; b.m.position.y = 0.2; } if (b.t > 1.7) { this.group.remove(b.m); return false; } return true; });
  }
  bit(name, n, x, z, r) { for (let i = 0; i < n; i++) { const m = model(name, 0.8); m.position.set(x, 0.6 + Math.random(), z); this.group.add(m); this.bits.push({ m, t: 0, vx: (r.vx || Math.sin(r.h) * 15) * 0.6 + (Math.random() - 0.5) * 9, vz: (r.vz || Math.cos(r.h) * 15) * 0.6 + (Math.random() - 0.5) * 9, vy: 6 + Math.random() * 6 }); } }
  topple(o, r) { o.cool = 9; o.g.visible = false; this.bit('food-soda', 9, o.x, o.z, r); this.on('topple', { o, r }); }

  // ------------------------------------------------------------ tricks
  trick(r) {
    if (!this.go || r.meter < 1 || r.done || r.spin > 0) return;
    r.meter = 0; const id = r.who.id;
    if (id === 'dot') { r.twirl = 1.5; this.push(r, 1.5, 1.35); r.safe = 1.6; }
    if (id === 'pep') { this.push(r, 3.6, 1.55); this.fx.burst('star', r.x, 1.5, r.z, 16, { life: 0.9, size: 0.8, color: [0xff6f7d, 0xffffff, 0xffc4dc] }, 6); }
    if (id === 'babs') { r.fly = 3.4; r.tangle = r.pied = 0; }
    if (id === 'edna') for (const a of [-0.3, -0.15, 0, 0.15, 0.3]) this.shoot(r, 'cheese', a);
    if (id === 'olga') { const list = this.racers.filter((o) => o !== r && !o.done && o.total > r.total).sort((a, b) => a.total - b.total).slice(0, 3); (list.length ? list : [this.behind(r)]).forEach((t) => t && this.shoot(r, 'yarn', 0, t)); }
    if (id === 'wilma') { const t = this.ahead(r); if (t && t.total - r.total < 55) { r.hook = t; r.hookT = 3.2; t.slow = 2.4; } else this.push(r, 2.4, 1.5); }
    this.on('trick', r); this.say(r, 1);
  }

  bump() { // carts pushing each other
    const a = this.racers;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const p = a[i], q = a[j]; if (Math.abs(p.y - q.y) > 1.3) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01; if (d > 1.9) continue;
      const nx = dx / d, nz = dz / d, over = (1.9 - d) / 2; p.x -= nx * over; p.z -= nz * over; q.x += nx * over; q.z += nz * over;
      const v = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz; if (v <= 0) continue;
      const k = v * 0.75 + 1; p.vx -= nx * k; p.vz -= nz * k; q.vx += nx * k; q.vz += nz * k;
      if (v > 2 && (p.me || q.me)) this.on('bump', p.me ? q : p);
    }
  }
  moveThings(dt) {
    for (const o of this.things) {
      if (o.cool > 0) { o.cool -= dt; if (o.cool <= 0) { o.g.visible = true; } }
      if (o.type === 'clerk') {
        o.t += dt * (o.dizzy > 0 ? 0 : 0.55); o.dizzy = Math.max(0, (o.dizzy || 0) - dt);
        const s = Math.sin(o.t) * 4.6, c = Math.cos(o.t); o.x = o.p.x - o.p.tz * s; o.z = o.p.z + o.p.tx * s;
        o.g.position.set(o.x, 0, o.z); o.g.rotation.y = o.dizzy > 0 ? o.g.rotation.y + dt * 14 : Math.atan2(-o.p.tz * c, o.p.tx * c);
        o.clerk.actions.Walk.play(); o.clerk.mixer.update(dt);
      }
      for (const r of this.racers) {
        if (r.done || r.y > 1.2 || r.fly > 0) continue;
        const dx = r.x - o.x, dz = r.z - o.z, d = Math.hypot(dx, dz); if (d > o.r + (o.type === 'wet' ? 0 : 0.8)) continue;
        if (o.type === 'cans' && !(o.cool > 0)) { this.topple(o, r); r.speed *= 0.8; }
        if (o.type === 'wet') { if (r.wet <= 0 && r.me) this.on('wet', r); r.wet = 0.7; }
        if (o.type === 'cone' && !(o.cool > 0)) { o.cool = 7; o.g.visible = false; this.bit('cone', 1, o.x, o.z, r); if (r.me) this.on('boink', r); }
        if (o.type === 'clerk') { r.x = o.x + dx / d * (o.r + 0.85); r.z = o.z + dz / d * (o.r + 0.85); if (!(o.dizzy > 0)) { o.dizzy = 1.2; r.speed *= 0.7; r.vx += dx / d * 5; r.vz += dz / d * 5; r.look.squash = 0.8; this.on('clerkbump', { r, o }); } }
      }
    }
  }
}
// true while the lap position is inside a shortcut's stretch of the lap
function fromTo(a, s) { const d = wrap(s - a); return d >= 0 && d < 190; }
