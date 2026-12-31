// The cat: the kitten's head on the four-legged body from the same kit.
// Both files stay as they came; they are cut and given bones here, so a new model can go in later.
import * as THREE from 'three';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** A copy of the geometry with only the triangles whose three corners pass keep(x, y, z). */
function cutGeometry(geometry, keep) {
  const pos = geometry.attributes.position, index = geometry.index.array, out = [];
  const ok = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) ok[i] = keep(pos.getX(i), pos.getY(i), pos.getZ(i)) ? 1 : 0;
  for (let i = 0; i < index.length; i += 3) {
    if (ok[index[i]] && ok[index[i + 1]] && ok[index[i + 2]]) out.push(index[i], index[i + 1], index[i + 2]);
  }
  const g = geometry.clone();
  g.setIndex(out);
  return g;
}

function bakedMeshes(scene) {
  // Their textures are many small islands: smaller mip levels let the gaps between them show as lines.
  scene.traverse((o) => {
    for (const t of [o.material?.map, o.material?.normalMap]) if (t) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
  });
  scene.updateMatrixWorld(true);
  const list = [];
  scene.traverse((o) => { if (o.isMesh) list.push({ geometry: o.geometry.clone().applyMatrix4(o.matrixWorld), material: o.material }); });
  return list;
}

const HIP = 0.25, KNEE = 0.12;
const LEGS = [
  { name: 'fl', x: 0.085, z: 0.085 }, { name: 'fr', x: -0.085, z: 0.085 },
  { name: 'bl', x: 0.085, z: -0.27 }, { name: 'br', x: -0.085, z: -0.27 },
];
const LEG_MID = -0.09;
const TAIL = [[0.36, -0.33], [0.44, -0.365], [0.52, -0.395]];
const HEAD = [0, 0.43, 0.13];

export class Cat {
  constructor(headScene, bodyScene) {
    this.root = new THREE.Group();
    this.phase = 0; this.time = 0; this.swat = 0; this.swatSide = 1;
    this.pose = 'stand'; this.sit = 0; this.nap = 0; this.air = 0; this.squash = 0;
    this.#buildBody(bakedMeshes(bodyScene)[0]);
    this.#buildHead(bakedMeshes(headScene));
  }

  #buildBody({ geometry, material }) {
    // Take off the dog's head and ears: all that is in front of a plane through the neck.
    const g = cutGeometry(geometry, (x, y, z) => {
      if (z * 0.82 + (y - 0.36) * 0.57 > 0.125) return false;
      return !(Math.abs(x) > 0.131 && y > 0.27 && z > -0.02);
    });
    const bones = [new THREE.Bone()];
    const body = bones[0];
    body.position.set(0, HIP, LEG_MID);
    const add = (parent, x, y, z) => {
      const b = new THREE.Bone(), p = new THREE.Vector3();
      for (let q = parent; q; q = q.parent) p.add(q.position);
      b.position.set(x, y, z).sub(p);
      parent.add(b); bones.push(b);
      return b;
    };
    this.legs = LEGS.map((l) => { const hip = add(body, l.x, HIP, l.z); return { hip, knee: add(hip, l.x, KNEE, l.z), ...l }; });
    this.tail = [];
    let last = body;
    for (const [y, z] of TAIL) this.tail.push(last = add(last, 0, y, z));
    this.head = add(body, ...HEAD);
    this.body = body;

