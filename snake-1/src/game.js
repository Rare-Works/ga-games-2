// The rules. Knows nothing about drawing or sound: it changes its own state and calls emit().
import { COLS, ROWS, LEVELS, ENDLESS } from './levels.js';

export const POWERS = {
  points: { label: 'Big points', text: '+50 points' },
  slow: { label: 'Slow down', text: 'Slower for 8 seconds', time: 8 },
  shrink: { label: 'Get shorter', text: '4 pieces shorter' },
  ghost: { label: 'Pass through yourself', text: 'For 8 seconds', time: 8 },
};
const SPECIALS = Object.keys(POWERS);
const FASTEST = 85;
const START_LENGTH = 5;
const SPECIAL_LIFE = 14;
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const key = (x, y) => y * COLS + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export class Game {
  constructor(emit = () => {}, random = Math.random) {
    this.emit = emit;
    this.random = random;
    this.state = 'idle'; // idle, ready, play, dying, dead, leaving, won
    this.score = 0;
  }

  start(mode, level = 0) {
    this.mode = mode;
    this.score = 0;
    this.load(mode === 'endless' ? -1 : level);
  }

  next() { this.load(this.level + 1); }

  get isLast() { return this.level === LEVELS.length - 1; }

  load(index) {
    const def = index < 0 ? ENDLESS : LEVELS[index];
    Object.assign(this, {
      level: index, def, need: def.need, eaten: 0, gateOpen: false, travelled: 0,
      rocks: new Set(), slide: new Set(), portals: new Map(), enemies: [], foods: [], bulges: [],
      power: { slow: 0, ghost: 0 }, turns: [], t: 0, stateTime: 0, grow: 0, sinceSpecial: 0, lastSpecial: '',
    });
    const open = {};
    def.map.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '#') this.rocks.add(key(x, y));
      else if (c === '~') this.slide.add(key(x, y));
      else if (c === '-') this.addEnemy(x, y, 1, 0);
      else if (c === '|') this.addEnemy(x, y, 0, 1);
      else if (c === 'H') this.addEnemy(x, y, 0, 1, true);
      else if (c === 'S') this.startCell = [x, y];
      else if (c !== '.') {
        if (open[c]) {
          const a = open[c];
          this.portals.set(key(a.x, a.y), { ...a, to: { x, y } });
          this.portals.set(key(x, y), { x, y, name: c, to: a });
        } else open[c] = { x, y, name: c };
      }
    }));
    const [sx, sy] = this.startCell;
    this.length = START_LENGTH;
    // The body starts outside the left wall and slides in.
    this.cells = Array.from({ length: START_LENGTH + 2 }, (_, i) => ({ x: sx - i, y: sy }));
    this.dir = DIRS.right;
    this.spawnFood('food');
    this.state = 'ready';
    this.emit('level', { def });
  }

  addEnemy(x, y, dx, dy, hunter = false) {
    this.enemies.push({ x, y, px: x, py: y, dx, dy, hunter, t: 1, wait: hunter ? 2.5 : 0, step: hunter ? 0.5 : 0.36 });
  }

  isRock(x, y) { return this.rocks.has(key(x, y)); }
  isSlide(x, y) { return this.slide.has(key(x, y)); }
  portalAt(x, y) { return this.portals.get(key(x, y)); }
  isGate(x, y) { return this.def.gate !== null && y === -1 && (x === this.def.gate || x === this.def.gate + 1); }
  onBody(x, y, from = 0) { return this.cells.some((c, i) => i >= from && c.x === x && c.y === y); }

  turn(name) {
    const d = DIRS[name];
    if (this.state === 'ready') { this.state = 'play'; this.emit('go'); }
    if (this.state !== 'play') return;
    const last = this.turns.length ? this.turns[this.turns.length - 1] : this.dir;
    // No turning back on itself, and no more than two turns waiting.
    if (d[0] === last[0] || d[1] === last[1] || this.turns.length > 1) return;
    this.turns.push(d);
  }

  get stepTime() {
    let ms = Math.max(FASTEST, this.def.step - this.eaten * 2.5);
    if (this.power.slow > 0) ms *= 1.6;
    const h = this.cells[0];
    if (this.isSlide(h.x, h.y)) ms *= 0.62;
    if (this.state === 'leaving') ms = Math.min(ms, 95);
    return ms / 1000;
  }

  update(dt) {
    this.stateTime += dt;
    if (this.state === 'dying' && this.stateTime > 1.5) { this.state = 'dead'; this.emit('dead'); }
    if (this.state !== 'play' && this.state !== 'leaving') return;
    if (this.state === 'play') {
      for (const p of ['slow', 'ghost']) {
        if (this.power[p] > 0 && (this.power[p] -= dt) <= 0) { this.power[p] = 0; this.emit('powerEnd', { type: p }); }
      }
      for (const f of this.foods) f.age += dt;
      this.foods = this.foods.filter((f) => f.type === 'food' || f.age < SPECIAL_LIFE);
      this.moveEnemies(dt);
    }
    for (const b of this.bulges) b.at += dt * 9;
    this.bulges = this.bulges.filter((b) => b.at < this.length);
    if (this.state !== 'play' && this.state !== 'leaving') return;
    const step = this.stepTime;
    this.t += dt / step;
    this.travelled += dt / step;
    while (this.t >= 1 && (this.state === 'play' || this.state === 'leaving')) { this.t -= 1; this.step(); }
  }

  // One cell further. First what is in the cell the head has just reached, then where it goes next.
  step() {
    const head = this.cells[0];
    if (this.state === 'leaving') {
      this.cells.unshift({ x: head.x, y: head.y - 1 });
      this.trim();
      if (this.cells[this.cells.length - 1].y < -2) { this.state = 'won'; this.emit('won'); }
      return;
    }
    const food = this.foods.find((f) => f.x === head.x && f.y === head.y);
    if (food) this.eat(food);
    let from = head;
    const portal = this.portalAt(head.x, head.y);
    if (portal && !head.warp) {
      from = { x: portal.to.x, y: portal.to.y, warp: true };
      this.cells.unshift(from);
      this.emit('portal', { from: head, to: from });
    }
    // On the sliding floor a turn waits until the head is off it.
    if (this.turns.length && !this.isSlide(from.x, from.y)) { this.dir = this.turns.shift(); this.emit('turn'); }
    const x = from.x + this.dir[0];
    const y = from.y + this.dir[1];
    if (this.isGate(x, y) && this.gateOpen) {
      this.state = 'leaving';
      this.stateTime = 0;
      this.power.slow = this.power.ghost = 0;
      this.score += 100 + 50 * this.level;
      this.emit('leaving');
    } else {
      const why = this.blockedBy(x, y);
      if (why) { this.t = 0.999; this.crash(why); return; }
    }
    this.cells.unshift({ x, y });
    this.trim();
  }

  blockedBy(x, y) {
    if (!inside(x, y)) return this.isGate(x, y) ? 'gate' : 'wall';
    if (this.isRock(x, y)) return 'rock';
    if (this.enemies.some((e) => e.x === x && e.y === y)) return 'enemy';
    // The last cell moves away in the same step, so it is free.
    if (this.power.ghost <= 0 && this.cells.slice(0, this.bodyEnd() - 1).some((c) => c.x === x && c.y === y)) return 'self';
    return '';
  }

  // How many entries of cells the body covers: a portal puts two cells in one place on the body.
  bodyEnd() {
    let count = 0;
    let i = 0;
    for (; i < this.cells.length && count < this.length; i++) if (!this.cells[i].warp) count++;
    return i;
  }

  trim() {
    if (this.grow > 0) { this.grow--; this.length++; }
    // Two more than the length: the picture runs a little behind the rules.
    let extra = 0;
    let end = this.bodyEnd();
    while (extra < 2 && end < this.cells.length) { if (!this.cells[end].warp) extra++; end++; }
    this.cells.length = end;
  }

  eat(food) {
    this.foods.splice(this.foods.indexOf(food), 1);
    this.eaten++;
    this.bulges.push({ at: 0 });
    const gain = food.type === 'points' ? 50 : 10;
    this.score += gain;
    if (food.type === 'shrink') this.length = Math.max(3, this.length - 4);
    else this.grow += food.type === 'food' ? 2 : 1;
    if (POWERS[food.type]?.time) this.power[food.type] = POWERS[food.type].time;
    this.emit('eat', { type: food.type, x: food.x, y: food.y, gain });
    if (!this.gateOpen && this.eaten >= this.need) { this.gateOpen = true; this.emit('gate'); }
    if (food.type === 'food') this.spawnFood('food');
    this.sinceSpecial++;
    if (this.sinceSpecial >= 2 && !this.foods.some((f) => f.type !== 'food')) {
      this.sinceSpecial = 0;
      const choice = SPECIALS.filter((s) => s !== this.lastSpecial && (s !== 'shrink' || this.length > 7));
      this.lastSpecial = choice[Math.floor(this.random() * choice.length)];
      this.spawnFood(this.lastSpecial);
    }
    if (this.mode === 'endless') this.fillUp();
  }

  // Endless: every few bites something is added, never close to the head.
  fillUp() {
    const n = this.eaten;
    if (n % 4 === 0 && this.rocks.size < 34) {
      const c = this.freeCell(6, true);
      if (c) { this.rocks.add(key(c.x, c.y)); this.emit('rock', c); }
    }
    if (n === 6 || n === 18) { const c = this.freeCell(8); if (c) { this.addEnemy(c.x, c.y, n === 6 ? 1 : 0, n === 6 ? 0 : 1); this.emit('enemy', c); } }
    if (n === 30) { const c = this.freeCell(9); if (c) { this.addEnemy(c.x, c.y, 0, 1, true); this.emit('enemy', c); } }
  }

  freeCell(away = 3, roomy = false) {
    const head = this.cells[0];
    const list = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (this.isRock(x, y) || this.isSlide(x, y) || this.portalAt(x, y) || this.onBody(x, y)) continue;
      if (Math.abs(x - head.x) + Math.abs(y - head.y) < away) continue;
      if (this.foods.some((f) => f.x === x && f.y === y) || this.enemies.some((e) => e.x === x && e.y === y)) continue;
      const near = Object.values(DIRS).filter(([dx, dy]) => inside(x + dx, y + dy) && !this.isRock(x + dx, y + dy)).length;
      if (near < 3) continue; // no food in a dead end
      if (roomy) {
        // A new rock never touches another one, a portal or the edge, so it can't close anything off.
        let clear = x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1;
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (this.isRock(x + i, y + j) || this.portalAt(x + i, y + j)) clear = false;
        if (!clear) continue;
      }
      list.push({ x, y });
    }
    return list[Math.floor(this.random() * list.length)];
  }

  spawnFood(type) {
    const c = this.freeCell() || this.freeCell(1);
    if (c) { this.foods.push({ ...c, type, age: 0 }); this.emit('spawn', { type, ...c }); }
  }

  canEnemyGo(e, x, y) {
    return inside(x, y) && !this.isRock(x, y) && !this.isSlide(x, y) && !this.portalAt(x, y) && !this.onBody(x, y, 1)
      && !this.enemies.some((o) => o !== e && o.x === x && o.y === y);
  }

  moveEnemies(dt) {
    for (const e of this.enemies) {
      if (e.wait > 0) { e.wait -= dt; continue; }
      e.t += dt / e.step;
      if (e.t < 1) continue;
      e.t = Math.min(e.t - 1, 1);
      e.px = e.x;
      e.py = e.y;
      if (e.hunter) this.aim(e);
      else if (!this.canEnemyGo(e, e.x + e.dx, e.y + e.dy)) { e.dx *= -1; e.dy *= -1; }
      if (this.canEnemyGo(e, e.x + e.dx, e.y + e.dy)) { e.x += e.dx; e.y += e.dy; }
      if (e.x === this.cells[0].x && e.y === this.cells[0].y) { this.crash('enemy'); return; }
    }
  }

  // The hunter takes the shortest way round everything in between.
  aim(e) {
    const goal = key(this.cells[0].x, this.cells[0].y);
    const came = new Map([[key(e.x, e.y), null]]);
    const queue = [[e.x, e.y]];
    while (queue.length) {
      const [x, y] = queue.shift();
      if (key(x, y) === goal) {
        let k = goal;
        while (came.get(k) !== null && came.get(k) !== key(e.x, e.y)) k = came.get(k);
        e.dx = (k % COLS) - e.x;
        e.dy = Math.floor(k / COLS) - e.y;
        return;
      }
      for (const [dx, dy] of Object.values(DIRS)) {
        const nx = x + dx;
        const ny = y + dy;
        if (came.has(key(nx, ny)) || !this.canEnemyGo(e, nx, ny)) continue;
        came.set(key(nx, ny), key(x, y));
        queue.push([nx, ny]);
      }
    }
  }

  crash(why) {
    this.state = 'dying';
    this.stateTime = 0;
    this.why = why;
    this.emit('crash', { why });
  }
}
