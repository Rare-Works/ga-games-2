// The dragon, the birds, the people and the little puffs and stars.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { models, textures } from './assets.js';
import { heightAt } from './city.js';

const mixers = [];
export const updateMixers = (dt) => mixers.forEach((m) => m.update(dt));

function animated(name, castShadow = true) {
  const { scene, animations } = models[name], root = clone(scene), mixer = new THREE.AnimationMixer(root), clips = {};
  root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = castShadow; } });
  for (const a of animations) clips[a.name.split('|').pop()] = mixer.clipAction(a);
  mixers.push(mixer);
  return { root, clips };
}

// ---- dragon ----
const PIZZA_LIGHT = 2;
const COLORS = { Main: 0x46c25a, Belly: 0xffe08a, Wings: 0xff9a3d, Claws: 0xfff3d6 };
export const dragon = { group: new THREE.Group(), pos: new THREE.Vector3(), yaw: 0, roll: 0, pitch: 0, wobble: 0, pizzas: [] };

// Fresh from the oven: the model's own colors are a bit dark, so they are lightened here.
export function makePizza() {
  const p = models.pizza.scene.clone();
  p.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.material = o.material.clone();
    o.material.metalness = 0;
    o.material.roughness = .8;
    o.material.color.multiplyScalar(PIZZA_LIGHT);
  });
  return p;
}

export function makeDragon(scene) {
  const { root, clips } = animated('dragon');
  root.traverse((o) => {
    if (!o.isMesh) return;
    const paint = (m) => { const c = m.clone(); if (COLORS[c.name]) c.color.set(COLORS[c.name]); c.metalness = 0; c.roughness = .8; c.side = THREE.DoubleSide; return c; };
    o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
  });
  root.position.set(0, -1.9, -.5);
  root.rotation.x = .3;
  dragon.flap = clips.Dragon_Flying;
  dragon.flap.timeScale = 1.5;
  dragon.flap.play();
  dragon.body = new THREE.Group();
  dragon.body.add(root);
  dragon.group.add(dragon.body);
  // the pizzas still to bring, in a stack it holds in its claws
  for (let i = 0; i < 5; i++) {
    const p = makePizza();
    p.scale.set(.82, 1.5, .82);
    p.position.set(0, -2.1 - i * .27, .35);
    dragon.body.add(p);
    dragon.pizzas.push(p);
  }
  scene.add(dragon.group);
}

const icy = new THREE.Color(0x4f9dff), white = new THREE.Color(0xffffff);
export function showPizzas(count, cold = false) {
  dragon.pizzas.forEach((p, i) => {
    p.visible = i < count;
    p.traverse((o) => { if (o.isMesh) { o.material.emissive?.copy(cold ? icy : white).multiplyScalar(cold ? .45 : 0); } });
  });
}

export function poseDragon(dt, steerX, climb) {
  const k = 1 - Math.exp(-dt * 6);
  dragon.roll += (steerX * .55 - dragon.roll) * k;
  dragon.pitch += (-climb * .35 - dragon.pitch) * k;
  dragon.wobble = Math.max(0, dragon.wobble - dt);
  dragon.group.position.copy(dragon.pos);
  dragon.group.rotation.set(dragon.pitch, dragon.yaw, dragon.roll, 'YXZ');
  dragon.body.rotation.z = Math.sin(dragon.wobble * 16) * dragon.wobble * .5;
}

// ---- people ----
export function makePerson(scene, name, height = 4.6) {
  const { root, clips } = animated(name), group = new THREE.Group();
  root.scale.multiplyScalar(height / .145); // these models are about .145 high, with their feet on the floor
  group.add(root);
  group.visible = false;
  scene.add(group);
  clips.Idle.play();
  return {
    group, base: new THREE.Vector3(), cheer: 0, hop: 0,
    stand(at) { this.base.copy(at); this.group.visible = true; this.cheer = 0; },
    update(dt, look) {
      this.cheer = Math.max(0, this.cheer - dt);
      this.hop += dt * (this.cheer ? 11 : 5);
      this.group.position.copy(this.base);
      this.group.position.y += Math.abs(Math.sin(this.hop)) * (this.cheer ? 2.6 : .5);
      const turn = Math.atan2(look.x - this.base.x, look.z - this.base.z);
      this.group.rotation.set(0, turn + (this.cheer && this.cheer < 100 ? this.hop * .8 : 0), this.cheer ? 0 : Math.sin(this.hop) * .1);
    },
  };
}

