import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import * as Skel from 'three/addons/utils/SkeletonUtils.js'
const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const V3 = THREE.Vector3

// ---------- hex grid (pointy top, axial q,r) ----------
const R = .92, S3 = Math.sqrt(3), COLS = 17, ROWS = 15
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
const key = (q, r) => q + ',' + r
const toW = (q, r) => new V3(R * S3 * (q + r / 2), 0, R * 1.5 * r)
function toH(x, z) { let r = z / (R * 1.5), q = x / (R * S3) - r / 2, s = -q - r, a = Math.round(q), b = Math.round(r), c = Math.round(s)
  const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return [a, b] }
const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2
const off = (c, r) => ({ q: c - (r - (r & 1)) / 2, r })          // column,row -> axial
const cells = new Set(); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const h = off(c, r); cells.add(key(h.q, h.r)) }
const solid = new Map()                                           // key -> 'tall' (stops bullets) or 'low' (cover)
const MID = toW(off(8, 7).q, 7)

// ---------- scene ----------
const ren = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true })
ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap
ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.0
const scene = new THREE.Scene(); scene.background = new THREE.Color('#6e5840'); scene.fog = new THREE.Fog('#a07447', 52, 100)
scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .32
scene.add(new THREE.HemisphereLight('#f0dcc0', '#54402c', 1.0))
const sun = new THREE.DirectionalLight('#ffd3a0', 3.1); sun.position.copy(MID).add(new V3(-17, 21, -5)); sun.target.position.copy(MID); sun.castShadow = true
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 70 }); scene.add(sun, sun.target)
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200), camAt = MID.clone(), camGo = MID.clone(), VIEW = new V3(26, 25, 26); let zoom = 7.6
const BAR = 176
function fit() { const w = innerWidth, h = innerHeight; ren.setSize(w, h, false); const a = w / h; cam.left = -zoom * a; cam.right = zoom * a; cam.top = zoom; cam.bottom = -zoom; const s = zoom * BAR / h; cam.top -= s; cam.bottom -= s; cam.updateProjectionMatrix() }
addEventListener('resize', fit); fit()

const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), models = {}
const model = n => new Promise((ok, no) => gl.load(n.includes('/') ? `assets/${n}.glb` : `assets/models/${n}.glb`, g => { models[n.split('/').pop()] = g; ok() }, undefined, no))
const tex = (u, srgb, rep) => { const t = tl.load('assets/textures/' + u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); t.anisotropy = 8; return t }

