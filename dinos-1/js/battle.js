// One visit to an island: the dino, its babies, the robots, the eggs.
import * as THREE from 'three';
import { Actor, prop, texture } from './assets.js';
import { Island, RADIUS } from './world.js';
import { DINOS, KINDS, ROBOTS, ISLANDS } from './data.js';
import { sfx, music } from './audio.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnTo = (from, to, amount) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, amount);
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const ROAR_FULL = 9;
const ROAR_REACH = 9;

export class Battle {
  // ui gets told what happens: hearts, roar, egg, boss, nap, win, hatch
  constructor({ scene, camera, level, hero, babies, ui }) {
    this.scene = scene;
    this.camera = camera;
    this.level = level;
    this.info = ISLANDS[level];
    this.ui = ui;
    this.island = new Island(this.info, level);
    scene.add(this.island.group);
    this.time = 0;
    this.state = 'play'; // play, nap, win
    this.stateTime = 0;
    this.shake = 0;
    this.sprites = [];
    this.drops = [];
    this.shots = [];
    this.rings = [];
    this.robots = [];
    this.babies = [];
    this.naps = 0;
    this.caughtCat = false;
    this.boss = null;
    this.bossTime = 0;

    this.addHero(hero);
    babies.forEach((id) => this.addBaby(id, null));
    this.nests = this.info.eggs.map((e, i) => this.addNest(e, this.island.nests[i]));
    this.addCat();
    this.addFruit();

    // The arrow on the floor that shows where to go
    this.arrow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: texture('arrow'), color: '#ffe14d', transparent: true, depthWrite: false }),
    );
    this.arrow.renderOrder = 2;
    scene.add(this.arrow);

    this.cameraAt = this.hero.pos.clone();
    this.moveCamera(1);
    music('music-play');
  }

  // ---- making things ----

  addHero(id) {
    const actor = new Actor('dino-' + id);
    const kind = KINDS[DINOS[id].kind];
    actor.play('idle');
    actor.root.position.copy(this.island.start);
    this.scene.add(actor.root);
    this.hero = {
      id, actor, pos: actor.root.position, face: Math.PI, kind,
      hearts: kind.hearts, max: kind.hearts, speed: 0, safe: 1.5, sinceHurt: 99,
      bonkTime: 0, wait: 0, target: null, landed: false, lunge: 0, roar: 0, push: new THREE.Vector3(),
    };
    actor.root.rotation.y = Math.PI;
  }

  addBaby(id, at) {
    const actor = new Actor('dino-' + id);
    actor.root.scale.setScalar(0.42);
    const i = this.babies.length;
    const pos = actor.root.position;
    if (at) pos.copy(at); else pos.set(this.hero.pos.x + (i % 3 - 1) * 1.6, 0, this.hero.pos.z + 2 + Math.floor(i / 3) * 1.4);
    actor.play('idle');
    this.scene.add(actor.root);
    this.babies.push({ id, actor, pos, face: Math.PI, wait: 1 + Math.random() * 3, target: null, hop: Math.random() * 6 });
  }

  addNest({ dino, guards, more = [] }, pos) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const egg = prop('egg', 1.5);
    egg.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(DINOS[dino].egg); } });
    const cage = prop('cage', 2.9);
    group.add(egg, cage);
    this.scene.add(group);
    const nest = { dino, pos: group.position, group, egg, cage, open: false, done: false, time: 0, guards: [], more };
    guards.forEach((type, i) => {
      const a = (i / guards.length) * Math.PI * 2 + 0.6;
      nest.guards.push(this.addRobot(type, pos.x + Math.cos(a) * 3.4, pos.z + Math.sin(a) * 3.4));
    });
    return nest;
  }

  addRobot(type, x, z, { drop = false } = {}) {
    const info = ROBOTS[type];
    const actor = new Actor(info.slot, info.height);
    const pos = actor.root.position.set(x, drop ? 16 : 0, z);
    actor.play('idle');
    this.scene.add(actor.root);
    const robot = {
      type, info, actor, pos, home: new THREE.Vector3(x, 0, z), hp: info.hp, face: Math.random() * 6, state: drop ? 'fall' : 'idle',
      time: Math.random() * 2, wait: 0.5 + Math.random(), goal: null, push: new THREE.Vector3(), glow: 0, dizzy: null, hopping: false,
    };
    this.robots.push(robot);
    return robot;
  }

  addCat() {
    const a = Math.random() * Math.PI * 2;
    this.addRobot('cat', Math.cos(a) * 7, Math.sin(a) * 7 - 4);
  }

  addFruit() {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (0.25 + i * 0.5) + 0.2;
      const pos = new THREE.Vector3(Math.cos(a) * 12, 0, Math.sin(a) * 12);
      this.island.collide(pos, 0.6);
      this.addDrop(i % 2 ? 'watermelon' : 'apple', pos, { still: true });
    }
  }

  addDrop(kind, pos, { still = false } = {}) {
    const obj = prop(kind === 'gold' ? 'gear' : kind, { bolt: 0.75, gold: 0.8, apple: 1, watermelon: 1.1 }[kind]);
    obj.position.copy(pos);
    this.scene.add(obj);
    const a = Math.random() * Math.PI * 2;
    this.drops.push({
      kind, obj, pos: obj.position, still, away: 0, time: Math.random() * 6,
      speed: still ? new THREE.Vector3() : new THREE.Vector3(Math.cos(a) * 3.2, 7 + Math.random() * 2, Math.sin(a) * 3.2), age: 0,
    });
  }

  burst(name, pos, size, { y = 1.4, life = 0.4, rise = 0, spin = 0, delay = 0 } = {}) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(name), transparent: true, depthTest: false }));
    s.position.set(pos.x, pos.y + y, pos.z);
    s.renderOrder = 5;
    s.visible = false;
    this.scene.add(s);
    this.sprites.push({ s, size, life, rise, spin, time: -delay });
  }

  ring(pos, from, to, life, color) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
    );
    m.position.set(pos.x, 0.12, pos.z);
    m.renderOrder = 3;
    this.scene.add(m);
    this.rings.push({ m, from, to, life, time: 0 });
  }

  // ---- what the player does ----

  aliveRobots() { return this.robots.filter((r) => r.state !== 'off'); }

  nearest(pos, reach, list = this.aliveRobots()) {
    let best = null;
    let d = reach;
    for (const r of list) {
      const dist = flat(pos, r.pos) - r.info.radius;
      if (dist < d) { d = dist; best = r; }
    }
    return best;
  }

  bonk() {
    const h = this.hero;
    if (this.state !== 'play' || h.wait > 0) return;
    h.wait = 0.5;
    h.bonkTime = 0.42;
    h.landed = false;
    h.actor.play('attack', { once: true, seconds: 0.5, restart: true, fade: 0.05 });
    sfx('sfx-swing', { volume: 0.7 });
    // Turn to the closest robot by itself, so nobody has to aim
    const r = this.nearest(h.pos, 4.6);
    h.lunge = 5;
    if (r) {
      h.face = Math.atan2(r.pos.x - h.pos.x, r.pos.z - h.pos.z);
      const gap = flat(r.pos, h.pos) - r.info.radius - 1.1;
      h.lunge = THREE.MathUtils.clamp(gap / 0.2, 0, 17);
    }
  }

  landBonk() {
    const h = this.hero;
    const front = new THREE.Vector3(h.pos.x + Math.sin(h.face) * 1.5, 0, h.pos.z + Math.cos(h.face) * 1.5);
    let hits = 0;
    for (const r of this.aliveRobots()) {
      if (r.state !== 'fall' && flat(front, r.pos) < 1.6 + r.info.radius) { this.hitRobot(r, h.kind.power, h.pos); hits++; }
    }
    for (const s of this.shots) if (flat(front, s.pos) < 2) { s.gone = true; this.burst('fx-pow', s.pos, 1.6, { y: 0 }); hits++; }
    if (hits) this.shake = Math.max(this.shake, 0.14);
  }

  roar() {
    const h = this.hero;
    if (this.state !== 'play' || h.roar < ROAR_FULL) return;
    h.roar = 0;
    this.ui.roar(0);
    h.safe = Math.max(h.safe, 1.2);
    h.wait = 0.5;
    h.bonkTime = 0.5;
    h.landed = true;
    h.lunge = 0;
    h.actor.play('attack', { once: true, seconds: 0.8, restart: true });
    sfx(DINOS[h.id].roar, { volume: 1.3 });
    sfx('sfx-stomp', { volume: 0.8 });
    this.shake = 0.5;
    this.ring(h.pos, 1, ROAR_REACH, 0.55, '#ffe14d');
    this.ring(h.pos, 0.5, ROAR_REACH * 0.75, 0.7, '#ffffff');
    this.burst('fx-bam', h.pos, 7, { life: 0.35 });
    for (const r of this.aliveRobots()) {
      if (r.state !== 'fall' && flat(h.pos, r.pos) < ROAR_REACH + r.info.radius) this.hitRobot(r, 4, h.pos, 2.6);
    }
    for (const s of this.shots) if (flat(h.pos, s.pos) < ROAR_REACH) s.gone = true;
  }

  hitRobot(r, damage, from, dizzy = 0) {
    if (r.state === 'off') return;
    r.hp -= damage;
    r.glow = 1;
    const dir = new THREE.Vector3().subVectors(r.pos, from).setY(0).normalize();
    r.push.copy(dir).multiplyScalar(r.type === 'boss' ? 1.5 : r.type === 'big' ? 4 : 9);
    this.burst(pick(['fx-bonk', 'fx-pow', 'fx-bam']), r.pos, Math.min(3.4, r.info.height * 1.25), { y: r.info.height * 0.65 });
    sfx(pick(['sfx-bonk-1', 'sfx-bonk-2']), { rate: r.type === 'boss' ? 0.75 : 1 });
    this.wakeFriends(r);
    if (r.type === 'boss') this.ui.boss(Math.max(0, r.hp / r.info.hp));
    if (r.hp <= 0) { this.switchOff(r); return; }
    if (r.type === 'boss') {
      // A boss keeps going, but a third gone calls little helpers
      const stage = Math.ceil((r.hp / r.info.hp) * 3);
      if (stage < r.stage) { r.stage = stage; this.callHelpers(r); }
      return;
    }
    if (r.type === 'big' && !dizzy) return;
    r.state = 'stunned';
    r.time = dizzy || 0.55;
    r.actor.play('hit', { once: true, seconds: 0.45, restart: true });
    if (dizzy) this.burst('fx-dizzy', r.pos, 1.7, { y: r.info.height + 0.3, life: dizzy });
  }

  wakeFriends(robot) {
    const nest = this.nests.find((n) => n.guards.includes(robot));
    if (!nest) return;
    for (const g of nest.guards) if (g.state === 'idle') this.wake(g);
  }

  wake(r) {
    r.state = 'chase';
    r.wait = 0.5 + Math.random() * 0.8;
    sfx('sfx-robot-see', { volume: 0.5, rate: r.type === 'big' ? 0.7 : 1 });
  }

  switchOff(r) {
    r.state = 'off';
    r.time = 0;
    r.actor.play('death', { once: true, seconds: 0.8, restart: true });
    sfx('sfx-robot-off', { volume: 0.8 });
    if (r.type === 'cat') {
      this.caughtCat = true;
      sfx('sfx-yay');
      this.burst('fx-hearts', r.pos, 2.4, { y: 2, life: 1.2, rise: 1 });
    }
    if (r.type === 'boss') this.beatBoss(r);
  }

  hurtHero(from) {
    const h = this.hero;
    if (this.state !== 'play' || h.safe > 0) return;
    h.hearts--;
    h.safe = 1.7;
    h.sinceHurt = 0;
    h.push.subVectors(h.pos, from).setY(0).normalize().multiplyScalar(8);
    this.shake = 0.25;
    this.burst('fx-dizzy', h.pos, 2, { y: h.actor.height + 0.2, life: 0.8 });
    sfx('sfx-ouch');
    this.ui.hearts(h.hearts, h.max);
    if (h.hearts <= 0) this.nap();
  }

  nap() {
    this.state = 'nap';
    this.stateTime = 0;
    this.napZ = 0;
    this.naps++;
    this.hero.actor.body.visible = true;
    this.hero.actor.play('dead', { once: true, seconds: 1.1 });
    this.arrow.visible = false;
    music('jingle-nap');
    this.ui.nap();
  }

  // Wake up right here, with all hearts. Everything already done stays done.
  wakeUp() {
    const h = this.hero;
    this.state = 'play';
    h.hearts = h.max;
    h.safe = 3;
    h.roar = ROAR_FULL;
    h.bonkTime = h.wait = 0;
    h.push.set(0, 0, 0);
    h.actor.play('idle');
    this.ui.hearts(h.hearts, h.max);
    this.ui.roar(1);
    this.shots.forEach((s) => { s.gone = true; });
    for (const r of this.aliveRobots()) {
      if (r.type === 'boss' || r.type === 'cat' || r.state === 'fall') continue;
      r.state = 'back';
      r.time = 0;
    }
    music(this.boss ? 'music-boss' : 'music-play');
  }

  // ---- every frame ----

  // input: { x, z } for where to walk, bonk and roar buttons
  update(dt, input) {
    this.time += dt;
    this.stateTime += dt;
    this.island.update(this.time);
    if (this.state === 'play') this.updateHero(dt, input);
    this.hero.actor.update(dt);
    this.updateBabies(dt);
    this.updateRobots(dt);
    this.updateNests(dt);
    this.updateDrops(dt);
    this.updateShots(dt);
    this.updateEffects(dt);
    this.updateArrow();
    if (this.state === 'nap') this.updateNap();
    if (this.state === 'win') this.updateParty(dt);
    if (this.bossTime > 0 && (this.bossTime -= dt) <= 0) this.bringBoss();
    this.moveCamera(dt);
  }

  updateHero(dt, input) {
    const h = this.hero;
    h.wait -= dt;
    h.safe -= dt;
    h.bonkTime -= dt;
    h.sinceHurt += dt;
    if (input.roar) this.roar();
    if (input.bonk) this.bonk();

    // Hearts come back slowly when nobody bumps you
    if (h.hearts < h.max && h.sinceHurt > 9) { h.sinceHurt = 4; this.heal(1); }

    const busy = h.bonkTime > 0;
    const want = Math.min(1, Math.hypot(input.x, input.z));
    h.speed = THREE.MathUtils.damp(h.speed, busy ? 0 : want * h.kind.speed, 12, dt);
    if (busy) {
      if (!h.landed) {
        h.pos.x += Math.sin(h.face) * h.lunge * dt;
        h.pos.z += Math.cos(h.face) * h.lunge * dt;
        if (h.bonkTime < 0.22) { h.landed = true; this.landBonk(); }
      }
    } else if (want > 0.05) {
      h.face = turnTo(h.face, Math.atan2(input.x, input.z), dt * 14);
      h.pos.x += (input.x / want) * h.speed * dt;
      h.pos.z += (input.z / want) * h.speed * dt;
      h.actor.play('walk', { speed: 1.9 });
    } else h.actor.play('idle');

    h.pos.addScaledVector(h.push, dt);
    h.push.multiplyScalar(Math.exp(-7 * dt));
    for (const n of this.nests) if (!n.open) this.keepOff(h.pos, n.pos, 1.5);
    this.island.collide(h.pos, 0.8);
    h.actor.root.rotation.y = turnTo(h.actor.root.rotation.y, h.face, dt * 20);
    h.actor.body.visible = h.sinceHurt > 1.6 || Math.floor(this.time * 12) % 2 === 0;
  }

  keepOff(pos, center, r) {
    const d = flat(pos, center);
    if (d >= r || d < 0.001) return;
    pos.x = center.x + ((pos.x - center.x) / d) * r;
    pos.z = center.z + ((pos.z - center.z) / d) * r;
  }

  heal(n) {
    const h = this.hero;
    h.hearts = Math.min(h.max, h.hearts + n);
    this.ui.hearts(h.hearts, h.max);
    this.burst('fx-hearts', h.pos, 2, { y: h.actor.height, life: 0.9, rise: 1.2 });
  }

  updateBabies(dt) {
    const h = this.hero;
    this.babies.forEach((b, i) => {
      b.wait -= dt;
      const party = this.state === 'win';
      if (!party && !b.target && b.wait <= 0 && this.state === 'play') {
        const foes = this.robots.filter((r) => ['chase', 'windup', 'dash', 'rest', 'stunned', 'boss'].includes(r.state));
        b.target = this.nearest(h.pos, 7, foes);
        b.wait = b.target ? 3 : 0.4;
      }
      if (b.target && (b.target.state === 'off' || b.wait <= 0.2)) { b.target = null; b.wait = 3 + Math.random() * 2; }
      let gx;
      let gz;
      let stop = 0.5;
      if (b.target) { gx = b.target.pos.x; gz = b.target.pos.z; stop = b.target.info.radius + 0.6; }
      else if (party) {
        const a = (i / this.babies.length) * Math.PI * 2 + this.stateTime * 0.5;
        const r = 2.9 + this.babies.length * 0.12;
        gx = h.pos.x + Math.cos(a) * r;
        gz = h.pos.z + Math.sin(a) * r;
      } else {
        // A little parade behind the big one
        const row = Math.floor(i / 2) + 1;
        const side = (i % 2 ? 1 : -1) * 0.95;
        gx = h.pos.x - Math.sin(h.face) * (1.1 + row * 1.25) + Math.cos(h.face) * side;
        gz = h.pos.z - Math.cos(h.face) * (1.1 + row * 1.25) - Math.sin(h.face) * side;
      }
      const dx = gx - b.pos.x;
      const dz = gz - b.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > stop) {
        const v = Math.min(d * 3.2, b.target ? 10 : 11) * dt;
        b.pos.x += (dx / d) * v;
        b.pos.z += (dz / d) * v;
        b.face = Math.atan2(dx, dz);
        b.actor.play('walk', { speed: 2.4 });
      } else if (b.target) {
        b.actor.play('attack', { once: true, seconds: 0.4, restart: true });
        this.hitRobot(b.target, 0.5, b.pos);
        b.target = null;
        b.wait = 3.5 + Math.random() * 2.5;
      } else if (!b.actor.playing.isRunning() || b.actor.playing === b.actor.clips.walk) b.actor.play('idle');
      b.pos.y = party || b.target ? Math.abs(Math.sin(this.time * 7 + b.hop)) * (party ? 0.6 : 0.35) : 0;
      this.island.collide(b.pos, 0.3);
      b.actor.root.rotation.y = turnTo(b.actor.root.rotation.y, b.face, dt * 12);
      b.actor.update(dt);
    });
  }

  updateRobots(dt) {
    const h = this.hero;
    let busy = this.robots.filter((r) => r.state === 'windup' || r.state === 'dash').length;
    for (const r of this.robots) {
      r.time -= dt;
      r.wait -= dt;
      r.glow = Math.max(0, r.glow - dt * 5);
      const far = flat(r.pos, h.pos);
      const toHero = Math.atan2(h.pos.x - r.pos.x, h.pos.z - r.pos.z);
      let walk = null; // {x, z, speed}

      if (r.state === 'off') {
        if (r.time < -1 && !r.gone) this.takeAway(r);
        r.actor.update(dt);
        continue;
      }
      if (r.state === 'fall') {
        r.fallSpeed = (r.fallSpeed || 0) + 32 * dt;
        r.pos.y -= r.fallSpeed * dt;
        if (r.pos.y <= 0) {
          r.pos.y = 0;
          this.shake = Math.max(this.shake, r.type === 'boss' ? 0.8 : 0.2);
          sfx('sfx-stomp', { volume: r.type === 'boss' ? 1 : 0.4 });
          this.ring(r.pos, 0.5, r.info.radius * 4, 0.5, '#ffffff');
          r.state = r.type === 'boss' ? 'boss' : 'chase';
          r.wait = 1.4;
        }
      } else if (r.type === 'cat') walk = this.runCat(r, dt, far, toHero);
      else if (r.type === 'boss') walk = this.runBoss(r, dt, far);
      else if (r.state === 'idle') {
        if (far < 9.5 && this.state === 'play') { this.wake(r); this.wakeFriends(r); }
        else if (r.wait <= 0) {
          if (!r.goal) {
            const a = Math.random() * Math.PI * 2;
            r.goal = { x: r.home.x + Math.cos(a) * 1.6, z: r.home.z + Math.sin(a) * 1.6 };
          }
          walk = { x: r.goal.x, z: r.goal.z, speed: 1 };
          if (flat(r.pos, r.goal) < 0.4) { r.goal = null; r.wait = 1 + Math.random() * 3; walk = null; }
        }
      } else if (r.state === 'back') {
        walk = { x: r.home.x, z: r.home.z, speed: r.info.speed * 1.4 };
        if (flat(r.pos, r.home) < 0.8) r.state = 'idle';
      } else if (r.state === 'chase') {
        if (this.state !== 'play' || flat(h.pos, r.home) > 21) { r.state = 'back'; r.goal = null; }
        else if (far - 0.8 < r.info.reach && r.wait <= 0 && busy < 2) {
          r.state = 'windup';
          r.time = r.type === 'tintoy' ? 0.75 : 0.95;
          busy++;
        } else if (r.type === 'tread' && far < 5) walk = { x: r.pos.x * 2 - h.pos.x, z: r.pos.z * 2 - h.pos.z, speed: r.info.speed * 0.7 };
        else if (far - 0.8 > r.info.reach * 0.75) walk = { x: h.pos.x, z: h.pos.z, speed: r.info.speed };
        r.face = turnTo(r.face, toHero, dt * 6);
      } else if (r.state === 'windup') {
        // Glowing and wobbling: time to step away
        r.face = turnTo(r.face, toHero, dt * 5);
        r.glow = 0.35 + 0.35 * Math.sin(this.time * 26);
        if (r.time <= 0) this.strike(r);
      } else if (r.state === 'dash') {
        r.pos.x += Math.sin(r.face) * 11 * dt;
        r.pos.z += Math.cos(r.face) * 11 * dt;
        if (far < 1.5) this.hurtHero(r.pos);
        if (r.time <= 0) {
          r.state = 'stunned';
          r.time = 1.7;
          this.burst('fx-dizzy', r.pos, 1.5, { y: r.info.height + 0.3, life: 1.6 });
        }
      } else if (r.state === 'strike') {
        if (r.time <= 0) {
          r.state = 'chase';
          r.wait = 1.3 + Math.random() * 1.2;
          if (far - 0.8 < r.info.reach + 0.35) this.hurtHero(r.pos);
        }
      } else if (r.state === 'stunned' && r.time <= 0) { r.state = 'chase'; r.wait = Math.max(r.wait, 0.7); }

      if (walk) {
        const dx = walk.x - r.pos.x;
        const dz = walk.z - r.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        r.pos.x += (dx / d) * walk.speed * dt;
        r.pos.z += (dz / d) * walk.speed * dt;
        r.face = turnTo(r.face, Math.atan2(dx, dz), dt * 8);
        r.actor.play(walk.speed > 3 ? 'run' : 'walk', { speed: Math.max(0.7, walk.speed / (walk.speed > 3 ? 4.5 : 2.2)) });
      } else if (['idle', 'chase', 'windup', 'boss'].includes(r.state) && !r.hopping) r.actor.play('idle');

      // Robots keep apart, off the eggs and on the island
      for (const o of this.robots) {
        if (o === r || o.state === 'off' || o.state === 'fall') continue;
        const min = o.info.radius + r.info.radius;
        const d = flat(r.pos, o.pos);
        if (d < min && d > 0.01) {
          const f = ((min - d) / d) * 0.5;
          r.pos.x += (r.pos.x - o.pos.x) * f;
          r.pos.z += (r.pos.z - o.pos.z) * f;
        }
      }
      if (this.state === 'play' && r.state !== 'dash' && !r.hopping) this.keepOff(r.pos, h.pos, r.info.radius + 0.75);
      for (const n of this.nests) if (!n.done) this.keepOff(r.pos, n.pos, 1.2 + r.info.radius);
      if (r.type !== 'boss') this.island.collide(r.pos, r.info.radius); else this.keepIn(r.pos, 24);
      r.pos.addScaledVector(r.push, dt);
      r.push.multiplyScalar(Math.exp(-8 * dt));
      r.actor.root.rotation.y = r.face;
      const wobble = r.state === 'windup' ? 1 + Math.sin(this.time * 32) * 0.06 : 1;
      r.actor.root.scale.set(wobble, 2 - wobble, wobble);
      r.actor.setGlow('#ff7a3c', r.glow);
      r.actor.update(dt);
    }
    this.robots = this.robots.filter((r) => !r.gone);
  }

  keepIn(pos, edge) {
    const d = Math.hypot(pos.x, pos.z);
    if (d > edge) { pos.x *= edge / d; pos.z *= edge / d; }
  }

  strike(r) {
    if (r.type === 'weld') {
      r.state = 'dash';
      r.time = 0.6;
      r.actor.play('run', { speed: 2 });
      sfx('sfx-swing', { rate: 0.8 });
      return;
    }
    r.actor.play('attack', { once: true, seconds: 0.6, restart: true });
    if (r.type === 'tread') {
      const obj = prop('bolt', 0.9);
      obj.position.set(r.pos.x + Math.sin(r.face) * 0.9, 1.1, r.pos.z + Math.cos(r.face) * 0.9);
      this.scene.add(obj);
      this.shots.push({ obj, pos: obj.position, dir: new THREE.Vector3(Math.sin(r.face), 0, Math.cos(r.face)), age: 0, gone: false });
      sfx('sfx-robot-throw');
      r.state = 'stunned';
      r.time = 0.6;
      r.wait = 2.4 + Math.random();
      return;
    }
    r.state = 'strike';
    r.time = 0.25;
  }

  takeAway(r) {
    r.gone = true;
    this.burst('fx-poof', r.pos, r.info.height * 1.7, { y: r.info.height * 0.4, life: 0.6 });
    sfx('sfx-poof', { volume: 0.7 });
    const n = { big: 6, cat: 5, boss: 0 }[r.type] ?? 2;
    for (let i = 0; i < n; i++) this.addDrop('bolt', r.pos);
    if (r.type !== 'boss') this.addDrop('gold', r.pos);
    r.actor.dispose();
  }

  runCat(r, dt, far, toHero) {
    if (r.state === 'stunned') { if (r.time <= 0) r.state = 'idle'; return null; }
    if (this.state !== 'play') return null;
    if (far < 6.5) r.scared = 1.6;
    r.scared = (r.scared || 0) - dt;
    if (r.scared <= 0) { r.goal = null; r.face = turnTo(r.face, toHero, dt * 3); return null; }
    if (!r.goal || flat(r.pos, r.goal) < 1.5) {
      // Runs to the spot that is best away from the dino
      let best = null;
      let score = -Infinity;
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 4 + Math.random() * (RADIUS - 9);
        const g = { x: Math.cos(a) * d, z: Math.sin(a) * d };
        const away = Math.cos(Math.atan2(g.x - r.pos.x, g.z - r.pos.z) - toHero);
        const s = flat(g, this.hero.pos) - away * 14 - (this.nests.some((n) => !n.open && flat(n.pos, g) < 9) ? 30 : 0);
        if (s > score) { score = s; best = g; }
      }
      r.goal = best;
    }
    return { x: r.goal.x, z: r.goal.z, speed: r.info.speed };
  }

  // ---- boss ----

  bringBoss() {
    this.boss = this.addRobot('boss', 0, 0, { drop: true });
    this.boss.stage = 3;
    this.boss.wait = 2;
    this.ui.boss(1);
    music('music-boss');
    sfx('sfx-robot-see', { rate: 0.5 });
  }

  runBoss(r, dt, far) {
    if (this.state !== 'play') { r.hopping = false; r.pos.y = 0; return null; }
    if (r.hopping) {
      // Big jump onto the ring on the floor
      r.hop += dt / 1.25;
      const t = Math.min(1, r.hop);
      r.pos.lerpVectors(r.hopFrom, r.hopTo, THREE.MathUtils.smoothstep(t, 0.25, 1));
      r.pos.y = Math.sin(Math.PI * Math.max(0, (t - 0.25) / 0.75)) * 6;
      if (t >= 1) {
        r.hopping = false;
        r.pos.y = 0;
        r.wait = 3.2;
        this.shake = 0.6;
        sfx('sfx-stomp');
        this.ring(r.pos, 1, 5, 0.5, '#ffffff');
        this.burst('fx-poof', r.pos, 5, { y: 0.5 });
        if (flat(r.pos, this.hero.pos) < 3.9) this.hurtHero(r.pos);
        this.burst('fx-dizzy', r.pos, 3, { y: 5.4, life: 2.4 });
      }
      return null;
    }
    if (r.wait > 1.1) return null; // dizzy after a jump: time to bonk
    if (r.wait <= 0) {
      r.hopping = true;
      r.hop = 0;
      r.hopFrom = r.pos.clone();
      r.hopTo = this.hero.pos.clone().setY(0);
      this.keepIn(r.hopTo, 23);
      this.ring(r.hopTo, 3.9, 3.9, 1.25, '#ff5a36');
      r.actor.play('special', { once: true, seconds: 1.2, restart: true });
      sfx('sfx-boing', { rate: 0.7 });
      return null;
    }
    return far > 4 ? { x: this.hero.pos.x, z: this.hero.pos.z, speed: r.info.speed } : null;
  }

  callHelpers(boss) {
    sfx('sfx-robot-see', { rate: 0.6 });
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      const helper = this.addRobot('tintoy', boss.pos.x + Math.cos(a) * 6, boss.pos.z + Math.sin(a) * 6, { drop: true });
      this.keepIn(helper.pos, 24);
      helper.home.set(0, 0, 0);
    }
  }

  beatBoss(boss) {
    boss.hopping = false;
    boss.pos.y = 0;
    this.shake = 0.8;
    this.ui.boss(-1);
    sfx('sfx-confetti');
    for (const r of this.robots) if (r !== boss && r.state !== 'off') this.switchOff(r);
    this.winIn = 1.9;
  }

  // ---- eggs ----

  updateNests(dt) {
    const h = this.hero;
    for (const n of this.nests) {
      if (n.done) continue;
      n.time += dt;
      if (!n.open) {
        if (n.guards.some((g) => g.state !== 'off')) continue;
        if (n.more.length) { this.dropMore(n); continue; }
        n.open = true;
        n.time = 0;
        sfx('sfx-pop');
        sfx('sfx-star');
        this.burst('fx-poof', n.pos, 4, { y: 1.5, life: 0.5 });
        continue;
      }
      if (n.cage) {
        n.cage.position.y += dt * 16;
        n.cage.rotation.z += dt * 4;
        if (n.time > 0.9) { n.cage.removeFromParent(); n.cage = null; }
      }
      // The egg hops and waits for its hero
      n.egg.rotation.z = Math.sin(n.time * 9) * 0.16;
      n.egg.position.y = Math.abs(Math.sin(n.time * 4.5)) * 0.35;
      if (this.state === 'play' && n.time > 0.5 && flat(h.pos, n.pos) < 2.3) this.hatch(n);
    }
    if (this.winIn > 0 && (this.winIn -= dt) <= 0) this.win();
  }

  dropMore(n) {
    const types = n.more;
    n.more = [];
    sfx('sfx-robot-see', { rate: 0.8 });
    types.forEach((type, i) => {
      const a = (i / types.length) * Math.PI * 2 + Math.random();
      const robot = this.addRobot(type, n.pos.x + Math.cos(a) * 4.2, n.pos.z + Math.sin(a) * 4.2, { drop: true });
      robot.pos.y += i * 7;
      this.ring(robot.pos, 1.4, 1.4, 1 + i * 0.2, '#ff5a36');
      n.guards.push(robot);
    });
  }

  hatch(n) {
    n.done = true;
    n.egg.removeFromParent();
    sfx('sfx-egg');
    sfx('sfx-yay');
    sfx(DINOS[n.dino].roar, { rate: 1.9, volume: 0.55 });
    this.burst('fx-confetti', n.pos, 5, { y: 1.5, life: 0.9 });
    this.burst('fx-hearts', n.pos, 2.4, { y: 2, life: 1.5, rise: 1.2, delay: 0.3 });
    if (this.babies.length >= 9) this.babies.shift().actor.dispose();
    this.addBaby(n.dino, n.pos);
    this.hero.hearts = this.hero.max;
    this.ui.hearts(this.hero.hearts, this.hero.max);
    this.ui.hatch(this.nests.indexOf(n), n.dino);
    if (this.nests.every((o) => o.done)) {
      if (this.info.boss) this.bossTime = 2.5;
      else this.winIn = 2;
    }
  }

  win() {
    if (this.state !== 'play') { this.winIn = 0.5; return; }
    this.state = 'win';
    this.stateTime = 0;
    this.arrow.visible = false;
    this.hero.actor.body.visible = true;
    this.hero.actor.play('idle');
    this.shots.forEach((s) => { s.gone = true; });
    // The robots come back as friends and dance along
    for (const r of this.robots) { r.actor.dispose(); r.gone = true; }
    this.robots = [];
    const guests = this.info.boss ? ['tintoy', 'cat', 'weld', 'tread', 'boss'] : ['tintoy', 'cat'];
    this.guests = guests.map((type, i) => {
      const info = ROBOTS[type];
      const actor = new Actor(info.slot, info.height);
      const a = Math.PI * (guests.length === 2 ? 1.22 + i * 0.56 : [1.1, 1.9, 1.02, 1.98, 1.5][i]);
      const d = type === 'boss' ? 7.5 : guests.length === 2 ? 4.8 : 5.4 + (i > 1 ? 1.6 : 0);
      actor.root.position.set(this.hero.pos.x + Math.cos(a) * d, 0, this.hero.pos.z + Math.sin(a) * d);
      actor.play(i % 2 ? 'special' : 'run', { speed: 0.9 });
      this.scene.add(actor.root);
      this.burst('fx-poof', actor.root.position, info.height * 1.6, { delay: 0.05 });
      return { actor, a: i, y: 0 };
    });
    sfx('sfx-confetti');
    music(this.info.boss ? 'jingle-final' : 'jingle-win');
    this.ui.win({ stars: [true, this.caughtCat, this.naps === 0], last: !!this.info.boss });
  }

  updateParty(dt) {
    const h = this.hero;
    h.actor.root.rotation.y = turnTo(h.actor.root.rotation.y, Math.sin(this.stateTime * 2) * 0.5, dt * 5);
    h.pos.y = Math.abs(Math.sin(this.stateTime * 5)) * 0.7;
    for (const g of this.guests) {
      const p = g.actor.root.position;
      p.y = Math.abs(Math.sin(this.stateTime * 5 + g.a)) * 0.4;
      g.actor.root.rotation.y = Math.sin(this.stateTime * 3 + g.a) * 0.6;
      g.actor.update(dt);
    }
    this.partyWait = (this.partyWait || 0) - dt;
    if (this.partyWait <= 0) {
      this.partyWait = 0.35;
      const at = new THREE.Vector3(h.pos.x + (Math.random() - 0.5) * 14, 2 + Math.random() * 3, h.pos.z - 1 - Math.random() * 5);
      this.burst(pick(['fx-confetti', 'fx-confetti', 'fx-music', 'fx-hearts']), at, 2 + Math.random() * 2, { life: 1, rise: 0.8 });
    }
  }

  updateNap() {
    if (this.stateTime > this.napZ + 1.2) {
      this.napZ = this.stateTime;
      this.burst('fx-sleep', this.hero.pos, 1.7, { y: 2.2, life: 1.2, rise: 1 });
    }
  }

  // ---- small things ----

  updateDrops(dt) {
    const h = this.hero;
    for (const d of this.drops) {
      d.time += dt;
      d.age += dt;
      if (d.away > 0) {
        // Fruit grows back after a while
        d.away -= dt;
        d.obj.visible = d.away <= 0;
        continue;
      }
      d.obj.rotation.y += dt * 2.2;
      if (d.still) {
        d.pos.y = 0.25 + Math.sin(d.time * 3) * 0.15;
        if (this.state === 'play' && flat(d.pos, h.pos) < 1.7 && h.hearts < h.max) {
          d.away = 22;
          d.obj.visible = false;
          sfx('sfx-munch');
          this.heal(d.kind === 'watermelon' ? 3 : 2);
        }
        continue;
      }
      if (d.age < 0.55) {
        d.speed.y -= 22 * dt;
        d.pos.addScaledVector(d.speed, dt);
        d.pos.y = Math.max(0.3, d.pos.y);
        continue;
      }
      // Bolts fly to the dino by themselves
      const far = d.pos.distanceTo(h.pos);
      if (far < 1.2) {
        d.gone = true;
        sfx('sfx-bolt', { volume: 0.6, rate: 1 + h.roar * 0.05 });
        if (h.roar < ROAR_FULL) {
          h.roar++;
          this.ui.roar(h.roar / ROAR_FULL);
          if (h.roar === ROAR_FULL) sfx('sfx-ready');
        }
      } else d.pos.lerp(h.pos, 1 - Math.exp(-(2 + d.age * 4) * dt));
    }
    this.drops = this.drops.filter((d) => { if (d.gone) d.obj.removeFromParent(); return !d.gone; });
  }

  updateShots(dt) {
    for (const s of this.shots) {
      s.age += dt;
      s.pos.addScaledVector(s.dir, 7 * dt);
      s.obj.rotation.x += dt * 9;
      s.obj.rotation.y += dt * 5;
      if (flat(s.pos, this.hero.pos) < 1.1) { this.hurtHero(s.pos); s.gone = true; }
      if (s.age > 2.2) s.gone = true;
      if (s.gone) s.obj.removeFromParent();
    }
    this.shots = this.shots.filter((s) => !s.gone);
  }

  updateEffects(dt) {
    for (const e of this.sprites) {
      e.time += dt;
      e.s.visible = e.time >= 0;
      if (e.time < 0) continue;
      const t = Math.min(1, e.time / e.life);
      const grow = t < 0.3 ? 0.35 + (t / 0.3) * 0.75 : 1.1 - (t - 0.3) * 0.15;
      e.s.scale.setScalar(e.size * grow);
      e.s.position.y += e.rise * dt;
      e.s.material.opacity = t > 0.7 ? (1 - t) / 0.3 : 1;
      if (t >= 1) { e.gone = true; e.s.removeFromParent(); e.s.material.dispose(); }
    }
    this.sprites = this.sprites.filter((e) => !e.gone);
    for (const r of this.rings) {
      r.time += dt;
      const t = Math.min(1, r.time / r.life);
      r.m.scale.setScalar(r.from + (r.to - r.from) * (1 - (1 - t) ** 2));
      r.m.material.opacity = r.from === r.to ? 0.55 + 0.35 * Math.sin(r.time * 22) : 1 - t;
      if (t >= 1) { r.gone = true; r.m.removeFromParent(); r.m.geometry.dispose(); r.m.material.dispose(); }
    }
    this.rings = this.rings.filter((r) => !r.gone);
  }

  goal() {
    const h = this.hero;
    const left = this.nests.filter((n) => !n.done).sort((a, b) => b.open - a.open || flat(a.pos, h.pos) - flat(b.pos, h.pos));
    return left[0]?.pos || this.boss?.pos;
  }

  updateArrow() {
    if (this.state !== 'play') return;
    const to = this.goal();
    const h = this.hero;
    const far = to ? flat(to, h.pos) : 0;
    this.arrow.visible = far > 7;
    if (!this.arrow.visible) return;
    const a = Math.atan2(to.x - h.pos.x, to.z - h.pos.z);
    const d = 3 + Math.sin(this.time * 5) * 0.3;
    this.arrow.position.set(h.pos.x + Math.sin(a) * d, 0.1, h.pos.z + Math.cos(a) * d);
    this.arrow.rotation.y = a - Math.PI / 2; // the picture points to the right
  }

  moveCamera(dt) {
    const h = this.hero;
    const party = this.state === 'win';
    const tall = this.camera.aspect < 1;
    this.cameraAt.lerp(party ? new THREE.Vector3(h.pos.x, 0, h.pos.z) : h.pos, 1 - Math.exp(-6 * dt));
    const zoom = (tall ? 1.35 : 1) * (this.boss && !party ? 1.2 : 1);
    const want = party ? new THREE.Vector3(0, 5.2, this.info.boss ? 14 : 11.5).multiplyScalar(tall ? 1.4 : 1) : new THREE.Vector3(0, 14, 12.4).multiplyScalar(zoom);
    this.cameraOff = this.cameraOff ? this.cameraOff.lerp(want, 1 - Math.exp(-2.5 * dt)) : want;
    this.camera.position.copy(this.cameraAt).add(this.cameraOff);
    this.camera.lookAt(this.cameraAt.x, party ? 1.9 : 0.6, this.cameraAt.z - (party ? 0 : 0.8));
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.6);
      this.camera.position.x += Math.sin(this.time * 71) * this.shake * 0.45;
      this.camera.position.y += Math.sin(this.time * 83) * this.shake * 0.45;
    }
  }

  dispose() {
    this.island.dispose();
    this.hero.actor.dispose();
    for (const list of [this.babies, this.robots, this.guests || []]) for (const o of list) o.actor.dispose();
    for (const n of this.nests) n.group.removeFromParent();
    for (const d of this.drops) d.obj.removeFromParent();
    for (const s of this.shots) s.obj.removeFromParent();
    for (const e of this.sprites) { e.s.removeFromParent(); e.s.material.dispose(); }
    for (const r of this.rings) { r.m.removeFromParent(); r.m.geometry.dispose(); r.m.material.dispose(); }
    this.arrow.removeFromParent();
    this.arrow.geometry.dispose();
    this.arrow.material.dispose();
  }
}