// ---- birds ----
const KINDS = [['bird-parrot', .062], ['bird-flamingo', .038], ['bird-stork', .034]];
const birds = [];
export function makeBirds(scene, count) {
  for (let i = 0; i < count; i++) {
    const [name, size] = KINDS[i % KINDS.length], { root, clips } = animated(name), group = new THREE.Group();
    root.scale.multiplyScalar(size);
    const flap = Object.values(clips)[0];
    flap.play();
    flap.time = i * .1;
    group.add(root);
    group.visible = false;
    scene.add(group);
    birds.push({ group, vel: new THREE.Vector3(), wait: 0, active: false, scared: 0 });
  }
}

export function clearBirds(count) {
  birds.forEach((b, i) => {
    b.active = i < count;
    b.group.visible = false;
    b.wait = 3.5 + i * 1.6;
  });
}

const ahead = new THREE.Vector3(), side = new THREE.Vector3(), rel = new THREE.Vector3();
// Each bird crosses in front of the dragon, slowly enough to see it coming. Returns one that was bumped into.
export function updateBirds(dt, target) {
  let bumped = null;
  ahead.set(Math.sin(dragon.yaw), 0, Math.cos(dragon.yaw));
  side.set(ahead.z, 0, -ahead.x);
  for (const b of birds) {
    if (!b.active) continue;
    const p = b.group.position;
    if (!b.group.visible) {
      b.wait -= dt;
      if (b.wait > 0) continue;
      const across = (Math.random() < .5 ? -1 : 1) * (2.5 + Math.random() * 3);
      p.copy(dragon.pos).addScaledVector(ahead, 68).addScaledVector(side, -across * 4.2 * (.6 + Math.random() * .8));
      p.y += Math.random() * 5 - 2.5;
      if (Math.hypot(p.x - target.x, p.z - target.z) < 16) { b.wait = 1; continue; }
      b.vel.copy(side).multiplyScalar(across).addScaledVector(ahead, -2.5);
      b.scared = 0;
      b.group.visible = true;
    }
    if (b.scared) b.vel.y += dt * 22;
    p.addScaledVector(b.vel, dt);
    const floor = heightAt(p.x, p.z, 3) + 3;
    if (p.y < floor) p.y += Math.min(floor - p.y, dt * 14);
    b.group.rotation.y = Math.atan2(b.vel.x, b.vel.z);
    rel.copy(p).sub(dragon.pos);
    if (rel.dot(ahead) < -14 || rel.length() > 95) {
      b.group.visible = false;
      b.wait = .6 + Math.random() * 2.2;
    } else if (!b.scared && Math.hypot(rel.x, rel.z) < 3.1 && Math.abs(rel.y) < 2.8) {
      bumped = b;
    }
  }
  return bumped;
}
export function scareBird(b) {
  b.scared = 1;
  b.vel.multiplyScalar(-1.5);
}

// ---- puffs and stars ----
const bits = [];
let nextBit = 0;
export function makeBits(scene) {
  for (let i = 0; i < 110; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    bits.push({ s, vel: new THREE.Vector3(), life: 0, max: 1, size: 1, grow: 0, fall: 0 });
  }
}
export function bit(kind, at, { color = 0xffffff, speed = 0, rise = 0, life = 1, size = 1, grow = 0, fall = 0, alpha = 1 } = {}) {
  const b = bits[nextBit = (nextBit + 1) % bits.length];
  b.s.material.map = textures[kind];
  b.s.material.color.set(color);
  b.s.material.needsUpdate = true;
  b.s.position.copy(at);
  b.s.visible = true;
  b.vel.randomDirection().multiplyScalar(speed);
  b.vel.y += rise;
  Object.assign(b, { life, max: life, size, grow, fall, alpha });
}
export function burst(at, count, colors, opt) {
  for (let i = 0; i < count; i++) bit('star', at, { color: colors[i % colors.length], speed: 11, rise: 6, life: 1.4, size: 1.3, fall: 16, ...opt });
}
export function updateBits(dt) {
  for (const b of bits) {
    if (!b.s.visible) continue;
    b.life -= dt;
    if (b.life <= 0) { b.s.visible = false; continue; }
    b.vel.y -= b.fall * dt;
    b.s.position.addScaledVector(b.vel, dt);
    const t = b.life / b.max;
    b.s.scale.setScalar(b.size + b.grow * (1 - t));
    b.s.material.opacity = Math.min(1, t * 2) * b.alpha;
  }
}
