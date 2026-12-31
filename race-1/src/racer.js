// One granny with her cart: how she looks and how she moves on screen.
import * as THREE from 'three';
import { person, cart, model } from './assets.js';
import { FOODS } from './cast.js';

export class Look {
  constructor(who) {
    this.who = who;
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body);
    this.cart = new THREE.Group(); this.cart.add(cart(who.cart, who.accent)); this.body.add(this.cart);
    const mascot = model(...who.mascot); mascot.position.set(0, 0.98, 0.62); if (who.id === 'dot') mascot.position.z = 0.55; this.cart.add(mascot); this.mascot = mascot;
    this.p = person(who.file, who.tints);
    this.granny = new THREE.Group(); this.granny.add(this.p.root); this.granny.position.z = -1.32; this.body.add(this.granny);
    this.p.actions.Run.play(); this.p.actions.Idle.play(); this.p.actions.Idle.setEffectiveWeight(0);
    this.slots = [0, 1, 2].map((i) => {
      const g = new THREE.Group(); g.position.set([-0.2, 0.2, 0][i], 0.72 + (i === 2 ? 0.25 : 0), [0.05, 0.1, -0.3][i]); this.cart.add(g);
      for (const f of Object.values(FOODS)) { const m = model(f.model, f.size * 0.62); m.visible = false; g.add(m); }
      return g;
    });
    this.donut = model('food-donut', 3.3, 'x'); this.donut.position.set(0, 0.25, -0.35); this.donut.visible = false; this.body.add(this.donut);
    this.bread = new THREE.Group();
    for (const s of [-1, 1]) { const b = model('food-baguette', 2.4, 'x'); b.position.x = s * 1.5; this.bread.add(b); }
    this.bread.position.set(0, 0.75, -0.1); this.bread.visible = false; this.body.add(this.bread);
    this.pie = model('food-pie', 1.0, 'x'); this.pie.rotation.x = Math.PI / 2; this.pie.position.set(0, 1.12, -0.78); this.pie.visible = false; this.body.add(this.pie);
    this.yarn = model('yarn', 1.5); this.yarn.position.set(-0.2, 0.7, -1.3); this.yarn.visible = false; this.body.add(this.yarn);
    this.shadow = null; this.legTime = Math.random(); this.lean = 0; this.ride = 0; this.twist = 0; this.squash = 0;
    this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
  }
  setSlots(list) {
    const ids = Object.keys(FOODS);
    this.slots.forEach((g, i) => g.children.forEach((m, k) => { m.visible = list[i] === ids[k]; }));
  }
  bone(b, x, y, z, k = 1) { this.e.set(x, y, z); this.q.setFromEuler(this.e); b.quaternion.slerp(this.q, k); }
  // m: 'push' while racing, 'show' in the menu, 'win' after the finish
  update(dt, t, r) {
    const { bones, mixer, actions } = this.p, show = r.mode === 'show', win = r.mode === 'win';
    const pace = show || win ? 0 : THREE.MathUtils.clamp(r.speed / 15, 0, 1.9);
    actions.Run.setEffectiveWeight(pace > 0.05 ? 1 : 0); actions.Idle.setEffectiveWeight(pace > 0.05 ? 0 : 1);
    actions.Run.timeScale = pace * 1.7;
    mixer.update(dt);
    const riding = r.boost > 0 || r.fly > 0 || r.y > 0.5;
    this.ride += ((riding ? 1 : 0) - this.ride) * Math.min(1, dt * 9);
    if (win) {
      const up = Math.sin(t * 9 + this.legTime * 9);
      this.bone(bones.armL, 0, 0, 1.1 + up * 0.35); this.bone(bones.armR, 0, 0, -1.1 + up * 0.35);
      this.granny.position.y = Math.abs(Math.sin(t * 6 + this.legTime * 9)) * 0.45;
    } else if (!show) {
      const w = r.spin > 0 ? Math.sin(t * 22) * 0.5 : 0;
      this.bone(bones.armL, 0.12, -1.32, r.spin > 0 ? 1 + w : 0.12); this.bone(bones.armR, 0.12, 1.32, r.spin > 0 ? -1 + w : -0.12);
      this.bone(bones.handL, 0, 0, 0); this.bone(bones.handR, 0, 0, 0);
      this.bone(bones.chest, 0.22 * (1 - this.ride), 0, 0, 0.8);
      this.bone(bones.legL, 1.25 + Math.sin(t * 14) * 0.18, 0, 0.12, this.ride); this.bone(bones.legR, 1.25 - Math.sin(t * 14) * 0.18, 0, -0.12, this.ride);
      this.granny.position.y = this.ride * 0.42;
      this.granny.rotation.x = this.ride * 0.45;
      this.granny.position.z = -1.32 - this.ride * 0.18;
      this.bone(bones.head, -0.12 - this.ride * 0.35, -(r.steer || 0) * 0.45, Math.sin(t * 11 + this.legTime * 6) * 0.05, 1);
    } else { this.granny.position.set(0, 0, -1.32); this.granny.rotation.x = 0; }
    // the cart leans into the bend, wobbles on its bad wheel and squashes when it lands
    this.lean += ((r.steer || 0) * 0.13 * Math.min(1, r.speed / 12) - this.lean) * Math.min(1, dt * 8);
    const bad = r.squeal > 0 ? 1 : 0.22;
    const wob = Math.sin(t * 31 + this.legTime * 20) * 0.035 * bad * Math.min(1, r.speed / 10);
    if (r.spin > 0) this.twist += dt * 13; else if (r.twirl > 0) this.twist += dt * 19; else this.twist += (Math.round(this.twist / (Math.PI * 2)) * Math.PI * 2 - this.twist) * Math.min(1, dt * 12);
    this.squash = Math.max(0, this.squash - dt * 3);
    this.body.rotation.set(r.fly > 0 ? -0.16 : 0, this.twist, this.lean + wob);
    this.cart.rotation.y = wob * (r.squeal > 0 ? 3.5 : 1.5); this.cart.position.y = Math.abs(wob) * 1.2;
    const k = Math.sin(this.squash * Math.PI) * 0.22;
    this.body.scale.set(1 + k, 1 - k, 1 + k);
    this.donut.visible = r.shield > 0; if (r.shield > 0) { this.donut.rotation.y = t * 2; const f = r.shield < 1.5 ? 0.85 + Math.abs(Math.sin(t * 12)) * 0.15 : 1; this.donut.scale.setScalar(3.3 / 0.245 * f); }
    this.bread.visible = r.bread > 0; if (r.bread > 0) this.bread.scale.x = 0.75 + Math.abs(Math.sin(t * 10)) * 0.4;
    this.pie.visible = r.pied > 0; this.yarn.visible = r.tangle > 0; if (r.tangle > 0) this.yarn.rotation.y = t * 6;
  }
}