function ground() {
  const m = new THREE.MeshStandardMaterial({ map: tex('ground/color.jpg', 1, 30), normalMap: tex('ground/normal.jpg', 0, 30), roughness: 1, metalness: 0, color: '#b3a48f', envMapIntensity: .3 }), dirt = tex('ground-dirt/color.jpg', 1)
  m.onBeforeCompile = s => { s.uniforms.dirt = { value: dirt }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D dirt; float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec2 gp=vMapUv; float k=ns(gp*.55)*.6+ns(gp*1.7+9.)*.3+ns(gp*6.)*.1; vec4 dc=texture2D(dirt,gp*.62); diffuseColor.rgb=mix(diffuseColor.rgb,dc.rgb*vec3(.86,.76,.64),smoothstep(.4,.62,k)); diffuseColor.rgb*=.72+.5*ns(gp*.3+4.);`) }
  const g = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), m); g.rotation.x = -Math.PI / 2; g.position.copy(MID); g.receiveShadow = true; scene.add(g)
}
const box = new THREE.Box3()
// size = longest side in metres; cover: 'tall', 'low' or null (only scenery)
function prop(name, c, r, turn, size, cover, o = {}) {
  const h = off(c, r), w = toW(h.q, h.r), g = new THREE.Group(), m = models[name].scene.clone(true); g.add(m)
  if (o.tip) m.rotation.set(o.tip, 0, .5) // laid on its side, so its layers don't show as rings
  box.setFromObject(m); const d = box.getSize(new V3()), k = size / Math.max(d.x, d.y, d.z), mid = box.getCenter(new V3())
  m.scale.multiplyScalar(k); m.position.set(-mid.x * k, -box.min.y * k - (o.sink || 0), -mid.z * k)
  g.position.copy(w).add(new V3(o.dx || 0, 0, o.dz || 0)); g.rotation.set(o.rx || 0, turn, o.rz || 0); if (o.up) g.position.y = o.up
  g.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.material = x.material.clone(); if (x.material.transmission) { x.material.transmission = 0; x.material.transparent = true; x.material.opacity = .3 }
    x.material.color.multiply(new THREE.Color(o.tint || '#fff')); if (o.metal !== undefined) x.material.metalness = o.metal; if (o.rough) x.material.roughness = o.rough } })
  scene.add(g)
  if (cover) { const hx = d.x * k / 2 * (o.shrink || .9), hz = d.z * k / 2 * (o.shrink || .9), cs = Math.cos(-turn), sn = Math.sin(-turn); let any = 0
    for (const id of cells) { const [q, rr] = id.split(',').map(Number), p = toW(q, rr).sub(g.position), x = p.x * cs + p.z * sn, z = -p.x * sn + p.z * cs
      if (Math.abs(x) < hx + .18 && Math.abs(z) < hz + .18) { solid.set(id, cover); any = 1 } }
    if (!any) solid.set(key(h.q, h.r), cover) }
  return g
}
function map() {
  ground()
  prop('shack-tin', 3, 2, .55, 4.9, 'tall'); prop('shack-wood', 16, 13, -2.2, 4.0, 'tall', { tint: '#c9a37e' })
  prop('car-pickup', 8, 4, 1.25, 4.9, 'low'); prop('car-van', 12, 2, -.5, 4.7, 'tall'); prop('car-wreck', 5, 11, 2.5, 4.4, 'low', { tint: '#b98a66', shrink: .72 })
  prop('wall-brick', 1, 8, 1.1, 3.0, 'tall'); prop('wall-brick', 4, 14, .35, 2.5, 'low', { tint: '#c9a88a' }); prop('wall-brick', 16, 6, 1.25, 2.8, 'tall', { tint: '#c9a88a' })
  prop('pump', 9, 8, .8, 1.5, 'low', { tint: '#b9a07c' })
  prop('barrel', 6, 6, .3, 1.02, 'low', { metal: .3 }); prop('barrel', 7, 6, 1.9, 1.02, 'low', { tint: '#a99a8a', metal: .3 }); prop('barrel', 12, 8, .9, 1.02, 'low', { metal: .3 })
  prop('barrel', 12, 9, 2.2, 1.02, 'low', { rx: Math.PI / 2, up: .33, tint: '#c78a5c', metal: .3 }); prop('barrel', 5, 4, 2, 1.02, 'low', { tint: '#9a8f86', metal: .3 })
  prop('scrap-gear', 10, 10, .4, 1.9, 'low', { tint: '#c49a78' }); prop('scrap-pile', 3, 6, 1.2, 1.9, 'low', { tint: '#b5744a' }); prop('scrap-pile', 14, 4, -.4, 1.9, 'low', { tint: '#b5744a' }); prop('scrap-pile', 8, 12, 2.3, 1.7, 'low', { tint: '#a8653c' })
  prop('tires', 14, 8, 0, 1.25, 'low', { tint: '#b5a594' }); prop('tires', 2, 12, .5, 1.1, 'low', { tint: '#b5a594' }); prop('rock', 0, 5, 1, 1.8, 'tall', { sink: .15, tip: 1.25, tint: '#9a8672' }); prop('rock', 11, 14, 2, 1.6, 'low', { sink: .2, tip: 1.25, tint: '#9a8672' })
  prop('fence', 7, 1, .1, 2.6, 'low', { tint: '#a5764f' }); prop('tree', 0, 12, 1, 5, 'tall', { tint: '#8d7259', shrink: .2 })
  // scenery outside the fighting ground
  prop('water-tower', 9, -4, .3, 12, null, { tint: '#d3a583' }); prop('pole', -2, 2, .8, 8.5, null); prop('pole', 5, -4, .8, 8.5, null, { rz: .06 }); prop('pole', 19, 14, .8, 8.5, null, { rz: -.12 }); prop('car-pickup', 20, 5, -.9, 4.9, null, { tint: '#c9a588' }); prop('car-van', -3, 13, 2.1, 4.7, null, { tint: '#b98f70' })
  prop('rock', -3, 6, 2, 3.6, null, { sink: .5, tip: 1.25, tint: '#9a8672' }); prop('rock', 21, 10, .3, 4.4, null, { sink: .7, tip: 1.25, tint: '#9a8672' }); prop('rock', 14, -4, 1, 3.4, null, { sink: .4, tip: 1.25, tint: '#9a8672' }); prop('rock', 4, 19, 2.6, 4, null, { sink: .7, tip: 1.25, tint: '#9a8672' }); prop('tree', 18, 1, 2, 5.4, null, { tint: '#8d7259' }); prop('tree', 12, 18, 0, 5, null, { tint: '#8d7259' }); prop('shack-tin', -5, 0, -.4, 5, null)
  for (const [c, r] of [[4, 8], [10, 1], [13, 6], [6, 14], [1, 3], [9, 14], [15, 1], [-1, 9], [18, 8], [17, 12], [0, 16], [8, 17], [2, -2], [11, 5], [16, 14], [7, 9], [-2, 16], [20, 0]]) prop('bush', c, r, c * 1.7 + r, .75 + (c * 7 + r & 3) * .13, null, { tint: '#c9a070', dx: .3, dz: -.25 })
}

// ---------- hex markers ----------
const hexShape = (() => { const g = new THREE.BufferGeometry(), a = [], o = .9 * R, i = .8 * R; for (let k = 0; k < 6; k++) { const p = (k + .5) * Math.PI / 3, n = p + Math.PI / 3, c = (r, t) => [Math.cos(t) * r, 0, Math.sin(t) * r]; a.push(...c(o, p), ...c(i, p), ...c(o, n), ...c(o, n), ...c(i, p), ...c(i, n)) } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g })()
const marks = (col, op, n, y) => { const m = new THREE.InstancedMesh(hexShape, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: 2, toneMapped: false, fog: false }), n); m.count = 0; m.frustumCulled = false; m.position.y = y; scene.add(m); return m }
const mReach = marks('#fff0c8', .34, 300, .03), mPath = marks('#7dff8a', .85, 60, .05), mTarget = marks('#ff5a30', .95, 1, .06), mMe = marks('#ffd76a', .9, 1, .055), mat4 = new THREE.Matrix4()
const mark = (m, list) => { list.forEach((h, i) => { const p = toW(h.q, h.r); m.setMatrixAt(i, mat4.makeTranslation(p.x, 0, p.z)) }); m.count = list.length; m.instanceMatrix.needsUpdate = true }

// ---------- sound ----------
let ac, master, muted = false; const buf = {}, SFX = ['shot', 'shot-enemy', 'reload', 'hit', 'melee', 'ricochet', 'step1', 'step2', 'step3', 'click', 'beast', 'beast-die', 'pain', 'pain2', 'death', 'heal', 'empty'], played = {}
async function sound() { if (ac) return ac.resume(); ac = new AudioContext(); master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination)
  const get = async u => ac.decodeAudioData(await (await fetch('assets/audio/' + u)).arrayBuffer())
  const loop = (b, v) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = .06; s.loopEnd = b.duration - .06; g.gain.value = v; s.connect(g).connect(master); s.start() }
  get('music.mp3').then(b => { loop(b, .5); played.music = 1 }).catch(e => console.error('music', e)); get('wind.mp3').then(b => { loop(b, .22); played.wind = 1 }).catch(e => console.error('wind', e))
  await Promise.all(SFX.map(async n => { try { buf[n] = await get(`sfx-${n}.wav`) } catch (e) { console.error('sound', n, e) } })) }
function sfx(n, v = .7, rate = 1) { played[n] = (played[n] || 0) + 1; if (!buf[n]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate * (.96 + Math.random() * .08); g.gain.value = v; s.connect(g).connect(master); s.start() }

// ---------- people and beast ----------
const WEP = { revolver: { name: 'REVOLVER', gun: 1, ap: 4, aim: 5, dmg: [8, 14], range: 14, mag: 6 }, wrench: { name: 'PIPE WRENCH', ap: 3, aim: 4, dmg: [7, 13], range: 1 }, machete: { name: 'machete', ap: 4, dmg: [5, 9], range: 1 }, oldgun: { name: 'old revolver', gun: 1, ap: 5, dmg: [4, 9], range: 12, mag: 6 }, jaws: { name: 'jaws', ap: 5, dmg: [8, 14], range: 1 } }
const MAN = [['Head', -30, 'head'], ['Torso', 0, 'body'], ['Weapon arm', -18, 'arm'], ['Legs', -12, 'legs']], BEAST = [['Head', -22, 'head'], ['Thorny back', 0, 'body'], ['Jaw', -28, 'arm'], ['Legs', -14, 'legs']]
let units = [], me, busy = true, over = false, target = null, aiming = false, hover = null, round = 0
const waits = [], sleep = s => new Promise(ok => waits.push({ t: s, ok }))
const tweens = [], tween = (s, f) => new Promise(ok => tweens.push({ t: 0, s, f, ok }))

function unit(o) {
  const src = models[o.model], root = new THREE.Group(), tilt = new THREE.Group(), m = Skel.clone(src.scene); root.add(tilt); tilt.add(m)
  if (o.man) { m.scale.setScalar(.97); m.position.y = .925 } else m.scale.setScalar(1.3), m.position.y = .075, m.position.z = .35
  m.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; if (o.tint) { x.material = x.material.clone(); x.material.color.set(o.tint) } } })
  const mix = new THREE.AnimationMixer(m), act = {}; src.animations.forEach(c => act[c.name] = mix.clipAction(c))
  const u = { ap: 0, state: {}, held: {}, ...o, root, tilt, m, mix, act, maxHp: o.hp, w: o.weps[0], ammo: 6 }
  root.position.copy(toW(o.q, o.r)); root.rotation.y = o.turn || 0; scene.add(root)
  if (o.man) for (const w of o.weps) hold(u, w)
  show(u); rest(u, 0); mix.update(Math.random() * 2); units.push(u); return u
}
// puts a weapon in the right hand: turned so it points forward (gun) or out to the side (blade) in its own stance
function hold(u, w) {
  const gun = WEP[w].gun, stance = u.act[gun ? 'Pistol_Idle_Loop' : 'Sword_Idle'], n = gun ? 'revolver' : w
  u.mix.stopAllAction(); stance.reset().play(); u.mix.update(.01); u.root.updateMatrixWorld(true)
  let hand; u.m.traverse(x => { if (/hand\.?_?R$/i.test(x.name)) hand = x })
  const g = new THREE.Group(), raw = models[n].scene.clone(true), piv = new THREE.Group(); piv.add(raw); g.add(piv)
  box.setFromObject(raw); const c = box.getCenter(new V3()), d = box.getSize(new V3()), len = gun ? .42 : n === 'wrench' ? .78 : .85, k = len / Math.max(d.x, d.y, d.z)
  // lay each one along +z with its grip at the origin
  if (gun) { raw.position.set(-c.x, -c.y, -c.z); piv.rotation.y = Math.PI / 2; raw.position.x = -box.max.x + d.x * .2; raw.position.y = -box.min.y - d.y * .35 }
  else if (n === 'wrench') { raw.position.set(-c.x, -box.min.y - d.y * .16, -c.z); piv.rotation.x = Math.PI / 2 }
  else raw.position.set(-c.x, -c.y, -box.min.z - d.z * .12)
  if (n === 'machete') raw.traverse(x => { if (x.isMesh) { x.material = x.material.clone(); x.material.color.multiply(new THREE.Color('#b07a55')) } })
  const ws = hand.getWorldScale(new V3()).x; g.scale.setScalar(k / ws)
  const face = u.root.getWorldQuaternion(new THREE.Quaternion()), want = face.clone(); if (!gun) want.multiply(new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(-.8, .1, .15).normalize()))
  g.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want)); g.position.y = .075 / ws
  g.traverse(x => { if (x.isMesh) x.castShadow = true }); hand.add(g); u.held[w] = g; u.mix.stopAllAction(); u.cur = null
}
const show = u => { for (const w in u.held) u.held[w].visible = w === u.w }
const clipOf = (u, n) => u.man ? n : { idle: 'Combat Idle', walk: 'Sneaky Walk Cycle', hit: 'Stunned', bite: 'Intimidate' }[n]
function anim(u, n, { once, fade = .15, speed = 1, from = 0 } = {}) { const a = u.act[clipOf(u, n)]; if (!a) return; if (u.cur === a && !once) return; a.reset(); a.time = from; a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = true; if (u.cur && u.cur !== a) { u.cur.fadeOut(fade); a.fadeIn(fade) } else a.setEffectiveWeight(1); a.play(); u.cur = a }
const rest = (u, f = .2) => anim(u, u.man ? (WEP[u.w].gun ? 'Pistol_Idle_Loop' : 'Sword_Idle') : 'idle', { fade: f })
async function face(u, p, s = .16) { const d = p.clone().sub(u.root.position), a0 = u.root.rotation.y; let a = Math.atan2(d.x, d.z) - a0; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > .05) await tween(s, t => u.root.rotation.y = a0 + a * t) }

function spawn() {
  for (const u of units) scene.remove(u.root); units = []
  const at = (c, r) => off(c, r)
  me = unit({ model: 'hero', man: 1, name: 'You', hp: 60, maxAp: 9, skill: 84, guard: 6, weps: ['revolver', 'wrench'], spare: 12, kits: 3, turn: 2.4, ...at(4, 7) })
  unit({ model: 'raider-punk', man: 1, foe: 1, name: 'Sprocket', kind: 'Raider with a machete', hp: 28, maxAp: 8, skill: 62, guard: 5, weps: ['machete'], turn: -1.5, ...at(11, 6) })
  unit({ model: 'raider-mask', man: 1, foe: 1, name: 'Hollis Wheeze', kind: 'Raider with a gun', hp: 26, maxAp: 7, skill: 60, guard: 8, weps: ['oldgun'], turn: -1.5, ...at(13, 3) })
  unit({ model: 'beast', foe: 1, name: 'Brine hound', kind: 'Mutated lake animal', hp: 42, maxAp: 8, skill: 64, guard: 3, weps: ['jaws'], turn: -2.2, ...at(12, 11) })
}
const alive = u => u.hp > 0, foes = () => units.filter(u => u.foe && alive(u)), unitAt = (q, r) => units.find(u => alive(u) && u.q === q && u.r === r)

// ---------- rules ----------
const step = u => u.state.legs ? 2 : 1
function field(u, goal) { // cheapest walk to every hex
  const D = new Map([[key(u.q, u.r), 0]]), from = new Map(), Q = [[u.q, u.r]]
  while (Q.length) { const [q, r] = Q.shift(), k = key(q, r); for (const [a, b] of DIRS) { const x = q + a, y = r + b, n = key(x, y); if (!cells.has(n) || solid.has(n) || D.has(n)) continue; if (unitAt(x, y) && !(goal && goal.q === x && goal.r === y)) continue; D.set(n, D.get(k) + 1); from.set(n, k); Q.push([x, y]) } }
  return { D, path(h) { let k = key(h.q, h.r); if (!D.has(k)) return null; const p = []; while (from.has(k)) { const [q, r] = k.split(',').map(Number); p.unshift({ q, r }); k = from.get(k) } return p } }
}
function sight(a, b) { // tall things stop a shot, low ones next to the target give cover
  const A = toW(a.q, a.r), B = toW(b.q, b.r), n = Math.ceil(A.distanceTo(B) / .25); let cover = 0
  for (let i = 1; i < n; i++) { const p = A.clone().lerp(B, i / n), [q, r] = toH(p.x, p.z), t = solid.get(key(q, r)); if (t === 'tall') return { clear: false, cover }; if (t === 'low' && dist({ q, r }, b) <= 1 && dist({ q, r }, a) > 1) cover = 20 }
  return { clear: true, cover }
}
function chance(a, b, part = 0) { const w = WEP[a.w], d = dist(a, b); if (d > w.range) return { p: 0, why: w.gun ? 'Too far away' : 'Get next to it' }; const s = sight(a, b); if (w.gun && !s.clear) return { p: 0, why: 'Something is in the way' }
  let p = a.skill - b.guard + part - (a.state.arm ? 22 : 0); if (w.gun) p -= Math.max(0, d - 2) * 4 + s.cover; else p += 8; return { p: clamp(Math.round(p), 5, 95), why: w.gun && s.cover ? 'Behind cover: -20%' : `${d} hex${d > 1 ? 'es' : ''} away` } }

function log(t, c = '') { const p = document.createElement('p'); p.className = c; p.textContent = '> ' + t; $('log').append(p); while ($('log').children.length > 120) $('log').firstChild.remove(); $('log').scrollTop = 1e6 }
function float(u, t, col) { const s = document.createElement('span'); s.textContent = t; s.style.color = col; $('floats').append(s); const p = u.root.position.clone(); p.y += u.man ? 2 : 1.4; tween(1.3, k => { const v = p.clone(); v.y += k * .9; v.project(cam); s.style.left = (v.x + 1) / 2 * innerWidth + 'px'; s.style.top = (1 - v.y) / 2 * innerHeight + 'px'; s.style.opacity = 1 - k * k }).then(() => s.remove()) }

// ---------- effects ----------
const FX = { muzzle: 'assets/effects/fx-muzzle.png', blood: 'assets/effects/fx-blood.png', dust: 'assets/effects/fx-dust.jpg' }, fxT = {}, sprite = (t, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, ...o })); scene.add(s); return s }
const flash = new THREE.PointLight('#ffb45a', 0, 9); scene.add(flash)
function loadFx() { fxT.muzzle = tl.load(FX.muzzle); fxT.muzzle.repeat.set(.25, 1); fxT.blood = tl.load(FX.blood); fxT.blood.repeat.set(.25, .25); fxT.dust = tl.load(FX.dust) }
function muzzle(p) { const t = fxT.muzzle.clone(); t.offset.x = rnd(0, 3) / 4; const s = sprite(t, { color: '#ffc05a', blending: THREE.AdditiveBlending, depthTest: false, rotation: Math.random() * 6 }); s.position.copy(p); s.scale.setScalar(.95); flash.position.copy(p); tween(.11, k => { flash.intensity = 40 * (1 - k); s.material.opacity = 1 - k * .6 }).then(() => { scene.remove(s); flash.intensity = 0 }) }
function blood(u, col = '#ffffff') { const t = fxT.blood.clone(); t.needsUpdate = true; const s = sprite(t, { color: col }); s.position.copy(u.root.position); s.position.y += u.man ? 1.15 : .7; s.scale.setScalar(1.9); s.renderOrder = 5; tween(.6, k => { const i = Math.min(13, Math.floor(k * 14)); t.offset.set((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 4) }).then(() => scene.remove(s)) }
function dust(p, n = 1, big = .7) { for (let i = 0; i < n; i++) { const s = sprite(null, { color: '#c79a68', opacity: 0, alphaMap: fxT.dustA }); s.position.copy(p).add(new V3(Math.random() * .4 - .2, .12, Math.random() * .4 - .2)); tween(.8, k => { s.scale.setScalar(big * (.4 + k)); s.position.y += .004; s.material.opacity = .32 * (1 - k) }).then(() => scene.remove(s)) } }

// ---------- actions ----------
async function walk(u, path) {
  anim(u, u.man ? 'Jog_Fwd_Loop' : 'walk', { speed: u.man ? 1.05 : 2.6 }); let i = 0
  for (const h of path) { if (over) break; u.ap -= step(u); u.q = h.q; u.r = h.r; const a = u.root.position.clone(), b = toW(h.q, h.r); face(u, b, .12); hud(); let s = 0
    await tween(u.man ? .34 : .42, t => { u.root.position.lerpVectors(a, b, t); if (t > .45 && !s) { s = 1; sfx('step' + (1 + i++ % 3), .5, u.man ? 1.15 : .75); dust(u.root.position, 1, .6) } if (u === me || u.foe) camGo.copy(u.root.position) }) }
  rest(u)
}
async function hurt(b, n, crit) { b.hp = Math.max(0, b.hp - n); float(b, '-' + n, crit ? '#ffe15a' : '#ff7048'); blood(b, b.man ? '#ffffff' : '#b7c25a'); hud()
  if (!alive(b)) { await die(b); return }
  if (b.man) { sfx(Math.random() < .5 ? 'pain' : 'pain2', .55, b === me ? 1 : .88); anim(b, crit ? 'Hit_Head' : 'Hit_Chest', { once: 1, fade: .05 }); await sleep(.42) } else { sfx('beast', .5, 1.25); anim(b, 'hit', { once: 1, speed: 3 }); await sleep(.55) } rest(b) }
async function die(b) { if (b === target) pick(null); log(b === me ? 'You go down in the dust.' : `${b.name} is down.`, b === me ? 'bad' : 'big')
  if (b.man) { sfx('death', .5, b === me ? 1 : .9); anim(b, 'Death01', { once: 1, fade: .08, speed: 1.35 }); await sleep(1.75); dust(b.root.position, 4, 1.4) }
  else { sfx('beast-die', .7, .85); anim(b, 'hit', { once: 1, speed: 1.6 }); await tween(1, t => { b.tilt.rotation.z = Math.PI * .93 * t * t; b.tilt.position.y = Math.sin(t * Math.PI) * .45 + .82 * t }); b.cur.paused = true; dust(b.root.position, 5, 1.6) } }
async function attack(a, b, part) {
  const w = WEP[a.w], c = chance(a, b, part ? part[1] : 0), cost = part ? w.aim || w.ap : w.ap; if (a.ap < cost || !c.p || w.gun && a.ammo < 1) return false
  a.ap -= cost; if (w.gun) a.ammo--; hud(); camGo.copy(a.root.position).lerp(b.root.position, .5); await face(a, b.root.position)
  const roll = rnd(1, 100), hit = roll <= c.p, where = part ? ` in the ${part[0].toLowerCase()}` : '', A = a === me ? 'You' : a.name, B = b === me ? 'you' : b.name, verb = (x, y) => a === me ? x : y
  if (w.gun) { anim(a, 'Pistol_Shoot', { once: 1, fade: .05 }); await sleep(.09); sfx(a === me ? 'shot' : 'shot-enemy', .85); const g = a.held[a.w], p = new V3(); g.updateWorldMatrix(true, true); box.setFromObject(g); box.getCenter(p); p.add(b.root.position.clone().sub(a.root.position).setY(0).normalize().multiplyScalar(.27)); p.y += .06; muzzle(p); await sleep(.12) }
  else if (a.man) { anim(a, 'Sword_Attack', { once: 1, fade: .08, speed: 1.4 }); await sleep(.42) }
  else { sfx('beast', .8, .8); anim(a, 'bite', { once: 1, speed: 2.4, from: .6 }); const p = a.root.position.clone(), q = p.clone().lerp(b.root.position, .38); await sleep(.25); await tween(.16, t => a.root.position.lerpVectors(p, q, t)); tween(.4, t => a.root.position.lerpVectors(q, p, t)) }
  if (hit) { let n = rnd(...w.dmg), crit = Math.random() < (part ? .14 : .06), id = part && part[2]; if (id === 'head') n = Math.round(n * 1.6); if (id === 'legs' || id === 'arm') n = Math.round(n * .85); if (crit) n = Math.round(n * 1.5)
    sfx(w.gun ? 'hit' : 'melee', .8); log(`${A} ${verb('hit', 'hits')} ${B}${where} with the ${w.name.toLowerCase()} for ${n}.${crit ? ' A brutal one!' : ''}`, a.foe ? 'bad' : ''); await hurt(b, n, crit || id === 'head')
    if (alive(b) && (id === 'legs' || id === 'arm') && !b.state[id] && Math.random() < .6) { b.state[id] = 1; log(id === 'legs' ? `${b.name} is limping: walking costs double.` : `${b.name}'s ${b.man ? 'arm' : 'jaw'} is hurt: worse aim.`, 'big'); float(b, id === 'legs' ? 'LIMPING' : 'WEAK HIT', '#ffe15a') } }
  else { if (w.gun) { sfx('ricochet', .4); dust(b.root.position.clone().add(new V3(rnd(-1, 1) * .7, 0, .6)), 3, .8) } log(`${A} ${verb('miss', 'misses')} ${B}${where}. (${c.p}% chance, rolled ${roll})`, 'dim'); float(b, 'MISS', '#e8dcc0'); await sleep(.35) }
  if (alive(a)) { await sleep(.2); rest(a) } hud(); check(); return true
}
async function reload(u) { const n = u === me ? Math.min(6 - me.ammo, me.spare) : 6 - u.ammo; if (n < 1 || u.ap < 2) return; u.ap -= 2; u.ammo += n; if (u === me) me.spare -= n; anim(u, 'Pistol_Reload', { once: 1, speed: 1.3 }); for (let i = 0; i < 3; i++) { await sleep(.3); sfx('reload', .6, .95 + i * .07) } await sleep(.25); log(u === me ? `You load ${n} round${n > 1 ? 's' : ''}. ${me.spare} left in your pockets.` : `${u.name} reloads.`, u.foe ? 'bad' : ''); rest(u); hud() }
async function heal() { me.ap -= 3; me.kits--; const n = Math.min(rnd(16, 24), me.maxHp - me.hp); sfx('heal', .8); anim(me, 'Interact', { once: 1, speed: 1.4 }); await sleep(1.1); me.hp += n; float(me, '+' + n, '#7dff8a'); log(`You wrap your wounds with a patch kit: +${n} health.`); rest(me); hud() }

// ---------- turns ----------
function check() { if (over) return; if (!alive(me)) end(false); else if (!foes().length) end(true) }
function startTurn() { if (over) return; round++; me.ap = me.maxAp; busy = false; log(`Round ${round}. Your turn.`, 'dim'); $('turn').textContent = 'YOUR TURN'; camGo.copy(me.root.position).lerp(MID, .25); hud() }
async function run(f) { if (busy || over) return; busy = true; hover = null; hud(); try { await f() } finally { if (!over) { busy = false; hud() } } }
async function endTurn() {
  if (busy || over) return; busy = true; pick(null); hud()
  for (const u of foes()) { if (over) break; u.ap = u.maxAp; $('turn').textContent = u.name.toUpperCase(); camGo.copy(u.root.position); await sleep(.35); await think(u); await sleep(.15) }
  if (!over) startTurn()
}
async function think(u) {
  const w = WEP[u.w]
  for (let guard = 0; guard < 12 && alive(me) && !over; guard++) {
    if (w.gun && u.ammo < 1) { if (u.ap < 2) break; await reload(u); continue }
    const c = chance(u, me); if (u.ap >= w.ap && c.p >= (w.gun ? 30 : 1)) { await attack(u, me); continue }
    const can = Math.floor((u.ap - (w.gun ? w.ap : 0)) / step(u)); if (can < 1 && !(w.gun && c.p < 30 && u.ap >= step(u))) break
    const F = field(u, me); let path
    if (w.gun) { // the closest hex with a decent shot
      let best = null, bs = 1e9; for (const [k, d] of F.D) { const [q, r] = k.split(',').map(Number); if (q === me.q && r === me.r || d === 0) continue; const s = chance({ ...u, q, r }, me); if (s.p < 30) continue; const v = d * 2 - s.p / 12 + (dist({ q, r }, me) < 3 ? 6 : 0); if (v < bs) bs = v, best = { q, r } }
      path = best && F.path(best); if (path) path = path.slice(0, Math.floor(u.ap / step(u))) }
    else { path = F.path(me); if (path) path = path.slice(0, -1).slice(0, Math.floor(u.ap / step(u))) }
    if (!path || !path.length) break; await walk(u, path); if (w.gun && u.ap < w.ap) break
  }
}
async function end(won) { over = true; busy = true; pick(null); hud(); $('turn').textContent = won ? 'THE WELL IS YOURS' : 'YOU DIED'; await sleep(1.5); page(won ? 'won' : 'lost') }

// ---------- control bar, target card, pages ----------
const costOf = () => { const w = WEP[me.w]; return aiming ? w.aim : w.ap }
function hud() {
  if (!me) return; const w = WEP[me.w], on = !busy && !over; document.body.classList.toggle('melee', !w.gun)
  $('hpN').textContent = `${me.hp}/${me.maxHp}`; $('hpBar').style.setProperty('--v', me.hp / me.maxHp * 100 + '%'); $('hpBar').className = me.hp < me.maxHp * .35 ? 'low' : ''
  const use = hover?.cost || 0, ap = me.foe ? 0 : Math.max(0, me.ap); $('apN').textContent = `${ap}/${me.maxAp}`; $('apBar').replaceChildren(...Array.from({ length: me.maxAp }, (_, i) => { const e = document.createElement('i'); e.className = i < ap ? (i >= ap - use ? 'use' : 'on') : ''; return e }))
  $('wName').textContent = w.name; $('ammo').textContent = w.gun ? `${me.ammo}/6 +${me.spare}` : ''; $('state').textContent = w.gun && !me.ammo ? (me.spare ? 'EMPTY: RELOAD (R)' : 'OUT OF BULLETS: SWAP (Q)') : ''
  $('atkL').textContent = (w.gun ? 'SHOOT ' : 'STRIKE ') + w.ap; $('healL').textContent = `PATCH x${me.kits}`
  $('bSwap').disabled = !on || me.ap < 1; $('bAtk').disabled = $('bAim').disabled = !on || !foes().length; $('bAim').classList.toggle('on', aiming); $('bLoad').disabled = !on || !w.gun || me.ammo > 5 || !me.spare || me.ap < 2; $('bHeal').disabled = !on || !me.kits || me.ap < 3 || me.hp >= me.maxHp; $('bEnd').disabled = !on
  mark(mMe, alive(me) ? [me] : []); mark(mTarget, target ? [target] : []); mark(mPath, on && hover?.path ? hover.path : [])
  if (on) { const F = field(me), l = []; for (const [k, d] of F.D) if (d && d * step(me) <= me.ap) { const [q, r] = k.split(',').map(Number); l.push({ q, r }) } mark(mReach, l) } else mark(mReach, [])
  card()
}
function pick(u, aim = false) { target = u; aiming = !!u && aim }
function card() {
  const c = $('card'); if (!target || busy || over) { c.hidden = true; return } c.hidden = false; const u = target, w = WEP[me.w], list = u.man ? MAN : BEAST, no = !w.gun || me.ammo ? '' : 'Your gun is empty'
  $('cardName').textContent = u.name.toUpperCase(); $('cardHp').textContent = `Health ${u.hp}/${u.maxHp}`; $('cardNote').textContent = no || `${u.kind}. ${chance(me, u).why}`
  const mk = (n, p, cost, part) => { const b = document.createElement('button'); b.innerHTML = `<span></span><span>${p}% / ${cost} AP</span>`; b.firstChild.textContent = n; b.disabled = !p || me.ap < cost || !!no; b.onclick = () => { click(); fire(part) }; return b }
  $('parts').replaceChildren(...(aiming ? list.map(p => mk(p[0], chance(me, u, p[1]).p, w.aim, p)) : [mk(w.gun ? 'Shoot' : 'Strike', chance(me, u).p, w.ap), (() => { const b = mk('Aim at a part...', 1, w.aim); b.lastChild.textContent = w.aim + ' AP'; b.disabled = me.ap < w.aim || !!no || !chance(me, u).p; b.onclick = () => { click(); aiming = true; hud() }; return b })()]))
  place()
}
function place() { const c = $('card'); if (c.hidden || !target) return; const v = target.root.position.clone().setY(1).project(cam); let x = (v.x + 1) / 2 * innerWidth + 60, y = (1 - v.y) / 2 * innerHeight - c.offsetHeight / 2; if (x + c.offsetWidth > innerWidth - 10) x -= c.offsetWidth + 120; c.style.left = clamp(x, 8, innerWidth - c.offsetWidth - 8) + 'px'; c.style.top = clamp(y, 44, innerHeight - BAR - c.offsetHeight - 10) + 'px' }
const click = () => sfx('click', .5)
const fire = part => target && run(async () => { const t = target; await attack(me, t, part); if (over) return; if (!alive(t)) pick(null) })
const nearest = () => foes().sort((a, b) => chance(me, b).p - chance(me, a).p || dist(me, a) - dist(me, b))[0]
const DO = {
  bSwap: () => run(async () => { me.ap--; me.w = me.weps.find(x => x !== me.w); show(me); rest(me); log(`You take out your ${WEP[me.w].name.toLowerCase()}.`); await sleep(.25) }),
  bAtk: () => { if (busy) return; if (!target) { pick(nearest()); hud(); return } const c = chance(me, target), w = WEP[me.w]; if (w.gun && !me.ammo) { sfx('empty', .7); return log('Click. The gun is empty.', 'bad') } if (!c.p) return log(c.why + '.', 'dim'); if (me.ap < w.ap) return log('Not enough action points.', 'dim'); fire() },
  bAim: () => { if (busy) return; const was = aiming; if (!target) pick(nearest()); aiming = !was; hud() },
  bLoad: () => run(() => reload(me)), bHeal: () => run(heal), bEnd: endTurn }
for (const id in DO) $(id).onclick = () => { click(); DO[id](); $(id).blur() }
$('cardClose').onclick = () => { click(); pick(null); hud() }
const TEXT = { start: `<p>Years after the last war, Lake Cinder is a bowl of cracked salt. One hand pump still gives clean water, and a pair of raiders and their brine hound sit on it.</p><p>You carry a revolver, a pipe wrench and three patch kits. Take the well back.</p><p>Click the ground to walk. Click an enemy to see your chance to hit, then shoot or aim at a part. Every move costs action points (AP). End your turn when you run low.</p><p>Move the view: arrow keys or right drag. Zoom: wheel.</p>`, won: `<p>The dust settles. Nothing else moves on the flats.</p><p>The pump squeals, coughs, and gives you a cup of cold water. It is the best thing you have tasted in a year.</p>`, lost: `<p>The salt drinks what is left of you. By morning the wind has covered your tracks.</p><p>Someone else will have to come for the well.</p>` }
function page(k) { $('cover').hidden = false; $('coverText').innerHTML = TEXT[k]; $('go').firstChild.textContent = k === 'start' ? 'START' : 'AGAIN'; $('cred').firstChild.textContent = 'CREDITS'; $('cred').dataset.back = k }
$('cred').onclick = async () => { click2(); const b = $('cred'); if (b.firstChild.textContent === 'BACK') return page(b.dataset.back || 'start'); const t = await (await fetch('credits.txt')).text(); $('coverText').replaceChildren(...t.trim().split('\n').map(l => { const p = document.createElement('p'); p.textContent = l; return p })); b.firstChild.textContent = 'BACK' }
const click2 = () => { sound().then(click) }
$('mute').onclick = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : 1; $('mute').firstChild.textContent = muted ? 'SOUND OFF' : 'SOUND ON'; click2() }
$('go').onclick = () => { click2(); $('cover').hidden = true; $('log').replaceChildren(); over = false; round = 0; pick(null); spawn(); log('Two raiders and a brine hound hold the well.', 'big'); startTurn() }

