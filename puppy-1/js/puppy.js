// The puppy: the model is one still mesh, so the skeleton, the skin weights and every move are made here.
import * as THREE from 'three';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const { sin, cos, PI, abs, max, min } = Math;

// name, parent, resting place in the model's own space (y up, nose toward +z)
const BONES = [
  ['body', null, 0, .27, -.2], ['chest', 'body', 0, .29, .04], ['head', 'chest', 0, .36, .12],
  ['earL', 'head', .13, .47, .13], ['earR', 'head', -.13, .47, .13],
  ['eyeL', 'head', .052, .508, .3], ['eyeR', 'head', -.052, .508, .3],
  ['fl', 'chest', .07, .21, .11], ['flk', 'fl', .07, .09, .11], ['fr', 'chest', -.07, .21, .11], ['frk', 'fr', -.07, .09, .11],
  ['bl', 'body', .08, .21, -.23], ['blk', 'bl', .08, .09, -.24], ['br', 'body', -.08, .21, -.23], ['brk', 'br', -.08, .09, -.24],
  ['tail0', 'body', 0, .35, -.29], ['tail1', 'tail0', 0, .43, -.36], ['tail2', 'tail1', 0, .51, -.4],
];
const ID = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

function weightsAt(x, y, z) {
  const w = {}; let left = 1;
  const put = (name, amount) => { const a = left * amount; if (a > .001) w[name] = (w[name] || 0) + a; left -= a; };
  const ax = abs(x), S = x > 0 ? 'L' : 'R', s = x > 0 ? 'l' : 'r';
  // tail
  if (z < -.26 && y > .32 && ax < .07) {
    const d = (z + .29) * -.5 + (y - .35) * .86, t = smooth(-.01, .05, d);
    if (t > 0) { const a = smooth(.06, .12, d), b = smooth(.13, .2, d); put('tail2', t * b); put('tail1', t * a); put('tail0', smooth(-.01, .05, d)); }
  }
  // head and ears, in front of a slanted plane through the collar; the ears hang down past it
  const ear = z > .02 && y > .25 ? smooth(.128, .15, ax) : 0;
  const head = max(ear, smooth(-.03, .035, (z - .115) * .593 + (y - .35) * .805));
  if (head > 0) {
    const e = head * smooth(.125, .165, ax) * smooth(.5, .4, y);
    put('ear' + S, e); put('head', head);
  }
  // legs
  if (y < .26) {
    const up = smooth(.24, .14, y), side = smooth(.012, .05, ax);
    const f = up * side * smooth(-.01, .035, z) * smooth(.26, .2, z), b = up * side * smooth(-.12, -.165, z);
    const low = smooth(.11, .06, y);
    if (f > 0) { put('f' + s + 'k', f * low); put('f' + s, f); }
    if (b > 0) { put('b' + s + 'k', b * low); put('b' + s, b); }
  }
  put('chest', smooth(-.14, .05, z)); put('body', 1);
  return Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

// The two eyes and their glints are loose pieces of the mesh: find them so they can blink.
function looseEyes(geo) {
  const p = geo.attributes.position, idx = geo.index.array, key = new Map(), weld = new Int32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join();
    if (!key.has(k)) key.set(k, key.size);
    weld[i] = key.get(k);
  }
  const up = Int32Array.from({ length: key.size }, (_, i) => i);
  const find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let i = 0; i < idx.length; i += 3) { up[find(weld[idx[i]])] = find(weld[idx[i + 1]]); up[find(weld[idx[i + 1]])] = find(weld[idx[i + 2]]); }
  const count = {}; for (let i = 0; i < p.count; i++) { const r = find(weld[i]); count[r] = (count[r] || 0) + 1; }
  return Array.from({ length: p.count }, (_, i) => count[find(weld[i])] < 1000);
}

