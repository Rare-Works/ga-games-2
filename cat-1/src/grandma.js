// Grandma: potters around, comes after the cat when something falls, gets tired, and gives big cuddles.
import * as THREE from 'three';
import { models } from './assets.js';
import { play } from './audio.js';

const OH = ['Oh dear!', 'Kitty!', 'Oopsie!', 'My goodness!'];

export class Grandma {
  constructor(scene, fx) {
    this.fx = fx;
    const { scene: model, animations } = models.grandma;
    model.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    this.root = new THREE.Group();
    this.root.add(model);
    scene.add(this.root);
    this.model = model;
    this.arms = ['L', 'R'].map((s) => ['upperArm', 'lowerArm'].map((b) => model.getObjectByName(`${b}${s}`) ?? model.getObjectByName(`${b}.${s}`)));
    this.mixer = new THREE.AnimationMixer(model);
    this.clips = Object.fromEntries(animations.map((a) => [a.name, this.mixer.clipAction(a)]));
    this.at = new THREE.Vector3();
    this.setClip('idle');
  }

  reset(world, [x, z]) {
    this.world = world;
    this.at.set(x, 0, z);
    this.state = 'calm'; this.t = 0; this.think = 0; this.goal = null; this.near = 0; this.hug = 0; this.calmFor = 0; this.speed = 0; this.stepT = 0;
    this.root.rotation.y = 0;
    this.sync();
  }

  setClip(name, rate = 1) {
    if (this.clip !== name) {
      const next = this.clips[name];
      next.reset().fadeIn(0.2).play();
      if (this.clip) this.clips[this.clip].fadeOut(0.2);
      this.clip = name;
    }
    this.clips[name].timeScale = rate;
  }

  say(text, s) { this.fx.say(text, s); }

  /** Something hit the floor. */
  hear(name) {
    if (this.state === 'hug' || this.calmFor > 0) return;
    if (this.state === 'calm' || this.state === 'search' || this.state === 'tired') { this.state = 'surprised'; this.t = 0; }
    if (this.state === 'chase') this.t = Math.max(0, this.t - 3);
    this.say(Math.random() < 0.6 ? `My ${name}!` : OH[Math.floor(Math.random() * OH.length)]);
  }

  goTo(x, z, speed, dt) {
    this.think -= dt;
    if (this.think <= 0 || !this.next) { this.next = this.world.route(this.at.x, this.at.z, x, z); this.think = 0.25; }
    let moving = 0;
    if (this.next) {
      const dx = this.next[0] - this.at.x, dz = this.next[1] - this.at.z, d = Math.hypot(dx, dz);
      if (d < 0.08) this.think = 0;
      else {
        const step = Math.min(d, speed * dt);
        this.at.x += (dx / d) * step; this.at.z += (dz / d) * step;
        this.turn(Math.atan2(dx, dz), dt);
        moving = speed;
      }
    } else this.turn(Math.atan2(x - this.at.x, z - this.at.z), dt);
    return moving;
  }

  turn(a, dt, k = 9) {
    const d = Math.atan2(Math.sin(a - this.root.rotation.y), Math.cos(a - this.root.rotation.y));
    this.root.rotation.y += d * (1 - Math.exp(-k * dt));
  }

  /** Returns true in the moment she catches the cat. */
  update(dt, cat) {
    this.t += dt;
    this.calmFor = Math.max(0, this.calmFor - dt);
    const level = this.world.level, dx = cat.at.x - this.at.x, dz = cat.at.z - this.at.z, d = Math.hypot(dx, dz);
    let moving = 0, caught = false, clip = 'idle', rate = 1;
    if (this.state === 'calm' || this.state === 'search') {
      if (!this.goal || this.t > 6) {
        this.goal = [(Math.random() - 0.5) * 7.5, (Math.random() - 0.4) * 4];
        this.t = 0;
      }
      moving = this.t > 1.6 ? this.goTo(...this.goal, 0.7, dt) : 0;
    } else if (this.state === 'surprised') {
      this.turn(Math.atan2(dx, dz), dt);
      clip = 'jump';
      if (this.t > 0.9) { this.state = 'chase'; this.t = 0; }
    } else if (this.state === 'chase') {
      if (cat.hidden) {
        this.state = 'search'; this.t = 0; this.goal = null;
        this.say('Where is my kitty?', 2.2);
      } else {
        moving = this.goTo(cat.at.x, cat.at.z, level.speed, dt);
        const reach = cat.at.y > 0.2 ? 1.02 : 0.68;
        this.near = d < reach && !cat.jumping ? this.near + dt : 0;
        if (this.near > 0.4) caught = true;
        if (this.t > 9) { this.state = 'tired'; this.t = 0; this.say('Phew!', 1.8); }
      }
    } else if (this.state === 'tired') {
      rate = 1.8;
      if (this.t > 3) { this.state = 'calm'; this.t = 0; this.goal = null; }
    } else if (this.state === 'hug') {
      this.turn(0, dt, 7);
    }
    if (moving) {
      const run = moving > 1;
      clip = run ? 'run' : 'walk';
      rate = run ? moving / 1.7 : moving / 0.75;
      this.stepT += dt * rate;
      if (this.stepT > (run ? 0.33 : 0.5)) { this.stepT = 0; play('step', { volume: run ? 0.3 : 0.12, seconds: 0.25 }); }
    }
    this.setClip(clip, rate);
    this.animate(dt);
    return caught;
  }

  animate(dt) {
    this.mixer.update(dt);
    this.hug = THREE.MathUtils.damp(this.hug, this.state === 'hug' ? 1 : 0, 8, dt);
    // Both arms forward, around the cat
    if (this.hug > 0.01) for (const [upper, lower] of this.arms) {
      upper.rotation.x -= 1.0 * this.hug;
      lower.rotation.x -= 0.5 * this.hug;
    }
    this.sync();
  }

  sync() {
    this.root.position.copy(this.at);
    if (this.fx.bubble) this.fx.bubble.position.set(this.at.x, 1.78, this.at.z);
  }
}
