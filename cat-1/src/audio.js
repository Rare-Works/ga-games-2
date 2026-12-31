import { url } from './assets.js';

const NAMES = ['meow1', 'meow2', 'meow3', 'purr', 'smash', 'clink1', 'clink2', 'clink3', 'thud', 'pop', 'win', 'sparkle', 'laugh', 'whoosh', 'click', 'step', 'music'];
let ctx, master, musicGain;
const buffers = {};
export let muted = localStorage.getItem('cat-1-muted') === '1';

/** Browsers only allow sound after a touch or key, so this is called from the first one. */
export async function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.22;
  musicGain.connect(master);
  await Promise.all(NAMES.map(async (n) => {
    try { buffers[n] = await ctx.decodeAudioData(await (await fetch(url(n))).arrayBuffer()); } catch (e) { console.warn('sound', n, e); }
  }));
  if (!buffers.music) return;
  const m = ctx.createBufferSource();
  m.buffer = buffers.music;
  m.loop = true;
  m.loopStart = 0.05;
  m.loopEnd = m.buffer.duration - 0.6;
  m.connect(musicGain);
  m.start();
}

export function play(name, { volume = 1, rate = 1, vary = 0.08, seconds = 0 } = {}) {
  if (!ctx || !buffers[name] || ctx.state !== 'running') return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buffers[name];
  s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
  g.gain.value = volume;
  s.connect(g).connect(master);
  s.start();
  if (seconds) {
    g.gain.setValueAtTime(volume, ctx.currentTime + seconds * 0.6);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + seconds);
    s.stop(ctx.currentTime + seconds);
  }
}

export const meow = () => play(['meow1', 'meow2', 'meow3'][Math.floor(Math.random() * 3)], { volume: 0.7, rate: 1.12 });

export function setMuted(m) {
  muted = m;
  localStorage.setItem('cat-1-muted', m ? '1' : '0');
  if (master) master.gain.value = m ? 0 : 1;
}
export function musicSoft(soft) { if (musicGain) musicGain.gain.setTargetAtTime(soft ? 0.08 : 0.22, ctx.currentTime, 0.2); }
export function sleep(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