export const COATS = [
  { id: 'beagle', collar: 200 },
  { id: 'honey', collar: 145, brown: [40, 1.0, 1.22], dark: [34, .5, 2.1] },
  { id: 'cocoa', collar: 335, brown: [18, .95, .62], dark: [16, .5, .62] },
  { id: 'smoky', collar: 2, brown: [215, .28, .82], dark: [220, .25, .8] },
];

function recolor(image, coat) {
  const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data, col = new THREE.Color(), hsl = {};
  const paint = (i, h, s, v) => { // hsv to rgb
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * max(0, min(k, 4 - k, 1)); };
    a[i] = 255 * min(1, f(5)); a[i + 1] = 255 * min(1, f(3)); a[i + 2] = 255 * min(1, f(1));
  };
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i] / 255, gr = a[i + 1] / 255, b = a[i + 2] / 255, v = max(r, gr, b), n = min(r, gr, b), s = v ? (v - n) / v : 0;
    let h = 0; if (v > n) h = v === r ? ((gr - b) / (v - n)) % 6 : v === gr ? (b - r) / (v - n) + 2 : (r - gr) / (v - n) + 4; h = (h * 60 + 360) % 360;
    if (h > 185 && h < 230 && s > .3 && v > .5) paint(i, coat.collar, min(1, s * 1.15), v);
    else if (coat.brown && h > 8 && h < 50 && s > .12) { const k = smooth(.12, .4, s); paint(i, coat.brown[0], s * coat.brown[1], v * (1 + (coat.brown[2] - 1) * k)); }
    else if (coat.dark && s < .3 && v > .17 && v < .55) paint(i, coat.dark[0], coat.dark[1], v * coat.dark[2]);
  }
  g.putImageData(d, 0, 0); return c;
}

// ---- poses: everything not named is 0 ----
const SIT = { y: -.105, body: -.52, chest: .1, head: .3, fl: .42, fr: .42, bl: -.85, br: -.85, blk: .1, brk: .1, spread: .12 };
const DOWN = { y: -.125, fl: -1.42, fr: -1.42, bl: -1.3, br: -1.3, head: -.05, spread: .16 };
const SLEEP = { ...DOWN, y: -.12, fl: -1.3, fr: -1.3, head: .42, headZ: .22, headY: .35, shut: 1, tailUp: -.9 };
const UPRIGHT = { y: .05, z: -.02, body: -1.12, head: .75, fl: -.35, fr: -.35, flk: -.7, frk: -.7, bl: 1.08, br: 1.08 };
const EAT = { chest: .3, head: .62, fl: -.3, fr: -.3 };

export const TRICKS = {
  sit: { time: 2.2, pose: (t) => ({ ...SIT, wag: 1 }) },
  speak: {
    time: 1.9, bark: [.25, .8, 1.3],
    pose: (t) => { const k = [.25, .8, 1.3].reduce((m, b) => max(m, smooth(b - .14, b, t) * smooth(b + .26, b + .05, t)), 0); return { head: .12 - k * .6, chest: -k * .18, y: k * .05, fl: k * .25, fr: k * .25, ear: k, wag: 1.4 }; },
  },
  down: { time: 2.3, pose: () => ({ ...DOWN, wag: 1 }) },
  spin: { time: 1.7, pose: (t) => { const u = smooth(0, 1.6, t), g = t * 20; return { spin: u * PI * 4, y: abs(sin(g)) * .035, fl: sin(g) * .55, br: sin(g) * .55, fr: -sin(g) * .55, bl: -sin(g) * .55, headY: .35 * sin(u * PI), quick: 1 }; } },
  roll: { time: 2.5, pose: (t) => { const u = smooth(.45, 1.75, t); return { ...DOWN, y: -.125 + sin(u * PI) * .17, roll: u * PI * 2, side: 0, fl: -1.42 + sin(u * PI) * .9, fr: -1.42 + sin(u * PI) * .9, bl: -1.3 + sin(u * PI) * .8, br: -1.3 + sin(u * PI) * .8, quick: u > 0 && u < 1 ? 1 : 0 }; } },
  jump: { time: 1.6, pose: (t) => { const c = smooth(0, .25, t) * smooth(.45, .3, t), a = min(1, max(0, (t - .38) / .72)), h = 4 * a * (1 - a); return { y: -.07 * c + h * .62, body: a > 0 && a < 1 ? (a - .5) * .9 : -.05 * c, fl: -h * .95, fr: -h * .95, bl: h * .9, br: h * .9, ear: h * 1.3, head: -.15 * h, quick: 1, wag: 1 }; } },
  paw: { time: 2.4, pose: (t) => { const k = smooth(.2, .55, t); return { ...SIT, fr: SIT.fr - k * (1.55 + sin(t * 9) * .16), frk: -.25 * k, headZ: .22 * k, wag: 1 }; } },
  dance: { time: 3, pose: (t) => { const b = t * 8; return { ...UPRIGHT, y: UPRIGHT.y + abs(sin(b)) * .05, x: sin(b / 2) * .1, spinTo: sin(b / 2) * .45, fl: -.4 + sin(b) * .5, fr: -.4 - sin(b) * .5, bl: 1.08 + sin(b) * .22, br: 1.08 - sin(b) * .22, headZ: sin(b / 2) * .25, ear: .5 * abs(sin(b)), wag: 1.6 }; } },
};

