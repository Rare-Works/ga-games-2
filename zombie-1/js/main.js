// LAST LAMP. The game itself: rules, monsters, doors, saving. Looks, rooms and panels live in their own files.
import * as THREE from 'three';
import { LOOKS, LOOK_IDS } from './looks.js';
import { ROOMS, PICKUPS, NOTES, ENEMIES } from './layout.js';
import { LookAssets } from './assets.js';
import { World } from './world.js';
import { Actor } from './actor.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';

const RAD = Math.PI / 180;
const SAVE = 'last-lamp-save', LOOK = 'last-lamp-look';
const MAG = 6, CARRY = 6;
const HERO_R = 0.3;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const near = (a, b, k) => a + (b - a) * Math.min(1, k);
const turnTo = (from, to, max) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + clamp(d, -max, max); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const fresh = () => ({
  room: 'hall', x: 6, z: 7.9, yaw: Math.PI, hp: 100, weapon: 'gun', mag: MAG, inv: [{ id: 'gun', n: 1 }, { id: 'knife', n: 1 }], store: [],
  taken: {}, flags: {}, gate: 0, time: 0, shots: 0, downed: 0,
  foes: ENEMIES.map((e) => ({ id: e.id, room: e.room, x: e.x, z: e.z, yaw: e.yaw * RAD, hp: e.hp, state: e.lies ? 'lying' : 'idle', t: 0, awake: false, rises: !!e.rises })),
});

