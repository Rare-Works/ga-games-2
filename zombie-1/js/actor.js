// A character on stage: blends its clips, falls over, and puts things in its hand.
import * as THREE from 'three';

export class Actor {
  constructor(made) {
    Object.assign(this, made);
    this.mixer = new THREE.AnimationMixer(this.body);
    this.tip = 0;
    this.tipTo = 0;
    this.jolt = 0;
    this.now = null;
  }

  has(move) { return !!this.clips[move]; }

  play(move, { once = false, speed = 1, fade = 0.2, restart = false, from = 0 } = {}) {
    const clip = this.clips[move];
    if (!clip) return 0;
    const action = this.mixer.clipAction(clip);
    if (this.now === action && !restart) { action.timeScale = speed; return clip.duration / Math.abs(speed); }
    const old = this.now;
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = true;
    action.timeScale = speed;
    action.time = from < 0 ? clip.duration : from;
    action.play();
    if (old && old !== action) { old.fadeOut(fade); action.fadeIn(fade); }
    this.now = action;
    this.move = move;
    return clip.duration / Math.abs(speed);
  }

  // Characters without a clip for it tip over like a felled tree.
  fall(instantly) {
    if (this.has('fall')) {
      this.play('fall', { once: true, fade: 0.12, speed: 1.1 });
      if (instantly) this.mixer.update(20);
      return;
    }
    if (this.now) this.now.timeScale = 0;
    this.tipTo = 1;
    if (instantly) this.tip = 1;
  }

  rise() {
    if (this.has('rise')) return this.play('rise', { once: true, fade: 0.25, speed: 0.8 });
    if (this.has('fall')) return this.play('fall', { once: true, speed: -0.7, restart: true, from: -1, fade: 0.1 });
    this.tipTo = 0;
    return 1.4;
  }

  update(dt) {
    this.mixer.update(dt);
    if (this.tip !== this.tipTo) {
      this.speed = (this.speed || 0) + dt * (this.tipTo ? 4.5 : 1.5);
      this.tip += Math.sign(this.tipTo - this.tip) * this.speed * dt;
      if ((this.tipTo && this.tip >= 1) || (!this.tipTo && this.tip <= 0)) {
        if (this.tipTo && this.speed > 0.8) { this.tip = 1; this.speed *= -0.28; } else { this.tip = this.tipTo; this.speed = 0; }
      }
    }
    this.jolt = Math.max(0, this.jolt - dt * 3);
    const wide = this.cfg.wide;
    this.lean.rotation.x = -this.tip * (wide ? 0.12 : Math.PI / 2 * 0.97) - Math.sin(this.jolt * Math.PI) * 0.22;
    this.lean.rotation.z = wide ? this.tip * 0.35 : 0;
    this.lean.position.y = wide ? -this.tip * this.cfg.h * 0.32 : this.tip * 0.16;
  }

  bone(end) {
    let found = null;
    this.body.traverse((o) => { if (!found && o.isBone && new RegExp(`${end}(_\\d+)?$`, 'i').test(o.name)) found = o; });
    return found;
  }
}