export class Puppy {
  constructor(gltf) {
    const src = gltf.scene.getObjectByProperty('isMesh', true); gltf.scene.updateMatrixWorld(true);
    const geo = src.geometry.clone().applyMatrix4(src.matrixWorld);
    const p = geo.attributes.position, eyes = looseEyes(geo), si = [], sw = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const w = eyes[i] ? [[x > 0 ? 'eyeL' : 'eyeR', 1]] : weightsAt(x, y, z), sum = w.reduce((a, b) => a + b[1], 0);
      for (let k = 0; k < 4; k++) { si.push(w[k] ? ID[w[k][0]] : 0); sw.push(w[k] ? w[k][1] / sum : 0); }
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    this.image = src.material.map.image; this.baseMap = src.material.map;
    this.mat = src.material.clone(); this.mat.metalness = 0; this.mat.metalnessMap = null;
    this.uniforms = { uDirt: { value: 0 } };
    this.mat.onBeforeCompile = (s) => {
      s.uniforms.uDirt = this.uniforms.uDirt;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRest; uniform float uDirt;
        float mud(vec3 p){ return sin(p.x*31.+sin(p.y*19.)*1.6)*sin(p.y*27.+1.3+sin(p.z*23.))*sin(p.z*21.+.7+sin(p.x*17.)*1.4); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        { float m = mud(vRest) + .22*mud(vRest*2.7) - smoothstep(.2, .28, vRest.z)*.35; float k = smoothstep(.62 - uDirt*.62, .7 - uDirt*.6, m) * step(.01, uDirt);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27,.15,.07), k*.86); }`);
    };
    const bones = BONES.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; });
    this.b = {}; this.rest = {};
    BONES.forEach(([n, parent, x, y, z], i) => {
      const q = parent ? BONES[ID[parent]] : null;
      bones[i].position.set(x - (q ? q[2] : 0), y - (q ? q[3] : 0), z - (q ? q[4] : 0));
      if (q) bones[ID[parent]].add(bones[i]);
      this.b[n] = bones[i]; this.rest[n] = bones[i].position.clone(); bones[i].rotation.order = 'YXZ';
    });
    this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner); this.inner.scale.setScalar(1.22);
    this.mesh = new THREE.SkinnedMesh(geo, this.mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.inner.add(bones[0], this.mesh); this.group.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(bones));
    this.mouth = new THREE.Object3D(); this.mouth.position.set(0, .06, .33); this.b.head.add(this.mouth);
    this.cur = {}; this.pose = {}; this.time = 0; this.blinkAt = 2; this.tailPhase = 0; this.trick = null; this.walk = null; this.happy = 0; this.look = 0; this.lookUp = 0;
    this.obstacles = [];
  }

  setCoat(id) {
    const coat = COATS.find((c) => c.id === id) || COATS[0];
    this.coat = coat.id;
    if (coat.id === 'beagle') { this.mat.map = this.baseMap; return; }
    this.maps ||= {};
    if (!this.maps[coat.id]) {
      const t = new THREE.CanvasTexture(recolor(this.image, coat));
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = this.baseMap.wrapS; t.wrapT = this.baseMap.wrapT; t.anisotropy = 4; this.maps[coat.id] = t;
    }
    this.mat.map = this.maps[coat.id];
  }

  rest_(name) { this.pose = { sit: SIT, down: DOWN, sleep: SLEEP, eat: EAT, upright: UPRIGHT, sad: { ...SIT, head: .62, ear: -.1, tailUp: -.7, still: 1 }, stand: {} }[name] || {}; this.poseName = name; }
  setPose(name) { this.trick = null; this.rest_(name); }
  place(x, z, yaw = 0, y = 0) { this.group.position.set(x, y, z); this.group.rotation.y = yaw; this.walk = null; }

  // promises settle inside update(), so they wait when the game is paused
  play(name, onBark) { return new Promise((done) => { this.trick = { name, t: 0, done, onBark, barked: 0, def: TRICKS[name] }; }); }
  goTo(x, z, { speed = 1.5, yaw = null } = {}) {
    this.walk?.done(false); this.trick = null; this.rest_('stand');
    return new Promise((done) => { this.walk = { x, z, speed, yaw, done, t: 0 }; });
  }
  stop() { this.walk?.done(false); this.walk = null; this.trick?.done(false); this.trick = null; }

  headPos(v) { return this.b.head.getWorldPosition(v); }

  update(dt) {
    this.time += dt; const t = this.time, g = this.group;
    let P = { ...this.pose }, speed = 0;
    if (this.walk) {
      const w = this.walk, dx = w.x - g.position.x, dz = w.z - g.position.z, d = Math.hypot(dx, dz); w.t += dt;
      if (d > .06 && w.t < 9) {
        speed = w.speed * min(1, d * 2.2 + .3);
        const turn = Math.atan2(sin(Math.atan2(dx, dz) - g.rotation.y), cos(Math.atan2(dx, dz) - g.rotation.y));
        g.rotation.y += turn * min(1, dt * 9);
        const step = min(d, speed * dt * max(.25, cos(turn)));
        g.position.x += dx / d * step; g.position.z += dz / d * step;
        for (const o of this.obstacles) { // slide around things in the garden
          const ox = g.position.x - o.x, oz = g.position.z - o.z, od = Math.hypot(ox, oz) || .01;
          if (od < o.r && Math.hypot(w.x - o.x, w.z - o.z) > o.r) {
            const side = Math.sign(ox * dz - oz * dx) || 1;
            g.position.x = o.x + ox / od * o.r + (-oz / od) * -side * speed * dt * .9;
            g.position.z = o.z + oz / od * o.r + (ox / od) * -side * speed * dt * .9;
          }
        }
      } else if (w.yaw !== null && abs(sin((w.yaw - g.rotation.y) / 2)) > .03 && w.t < 11) {
        const turn = Math.atan2(sin(w.yaw - g.rotation.y), cos(w.yaw - g.rotation.y));
        g.rotation.y += Math.sign(turn) * min(abs(turn), dt * 5.5); speed = .5;
      } else { this.walk = null; w.done(true); }
      if (speed) {
        this.gait = (this.gait || 0) + dt * (7 + speed * 5.2); const a = this.gait, k = min(.95, .32 + speed * .2);
        if (speed > 2) P = { fl: sin(a) * k, fr: sin(a + .5) * k, bl: -sin(a + .3) * k, br: -sin(a + .8) * k, y: abs(sin(a)) * .06, body: sin(a) * .1, ear: .5 + sin(a) * .5 };
        else P = { fl: sin(a) * k, br: sin(a) * k, fr: -sin(a) * k, bl: -sin(a) * k, y: abs(sin(a)) * .02, head: sin(a * 2) * .04, ear: .15 * sin(a * 2) };
        P.wag = 1; P.quick = 1; Object.assign(P, this.carry ? { head: (P.head || 0) - .12 } : {});
      }
    }
    if (this.trick) {
      const k = this.trick; k.t += dt; P = k.def.pose(k.t);
      if (k.def.bark && k.barked < k.def.bark.length && k.t > k.def.bark[k.barked]) { k.barked++; k.onBark?.(); }
      if (k.t >= k.def.time) { this.trick = null; if (P.spin) this.cur.spin = 0; if (P.roll) this.cur.roll = 0; k.done(true); }
    }
    if (this.extra) Object.entries(this.extra(t) || {}).forEach(([k, v]) => { P[k] = (P[k] || 0) + v; });

    const rate = 1 - Math.exp(-dt * (P.quick ? 26 : 9)), c = this.cur;
    for (const k of ['x', 'y', 'z', 'body', 'chest', 'head', 'headY', 'headZ', 'fl', 'fr', 'bl', 'br', 'flk', 'frk', 'blk', 'brk', 'spread', 'ear', 'tailUp', 'shut', 'side', 'spinTo'])
      c[k] = (c[k] || 0) + ((P[k] || 0) - (c[k] || 0)) * rate;
    c.spin = P.spin || 0; c.roll = P.roll || 0;

    const b = this.b, breathe = sin(t * (P.shut ? 1.6 : 3.2)) * (P.shut ? .022 : .01), busy = this.trick || this.walk;
    this.inner.rotation.y = c.spin + c.spinTo; this.inner.position.x = c.x;
    b.body.position.set(0, this.rest.body.y + c.y, this.rest.body.z + c.z);
    b.body.rotation.set(c.body, 0, c.roll + c.side); b.body.scale.setScalar(1 + breathe * .6);
    b.chest.rotation.set(c.chest + breathe, 0, 0);
    const idleLook = busy || P.shut ? 0 : 1;
    this.lookNow = (this.lookNow || 0) + ((this.look * idleLook) - (this.lookNow || 0)) * min(1, dt * 6);
    this.lookUpNow = (this.lookUpNow || 0) + ((this.lookUp * idleLook) - (this.lookUpNow || 0)) * min(1, dt * 6);
    b.head.rotation.set(c.head - c.chest * .3 + this.lookUpNow, c.headY + this.lookNow + idleLook * sin(t * .6) * .1, c.headZ + idleLook * sin(t * .43) * .05);
    const flap = c.ear + sin(t * 1.7) * .02;
    b.earL.rotation.set(0, 0, flap * .75); b.earR.rotation.set(0, 0, -flap * .75);
    for (const [n, s, k] of [['fl', 1, 1], ['fr', -1, 1], ['bl', 1, 1.3], ['br', -1, 1.3]]) {
      b[n].rotation.set(c[n], 0, s * c.spread * k); b[n + 'k'].rotation.x = c[n + 'k'];
    }
    // tail
    const wag = P.still ? .15 : P.shut ? .06 : .6 + (P.wag || 0) * .5 + this.happy * .5;
    this.tailPhase += dt * (5 + wag * 9); const w = sin(this.tailPhase) * min(.75, wag * .5);
    b.tail0.rotation.set(-c.tailUp, 0, w); b.tail1.rotation.set(0, 0, w * .8); b.tail2.rotation.set(0, 0, w * .8);
    this.happy = max(0, this.happy - dt * .35);
    // eyes
    if (t > this.blinkAt) { this.blinkAt = t + 2.2 + Math.random() * 3.4; this.blinkT = .12; }
    this.blinkT = max(0, (this.blinkT || 0) - dt);
    const shut = max(c.shut, this.blinkT > 0 ? 1 : 0, this.squint || 0); b.eyeL.scale.y = b.eyeR.scale.y = 1 - shut * .86;
  }
}
