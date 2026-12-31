// The room: furniture, what blocks the way, and the things that can be knocked over.
import * as THREE from 'three';
import { copy, texture } from './assets.js';
import { ROOM, ITEMS, TOPS, SOLIDS } from './levels.js';
import { play } from './audio.js';

const DEG = Math.PI / 180;
const CELL = 0.2;
const WALL = 5.4, FRONT = 4.5; // tall walls and floor towards the player, for upright tablets

export class World {
  constructor(scene, fx) {
    this.scene = scene; this.fx = fx;
    this.group = new THREE.Group();
    scene.add(this.group);
    const map = texture('floor', 0, true), normal = texture('floor', 1);
    for (const t of [map, normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5.6); t.anisotropy = 8; }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2 + 0.2, ROOM.z * 2 + FRONT), new THREE.MeshStandardMaterial({ map, normalMap: normal, roughness: 0.75, color: '#ffe2bd' }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = FRONT / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    this.wallMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    this.trimMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
    const box = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.receiveShadow = true;
      scene.add(m);
    };
    const depth = ROOM.z * 2 + FRONT;
    box(ROOM.x * 2 + 0.6, WALL, 0.2, 0, WALL / 2, -ROOM.z - 0.1, this.wallMat);
    box(ROOM.x * 2, 0.16, 0.05, 0, 0.08, -ROOM.z + 0.02, this.trimMat);
    for (const s of [-1, 1]) {
      box(0.2, WALL, depth, s * (ROOM.x + 0.1), WALL / 2, FRONT / 2, this.wallMat);
      box(0.05, 0.16, depth, s * (ROOM.x - 0.02), 0.08, FRONT / 2, this.trimMat);
    }
  }

  build(level) {
    this.level = level;
    this.group.clear();
    this.items?.forEach((i) => this.scene.remove(i.obj));
    this.wallMat.color.set(level.wall);
    this.trimMat.color.set(level.trim);
    this.shapes = [];
    level.furniture.forEach(([slot, x, z, turn = 0], id) => {
      const o = copy(slot), def = TOPS[slot], solid = SOLIDS[slot];
      if (def) o.scale.set(...def.scale);
      o.position.set(x, 0, z);
      o.rotation.y = turn * DEG;
      this.group.add(o);
      const d = def ?? solid, swap = Math.abs(turn) === 90;
      this.shapes.push({ id, x, z, r: d.r, hw: swap ? d.hd : d.hw, hd: swap ? d.hw : d.hd, top: def ? def.top : solid.h, stand: !!def });
    });
    for (const [slot, x, y] of level.wallThings) {
      const o = copy(slot);
      o.position.set(x, y, -ROOM.z + (slot === 'curtains' ? 0.2 : 0.11));
      if (slot === 'window') {
        const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.05), new THREE.MeshBasicMaterial({ color: '#aee3ff' }));
        sky.position.set(0, 0.62, -0.05);
        o.add(sky);
      }
      this.group.add(o);
    }
    level.rugs.forEach(([x, z, s], i) => {
      const o = copy('rug');
      o.position.set(x, 0.002 + i * 0.002, z);
      o.scale.set(s, 1, s);
      this.group.add(o);
    });
    const [bx, bz] = level.bed;
    this.bed = { x: bx, z: bz, turn: 40 * DEG };
    const bed = copy('cat-bed');
    bed.scale.setScalar(2.3);
    bed.position.set(bx, 0, bz);
    bed.rotation.y = this.bed.turn;
    this.group.add(bed);
    this.items = level.items.map(([slot, on, dx, dz, turn]) => {
      const def = ITEMS[slot], shape = this.shapes[on], obj = new THREE.Group(), model = copy(slot);
      model.scale.setScalar(def.scale);
      const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      model.position.y = -size.y / 2;
      model.rotation.y = turn * DEG;
      obj.add(model);
      obj.position.set(shape.x + dx, shape.top + size.y / 2, shape.z + dz);
      this.scene.add(obj);
      return { slot, def, obj, h: size.y, state: 'rest', v: new THREE.Vector3(), axis: new THREE.Vector3(), spin: 0, shape, wobble: 0 };
    });
    this.#makeGrid();
  }

  inside(s, x, z, grow = 0) {
    const dx = x - s.x, dz = z - s.z;
    return s.r ? dx * dx + dz * dz < (s.r + grow) ** 2 : Math.abs(dx) < s.hw + grow && Math.abs(dz) < s.hd + grow;
  }

  /** The furniture top under a point that the cat can stand on, or null for the floor. */
  topAt(x, z, grow = 0) {
    let best = null;
    for (const s of this.shapes) if (s.stand && this.inside(s, x, z, grow) && (!best || s.top > best.top)) best = s;
    return best;
  }

  solidAt(x, z, grow = 0) { return this.shapes.some((s) => this.inside(s, x, z, grow)); }

  /** Pushes a point out of every piece of furniture higher than y. */
  pushOut(p, y, radius) {
    for (const s of this.shapes) {
      if (s.top <= y + 0.06 || !this.inside(s, p.x, p.z, radius)) continue;
      const dx = p.x - s.x, dz = p.z - s.z;
      if (s.r) {
        const d = Math.hypot(dx, dz) || 0.001, k = (s.r + radius) / d;
        p.x = s.x + dx * k; p.z = s.z + dz * k;
      } else {
        const px = s.hw + radius - Math.abs(dx), pz = s.hd + radius - Math.abs(dz);
        // Never out through a wall
        const okX = Math.abs(s.x + Math.sign(dx) * (s.hw + radius)) < ROOM.x - 0.2, okZ = s.z + Math.sign(dz) * (s.hd + radius) > -ROOM.z + 0.2;
        if ((px < pz && okX) || !okZ) p.x = s.x + Math.sign(dx || 1) * (s.hw + radius); else p.z = s.z + Math.sign(dz || 1) * (s.hd + radius);
      }
    }
    p.x = THREE.MathUtils.clamp(p.x, -ROOM.x + 0.3, ROOM.x - 0.3);
    p.z = THREE.MathUtils.clamp(p.z, -ROOM.z + 0.3, ROOM.z - 0.15);
  }

  get left() { return this.items.filter((i) => i.state === 'rest' || i.state === 'slide').length; }

  /** The way to the nearest edge something can fall over. */
  #edge(item) {
    const p = item.obj.position, dirs = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      for (let d = 0.05; d < 1.6; d += 0.05) {
        const px = p.x + x * d, pz = p.z + z * d;
        if (Math.abs(px) > ROOM.x - 0.2 || pz < -ROOM.z + 0.2) break;
        if (!this.topAt(px, pz)) { dirs.push([d, x, z]); break; }
      }
    }
    dirs.sort((a, b) => a[0] - b[0]);
    return dirs[0] ? new THREE.Vector3(dirs[0][1], 0, dirs[0][2]) : new THREE.Vector3(0, 0, 1);
  }

  /** A paw hits an item: it goes away from the cat, a bit towards the nearest edge. */
  swat(item, from) {
    const dir = item.obj.position.clone().sub(from).setY(0).normalize().addScaledVector(this.#edge(item), 0.9);
    if (dir.lengthSq() < 0.05) dir.copy(this.#edge(item));
    item.v.copy(dir.normalize().multiplyScalar(2.5));
    item.state = 'slide';
    item.wobble = 1;
  }

  /** The cat walks against items on the same top. */
  bump(cat, y, speed) {
    for (const i of this.items) {
      if (i.state !== 'rest' && i.state !== 'slide') continue;
      if (Math.abs(i.shape.top - y) > 0.12) continue;
      const p = i.obj.position, dx = p.x - cat.x, dz = p.z - cat.z, d = Math.hypot(dx, dz) || 0.001, gap = i.def.r + 0.17 - d;
      if (gap <= 0) continue;
      p.x += (dx / d) * gap; p.z += (dz / d) * gap;
      const push = Math.max(speed * 0.9, 0.6);
      i.v.set((dx / d) * push, 0, (dz / d) * push);
      if (i.state === 'rest') play(['clink1', 'clink2', 'clink3'][Math.floor(Math.random() * 3)], { volume: 0.35 });
      i.state = 'slide';
      i.wobble = Math.max(i.wobble, 0.4);
    }
  }

  update(dt, time, onFall, onLand) {
    for (const i of this.items) {
      const p = i.obj.position;
      if (i.state === 'slide') {
        p.addScaledVector(i.v, dt);
        i.v.multiplyScalar(Math.exp(-3.2 * dt));
        i.wobble *= Math.exp(-4 * dt);
        i.obj.rotation.z = Math.sin(time * 22) * 0.16 * i.wobble;
        for (const o of this.items) {
          if (o === i || (o.state !== 'rest' && o.state !== 'slide') || o.shape.top !== i.shape.top) continue;
          const dx = o.obj.position.x - p.x, dz = o.obj.position.z - p.z, d = Math.hypot(dx, dz) || 0.001, gap = o.def.r + i.def.r - d;
          if (gap <= 0) continue;
          o.obj.position.x += (dx / d) * gap; o.obj.position.z += (dz / d) * gap;
          const s = Math.max(0.5, i.v.length() * 0.8);
          o.v.set((dx / d) * s, 0, (dz / d) * s);
          i.v.multiplyScalar(0.6);
          if (o.state === 'rest') play('clink2', { volume: 0.4 });
          o.state = 'slide'; o.wobble = 0.5;
        }
        if (p.z < -ROOM.z + i.def.r) { p.z = -ROOM.z + i.def.r; i.v.z = Math.abs(i.v.z) * 0.4; }
        if (Math.abs(p.x) > ROOM.x - i.def.r) { p.x = Math.sign(p.x) * (ROOM.x - i.def.r); i.v.x *= -0.4; }
        const on = this.topAt(p.x, p.z);
        if (!on) {
          i.state = 'fall';
          const s = this.shapes.reduce((b, q) => (q.stand && this.inside(q, p.x, p.z, 0.3) ? q : b), i.shape);
          const out = s.r ? new THREE.Vector3(p.x - s.x, 0, p.z - s.z).normalize() : new THREE.Vector3(Math.abs(p.x - s.x) > s.hw ? Math.sign(p.x - s.x) : 0, 0, Math.abs(p.z - s.z) > s.hd ? Math.sign(p.z - s.z) : 0);
          i.v.addScaledVector(out, 0.8);
          i.v.y = 0.7;
          i.axis.set(i.v.z, 0, -i.v.x).normalize();
          i.spin = 4.5;
          onFall(i);
        } else if (i.v.lengthSq() < 0.004) { i.state = 'rest'; i.obj.rotation.z = 0; }
      } else if (i.state === 'fall') {
        i.v.y -= 9 * dt;
        p.addScaledVector(i.v, dt);
        p.x = THREE.MathUtils.clamp(p.x, -ROOM.x + 0.15, ROOM.x - 0.15); p.z = Math.max(p.z, -ROOM.z + 0.15);
        if (i.spin) i.obj.rotateOnWorldAxis(i.axis, i.spin * dt);
        const rest = i.landed ? Math.min(i.h / 2, i.def.r * 0.8) : i.h * 0.3;
        if (p.y < rest && i.v.y < 0) {
          p.y = rest;
          if (i.def.breaks) {
            this.fx.shatter(i.obj, i.v);
            this.scene.remove(i.obj);
            i.state = 'done';
            onLand(i, true);
          } else if (i.v.y < -1.1) {
            if (!i.landed) onLand(i, false);
            i.landed = true;
            i.v.y *= -0.36; i.v.x *= 0.55; i.v.z *= 0.55; i.spin *= 0.6;
          } else i.state = 'done';
        }
      }
    }
  }

  // ---- Grandma's way around the furniture ----
  #makeGrid() {
    this.cols = Math.round((ROOM.x * 2) / CELL); this.rows = Math.round((ROOM.z * 2) / CELL);
    this.grid = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const [x, z] = this.#at(c, r);
      const bed = Math.hypot(x - this.bed.x, z - this.bed.z) < 0.75;
      this.grid[r * this.cols + c] = bed || this.solidAt(x, z, 0.27) || Math.abs(x) > ROOM.x - 0.3 || z < -ROOM.z + 0.3 || z > ROOM.z - 0.2 ? 1 : 0;
    }
  }
  #at(c, r) { return [(c + 0.5) * CELL - ROOM.x, (r + 0.5) * CELL - ROOM.z]; }
  #cell(x, z) {
    const c = THREE.MathUtils.clamp(Math.floor((x + ROOM.x) / CELL), 0, this.cols - 1), r = THREE.MathUtils.clamp(Math.floor((z + ROOM.z) / CELL), 0, this.rows - 1);
    return [c, r];
  }
  #free(c, r) { return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.grid[r * this.cols + c]; }
  #nearestFree(x, z) {
    const [c, r] = this.#cell(x, z);
    let best = null, bd = Infinity;
    for (let k = 0; k < 12; k++) {
      for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== k || !this.#free(c + i, r + j)) continue;
        const [px, pz] = this.#at(c + i, r + j), d = Math.hypot(px - x, pz - z);
        if (d < bd) { bd = d; best = [c + i, r + j]; }
      }
      if (best && bd < k * CELL) break;
    }
    return best ?? [c, r];
  }
  clear(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08);
    for (let i = 1; i <= n; i++) if (!this.#free(...this.#cell(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n))) return false;
    return true;
  }
  /** The next point to walk to on the shortest way there, or null when already as near as can be. */
  route(ax, az, bx, bz) {
    const s = this.#nearestFree(ax, az), e = this.#nearestFree(bx, bz), W = this.cols, start = s[1] * W + s[0], goal = e[1] * W + e[0];
    if (start === goal) return null;
    const dist = new Float32Array(W * this.rows).fill(Infinity), from = new Int32Array(W * this.rows).fill(-1), open = [goal];
    dist[goal] = 0;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur === start) break;
      const c = cur % W, r = (cur - c) / W;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if ((!i && !j) || !this.#free(c + i, r + j) || (i && j && (!this.#free(c + i, r) || !this.#free(c, r + j)))) continue;
        const n = (r + j) * W + c + i, d = dist[cur] + (i && j ? 1.414 : 1);
        if (d < dist[n]) { if (dist[n] === Infinity) open.push(n); dist[n] = d; from[n] = cur; }
      }
    }
    if (from[start] < 0) return null;
    let point = null;
    for (let n = from[start], k = 0; n >= 0 && k < 200; n = n === goal ? -1 : from[n], k++) {
      const [x, z] = this.#at(n % W, Math.floor(n / W));
      if (point && !this.clear(ax, az, x, z)) break;
      point = [x, z];
    }
    return point;
  }
}
