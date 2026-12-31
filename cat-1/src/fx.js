// Hearts, stars, dust, floating arrow, speech bubbles and the pieces of things that break.
import * as THREE from 'three';
import { iconTexture } from './assets.js';

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.sprites = []; this.pieces = []; this.tex = {};
  }

  async load() {
    const [heart, star, gold, up, paw] = await Promise.all([
      iconTexture('ic-heart', '#ff5d8f'), iconTexture('ic-star', '#fff3c4'), iconTexture('ic-star', '#ffb703'), iconTexture('ic-up', '#ff5d8f'), iconTexture('ic-paw', '#ffffff')]);
    Object.assign(this.tex, { heart, star, gold, paw });
    this.arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: up, depthTest: false, toneMapped: false, rotation: Math.PI }));
    this.arrow.scale.setScalar(0.42);
    this.arrow.renderOrder = 5;
    this.arrow.visible = false;
    this.scene.add(this.arrow);
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false }));
    this.bubble.center.set(0.5, 0);
    this.bubble.renderOrder = 6;
    this.bubble.visible = false;
    this.scene.add(this.bubble);
  }

  burst(kind, at, n = 8, { speed = 1.6, size = 0.22, up = 1.4, life = 0.9, gravity = -2 } = {}) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex[kind], toneMapped: false, transparent: true, depthWrite: false }));
      const a = (i / n) * Math.PI * 2 + Math.random();
      s.position.copy(at);
      this.scene.add(s);
      this.sprites.push({ s, v: new THREE.Vector3(Math.cos(a) * speed * Math.random(), up * (0.5 + Math.random() * 0.8), Math.sin(a) * speed * Math.random()), t: 0, life: life * (0.7 + Math.random() * 0.6), size: size * (0.7 + Math.random() * 0.6), gravity, spin: (Math.random() - 0.5) * 4 });
    }
  }

  say(text, seconds = 1.8) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), font = '64px Cheese, sans-serif';
    x.font = font;
    const w = Math.ceil(x.measureText(text).width) + 90, h = 150;
    c.width = w; c.height = h;
    x.font = font;
    x.fillStyle = '#fff'; x.strokeStyle = '#5b3a6b'; x.lineWidth = 7; x.lineJoin = 'round';
    x.beginPath();
    x.roundRect(6, 6, w - 12, 104, 44);
    x.fill(); x.stroke();
    x.beginPath(); x.moveTo(w / 2 - 20, 107); x.lineTo(w / 2, 144); x.lineTo(w / 2 + 22, 107); x.fill(); x.stroke();
    x.fillRect(w / 2 - 17, 96, 36, 14);
    x.fillStyle = '#5b3a6b'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, w / 2, 60);
    this.bubble.material.map?.dispose();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.bubble.material.map = t;
    this.bubble.material.needsUpdate = true;
    this.bubble.userData = { w: w / 260, h: h / 260, t: 0, life: seconds };
    this.bubble.visible = true;
  }

  /** Breaks a model into chunks made of its own triangles. */
  shatter(object, velocity, chunks = 9) {
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const seeds = Array.from({ length: chunks }, () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiply(size).add(mid));
    const groups = seeds.map((s) => { const g = new THREE.Group(); g.position.copy(s); return g; });
    const a = new THREE.Vector3();
    object.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld), pos = g.attributes.position, idx = g.index.array, lists = seeds.map(() => []);
      for (let i = 0; i < idx.length; i += 3) {
        a.fromBufferAttribute(pos, idx[i]);
        let best = 0, d = Infinity;
        for (let k = 0; k < seeds.length; k++) { const q = a.distanceToSquared(seeds[k]); if (q < d) { d = q; best = k; } }
        lists[best].push(idx[i], idx[i + 1], idx[i + 2]);
      }
      lists.forEach((l, k) => {
        if (!l.length) return;
        const part = new THREE.BufferGeometry();
        part.setAttribute('position', pos); part.setAttribute('normal', g.attributes.normal);
        if (g.attributes.uv) part.setAttribute('uv', g.attributes.uv);
        part.setIndex(l);
        const m = new THREE.Mesh(part, o.material);
        m.position.copy(seeds[k]).negate();
        m.castShadow = o.castShadow;
        groups[k].add(m);
      });
    });
    groups.forEach((g) => {
      if (!g.children.length) return;
      this.scene.add(g);
      const out = g.position.clone().sub(mid).setY(0).normalize().multiplyScalar(0.5 + Math.random() * 1.1);
      this.pieces.push({ g, v: out.addScaledVector(velocity, 0.35).setY(1.4 + Math.random() * 1.6), w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14), t: 0, floor: 0.03 + size.y * 0.06 });
    });
  }

  update(dt, camera) {
    this.sprites = this.sprites.filter((p) => {
      p.t += dt;
      if (p.t > p.life) { this.scene.remove(p.s); p.s.material.dispose(); return false; }
      p.v.y += p.gravity * dt;
      p.s.position.addScaledVector(p.v, dt);
      const k = p.t / p.life;
      p.s.scale.setScalar(p.size * Math.min(1, k * 8) * (1 - k * k * 0.6));
      p.s.material.opacity = 1 - k * k;
      p.s.material.rotation += p.spin * dt;
      return true;
    });
    this.pieces = this.pieces.filter((p) => {
      p.t += dt;
      if (p.t > 6) { this.#drop(p); return false; }
      if (p.g.position.y > p.floor || p.v.y > 0) {
        p.v.y -= 11 * dt;
        p.g.position.addScaledVector(p.v, dt);
        p.g.rotation.x += p.w.x * dt; p.g.rotation.y += p.w.y * dt; p.g.rotation.z += p.w.z * dt;
        if (p.g.position.y <= p.floor) {
          p.g.position.y = p.floor;
          if (p.v.y < -1.2) { p.v.y *= -0.35; p.v.x *= 0.6; p.v.z *= 0.6; p.w.multiplyScalar(0.5); } else p.v.set(0, 0, 0);
        }
      }
      if (p.t > 5) p.g.scale.setScalar(6 - p.t);
      return true;
    });
    const b = this.bubble.userData;
    if (this.bubble.visible) {
      b.t += dt;
      // Keep it inside the picture and clear of the buttons at the top
      const p = this.bubble.position.project(camera), side = Math.max(0.1, 1 - (b.w * 0.55) / camera.aspect);
      p.x = Math.min(side, Math.max(-side, p.x)); p.y = Math.min(camera.aspect < 0.9 ? 0.6 : 0.52, p.y);
      p.unproject(camera);
      const k = Math.min(1, b.t * 7), far = camera.position.distanceTo(this.bubble.position) / 7;
      this.bubble.scale.set(b.w * k * far, b.h * k * far, 1);
      if (b.t > b.life) this.bubble.visible = false;
    }
  }

  #drop(p) { this.scene.remove(p.g); p.g.children.forEach((m) => m.geometry.dispose()); }

  clear() {
    this.sprites.forEach((p) => this.scene.remove(p.s));
    this.pieces.forEach((p) => this.#drop(p));
    this.sprites = []; this.pieces = [];
    this.bubble.visible = this.arrow.visible = false;
  }
}