    const pos = g.attributes.position, idx = new Uint16Array(pos.count * 4), wt = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), o = i * 4;
      const tail = smooth(-0.31, -0.36, z) * smooth(0.31, 0.37, y);
      if (tail > 0) {
        const t = smooth(0.4, 0.5, y), hi = y > 0.45;
        idx.set([0, hi ? 7 + 3 : 7 + 2, hi ? 7 + 4 : 7 + 3, 0], o);
        const k = hi ? smooth(0.45, 0.56, y) : t;
        wt.set([1 - tail, tail * (1 - k), tail * k, 0], o);
      } else {
        const front = z > LEG_MID, left = x > 0, leg = (front ? 0 : 2) + (left ? 0 : 1);
        const w = smooth(0.285, 0.17, y) * smooth(0.0, 0.03, Math.abs(x)) * Math.max(smooth(0.13, 0.06, Math.abs(z - LEGS[leg].z)), smooth(0.13, 0.09, y)), k = smooth(0.15, 0.09, y);
        idx.set([0, 1 + leg * 2, 2 + leg * 2, 0], o);
        wt.set([1 - w, w * (1 - k), w * k, 0], o);
      }
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4));
    const mesh = new THREE.SkinnedMesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.rig = new THREE.Group();
    this.rig.add(mesh, body);
    this.root.add(this.rig);
    this.rig.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones));
    this.rest = bones.map((b) => b.position.clone());
    this.bones = bones;
  }

  #buildHead(parts) {
    // Only the kitten's head: above a plane under the chin, and nothing of the yarn.
    const c = [0, 0.158, 0.035];
    const group = new THREE.Group();
    for (const { geometry, material } of parts) {
      const g = cutGeometry(geometry, (x, y, z) => {
        const dx = x - c[0], dy = y - c[1], dz = z - c[2];
        if (dy < 0.03 && dx * dx * 0.7 + dy * dy + dz * dz > 0.0109) return false;
        return dy + dz * 0.5 > -0.085;
      });
      g.translate(-c[0], -c[1], -c[2]);
      const m = new THREE.Mesh(g, material);
      m.castShadow = true;
      group.add(m);
    }
    group.scale.setScalar(2.05);
    group.position.set(0, 0.07, 0.05);
    this.head.add(group);
    this.headMesh = group;
  }

  /** speed in m/s; the pose follows from what the cat is doing. */
  update(dt, speed, { air = false, vy = 0, sit = false, nap = false } = {}) {
    this.time += dt;
    const t = this.time, run = Math.min(1, speed / 2.6);
    this.phase += dt * (5 + speed * 4.6) * (speed > 0.1 ? 1 : 0);
    this.sit = damp(this.sit, sit && speed < 0.1 && !air ? 1 : 0, 9, dt);
    this.nap = damp(this.nap, nap ? 1 : 0, 6, dt);
    this.air = damp(this.air, air ? 1 : 0, 16, dt);
    this.moving = damp(this.moving ?? 0, speed > 0.1 && !air ? Math.max(0.45, run) : 0, 12, dt);
    this.squash = damp(this.squash, 0, 9, dt);
    this.swat = Math.max(0, this.swat - dt * 3.6);

    const p = this.phase, amp = this.moving * 0.85, still = 1 - Math.min(1, this.moving + this.air);
    this.legs.forEach(({ hip, knee, name }, i) => {
      const s = Math.sin(p + (i === 0 || i === 3 ? 0 : Math.PI)), front = i < 2;
      let h = s * amp, k = Math.max(0, Math.cos(p + (i === 0 || i === 3 ? 0 : Math.PI))) * amp * 0.9;
      const jump = front ? -1.0 : 1.0;
      h = h * (1 - this.air) + jump * this.air * (vy > 0 ? 1 : 0.35);
      k = k * (1 - this.air) + 0.3 * this.air;
      if (!front) { h += this.sit * -1.15; k += this.sit * 0.5; } else h += this.sit * -0.42;
      h += this.nap * (front ? -1.45 : -1.4); k += this.nap * (front ? 0.1 : 0.2);
      if (front && (name === 'fl') === (this.swatSide > 0) && this.swat > 0) {
        const w = Math.sin(this.swat * Math.PI);
        h = h * (1 - w) - 1.75 * w; k *= 1 - w;
      }
      hip.rotation.x = h; knee.rotation.x = k;
    });
    const bob = Math.abs(Math.sin(p)) * 0.035 * this.moving + Math.sin(t * 2.2) * 0.004 * still;
    this.body.position.y = this.rest[0].y + bob - this.nap * 0.15 - this.sit * 0.035;
    this.body.position.z = this.rest[0].z;
    this.body.rotation.x = Math.sin(p * 2) * 0.05 * this.moving - this.sit * 0.42 + this.air * (vy > 0 ? -0.35 : 0.25);
    this.body.rotation.z = Math.sin(p) * 0.04 * this.moving;
    this.tail.forEach((b, i) => {
      b.rotation.z = Math.sin(t * (2.1 + run * 6) - i * 0.8) * (0.2 + 0.08 * i) * (1 - this.nap * 0.7);
      b.rotation.x = -0.12 * run + Math.sin(t * 1.3 - i) * 0.05 + this.nap * -0.5;
    });
    this.head.rotation.x = -this.body.rotation.x * 0.9 + Math.sin(t * 1.7) * 0.03 * still + this.nap * 0.35;
    this.head.rotation.z = Math.sin(t * 0.9) * 0.07 * still + this.nap * 0.25;
    this.head.rotation.y = Math.sin(t * 0.6) * 0.18 * still * (1 - this.nap);
    const q = this.squash;
    this.rig.scale.set(1 + q * 0.18, 1 - q * 0.28, 1 + q * 0.18);
  }

  hit(side = 1) { this.swat = 1; this.swatSide = side; }
}
