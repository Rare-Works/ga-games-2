// Puffs, stars and sparks: small pictures that always face the camera, drawn in a few batches.
import * as THREE from 'three';
import { fx } from './assets.js';

export class Particles {
  constructor(scene) {
    this.sets = {};
    for (const [name, max] of [['puff', 160], ['star', 120], ['spark', 60], ['circle', 120]]) {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fx[name], transparent: true, depthWrite: false, opacity: name === 'puff' ? 0.85 : 1 }), max);
      m.frustumCulled = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.renderOrder = 5; scene.add(m);
      this.sets[name] = { m, max, list: [] };
    }
    this.d = new THREE.Object3D(); this.c = new THREE.Color();
  }
  add(name, x, y, z, o = {}) {
    const s = this.sets[name]; if (s.list.length >= s.max) s.list.shift();
    s.list.push({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, size: 1, grow: 0, life: 0.6, age: 0, color: 0xffffff, turn: Math.random() * 6, ...o });
  }
  burst(name, x, y, z, n, o = {}, spread = 5) {
    for (let i = 0; i < n; i++) this.add(name, x, y, z, { ...o, vx: (Math.random() - 0.5) * spread * 2, vz: (Math.random() - 0.5) * spread * 2, vy: Math.random() * spread + 1, size: (o.size || 0.6) * (0.6 + Math.random() * 0.8), color: Array.isArray(o.color) ? o.color[i % o.color.length] : (o.color ?? 0xffffff) });
  }
  clear() { for (const s of Object.values(this.sets)) s.list.length = 0; }
  update(dt, camera) {
    for (const s of Object.values(this.sets)) {
      s.list = s.list.filter((p) => (p.age += dt) < p.life);
      s.m.count = s.list.length;
      s.list.forEach((p, i) => {
        p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const k = p.age / p.life, size = (p.size + p.grow * p.age) * Math.min(1, (1 - k) * 2.2);
        this.d.position.set(p.x, Math.max(0.1, p.y), p.z); this.d.quaternion.copy(camera.quaternion); this.d.rotateZ(p.turn + p.age); this.d.scale.setScalar(size); this.d.updateMatrix();
        s.m.setMatrixAt(i, this.d.matrix); s.m.setColorAt(i, this.c.setHex(p.color));
      });
      s.m.instanceMatrix.needsUpdate = true; if (s.m.instanceColor) s.m.instanceColor.needsUpdate = true;
    }
  }
}
