// Sound: every file is decoded once; loops skip the silence an mp3 has at its ends.
const files = { bark: 'sfx-bark.mp3', bark2: 'sfx-bark-two.mp3', whine: 'sfx-whine.mp3', pant: 'sfx-pant.mp3', eat: 'sfx-eat.mp3', splash: 'sfx-splash.mp3', applause: 'sfx-applause.mp3', levelup: 'sfx-levelup.mp3', chime: 'sfx-chime.mp3', tulip: 'sfx-tulip.mp3', pop: 'sfx-pop.mp3', bubble: 'sfx-bubble.mp3', bounce: 'sfx-bounce.mp3', aww: 'sfx-aww.mp3', squeak: 'sfx-squeak.mp3', snore: 'sfx-snore.mp3', day: 'music-day.mp3', night: 'music-night.ogg', show: 'music-show.mp3', birds: 'amb-birds.mp3' };
const ctx = new (window.AudioContext || window.webkitAudioContext)(), out = ctx.createGain(), buf = {}, loops = {};
out.connect(ctx.destination);
let muted = false, held = false;
export const setMuted = (m) => { muted = m; out.gain.value = m ? 0 : 1; };
export const hold = (h) => { held = h; h ? ctx.suspend() : ctx.resume(); };
export const unlock = () => { if (!held && ctx.state !== 'running') ctx.resume(); };
export const loadSounds = () => Promise.all(Object.entries(files).map(async ([k, f]) => {
  try { buf[k] = await ctx.decodeAudioData(await (await fetch('assets/audio/' + f)).arrayBuffer()); } catch (e) { console.warn('sound not loaded', f, e); }
}));
export function play(name, { vol = .7, rate = 1, at = 0, len = 0, wait = 0 } = {}) {
  if (!buf[name] || ctx.state !== 'running') return () => {};
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + wait;
  s.buffer = buf[name]; s.playbackRate.value = rate; s.connect(g).connect(out); g.gain.setValueAtTime(vol, t);
  if (len) { g.gain.setValueAtTime(vol, t + max0(len - .12)); g.gain.linearRampToValueAtTime(0, t + len); s.start(t, at, len * rate + .05); } else s.start(t, at);
  return () => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, .06); try { s.stop(n + .3); } catch { /* over already */ } };
}
const max0 = (v) => Math.max(0, v);
export function loop(name, vol) { // vol 0 fades it out
  let l = loops[name];
  if (!l) {
    if (!vol || !buf[name]) return;
    const b = buf[name], d = b.getChannelData(0), s = ctx.createBufferSource(); let i = 0, j = d.length - 1;
    while (i < j && Math.abs(d[i]) < .002) i++; while (j > i && Math.abs(d[j]) < .002) j--;
    l = loops[name] = { g: ctx.createGain(), s }; l.g.gain.value = 0; s.buffer = b; s.loop = true; s.loopStart = i / b.sampleRate; s.loopEnd = j / b.sampleRate;
    s.connect(l.g).connect(out); s.start(0, s.loopStart);
  }
  l.g.gain.setTargetAtTime(vol, ctx.currentTime, .5);
}
export function music(name) { for (const [n, v] of [['day', .2], ['night', .35], ['show', .22]]) loop(n, n === name ? v : 0); loop('birds', name === 'day' ? .25 : 0); }
export const bark = () => { const two = Math.random() < .3; two ? play('bark2', { rate: 1.25, len: .5, vol: .6 }) : play('bark', { rate: 1.2 + Math.random() * .12, at: [.0, .58][Math.random() * 2 | 0], len: .42, vol: .6 }); };
export const debugAudio = { ctx, buf };
