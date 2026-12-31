// Builds an island: ground, shore, sea, trees and rocks, and what blocks the way.
import * as THREE from 'three';
import { prop, scatter, texture } from './assets.js';

export const RADIUS = 30;

function random(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function tiled(name, repeat) {
  const t = texture(name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

export class Island {
  constructor(info, index) {
    this.info = info;
    this.group = new THREE.Group();
    this.blocks = []; // {x, z, r}
    this.own = [];
    const rand = random(77 + index * 1313);

    const keep = (geometry, material) => {
      this.own.push(geometry, material);
      const mesh = new THREE.Mesh(geometry, material);
      this.group.add(mesh);
      return mesh;
    };

    const ground = keep(new THREE.CircleGeometry(RADIUS, 72), new THREE.MeshLambertMaterial({ map: tiled(info.ground, 9), color: '#e4e8dc' }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;

    // The shore slopes from the ground into the sea, a little uneven
    const shoreGeo = new THREE.CylinderGeometry(RADIUS, RADIUS + 5.5, 1.6, 72, 3, true);
    const p = shoreGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0.79) continue;
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const f = 1 + 0.025 * Math.sin(a * 5 + index) + 0.02 * Math.sin(a * 11);
      p.setX(i, p.getX(i) * f);
      p.setZ(i, p.getZ(i) * f);
    }
    shoreGeo.computeVertexNormals();
    const shore = keep(shoreGeo, new THREE.MeshLambertMaterial({ color: info.shore }));
    shore.position.y = -0.8;
    shore.receiveShadow = true;

    this.seaMap = tiled(info.sea, 34);
    const sea = keep(new THREE.CircleGeometry(170, 48), new THREE.MeshBasicMaterial({ map: this.seaMap }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -1.15;

    // Where the eggs stand: spread around, the start (south) stays free
    const n = info.eggs.length;
    this.start = new THREE.Vector3(0, 0, info.boss ? 20 : 19);
    this.nests = info.eggs.map((_, i) => {
      const a = Math.PI * (n === 2 ? 1 + i : 0.93 + i * 0.57) + (rand() - 0.5) * 0.12;
      return new THREE.Vector3(Math.cos(a) * 19, 0, Math.sin(a) * 19);
    });

    const taken = [
      { x: this.start.x, z: this.start.z, r: 6 },
      ...this.nests.map((v) => ({ x: v.x, z: v.z, r: 6.5 })),
      { x: 0, z: 0, r: info.boss ? 13 : 4 },
    ];
    for (const [slot, count, height, block] of info.props) {
      const places = [];
      for (let tries = 0; places.length < count && tries < count * 30; tries++) {
        // Big things mostly near the edge, so the middle stays open to run in
        const edge = block && rand() < 0.72;
        const r = edge ? RADIUS - 1.2 - rand() * 4.5 : Math.sqrt(rand()) * (RADIUS - 2);
        const a = rand() * Math.PI * 2;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const gap = block ? block + (edge ? 0.5 : 2.2) : 0.3;
        if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < (block ? t.r : Math.min(t.r, 1.4)) + gap)) continue;
        // Nothing tall right in front of the camera on the south edge
        if (height > 3 && z > 20) continue;
        const size = 0.82 + rand() * 0.4;
        places.push({ x, z, turn: rand() * Math.PI * 2, size });
        if (block) {
          taken.push({ x, z, r: block });
          this.blocks.push({ x, z, r: block * size });
        }
      }
      this.group.add(scatter(slot, height, places));
    }

    if (info.volcano) {
      const v = prop('volcano', 34);
      v.position.set(6, -2, -62);
      this.group.add(v);
    }
  }

  update(time) { this.seaMap.offset.set(Math.sin(time * 0.2) * 0.25, time * 0.025); }

  // Pushes a round thing out of trees and rocks and keeps it on the island.
  collide(pos, r, edge = RADIUS - 0.4) {
    for (const b of this.blocks) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const d = Math.hypot(dx, dz);
      const min = b.r + r;
      if (d < min && d > 0.0001) {
        pos.x = b.x + (dx / d) * min;
        pos.z = b.z + (dz / d) * min;
      }
    }
    const d = Math.hypot(pos.x, pos.z);
    if (d > edge - r) {
      pos.x *= (edge - r) / d;
      pos.z *= (edge - r) / d;
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const o of this.own) o.dispose();
    this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  }
}
