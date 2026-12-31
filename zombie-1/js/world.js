// Builds one room at a time in the current look, and owns the lamps.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROOMS } from './layout.js';

const RAD = Math.PI / 180;
const SPOTS = 2, POINTS = 2;
const glowDot = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.1, 'rgba(255,255,255,.6)'); r.addColorStop(0.25, 'rgba(255,255,255,.12)'); r.addColorStop(0.55, 'rgba(255,255,255,.02)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

export class World {
  constructor(renderer) {
    this.scene = new THREE.Scene();
    this.env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.sky = new THREE.HemisphereLight();
    this.flash = new THREE.DirectionalLight(0xbfd0ff, 0);
    this.flash.position.set(-4, 7, 5);
    this.muzzle = new THREE.PointLight(0xffd9a0, 0, 9, 1.6);
    this.lantern = new THREE.PointLight(0xffffff, 1, 6.5, 1.7);
    this.scene.add(this.sky, this.flash, this.flash.target, this.muzzle, this.lantern);
    this.spots = Array.from({ length: SPOTS }, () => {
      const l = new THREE.SpotLight(0xffffff, 0, 16, 1, 1, 1.3);
      l.castShadow = true;
      l.shadow.mapSize.set(1024, 1024);
      l.shadow.camera.near = 0.3;
      l.shadow.bias = -0.0008;
      l.shadow.normalBias = 0.03;
      this.scene.add(l, l.target);
      return l;
    });
    this.points = Array.from({ length: POINTS }, () => {
      const l = new THREE.PointLight(0xffffff, 0, 8, 1.5);
      this.scene.add(l);
      return l;
    });
    this.surfaces = {};
    this.lightning = 0;
  }

  setLook(assets) {
    this.assets = assets;
    this.look = assets.look;
    const { fog, ambient, env, hero } = this.look;
    this.scene.background = new THREE.Color(fog[0]);
    this.scene.fog = new THREE.FogExp2(fog[0], fog[1]);
    this.scene.environment = env ? this.env : null;
    this.scene.environmentIntensity = env;
    this.sky.color.set(ambient[0]);
    this.sky.groundColor.set(ambient[1]);
    this.sky.intensity = ambient[2];
    this.lantern.color.set(hero[0]);
    this.lantern.intensity = hero[1];
    for (const l of this.spots) l.angle = this.look.spread;
  }

  surface(slot, size, extra) {
    const key = `${this.assets.id}|${slot}|${size}|${JSON.stringify(extra || {})}`;
    return (this.surfaces[key] ||= this.assets.surface(slot, size, extra));
  }

  // Floors are darker and dull, or every lamp shows up in them as a white spot.
  floor(slot, size) {
    const m = this.surface(slot, size, { color: this.look.floor });
    m.roughnessMap = null;
    return m;
  }

  texture(name) {
    const own = this.assets.textures;
    if (own[name]) return name;
    return { 'tex-floor-hall': 'tex-floor', 'tex-floor-end': own['tex-floor-room'] ? 'tex-floor-room' : 'tex-floor', 'tex-wall-end': own['tex-panel'] ? 'tex-panel' : 'tex-wall-hall', 'tex-panel': 'tex-wall-hall' }[name];
  }

  build(id) {
    if (this.room) {
      this.scene.remove(this.room);
      this.room.traverse((o) => { if (o.userData.own) o.geometry.dispose(); });
    }
    const plan = ROOMS[id];
    this.plan = plan;
    this.room = new THREE.Group();
    this.spotsById = {};
    this.boxes = [{ x0: -9, x1: 0, z0: -9, z1: 99 }, { x0: plan.w, x1: 99, z0: -9, z1: 99 }, { x0: -9, x1: 99, z0: -9, z1: 0 }, { x0: -9, x1: 99, z0: plan.d, z1: 99 }];
    this.solids = [];
    this.spin = null;
    this[{ panelled: 'shellPanelled', tiled: 'shellTiled', modules: 'shellModules' }[this.look.shell]](plan);
    for (const s of plan.spots) this.addSpot(s);
    this.addPictures(plan);
    this.doors = {};
    for (const d of plan.doors) this.addDoor(d);
    this.lamps = plan.lights.map((l, i) => this.addLamp(l, i, plan));
    this.scene.add(this.room);
    this.room.updateMatrixWorld(true);
  }

  // A flat panel with UVs in metres.
  panel(w, h, material, x, y, z, rx, ry) {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    const m = new THREE.Mesh(g, material);
    m.userData.own = true;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.receiveShadow = true;
    this.room.add(m);
    return m;
  }

  // The same strip on all four walls.
  band({ w, d }, y, h, material, gap = 0) {
    this.panel(w, h, material, w / 2, y + h / 2, gap, 0, 0);
    this.panel(w, h, material, w / 2, y + h / 2, d - gap, 0, Math.PI);
    this.panel(d, h, material, gap, y + h / 2, d / 2, 0, Math.PI / 2);
    this.panel(d, h, material, w - gap, y + h / 2, d / 2, 0, -Math.PI / 2);
  }

  rail(plan, y, h, t, material) {
    const { w, d } = plan;
    for (const [sx, sz, x, z] of [[w, t, w / 2, t / 2], [w, t, w / 2, d - t / 2], [t, d, t / 2, d / 2], [t, d, w - t / 2, d / 2]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), material);
      m.userData.own = true;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.room.add(m);
    }
  }

  shellPanelled(plan) {
    const { w, d, h } = plan;
    this.panel(w, d, this.floor(this.texture(plan.floor), 2.2), w / 2, 0, d / 2, -Math.PI / 2, 0);
    this.panel(w, d, this.surface('tex-ceiling', 2.4, { color: 0x8a8078 }), w / 2, h, d / 2, Math.PI / 2, 0);
    const paper = this.texture(plan.wall);
    this.band(plan, 0, h, this.surface(paper, paper === 'tex-panel' ? 2.4 : 1.7));
    if (paper !== 'tex-panel') this.band(plan, 0, 1.15, this.surface('tex-panel', 1.15), 0.03);
    const wood = this.surface('tex-panel', 3, { color: 0x6a4a34 });
    this.rail(plan, 0.09, 0.18, 0.08, wood);
    this.rail(plan, 1.17, 0.07, 0.09, wood);
    this.rail(plan, h - 0.1, 0.2, 0.16, wood);
    if (plan.carpet) this.carpet(plan.carpet, 2.4);
  }

  carpet([x, z, w, d], size) {
    this.panel(w, d, this.floor('tex-carpet', size), x, 0.012, z, -Math.PI / 2, 0);
  }

  shellTiled(plan) {
    const { w, d, h } = plan;
    const floor = plan === ROOMS.hall || plan === ROOMS.corridor ? 'tex-floor' : 'tex-floor-room';
    this.panel(w, d, this.floor(floor, 2), w / 2, 0, d / 2, -Math.PI / 2, 0);
    this.panel(w, d, this.surface('tex-ceiling', 2), w / 2, h, d / 2, Math.PI / 2, 0);
    // The last room's rust is so red that it reads as blood: pulled towards brown.
    const tint = plan === ROOMS.final ? { color: 0x688a5c } : {};
    this.band(plan, 0, h, this.surface(this.texture(plan.wall), 2, tint));
    this.rail(plan, 0.08, 0.16, 0.04, new THREE.MeshLambertMaterial({ color: 0x24281c }));
  }

  shellModules(plan) {
    const { w, d, h } = plan;
    const parts = {};
    const add = (slot, x, y, z, yaw, sx, sy, sz) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(sx, sy, sz));
      (parts[slot] ||= []).push(m);
    };
    const side = (length, place, seed) => {
      const n = Math.max(1, Math.round(length / 2)), step = length / n;
      for (let i = 0; i < n; i++) {
        const roll = (i * 7 + seed * 5) % 9;
        const slot = roll === 0 ? 'wall-window' : roll === 4 ? 'wall-banner' : roll === 6 || roll === 2 ? 'wall-pillar' : 'wall';
        place(slot, (i + 0.5) * step, step);
      }
    };
    const depth = 0.7;
    side(w, (s, t, k) => add(s, t, 0, -0.08, 0, k, h, depth), 1);
    side(w, (s, t, k) => add(s, t, 0, d + 0.08, Math.PI, k, h, depth), 2);
    side(d, (s, t, k) => add(s, -0.08, 0, t, Math.PI / 2, k, h, depth), 3);
    side(d, (s, t, k) => add(s, w + 0.08, 0, t, -Math.PI / 2, k, h, depth), 4);
    const nx = Math.round(w / 1.5), nz = Math.round(d / 1.5);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      add((i * 3 + j * 5) % 7 < 2 ? 'floor' : 'floor-plain', (i + 0.5) * w / nx, -0.3, (j + 0.5) * d / nz, 0, w / nx, 1, d / nz);
    }
    for (const [slot, list] of Object.entries(parts)) {
      const source = this.assets.models[slot].scene;
      const dark = this.dim(slot);
      source.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(source), lift = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, slot.startsWith('floor') ? 0.3 - box.max.y : -box.min.y, slot.startsWith('floor') ? -(box.min.z + box.max.z) / 2 : 0);
      source.traverse((o) => {
        if (!o.isMesh) return;
        const many = new THREE.InstancedMesh(o.geometry, dark, list.length);
        list.forEach((m, i) => many.setMatrixAt(i, m.clone().multiply(lift).multiply(o.matrixWorld)));
        many.receiveShadow = true;
        many.frustumCulled = false;
        this.room.add(many);
      });
    }
    const roof = new THREE.MeshStandardMaterial({ color: 0x2b3640, roughness: 0.8 });
    this.panel(w, d, roof, w / 2, h, d / 2, Math.PI / 2, 0);
    for (let x = 1.5; x < w; x += 3) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, d), roof);
      beam.userData.own = true;
      beam.position.set(x, h - 0.12, d / 2);
      this.room.add(beam);
    }
    this.addStars(plan);
  }

  // The kit is painted for daylight: a darker coat for walls and floors, shared by all rooms.
  dim(slot) {
    this.coats ||= {};
    const kind = slot.startsWith('floor') ? 'floor' : 'wall';
    if (!this.coats[kind]) {
      let paint;
      this.assets.models[slot].scene.traverse((o) => { if (o.isMesh) paint ||= o.material; });
      this.coats[kind] = paint.clone();
      this.coats[kind].color.set(kind === 'floor' ? this.look.floor : 0x8a94a4);
      this.coats[kind].roughness = 0.9;
    }
    return this.coats[kind];
  }

  addStars({ w, d, h }) {
    const at = [];
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2;
      at.push(w / 2 + Math.cos(a) * (w / 2 + 6 + Math.random() * 5), Math.random() * (h + 6) - 3, d / 2 + Math.sin(a) * (d / 2 + 6 + Math.random() * 5));
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe8ff, size: 0.06, fog: false }));
    stars.userData.own = true;
    this.room.add(stars);
  }

  addSpot(s) {
    const slot = s.slot[this.assets.id];
    const prop = this.assets.prop(slot, s.w, s.d, s.h);
    prop.rotation.y = s.r * RAD;
    prop.position.set(s.x, 0, s.z);
    this.room.add(prop);
    prop.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(prop);
    this.spotsById[s.id] = { spot: s, slot, prop, box, top: box.max.y };
    this.boxes.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, tall: box.max.y > 1.45 });
    this.solids.push(prop);
    if (this.look.fix[slot]?.books) this.addBooks(prop, s);
    if (s.id === 'lever') prop.traverse((o) => { if (o.name === 'turns') this.spin = o; });
  }

  // Books on the boards of an empty bookcase, a little different for each one.
  addBooks(prop, s) {
    const ray = new THREE.Raycaster(new THREE.Vector3(s.x, 3, s.z), new THREE.Vector3(0, -1, 0));
    const boards = ray.intersectObject(prop, true).filter((h) => h.face.normal.y > 0.5 && h.point.y > 0.05).map((h) => h.point.y).slice(1);
    boards.forEach((y, i) => [-0.29, 0.29].forEach((dx, j) => {
      if ((i * 5 + j * 3 + Math.round(s.x * 3)) % 4 === 0) return;
      const row = this.assets.prop('books', 0.54, 0.2, 0.22);
      row.position.set(dx, y, 0.03);
      prop.add(row);
    }));
  }

  // The height of whatever is straight below this point, so things lie on tables and not inside them.
  topAt(x, z) {
    this.ray ||= new THREE.Raycaster();
    this.ray.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0));
    const hit = this.ray.intersectObjects(this.solids, true)[0];
    return hit ? hit.point.y : 0;
  }

  place(p) {
    if (!p.on) return { x: p.x, z: p.z };
    const { x, z } = this.spotsById[p.on].spot;
    return { x: x + (p.dx || 0), z: z + (p.dz || 0) };
  }

  addPictures(plan) {
    const look = this.assets.id;
    const slot = { manor: 'picture', station: 'screen', ward: 'board' }[look];
    plan.pictures.forEach(([a, b, side], i) => {
      if (look === 'ward' && i % 2) return;
      const pic = this.assets.prop(slot, 1.1, 0.5, look === 'manor' ? 0.95 : 0.8);
      const off = look === 'station' ? 0.4 : 0.09;
      const y = look === 'station' ? 1.75 : 1.55;
      if (side === 'n') pic.position.set(a, y, off);
      if (side === 'w') { pic.position.set(off, y, b); pic.rotation.y = Math.PI / 2; }
      if (side === 'e') { pic.position.set(plan.w - off, y, b); pic.rotation.y = -Math.PI / 2; }
      this.room.add(pic);
    });
  }

  addDoor(d) {
    const { w, h } = this.look.door;
    const model = this.assets.prop('door', w, 0.5, h);
    const hinge = new THREE.Group();
    const frame = new THREE.Group();
    const inset = this.look.shell === 'modules' ? 0.34 : 0.03;
    const pos = { n: [d.x, inset], s: [d.x, this.plan.d - inset], w: [inset, d.z], e: [this.plan.w - inset, d.z] }[d.side];
    const yaw = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[d.side];
    frame.position.set(pos[0], 0, pos[1]);
    frame.rotation.y = yaw;
    const thick = new THREE.Box3().setFromObject(model).max.z;
    hinge.position.set(-w / 2, 0, 0.09 - thick);
    model.position.x = w / 2;
    hinge.add(model);
    // What you see when it opens: dark, or for the way out a pale light.
    const beyond = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.97), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
    beyond.userData.own = true;
    // The station hatch has a window in it, so there the dark is always behind the glass.
    const hatch = this.look.shell === 'modules';
    beyond.position.set(0, h / 2, hatch ? 0.05 - thick * 2 : 0.01);
    beyond.visible = hatch;
    frame.add(beyond, hinge);
    if (this.look.shell === 'panelled') this.doorFrame(frame, w, h);
    this.room.add(frame);
    this.doors[d.id] = { plan: d, hinge, frame, beyond };
  }

  doorFrame(frame, w, h) {
    const wood = this.surface('tex-panel', 3, { color: 0x7a563c });
    for (const [sx, sy, x, y] of [[0.14, h + 0.14, -w / 2 - 0.07, h / 2 + 0.07], [0.14, h + 0.14, w / 2 + 0.07, h / 2 + 0.07], [w + 0.4, 0.16, 0, h + 0.1]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.2), wood);
      m.userData.own = true;
      m.position.set(x, y, 0.03);
      m.castShadow = m.receiveShadow = true;
      frame.add(m);
    }
  }

  // 0 shut, 1 open.
  swing(door, k) {
    door.hinge.rotation.y = -k * 1.75;
    door.beyond.visible = true;
    if (door.plan.exit) door.beyond.material.color.set({ manor: 0x9fb4d8, station: 0xdff6ff, ward: 0xd8d4a8 }[this.assets.id]).multiplyScalar(Math.min(1, k * 6));
  }

  addLamp(l, i, plan) {
    const spot = l.on && this.spotsById[l.on].spot;
    const x = (spot ? spot.x : l.x) + (l.dx || 0), z = spot ? spot.z : l.z;
    const lamp = { ...l, x, z, seed: i * 17.3 + 1, parts: [], level: 1 };
    const color = new THREE.Color(this.look.colors[l.c]);
    if (l.kind === 'spot') {
      lamp.light = this.spots[plan.lights.filter((o, j) => j < i && o.kind === 'spot').length];
      lamp.light.position.set(x, plan.h - (l.fixture ? 0.75 : 0.15), z);
      lamp.light.target.position.set(x + 0.01, 0, z);
      lamp.base = 62 * l.p * this.look.power;
      if (l.fixture) this.addFixture(lamp, plan, color);
    } else {
      lamp.light = this.points[plan.lights.filter((o, j) => j < i && o.kind === 'point').length];
      lamp.light.position.set(x, l.y, z + (l.dz || 0));
      lamp.base = 13 * l.p * this.look.power;
      this.addTableLamp(lamp, color);
    }
    lamp.light.color.copy(color);
    return lamp;
  }

  dot(lamp, x, y, z, size, color) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    this.room.add(s);
    lamp.parts.push(s.material);
  }

  addFixture(lamp, plan, color) {
    if (this.look.shell === 'modules') {
      const mat = new THREE.MeshBasicMaterial({ color });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 0.22), mat);
      strip.userData.own = true;
      strip.position.set(lamp.x, plan.h - 0.28, lamp.z);
      this.room.add(strip);
      lamp.parts.push(mat);
      return;
    }
    const manor = this.look.shell === 'panelled';
    const model = this.assets.prop('ceiling-lamp', 1.5, 1.5, manor ? 1.2 : 0.2);
    model.position.set(lamp.x, plan.h - (manor ? 0 : 0.02), lamp.z);
    model.traverse((o) => { o.castShadow = false; });
    this.room.add(model);
    if (manor) for (let i = 0; i < 6; i++) this.dot(lamp, lamp.x + Math.cos(i * 1.047) * 0.36, plan.h - 0.82, lamp.z + Math.sin(i * 1.047) * 0.36, 0.3, color);
    else {
      model.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color }); lamp.parts.push(o.material); } });
    }
  }

  addTableLamp(lamp, color) {
    const y = this.topAt(lamp.x, lamp.z);
    if (y < 0.3) return;
    if (this.look.shell === 'panelled') {
      const c = this.assets.prop(lamp.on === 'lamp' ? 'table-lamp' : 'candles', 0.62, 0.62, 0.5);
      c.position.set(lamp.x, y, lamp.z);
      this.room.add(c);
      c.updateMatrixWorld(true);
      if (lamp.on === 'lamp') { this.dot(lamp, lamp.x, y + 0.3, lamp.z, 0.4, color); return; }
      const b = new THREE.Box3().setFromObject(c);
      this.dot(lamp, b.max.x - 0.1, b.max.y + 0.02, lamp.z, 0.5, color);
      this.dot(lamp, b.min.x + 0.03, b.min.y + 0.17, lamp.z, 0.35, color);
      return;
    }
    if (this.look.shell === 'modules') { this.dot(lamp, lamp.x, y + 0.1, lamp.z, 0.4, color); return; }
    const c = this.assets.prop('table-lamp', 0.4, 0.4, 0.42);
    c.position.set(lamp.x, y, lamp.z);
    this.room.add(c);
    this.dot(lamp, lamp.x, y + 0.3, lamp.z, 0.45, color);
  }

  // Lamps breathe, stutter or go out for a moment. Returns true when one just cut out, for a sound.
  update(dt, time) {
    let cut = false;
    for (const l of this.lamps) {
      const n = Math.sin(time * 7.1 + l.seed) * 0.5 + Math.sin(time * 13.7 + l.seed * 2.1) * 0.3 + Math.sin(time * 23.3 + l.seed * 3.7) * 0.2;
      let want = 1;
      if (l.flick === 'candle') want = 0.86 + n * 0.14;
      if (l.flick === 'lazy') want = 0.93 + n * 0.07 - (Math.sin(time * 0.37 + l.seed) > 0.985 ? 0.55 : 0);
      if (l.flick === 'broken') {
        l.next = (l.next ?? 2 + l.seed % 3) - dt;
        if (l.next < 0) {
          l.out = !l.out;
          l.next = l.out ? 0.04 + Math.random() * (Math.random() < 0.2 ? 1.6 : 0.16) : Math.random() < 0.55 ? 0.05 + Math.random() * 0.2 : 2 + Math.random() * 6;
          if (l.out) cut = true;
        }
        want = l.out ? 0.04 : 0.95 + n * 0.05;
      }
      l.level += (want - l.level) * Math.min(1, dt * 30);
      l.light.intensity = l.base * l.level;
      for (const p of l.parts) { p.userData.full ||= p.color.clone(); p.color.copy(p.userData.full).multiplyScalar(l.level * (p.isSpriteMaterial ? 1 : 1.8)); }
    }
    this.lightning = Math.max(0, this.lightning - dt * 2.2);
    const f = this.lightning;
    this.flash.intensity = f > 0 ? (f > 0.75 || (f < 0.6 && f > 0.35) ? f * 3.2 : f * 0.6) : 0;
    this.muzzle.intensity = Math.max(0, this.muzzle.intensity - dt * 420);
    return cut;
  }
}
