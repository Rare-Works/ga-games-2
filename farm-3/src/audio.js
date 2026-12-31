import { base } from './looks.js';

let ctx, master, track = null;
const cache = new Map();
const SFX = { dig: 'sfx-dig', water: 'sfx-water', pick: 'sfx-pick', plant: 'sfx-plant', refill: 'sfx-well', coin: 'sfx-coin', click: 'sfx-click' };
const VOL = { dig: 0.5, water: 0.4, pick: 0.6, plant: 0.55, refill: 0.45, coin: 0.5, click: 0.35 };
export const sound = { on: true };

async function load(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((buf) => ({ buf, ...ends(buf) })));
  return cache.get(url);
}
// First and last sound in the file, so a loop has no gap.
function ends(buf) {
  const d = buf.getChannelData(0); let a = 0, b = d.length - 1;
  while (a < b && Math.abs(d[a]) < 0.002) a++;
  while (b > a && Math.abs(d[b]) < 0.002) b--;
  return { from: a / buf.sampleRate, to: b / buf.sampleRate };
}

export function startAudio() {
  if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = sound.on ? 1 : 0; master.connect(ctx.destination); }
  ctx.resume();
}
export function toggleSound() { sound.on = !sound.on; if (master) master.gain.setTargetAtTime(sound.on ? 1 : 0, ctx.currentTime, 0.1); }

export async function play(name) {
  if (!ctx) return;
  try {
    const s = await load(`public/assets/audio/${SFX[name]}.mp3`), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = s.buf; src.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = VOL[name];
    src.connect(g).connect(master); src.start(0, s.from);
  } catch (e) { console.warn('sound', name, e.message); }
}

let wanted = 0;
export async function setLook(look) {
  if (!ctx) return;
  const mine = ++wanted;
  const names = ['music', 'day-birds', 'night-crickets'];
  const loaded = await Promise.all(names.map((n) => load(`${base(look)}audio/${n}.mp3`).catch((e) => { console.warn('sound', n, e.message); return null; })));
  if (mine !== wanted) return;
  const old = track;
  if (old) { old.out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => old.src.forEach((s) => s.stop()), 2500); }
  const out = ctx.createGain(); out.gain.value = 0; out.connect(master); out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
  track = { look, out, src: [], gains: {} };
  loaded.forEach((s, i) => {
    if (!s) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = s.buf; src.loop = true; src.loopStart = s.from; src.loopEnd = s.to; g.gain.value = i ? 0 : 0.42;
    src.connect(g).connect(out); src.start(0, s.from); track.src.push(src); track.gains[names[i]] = g;
  });
}
// night: 0 by day, 1 at night. Birds fade out as the crickets fade in.
export function setNight(night) {
  if (!track) return;
  const set = (n, v) => track.gains[n] && track.gains[n].gain.setTargetAtTime(v, ctx.currentTime, 0.5);
  set('day-birds', 0.22 * (1 - night)); set('night-crickets', 0.2 * night);
}
export const audioInfo = () => ({ state: ctx && ctx.state, look: track && track.look, playing: track ? Object.fromEntries(Object.entries(track.gains).map(([k, g]) => [k, +g.gain.value.toFixed(2)])) : {} });