// ---------- mouse and keys ----------
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new V3(0, 1, 0), 0), ptr = new THREE.Vector2(); let drag = null
function under(e) { ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ptr, cam)
  let u = null, bd = 34; for (const f of foes()) for (const y of f.man ? [.4, 1, 1.6] : [.4, .8]) { const v = f.root.position.clone().setY(y).project(cam), d = Math.hypot((v.x + 1) / 2 * innerWidth - e.clientX, (1 - v.y) / 2 * innerHeight - e.clientY); if (d < bd) bd = d, u = f }
  const p = ray.ray.intersectPlane(plane, new V3()), h = p && toH(p.x, p.z); return { u, h: h && { q: h[0], r: h[1] } } }
$('view').addEventListener('pointermove', e => {
  if (drag) { const k = 2 * zoom / innerHeight, dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k * 1.75; camGo.add(new V3(-dx * .707 - dy * .707, 0, dx * .707 - dy * .707)); camAt.copy(camGo); drag = { x: e.clientX, y: e.clientY }; return }
  const t = $('tip'); if (busy || over) { t.hidden = true; $('view').style.cursor = ''; return }
  const { u, h } = under(e); let txt = ''; hover = null
  if (u) { const c = chance(me, u); txt = c.p ? `${u.name}\n${c.p}% to hit` : `${u.name}\n${c.why}` }
  else if (h && cells.has(key(h.q, h.r)) && !solid.has(key(h.q, h.r))) { const p = field(me).path(h); if (p?.length) { const cost = p.length * step(me); txt = `Walk: ${cost} AP`; if (cost <= me.ap) hover = { path: p, cost, h }; else txt += '\nToo far this turn' } }
  $('view').style.cursor = u ? 'crosshair' : hover ? 'pointer' : ''; t.hidden = !txt; t.textContent = txt; t.style.left = Math.min(e.clientX + 16, innerWidth - 190) + 'px'; t.style.top = Math.min(e.clientY + 14, innerHeight - BAR - 50) + 'px'; hud() })