class Game {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#view'), powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
    this.world = new World(this.renderer);
    this.post = new Post(this.renderer);
    this.sound = new Sound();
    this.ui = new UI(this.sound);
    this.sets = {};
    this.keys = new Set();
    this.mode = 'load';
    this.time = 0;
    this.s = fresh();
    this.foes = [];
    this.followers = [];
    this.puffs = [];
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.listen();
    this.resize();
  }

  // Loading and looks ----------------------------------------------------
  async start() {
    this.ui.lookButtons((id) => this.changeLook(id));
    await Promise.all([this.sound.loadShared(), this.changeLook(localStorage.getItem(LOOK) in LOOKS ? localStorage.getItem(LOOK) : 'manor')]);
    this.toTitle();
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.tick(dt);
    });
  }

  async changeLook(id) {
    if (this.changing || id === this.lookId) return;
    this.changing = true;
    if (!this.sets[id]) {
      const set = new LookAssets(id, LOOKS[id]);
      const said = `Lighting the lamps in ${LOOKS[id].label}`;
      this.ui.cover(`${said}...`);
      await Promise.all([set.load(this.renderer, (k) => this.ui.cover(`${said}... ${Math.round(k * 100)}%`)), this.sound.loadLook(id)]);
      this.sets[id] = set;
    }
    this.lookId = id;
    this.look = LOOKS[id];
    this.assets = this.sets[id];
    localStorage.setItem(LOOK, id);
    this.sound.look = id;
    this.ui.setLook(id);
    this.world.setLook(this.assets);
    this.post.setLook(this.look.render);
    if (this.stage) this.stage = this.doorStage(this.stage.t);
    this.setRoom(this.s.room);
    this.music();
    this.changing = false;
    this.ui.cover(null);
    if (this.ui.open === 'pause') this.pause();
  }

  resize() {
    this.renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.post.resize();
  }

  icon(id) { return this.assets.icons[id]; }

  // Input ----------------------------------------------------------------
  listen() {
    addEventListener('resize', () => this.resize());
    addEventListener('blur', () => { this.keys.clear(); this.aimKey = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointerdown', () => this.sound.unlock());
    addEventListener('keydown', (e) => {
      this.sound.unlock();
      if (e.taken || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.press(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    const view = this.renderer.domElement;
    view.addEventListener('pointerdown', (e) => {
      if (this.ui.open) return;
      if (e.button === 2) this.aimKey = true;
      if (e.button === 0) { if (this.mode === 'grab') this.wriggle(); else this.attack(); }
    });
    addEventListener('pointerup', (e) => { if (e.button === 2) this.aimKey = false; });
  }

  press(code) {
    const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[code];
    if (n !== undefined && this.mode !== 'load') { this.changeLook(LOOK_IDS[n]); return; }
    if (code === 'KeyM') { this.ui.place(this.sound.toggleMute() ? 'Sound off' : 'Sound on'); return; }
    if (this.mode === 'grab' && (code === 'KeyE' || code === 'Space' || code === 'Enter')) { this.wriggle(); return; }
    if (this.mode !== 'play' || this.ui.open) return;
    if (code === 'Escape' || code === 'KeyP') this.pause();
    if (code === 'KeyI' || code === 'Tab') this.openBag();
    if (code === 'KeyE' || code === 'Enter') this.interact();
    if (code === 'KeyF') this.attack();
    if (code === 'KeyR') this.reload();
    if (code === 'KeyQ') this.equip(this.s.weapon === 'gun' ? 'knife' : 'gun');
    if (code === 'KeyT') { this.tank = !this.tank; this.ui.place(this.tank ? 'Old steering' : 'Free steering'); }
  }

  axis() {
    const k = this.keys, on = (...c) => c.some((x) => k.has(x));
    return [Number(on('KeyD', 'ArrowRight')) - Number(on('KeyA', 'ArrowLeft')), Number(on('KeyS', 'ArrowDown')) - Number(on('KeyW', 'ArrowUp'))];
  }

  // Starting, saving, ending ----------------------------------------------
  toTitle() {
    this.mode = 'title';
    this.s = fresh();
    this.stage = null;
    this.setRoom('hall');
    this.music();
    this.ui.hud(false);
    this.ui.struggle(null);
    this.ui.title({ look: this.lookId, canContinue: !!localStorage.getItem(SAVE), onLook: (id) => this.changeLook(id), onStart: () => this.begin(), onContinue: () => this.load() });
  }

  async begin() {
    this.ui.close();
    this.s = fresh();
    this.save();
    await this.enter();
    this.mode = 'talk';
    await this.ui.say(...this.look.intro);
    this.mode = 'play';
    this.ui.place(this.look.rooms.hall);
  }

  async load() {
    this.ui.close();
    this.s = JSON.parse(localStorage.getItem(SAVE)) || fresh();
    await this.enter();
    this.mode = 'play';
    this.ui.place(this.look.rooms[this.s.room]);
  }

  async enter() {
    this.mode = 'talk';
    this.ui.cover('');
    this.ui.struggle(null);
    await wait(450);
    this.followers = [];
    this.hurt = 0;
    this.safeFor = 0;
    this.stage = null;
    this.gateTime = null;
    this.setRoom(this.s.room);
    this.music();
    this.ui.hud(true);
    this.ui.cover(null);
  }

  save() { localStorage.setItem(SAVE, JSON.stringify(this.s)); }

  pause() {
    this.mode = 'play';
    this.keys.clear();
    this.ui.pause({ onResume: () => this.ui.close(), onLook: (id) => this.changeLook(id), onTitle: () => { this.ui.close(); this.toTitle(); }, onRetry: () => this.load() });
  }

  async die() {
    this.mode = 'dead';
    this.ui.struggle(null);
    this.ui.prompt('');
    this.hero.play('die', { once: true });
    this.sound.play(this.lookId === 'ward' ? 'gasp' : 'grunt', { vol: 0.8, piece: true, rate: 0.85 });
    this.sound.play('bodyfall', { vol: 0.8, delay: 0.9 });
    this.sound.loop('music', null, 0);
    this.sound.loop('heart', null, 0, 0.6);
    await wait(3200);
    if (this.mode !== 'dead') return;
    this.ui.end({ heading: this.look.dead, texts: ['They were slow. You were slower.'], actions: [['Back to the last save', () => this.load()], ['Leave to title', () => { this.ui.close(); this.toTitle(); }]] });
  }

  async win() {
    this.mode = 'won';
    this.ui.prompt('');
    this.sound.play('door-open', { vol: 0.6, max: 4 });
    this.ui.cover('');
    this.s.room = 'safe';
    this.music();
    await wait(1500);
    localStorage.removeItem(SAVE);
    this.ui.hud(false);
    const m = Math.floor(this.s.time / 60), sec = String(Math.floor(this.s.time % 60)).padStart(2, '0');
    this.ui.cover(null);
    this.ui.end({ heading: 'You got out', texts: [...this.look.win, `${m}:${sec} inside, ${this.s.shots} shots fired, ${this.s.downed} laid to rest.`], actions: [['Leave to title', () => { this.ui.close(); this.toTitle(); }], ['Credits', () => this.ui.credits(() => { this.ui.close(); this.toTitle(); })]] });
  }

  music() {
    const v = this.look.vol, { room } = this.s, boss = this.s.foes.find((f) => f.id === 'boss');
    const fight = room === 'final' && boss.awake && boss.state !== 'dead' && this.mode !== 'title';
    // The gallery and the study stay without music on purpose: only the house itself.
    const level = { hall: 1, dining: 0.75, final: 0.8, corridor: 0, study: 0.25 }[room] ?? 0;
    if (ROOMS[room].safe) this.sound.loop('music', 'music-safe', v.safe);
    else if (fight) this.sound.loop('music', 'music-boss', v.boss, 0.8);
    else this.sound.loop('music', 'music-explore', v.explore * level);
    this.sound.loop('air', 'ambience', v.ambience * (ROOMS[room].safe ? 0.3 : 1));
  }

  // Rooms ----------------------------------------------------------------
  setRoom(id) {
    this.s.room = id;
    this.plan = ROOMS[id];
    this.world.build(id);
    if (this.hero) this.world.scene.remove(this.hero.root);
    if (this.held) this.world.scene.remove(this.held);
    this.hero = new Actor(this.assets.character('hero'));
    this.hand = this.hero.bone(this.look.actors.hero.hand);
    this.hero.play('idle');
    this.world.scene.add(this.hero.root);
    this.hold();
    for (const f of this.foes) this.world.scene.remove(f.actor.root);
    this.foes = [];
    for (const d of this.s.foes) if (d.room === id && this.present(d)) this.addFoe(d);
    this.addThings();
    this.pickCamera(true);
    this.flow = null;
    if (this.s.gate > 0 && id === 'final') this.world.swing(this.world.doors.exit, this.s.gate);
    if (this.world.spin && this.s.flags.lever) this.world.spin.rotation.y = 1.6;
    this.placeHero();
  }

  present(d) {
    const { after } = ENEMIES.find((e) => e.id === d.id);
    return !after || this.s.taken[after];
  }

  addFoe(d) {
    const e = ENEMIES.find((x) => x.id === d.id);
    const actor = new Actor(this.assets.character(e.kind, ENEMIES.indexOf(e)));
    const f = { d, e, actor, boss: d.id === 'boss', r: d.id === 'boss' ? (this.look.actors.boss.wide ? 0.85 : 0.45) : 0.32, say: rand(1, 5), step: 0 };
    actor.play('idle', { speed: this.look.actors[e.kind].idleSpeed || 1, from: Math.random() });
    if (['lying', 'down', 'dead'].includes(d.state)) actor.fall(true);
    else if (d.state !== 'idle') d.state = 'walk';
    actor.root.position.set(d.x, 0, d.z);
    actor.root.rotation.y = d.yaw;
    this.world.scene.add(actor.root);
    this.foes.push(f);
    return f;
  }

  addThings() {
    this.things = [];
    const glint = new THREE.Color(this.look.ui.accent);
    for (const p of [...PICKUPS.filter((q) => !this.s.taken[q.id]), ...NOTES.map((q) => ({ ...q, item: 'note' }))]) {
      if (p.room !== this.s.room) continue;
      const { x, z } = this.world.place(p);
      const y = this.world.topAt(x, z);
      const size = { note: 0.34, 'key-1': 0.3, 'key-2': 0.3, ammo: 0.24, herb: 0.36, medicine: 0.32 }[p.item];
      const mesh = this.assets.prop(p.item, size, size, size);
      mesh.position.set(x, y + 0.01, z);
      mesh.rotation.y = 0.5;
      const lamp = { parts: [] };
      this.world.dot(lamp, x, y + size * 0.4, z, 0.5, glint);
      this.world.room.add(mesh);
      this.things.push({ ...p, x, z, mesh, shine: lamp.parts[0] });
    }
  }

  placeHero() {
    this.hero.root.position.set(this.s.x, 0, this.s.z);
    this.hero.root.rotation.y = this.s.yaw;
    this.world.lantern.position.set(this.s.x + Math.sin(this.s.yaw) * 0.7, 2.1, this.s.z + Math.cos(this.s.yaw) * 0.7);
  }

  hold() {
    if (this.held) this.world.scene.remove(this.held);
    const inner = this.assets.prop(this.s.weapon, 0.32, 0.32, 0.32);
    this.held = new THREE.Group();
    if (this.s.weapon === 'gun') { inner.rotation.y = this.look.barrel[0] ? -Math.PI / 2 : 0; inner.position.set(0, -0.08, 0.09); } else inner.rotation.x = Math.PI / 2;
    this.held.add(inner);
    this.world.scene.add(this.held);
  }

  pickCamera(now) {
    const { x, z } = this.s;
    const inside = ({ zone: [a, b, c, d] }, m) => x >= a - m && x <= c + m && z >= b - m && z <= d + m;
    if (!now && this.shot && inside(this.shot, 0.3)) return;
    const next = this.plan.cams.find((c) => inside(c, 0)) || this.plan.cams[0];
    if (next === this.shot && !now) return;
    this.shot = next;
    this.camera.position.fromArray(next.pos);
    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.v.fromArray(next.look));
    this.camera.updateMatrixWorld();
    // Keep walking the way you were going until the keys are let go.
    if (this.axis().every((v) => !v)) this.basis = null;
  }

  // Doors ----------------------------------------------------------------
  doorStage(t = 0) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0);
    const { w, h } = this.look.door, c = this.look.colors;
    const model = this.assets.prop('door', w, 0.5, h), hinge = new THREE.Group();
    hinge.position.x = -w / 2;
    model.position.x = w / 2;
    hinge.add(model);
    scene.add(hinge, new THREE.HemisphereLight(0x8899aa, 0x221a12, 0.35));
    const key = new THREE.SpotLight(c.a, 55, 12, 0.6, 0.8, 1.5);
    key.position.set(1.2, 3.2, 3.2);
    key.target.position.set(0, 1.1, 0);
    const rim = new THREE.PointLight(c.b, 5, 6, 1.5);
    rim.position.set(-1.8, 0.6, 1.6);
    scene.add(key, key.target, rim);
    return { scene, hinge, key, t, camera: new THREE.PerspectiveCamera(42, this.camera.aspect, 0.05, 20) };
  }

  async goThrough(door) {
    this.mode = 'door';
    this.ui.prompt('');
    const lag = [];
    if (!ROOMS[door.to].safe) for (const f of this.foes) {
      const far = Math.hypot(f.d.x - door.x, f.d.z - door.z);
      if (!f.boss && f.d.state === 'walk' && f.d.awake && far < 4.5) lag.push({ d: f.d, t: 2 + far / 0.55, room: door.to, at: door.at });
    }
    this.followers = lag;
    this.stage = this.doorStage();
    this.sound.play('click', { vol: 0.5, rate: 0.7 });
    this.sound.play('door-open', { vol: 0.8, delay: 0.35, max: 3 });
    await this.until(() => !this.stage || this.stage.t > 3);
    const from = this.s.room;
    const into = ROOMS[door.to].doors.find((d) => d.to === from);
    const [ix, iz, yaw] = this.inward(into, ROOMS[door.to]);
    Object.assign(this.s, { x: ix, z: iz, yaw });
    this.basis = null;
    this.stage = null;
    this.setRoom(door.to);
    this.music();
    this.sound.play('door-open', { vol: 0.25, rate: 1.5, max: 0.7 });
    this.ui.place(this.look.rooms[door.to]);
    this.mode = 'play';
  }

  inward(d, plan) {
    const k = 0.75;
    return { n: [d.x, k, 0], s: [d.x, plan.d - k, Math.PI], w: [k, d.z, Math.PI / 2], e: [plan.w - k, d.z, -Math.PI / 2] }[d.side];
  }

  until(test) { return new Promise((done) => { (this.waits ||= []).push({ test, done }); }); }

  async useDoor(door) {
    const { look, s } = this;
    if (door.shut) return this.talk(look.front);
    if (door.exit) { if (s.gate < 0.75) return this.talk(s.gate ? look.lever.again : look.exitShut); return this.win(); }
    if (door.lock && !s.flags[`open-${door.id}`]) {
      const at = s.inv.findIndex((i) => i.id === door.lock);
      if (at < 0) { this.sound.play('unlock', { vol: 0.4, rate: 1.4, max: 0.4 }); return this.talk(look.locked[door.lock]); }
      s.inv.splice(at, 1);
      s.flags[`open-${door.id}`] = true;
      this.sound.play('unlock', { vol: 0.8 });
      await this.talk(`You used the ${look.items[door.lock][0].toLowerCase()}. It will not be needed again.`);
    }
    return this.goThrough(door);
  }

  // Things you can do ------------------------------------------------------
  async talk(...texts) {
    this.mode = 'talk';
    this.keys.clear();
    this.ui.prompt('');
    await this.ui.say(...texts);
    if (this.mode === 'talk') this.mode = 'play';
  }

  async askFirst(text, yes) {
    this.mode = 'talk';
    this.keys.clear();
    this.ui.prompt('');
    const i = await this.ui.ask(text, [yes, 'Leave it']);
    this.mode = 'play';
    return i === 0;
  }

  // What is in reach right now, the best one first.
  reach() {
    const { s, world, look } = this, found = [];
    const offer = (x, z, range, rank, text, act) => {
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
      if (d > range) return;
      const facing = d < 0.35 ? 1 : (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / d;
      if (facing > 0.15) found.push({ score: rank + d - facing * 0.4, text, act });
    };
    for (const t of this.things) {
      if (t.item === 'note') offer(t.x, t.z, 1.5, s.flags[t.id] ? 1.2 : 0, `Read: ${look.notes[t.id][0].toLowerCase()}`, () => this.read(t));
      else offer(t.x, t.z, 1.5, 0, `Take the ${look.items[t.item][0].toLowerCase()}`, () => this.take(t));
    }
    for (const { plan: d } of Object.values(world.doors)) {
      const known = d.to && s.flags[`been-${d.to}`];
      offer(d.x, d.z, 1.45, 0.5, d.exit ? 'The way out' : d.shut ? 'Try the door' : known ? `Go to: ${look.rooms[d.to].toLowerCase()}` : 'Open the door', () => this.useDoor(d));
    }
    for (const { spot, box } of Object.values(world.spotsById)) {
      const x = clamp(s.x, box.min.x, box.max.x), z = clamp(s.z, box.min.z, box.max.z);
      if (s.room === 'safe' && spot.id === 'chest') offer(x, z, 0.8, 0.6, `Open the ${look.chest.toLowerCase()}`, () => this.openChest());
      else if (s.room === 'safe' && spot.id === 'lamp') offer(x, z, 0.8, 0.6, 'The lamp: rest and save', () => this.rest());
      else if (s.room === 'study' && spot.id === 'box') offer(x, z, 0.8, 0.6, 'The three dials', () => this.dials());
      else if (s.room === 'final' && spot.id === 'lever') offer(x, z, 0.8, 0.6, 'Look closer', () => this.lever());
      else if (look.examine[spot.id]) offer(x, z, 0.65, 1, 'Look closer', () => this.talk(look.examine[spot.id]));
    }
    return found.sort((a, b) => a.score - b.score)[0];
  }

  interact() { if (!this.aiming) this.reach()?.act(); }

  give(id, n) {
    const { inv } = this.s;
    const same = id === 'ammo' && inv.find((i) => i.id === id);
    if (same) same.n += n;
    else if (inv.length < CARRY) inv.push({ id, n });
    else return false;
    return true;
  }

  async take(t) {
    const [name] = this.look.items[t.item];
    if (!this.give(t.item, t.n)) return this.talk(`You have no room for the ${name.toLowerCase()}. Something has to go: use it, or store it in the quiet room.`);
    this.s.taken[t.id] = true;
    this.world.room.remove(t.mesh);
    t.shine.visible = false;
    this.things = this.things.filter((x) => x !== t);
    this.sound.play('page', { vol: 0.35, rate: 1.5, max: 0.5 });
    this.hero.play('use', { once: true, speed: 1.6 });
    return this.talk(t.item === 'ammo' ? `${name}: ${t.n}.` : `${name}. ${this.look.items[t.item][1]}`);
  }

  async read(t) {
    this.mode = 'talk';
    this.keys.clear();
    this.sound.play('page', { vol: 0.6 });
    this.s.flags[t.id] = true;
    await this.ui.note(this.look.notes[t.id]);
    this.mode = 'play';
  }

  async rest() {
    if (!(await this.askFirst(this.look.lamp.ask, 'Rest and save'))) return;
    this.sound.play('click', { vol: 0.6 });
    this.s.hp = Math.max(this.s.hp, 60);
    this.save();
    await this.talk(this.look.lamp.done);
  }

  async openChest() {
    this.mode = 'talk';
    this.keys.clear();
    this.sound.play('drawer', { vol: 0.6 });
    await this.ui.bag(this, true);
    this.mode = 'play';
    this.hold();
  }

  async openBag() {
    this.keys.clear();
    this.sound.play('page', { vol: 0.3, rate: 1.3, max: 0.5 });
    await this.ui.bag(this, false);
  }

  move(from, to, i, max) {
    const it = from[i];
    const same = it.id === 'ammo' && to.find((x) => x.id === 'ammo');
    if (same) same.n += it.n; else if (to.length < max) to.push(it); else return;
    from.splice(i, 1);
    if (!this.has(this.s.weapon)) this.s.weapon = this.has('knife') ? 'knife' : 'gun';
  }

  has(id) { return this.s.inv.some((i) => i.id === id); }

  equip(id) {
    if (!this.has(id) || this.busy > 0) return;
    this.s.weapon = id;
    this.sound.play('click', { vol: 0.4, rate: 1.3 });
    this.hold();
  }

  heal(id) {
    const at = this.s.inv.findIndex((i) => i.id === id);
    if (at < 0 || this.s.hp >= 100) return;
    this.s.inv.splice(at, 1);
    this.s.hp = Math.min(100, this.s.hp + (id === 'herb' ? 40 : 100));
    this.sound.play('page', { vol: 0.5, rate: 0.8, max: 0.6 });
  }

  condition() {
    const { hp } = this.s;
    return hp > 70 ? ['fine', false] : hp > 35 ? ['hurt', false] : ['close to the end', true];
  }

  async dials() {
    if (this.s.flags.box) return this.talk(this.look.box.after);
    this.mode = 'talk';
    this.keys.clear();
    this.ui.prompt('');
    const won = await this.ui.puzzle(this);
    this.mode = 'play';
    if (!won) return undefined;
    if (!this.give('key-2', 1)) return this.talk('It opens, but you have no room to take what is inside. It falls shut again.');
    this.s.flags.box = true;
    this.sound.play('drawer', { vol: 0.9 });
    await this.talk(this.look.box.done);
    const sleeper = this.foes.find((f) => f.e.wake === 'box' && f.d.state === 'lying');
    if (sleeper) this.getUp(sleeper);
    return undefined;
  }

  async lever() {
    if (this.s.flags.lever) return this.talk(this.look.lever.again);
    if (!(await this.askFirst(this.look.lever.ask, 'Do it'))) return undefined;
    this.s.flags.lever = true;
    this.hero.play('use', { once: true });
    if (this.world.spin) this.turning = 1;
    this.sound.play('unlock', { vol: 0.9, rate: 0.7 });
    this.sound.play('gate', { vol: 0.9, delay: 0.6 });
    this.s.gate = 0.001;
    this.wakeBoss();
    return this.talk(this.look.lever.done);
  }

  // Fighting ---------------------------------------------------------------
  reload() {
    const { s } = this;
    if (this.busy > 0 || this.mode !== 'play' || s.weapon !== 'gun' || s.mag >= MAG) return;
    const at = s.inv.findIndex((i) => i.id === 'ammo');
    if (at < 0) { this.sound.play('click', { vol: 0.5 }); return; }
    const n = Math.min(MAG - s.mag, s.inv[at].n);
    s.mag += n;
    s.inv[at].n -= n;
    if (!s.inv[at].n) s.inv.splice(at, 1);
    this.busy = 1.3;
    this.hero.play('reload', { once: true, restart: true, speed: this.hero.clips.reload.duration / 1.3 });
    this.sound.play('reload', { vol: 0.8 });
  }

  // The nearest one that can be seen, for aiming.
  target(range) {
    let best = null, least = range;
    for (const f of this.foes) {
      if (['dead', 'down', 'lying'].includes(f.d.state)) continue;
      const d = Math.hypot(f.d.x - this.s.x, f.d.z - this.s.z);
      if (d < least && !this.blocked(this.s.x, this.s.z, f.d.x, f.d.z, true)) { best = f; least = d; }
    }
    return best;
  }

  attack() {
    if (this.mode !== 'play' || this.ui.open || !this.aiming || this.busy > 0) return;
    const { s } = this;
    if (s.weapon === 'knife') {
      this.busy = 0.75;
      this.hero.play('knife', { once: true, restart: true, speed: this.hero.clips.knife.duration / 0.75, fade: 0.08 });
      this.sound.play('swing', { vol: 0.6, rate: rand(0.9, 1.1) });
      this.strike = 0.28;
      return;
    }
    if (s.mag < 1) { this.sound.play('click', { vol: 0.8, rate: 1.2 }); this.busy = 0.3; if (this.has('ammo')) { this.busy = 0; this.reload(); } return; }
    s.mag--;
    s.shots++;
    this.busy = 0.6;
    this.hero.play('shoot', { once: true, restart: true, fade: 0.04 });
    this.sound.play('shot', { vol: 0.95, rate: rand(0.96, 1.04), max: 2.5 });
    this.world.muzzle.position.copy(this.held.position).add(this.v.set(Math.sin(s.yaw) * 0.35, 0.05, Math.cos(s.yaw) * 0.35));
    this.world.muzzle.intensity = 45;
    for (const f of this.foes) this.wake(f);
    const f = this.lock;
    if (f && !['dead', 'down', 'lying'].includes(f.d.state)) this.hit(f, Math.random() < 0.12 ? 2.5 : 1, 1);
  }

  stab() {
    for (const f of this.foes) {
      if (['dead', 'lying'].includes(f.d.state)) continue;
      const dx = f.d.x - this.s.x, dz = f.d.z - this.s.z, d = Math.hypot(dx, dz);
      if (d > 1.15 + f.r || (dx * Math.sin(this.s.yaw) + dz * Math.cos(this.s.yaw)) / d < 0.4) continue;
      this.sound.play('stab', { vol: 0.7, rate: rand(0.9, 1.1) });
      this.hit(f, 0.7, 0.6);
      return;
    }
  }

  hit(f, power, push) {
    const { d, actor } = f;
    d.awake = true;
    d.hp -= power;
    actor.jolt = 1;
    this.puff(d.x, f.boss ? 1.5 : 1.25, d.z);
    this.cry(f, 0.8);
    if (d.hp <= 0) {
      if (d.state === 'down') { d.rises = false; d.state = 'dead'; this.s.downed++; return; }
      this.knockDown(f);
      return;
    }
    if (d.state === 'down') return;
    f.hits = (f.hits || 0) + power;
    // The big one shrugs off most of it, and a single stab does not stop anybody.
    if (f.hits < (f.boss ? 4 : 1)) return;
    f.hits = 0;
    d.state = 'hurt';
    d.t = f.boss ? 1.1 : 0.55 * push + 0.25;
    if (!f.boss) actor.play('idle', { speed: 0.6, fade: 0.1 });
  }

  knockDown(f) {
    const { d, actor } = f;
    actor.fall();
    this.sound.play('bodyfall', { vol: 0.7, delay: f.boss ? 0.8 : 0.55, pan: this.pan(d) });
    if (d.rises) { d.rises = false; d.state = 'down'; d.t = rand(5, 8); d.hp = 2; return; }
    d.state = 'dead';
    this.s.downed++;
    if (f.boss) { this.sound.play('roar', { vol: 0.7, rate: 0.7 }); this.music(); }
  }

  getUp(f) {
    f.d.state = 'rising';
    f.d.awake = true;
    f.d.t = Math.max(1, f.actor.rise() - 0.15);
    this.cry(f, 0.9);
  }

  puff(x, y, z) {
    const g = new THREE.BufferGeometry(), n = 14, at = new Float32Array(n * 3), go = [];
    for (let i = 0; i < n; i++) { at.set([x, y, z], i * 3); go.push([rand(-1, 1), rand(-0.3, 1.4), rand(-1, 1)]); }
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: this.lookId === 'station' ? 0x57c4cc : 0x54201a, size: 0.055, transparent: true }));
    p.frustumCulled = false;
    this.world.scene.add(p);
    this.puffs.push({ p, go, t: 0.6 });
  }

  hurtHero(n) {
    if (this.safeFor > 0 && this.mode !== 'grab') return;
    this.s.hp -= n;
    this.hurt = 1;
    this.sound.play(this.lookId === 'ward' ? 'gasp' : 'grunt', { vol: 0.6, piece: true });
    if (this.s.hp <= 0) this.die();
  }

  wriggle() {
    if (!this.grab) return;
    this.grab.k += 0.17;
    if (this.grab.k >= 1) this.letGo();
  }

  letGo() {
    const { f } = this.grab;
    this.grab = null;
    this.mode = 'play';
    this.ui.struggle(null);
    this.safeFor = 1.6;
    f.d.state = 'hurt';
    f.d.t = 1.7;
    f.actor.jolt = 1;
    f.actor.play('idle', { speed: 0.6 });
    f.shove = { x: Math.sin(this.s.yaw) * 2.4, z: Math.cos(this.s.yaw) * 2.4 };
    this.sound.play('swing', { vol: 0.7, rate: 0.8 });
    this.hero.play('knife', { once: true, restart: true, speed: 2, fade: 0.1 });
    this.busy = 0.45;
  }

  wake(f) {
    if (f.d.awake || ['dead', 'lying', 'down'].includes(f.d.state)) return;
    if (f.boss) { this.wakeBoss(); return; }
    f.d.awake = true;
    f.d.state = 'walk';
    this.cry(f, 0.9);
  }

  wakeBoss() {
    const f = this.foes.find((x) => x.boss);
    if (!f || f.d.awake || f.d.state === 'dead') return;
    f.d.awake = true;
    f.d.state = 'walk';
    f.rush = 4;
    this.sound.play('boss-cry', { vol: 0.9, pan: this.pan(f.d), max: 5 });
    this.music();
  }

  pan(d) {
    this.w.set(d.x, 1, d.z).project(this.camera);
    return clamp(this.w.x * 0.8, -0.9, 0.9);
  }

  cry(f, vol) {
    const d = Math.hypot(f.d.x - this.s.x, f.d.z - this.s.z), v = vol * clamp(1.15 - d / 12, 0.15, 1);
    if (f.boss) this.sound.play(Math.random() < 0.5 ? 'roar' : 'boss-cry', { vol: v * 0.8, pan: this.pan(f.d), rate: rand(0.75, 0.95), max: 3.5 });
    else this.sound.play(pick(['groan-1', 'groan-2', 'groan-3', 'groan-4', 'groan-5']), { vol: v * 0.75, pan: this.pan(f.d), rate: rand(0.82, 1.05), piece: true, max: 4 });
  }

  // Finding a way ------------------------------------------------------------
  push(o, r) {
    for (const b of this.world.boxes) {
      const nx = clamp(o.x, b.x0, b.x1), nz = clamp(o.z, b.z0, b.z1), dx = o.x - nx, dz = o.z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-5) { o.x = nx + dx / d * r; o.z = nz + dz / d * r; continue; }
      const out = [[o.x - b.x0, -1, 0], [b.x1 - o.x, 1, 0], [o.z - b.z0, 0, -1], [b.z1 - o.z, 0, 1]].sort((a, c) => a[0] - c[0])[0];
      o.x += out[1] * (out[0] + r);
      o.z += out[2] * (out[0] + r);
    }
  }

  blocked(x0, z0, x1, z1, tallOnly, r = 0) {
    for (const b of this.world.boxes) {
      if (b.x0 < -1 || b.x1 > 90 || b.z0 < -1 || b.z1 > 90 || (tallOnly && !b.tall)) continue;
      let t0 = 0, t1 = 1, miss = false;
      for (const [p, q, lo, hi] of [[x0, x1 - x0, b.x0 - r, b.x1 + r], [z0, z1 - z0, b.z0 - r, b.z1 + r]]) {
        if (Math.abs(q) < 1e-6) { if (p < lo || p > hi) miss = true; continue; }
        const a = (lo - p) / q, c = (hi - p) / q;
        t0 = Math.max(t0, Math.min(a, c));
        t1 = Math.min(t1, Math.max(a, c));
      }
      if (!miss && t0 < t1) return true;
    }
    return false;
  }

  // Steps to the player from every spot on a coarse grid, so they walk around furniture.
  chart(r) {
    const step = 0.3, w = Math.ceil(this.plan.w / step), h = Math.ceil(this.plan.d / step);
    const shut = new Uint8Array(w * h), dist = new Int16Array(w * h).fill(-1);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = (i + 0.5) * step, z = (j + 0.5) * step;
      shut[j * w + i] = this.world.boxes.some((b) => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) ? 1 : 0;
    }
    const cell = (x, z) => clamp(Math.floor(z / step), 0, h - 1) * w + clamp(Math.floor(x / step), 0, w - 1);
    const from = cell(this.s.x, this.s.z), queue = [from];
    dist[from] = 0;
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], ci = c % w, cj = (c - ci) / w;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = ci + a, j = cj + b, n = j * w + i;
        if (i < 0 || j < 0 || i >= w || j >= h || dist[n] >= 0 || (shut[n] && dist[c] > 2)) continue;
        dist[n] = dist[c] + 1;
        queue.push(n);
      }
    }
    return { step, w, h, dist };
  }

  heading(f) {
    const { d } = f, { s } = this;
    if (!this.blocked(d.x, d.z, s.x, s.z, false, f.r * 0.9)) return Math.atan2(s.x - d.x, s.z - d.z);
    const key = f.r > 0.6 ? 'wide' : 'slim';
    this.flow ||= {};
    const at = this.flow[key];
    if (!at || this.time - at.time > 0.5) this.flow[key] = { ...this.chart(f.r * 0.95), time: this.time };
    const { step, w, h, dist } = this.flow[key];
    const ci = clamp(Math.floor(d.x / step), 0, w - 1), cj = clamp(Math.floor(d.z / step), 0, h - 1);
    let best = null, least = Infinity;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const i = ci + a, j = cj + b;
      if (i < 0 || j < 0 || i >= w || j >= h || dist[j * w + i] < 0) continue;
      const x = (i + 0.5) * step, z = (j + 0.5) * step, v = dist[j * w + i] + Math.hypot(x - d.x, z - d.z);
      if (v < least) { least = v; best = [x, z]; }
    }
    return best ? Math.atan2(best[0] - d.x, best[1] - d.z) : Math.atan2(s.x - d.x, s.z - d.z);
  }

  // Every frame ----------------------------------------------------------------
  tick(dt) {
    this.time += dt;
    if (this.waits?.length) this.waits = this.waits.filter((w) => { if (w.test()) { w.done(); return false; } return true; });
    if (!this.assets || !this.hero) return;
    const running = (this.mode === 'play' || this.mode === 'grab') && !this.ui.open;
    if (running) this.playing(dt);
    this.breathe(dt);
    if (this.stage) this.playDoor(dt);
    this.post.final.uniforms.hurt.value = this.hurt = Math.max(0, (this.hurt || 0) - dt * 1.2);
    const low = this.mode === 'play' && this.s.hp <= 35;
    if (low !== this.wasLow) { this.wasLow = low; this.sound.loop('heart', low ? 'heartbeat' : null, 0.5, 0.8); }
    if (this.stage) this.post.render(this.stage.scene, this.stage.camera, this.time);
    else this.post.render(this.world.scene, this.camera, this.time);
  }

  // Lamps, weather and clips go on behind open panels.
  breathe(dt) {
    if (this.world.update(dt, this.time) && Math.random() < 0.5 && this.mode === 'play') this.sound.play('click', { vol: 0.06, rate: 2.2 });
    this.hero.update(this.ui.open && this.mode === 'play' ? 0 : dt);
    if (this.mode === 'dead' || this.mode === 'title') for (const f of this.foes) f.actor.update(dt);
    for (const t of this.things) t.shine.opacity = 0.28 + Math.sin(this.time * 2.6 + t.x) * 0.2;
    if (this.turning > 0) { this.turning -= dt; this.world.spin.rotation.y = near(this.world.spin.rotation.y, 1.6, dt * 3); }
    this.puffs = this.puffs.filter((q) => {
      q.t -= dt;
      const a = q.p.geometry.attributes.position;
      q.go.forEach((g, i) => { g[1] -= dt * 5; a.setXYZ(i, a.getX(i) + g[0] * dt, Math.max(0.02, a.getY(i) + g[1] * dt), a.getZ(i) + g[2] * dt); });
      a.needsUpdate = true;
      q.p.material.opacity = clamp(q.t * 2, 0, 1);
      if (q.t > 0) return true;
      this.world.scene.remove(q.p);
      q.p.geometry.dispose();
      q.p.material.dispose();
      return false;
    });
    this.carry();
    this.weather = (this.weather ?? 8) - dt;
    if (this.weather < 0) {
      this.weather = rand(16, 34);
      const v = this.look.vol.ambience;
      if (this.look.storm) this.world.lightning = 1;
      this.sound.play('thunder', { vol: v * rand(0.7, 1.2), delay: this.look.storm ? rand(0.4, 1.6) : 0, rate: rand(0.85, 1.05), pan: rand(-0.6, 0.6) });
    }
    if (this.mode !== 'play' || this.plan.safe) return;
    this.far = (this.far ?? 9) - dt;
    if (this.far < 0) {
      this.far = rand(13, 28);
      if (Math.random() < 0.5) this.sound.play('door-open', { vol: 0.07, rate: 0.7, pan: rand(-1, 1), max: 3 });
      else this.sound.play(pick(['groan-2', 'groan-4']), { vol: 0.07, rate: 0.7, pan: rand(-1, 1), piece: true });
    }
  }

  carry() {
    if (!this.hand || !this.held) return;
    this.hero.root.updateMatrixWorld(true);
    this.hand.getWorldPosition(this.v);
    this.hand.parent.getWorldPosition(this.w);
    this.held.position.copy(this.v);
    if (this.aiming && this.s.weapon === 'gun') this.w.set(this.v.x + Math.sin(this.s.yaw), this.v.y, this.v.z + Math.cos(this.s.yaw));
    else this.w.subVectors(this.v, this.w).normalize().add(this.v);
    this.held.lookAt(this.w);
    this.held.visible = this.has(this.s.weapon);
  }

  playDoor(dt) {
    const g = this.stage;
    g.t += dt;
    const k = clamp((g.t - 0.5) / 2.2, 0, 1), ease = k * k * (3 - 2 * k);
    g.hinge.rotation.y = ease * 1.75;
    g.key.intensity = 55 * (0.9 + Math.sin(g.t * 17) * 0.06) * clamp(g.t * 3, 0, 1);
    g.camera.position.set(0.25 - ease * 0.25, 1.35, 3.5 - ease * ease * 2.6);
    g.camera.lookAt(0, 1.2, -1);
    this.post.final.uniforms.fade.value = g.t > 2.6 ? clamp((g.t - 2.6) / 0.35, 0, 1) : 0;
    if (g.t > 3) this.post.final.uniforms.fade.value = 0;
  }

  playing(dt) {
    const { s } = this;
    s.time += dt;
    s.flags[`been-${s.room}`] = true;
    this.busy = Math.max(0, (this.busy || 0) - dt);
    this.safeFor = Math.max(0, (this.safeFor || 0) - dt);
    if (this.mode === 'grab') this.held2(dt); else this.steer(dt);
    if (this.strike > 0) { this.strike -= dt; if (this.strike <= 0) this.stab(); }
    for (const f of [...this.foes]) this.think(f, dt);
    this.follow(dt);
    this.openGate(dt);
    this.placeHero();
    this.pickCamera();
    if (this.mode === 'play') this.ui.prompt(this.aiming ? '' : this.reach()?.text || '');
    const ammo = s.inv.find((i) => i.id === 'ammo')?.n || 0;
    const [state, bad] = this.condition();
    this.ui.status(state === 'fine' ? '' : `You feel ${state}`, bad, this.aiming ? (s.weapon === 'gun' ? `${s.mag} / ${ammo}` : this.look.items.knife[0]) : '');
  }

  steer(dt) {
    const { s, hero } = this;
    const [ax, az] = this.axis();
    this.aiming = (this.aimKey || this.keys.has('Space')) && this.has(s.weapon);
    this.lock = this.aiming ? this.target(s.weapon === 'gun' ? 14 : 3) : null;
    let speed = 0;
    if (this.aiming) {
      if (this.lock) s.yaw = turnTo(s.yaw, Math.atan2(this.lock.d.x - s.x, this.lock.d.z - s.z), dt * 7);
      else s.yaw -= ax * dt * 2.4;
    } else if (this.busy <= 0) {
      const run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const weak = s.hp <= 35 ? 0.8 : 1;
      if (this.tank) {
        s.yaw -= ax * dt * 2.8;
        if (az) speed = az < 0 ? (run ? 3.3 : 1.65) : -1;
      } else if (ax || az) {
        if (!this.basis) { this.camera.getWorldDirection(this.v); this.basis = Math.atan2(this.v.x, this.v.z); }
        s.yaw = turnTo(s.yaw, this.basis + Math.atan2(-ax, -az), dt * 9);
        speed = run ? 3.3 : 1.65;
      } else this.basis = null;
      speed *= weak;
    }
    if (speed) {
      s.x += Math.sin(s.yaw) * speed * dt;
      s.z += Math.cos(s.yaw) * speed * dt;
      this.push(s, HERO_R);
      this.pace = (this.pace || 0) + Math.abs(speed) * dt;
      const stride = Math.abs(speed) > 2 ? 1.15 : 0.78;
      if (this.pace > stride) { this.pace = 0; this.sound.play('step', { vol: this.look.vol.step * (speed > 2 ? 1 : 0.6), rate: rand(0.9, 1.1), piece: true, max: 0.45 }); }
    }
    this.fast = Math.abs(speed) > 2.4;
    if (this.busy > 0) return;
    if (this.aiming) hero.play('aim', { fade: 0.12 });
    else if (!speed) hero.play('idle', { fade: 0.22 });
    else if (this.fast) hero.play('run', { fade: 0.18, speed: 0.85 });
    else hero.play('walk', { fade: 0.18, speed: speed < 0 ? -0.8 : 1.15 });
  }

  // Held by one of them: shake it off.
  held2(dt) {
    const g = this.grab;
    g.k = Math.max(0, g.k - dt * 0.22);
    g.bite -= dt;
    this.ui.prompt('');
    this.ui.struggle(g.k);
    const { d } = g.f, to = Math.atan2(d.x - this.s.x, d.z - this.s.z);
    this.s.yaw = turnTo(this.s.yaw, to, dt * 10);
    d.yaw = turnTo(d.yaw, to + Math.PI, dt * 10);
    if (g.bite > 0) return;
    g.bite = 1.05;
    this.sound.play('stab', { vol: 0.4, rate: 0.7 });
    this.hero.play('hit', { once: true, restart: true, speed: 0.8 });
    if (++g.bites > 3) this.letGo(); else this.hurtHero(12);
  }

  think(f, dt) {
    const { d, actor } = f, { s } = this;
    const gone = d.state === 'dead' || d.state === 'lying';
    if (f.shove) {
      d.x += f.shove.x * dt; d.z += f.shove.z * dt;
      f.shove.x *= 1 - dt * 4; f.shove.z *= 1 - dt * 4;
      if (Math.hypot(f.shove.x, f.shove.z) < 0.1) f.shove = null;
    }
    actor.update(dt);
    if (!gone) {
      const dist = Math.hypot(s.x - d.x, s.z - d.z);
      d.t -= dt;
      if (d.state === 'down' && d.t <= 0) this.getUp(f);
      else if (d.state === 'rising' && d.t <= 0) d.state = 'walk';
      else if (d.state === 'hurt' && d.t <= 0) d.state = 'walk';
      else if (d.state === 'idle') {
        actor.play('idle', { speed: this.look.actors[f.e.kind].idleSpeed || 1 });
        if (f.boss ? s.x > 6.2 : dist < (this.fast ? 9 : 5)) this.wake(f);
      } else if (d.state === 'walk') this.chase(f, dist, dt);
      else if (d.state === 'swipe') this.swipe(f, dist, dt);
      f.say -= dt;
      if (f.say < 0 && d.awake && d.state !== 'down') { f.say = rand(4, 9); this.cry(f, 0.6); }
      if (d.state !== 'down') this.keepApart(f);
    }
    actor.root.position.set(d.x, 0, d.z);
    actor.root.rotation.y = d.yaw;
  }

  keepApart(f) {
    const { d } = f;
    for (const o of this.foes) {
      if (o === f || ['dead', 'down', 'lying'].includes(o.d.state)) continue;
      const x = d.x - o.d.x, z = d.z - o.d.z, l = Math.hypot(x, z), min = f.r + o.r + 0.15;
      if (l > 0.001 && l < min) { d.x += x / l * (min - l) * 0.5; d.z += z / l * (min - l) * 0.5; }
    }
    this.push(d, f.r);
    // You cannot walk through them either.
    const x = this.s.x - d.x, z = this.s.z - d.z, l = Math.hypot(x, z), min = f.r + HERO_R;
    if (l > 0.001 && l < min) { this.s.x += x / l * (min - l); this.s.z += z / l * (min - l); this.push(this.s, HERO_R); }
  }

  chase(f, dist, dt) {
    const { d, actor } = f;
    let speed = f.boss ? 1.05 : 0.62 + (ENEMIES.indexOf(f.e) % 3) * 0.08;
    if (f.boss) {
      f.rush = (f.rush ?? 5) - dt;
      if (f.rush < 0) { if (f.rush > -1.5) speed = 2.7; else f.rush = rand(4, 7); if (f.rush > -0.05) this.cry(f, 0.8); }
    }
    const to = this.heading(f);
    d.yaw = turnTo(d.yaw, to, dt * (f.boss ? 3 : 1.8));
    const facing = Math.cos(to - d.yaw);
    const go = speed * clamp(facing, 0, 1);
    d.x += Math.sin(d.yaw) * go * dt;
    d.z += Math.cos(d.yaw) * go * dt;
    const fast = f.boss && speed > 2 && actor.has('run');
    actor.play(fast ? 'run' : 'walk', { speed: fast ? 1.2 : f.boss ? speed * 0.95 : speed * (this.look.actors[f.e.kind].stride || 1.25), fade: 0.35 });
    f.step += go * dt;
    if (f.step > 0.62) { f.step = 0; this.sound.play('step', { vol: 0.14 * clamp(1.3 - dist / 9, 0.1, 1) * (f.boss ? 3 : 1), rate: f.boss ? 0.55 : 0.75, pan: this.pan(d), piece: true, max: 0.5 }); }
    const reach = f.r + HERO_R + (f.boss ? 0.55 : 0.22);
    if (dist > reach || facing < 0.6 || this.mode !== 'play' || this.safeFor > 0) return;
    if (f.boss) {
      d.state = 'swipe';
      d.t = 1.25;
      f.swung = false;
      if (actor.has('attack')) actor.play('attack', { once: true, restart: true, speed: actor.clips.attack.duration / 1.3 });
      return;
    }
    this.mode = 'grab';
    this.aiming = false;
    this.strike = 0;
    this.keys.clear();
    this.grab = { f, k: 0, bite: 0.55, bites: 0 };
    d.state = 'grab';
    actor.play('attack', { restart: true, speed: 0.9 });
    this.hero.play('hit', { once: true, restart: true, speed: 0.6 });
    this.cry(f, 1);
  }

  // The big one lifts an arm first, so there is time to step away.
  swipe(f, dist, dt) {
    const { d, actor } = f;
    if (!actor.has('attack')) { const k = clamp(1 - d.t / 1.25, 0, 1); actor.lean.position.z = Math.sin(k * Math.PI * 2 - Math.PI / 2) * 0.35 + 0.35 * (1 - k); }
    if (d.t > 0.7) d.yaw = turnTo(d.yaw, Math.atan2(this.s.x - d.x, this.s.z - d.z), dt * 2);
    if (!f.swung && d.t < 0.55) {
      f.swung = true;
      this.sound.play('swing', { vol: 0.8, rate: 0.6 });
      const to = Math.atan2(this.s.x - d.x, this.s.z - d.z);
      if (dist < f.r + HERO_R + 0.8 && Math.cos(to - d.yaw) > 0.35 && this.safeFor <= 0) {
        this.hurtHero(28);
        this.s.x += Math.sin(to) * 0.5;
        this.s.z += Math.cos(to) * 0.5;
        this.push(this.s, HERO_R);
        this.safeFor = 1.4;
        if (this.mode === 'play') { this.busy = 0.5; this.hero.play('hit', { once: true, restart: true }); }
      }
    }
    if (d.t <= 0) { d.state = 'walk'; actor.lean.position.z = 0; }
  }

  // Those that were close behind come through the door a little later.
  follow(dt) {
    for (const q of [...this.followers]) {
      if (q.room !== this.s.room) { this.followers.splice(this.followers.indexOf(q), 1); continue; }
      q.t -= dt;
      if (q.t > 0) continue;
      this.followers.splice(this.followers.indexOf(q), 1);
      const door = this.plan.doors.find((x) => x.to === q.at);
      const [x, z, yaw] = this.inward(door, this.plan);
      if (Math.hypot(x - this.s.x, z - this.s.z) < 1.4) { q.t = 1.5; this.followers.push(q); continue; }
      Object.assign(q.d, { room: this.s.room, x, z, yaw, state: 'walk', awake: true });
      this.sound.play('door-open', { vol: 0.6, max: 2.5, pan: this.pan(q.d) });
      this.addFoe(q.d);
    }
  }

  openGate(dt) {
    if (this.s.room !== 'final' || !(this.s.gate > 0) || this.s.gate >= 1) return;
    this.s.gate = Math.min(1, this.s.gate + dt / 11);
    this.world.swing(this.world.doors.exit, this.s.gate);
    this.grind = (this.grind ?? 0) - dt;
    if (this.grind < 0) { this.grind = 3.2; this.sound.play('gate', { vol: 0.5, rate: 0.8, pan: 0.5, max: 3.5 }); }
  }
}

const game = new Game();
if (new URLSearchParams(location.search).has('test')) window.game = game;
game.start().catch((err) => { console.error(err); document.querySelector('#cover p').textContent = `Could not start: ${err.message}`; });