$('view').addEventListener('pointerleave', () => { $('tip').hidden = true; if (hover) { hover = null; hud() } })
$('view').addEventListener('pointerdown', e => { if (e.button) { drag = { x: e.clientX, y: e.clientY }; $('view').setPointerCapture(e.pointerId); $('tip').hidden = true; return } if (busy || over) return
  const { u, h } = under(e); if (u) { click(); pick(u, aiming); hud(); $('tip').hidden = true; return }
  if (h) { const p = field(me).path(h); if (p?.length && p.length * step(me) <= me.ap) { $('tip').hidden = true; click(); pick(null); run(() => walk(me, p)) } else if (target) { pick(null); hud() } } })
addEventListener('pointerup', () => drag = null); $('view').addEventListener('contextmenu', e => e.preventDefault())
$('view').addEventListener('wheel', e => { zoom = clamp(zoom * (e.deltaY > 0 ? 1.1 : .91), 4.5, 12); fit() }, { passive: true })
const held = new Set(), K = { q: 'bSwap', f: 'bAtk', a: 'bAim', r: 'bLoad', h: 'bHeal', ' ': 'bEnd' }
addEventListener('keydown', e => { if (!$('cover').hidden) return; if (e.key.startsWith('Arrow')) { held.add(e.key); e.preventDefault() } if (e.repeat || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape') { pick(null); hud() } const b = K[e.key.toLowerCase()]; if (b) { e.preventDefault(); if (!$(b).disabled) $(b).click() } })
addEventListener('keyup', e => held.delete(e.key)); addEventListener('blur', () => held.clear())

// ---------- blowing dust ----------
let motes; function haze() { const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([MID.x + (Math.random() - .5) * 44, Math.random() * 5, MID.z + (Math.random() - .5) * 44], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); motes = new THREE.Points(g, new THREE.PointsMaterial({ color: '#e8c08a', size: 5, sizeAttenuation: false, transparent: true, opacity: .28, alphaMap: fxT.dustA, depthWrite: false })); motes.frustumCulled = false; scene.add(motes) }
const gusts = []

let last = performance.now()
function frame(now) {
  requestAnimationFrame(frame); tick(Math.min(.05, (now - last) / 1000)); last = now }
function tick(dt) {
  for (let i = waits.length; i--;) if ((waits[i].t -= dt) <= 0) waits.splice(i, 1)[0].ok()
  for (let i = tweens.length; i--;) { const w = tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.s); w.f(k); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.ok() } }
  for (const u of units) u.mix.update(dt)
  const v = dt * 9; if (held.size) { const x = held.has('ArrowRight') - held.has('ArrowLeft'), y = held.has('ArrowDown') - held.has('ArrowUp'); camGo.x += (x + y) * v * .707; camGo.z += (y - x) * v * .707 }
  camGo.x = clamp(camGo.x, 2, 27); camGo.z = clamp(camGo.z, 0, 20); camAt.lerp(camGo, 1 - Math.exp(-dt * 5)); cam.position.copy(camAt).add(VIEW); cam.lookAt(camAt)
  if (motes) { const p = motes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) + dt * (2 + i % 5 * .5), z = p.getZ(i) + dt * .8; if (x > MID.x + 22) x -= 44; if (z > MID.z + 22) z -= 44; p.setXYZ(i, x, p.getY(i), z) } p.needsUpdate = true }
  for (const g of gusts) { g.position.x += dt * 1.5; g.position.z += dt * .5; if (g.position.x > MID.x + 24) g.position.x -= 48; if (g.position.z > MID.z + 18) g.position.z -= 36 }
  place(); if (!CF.quiet) ren.render(scene, cam) // quiet: for quick test fights
}
// ---------- start ----------
page('start')
try {
  loadFx()
  await new Promise((ok, no) => { fxT.dust = tl.load(FX.dust, t => { // the puff picture is dark smoke on pale blue: turn how dark it is into how solid it is
    const c = document.createElement('canvas'), i = t.image; c.width = c.height = 128; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 128, 128); const d = x.getImageData(0, 0, 128, 128), bg = d.data[0] + d.data[1] + d.data[2]; for (let k = 0; k < d.data.length; k += 4) { const px = k / 4 % 128 - 64, py = (k / 4 >> 7) - 64, a = clamp((bg - d.data[k] - d.data[k + 1] - d.data[k + 2]) / bg * 1.5, 0, 1) * clamp((64 - Math.hypot(px, py)) / 20, 0, 1) * 255; d.data[k] = d.data[k + 1] = d.data[k + 2] = a; d.data[k + 3] = 255 } x.putImageData(d, 0, 0); fxT.dustA = new THREE.CanvasTexture(c); ok() }, undefined, no) })
  await Promise.all(['rigged/hero', 'rigged/raider-punk', 'rigged/raider-mask', 'beast', 'shack-tin', 'shack-wood', 'car-pickup', 'car-van', 'car-wreck', 'wall-brick', 'pump', 'barrel', 'scrap-gear', 'scrap-pile', 'tires', 'rock', 'fence', 'tree', 'water-tower', 'pole', 'bush', 'revolver', 'wrench', 'machete'].map(model))
  { const b = models.bush, m = await b.parser.getDependency('texture', 0); m.colorSpace = THREE.SRGBColorSpace; b.scene.traverse(x => { if (x.isMesh) x.material = new THREE.MeshStandardMaterial({ map: m, alphaTest: .4, side: 2, roughness: 1 }) }) } // its old material type is not read by three.js
  map(); haze(); for (let i = 0; i < 9; i++) { const s = sprite(null, { color: '#d9a874', opacity: .09, alphaMap: fxT.dustA }); s.position.set(MID.x + (Math.random() - .5) * 44, .8, MID.z + (Math.random() - .5) * 34); s.scale.set(11, 4.5, 1); gusts.push(s) }
  spawn(); hud(); $('go').disabled = false; page('start'); requestAnimationFrame(frame)
} catch (e) { console.error(e); $('coverText').textContent = 'Could not load: ' + e.message }
window.CF = { get s() { return { me, units, busy, over, target, round, solid, played } }, THREE, scene, cam, tick, chance, field, sight, dist, off, key, cells, toW, setZoom(z) { zoom = z; fit() }, look(p) { camGo.copy(p); camAt.copy(p) } }
