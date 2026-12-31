// Sounds and the looping tune, all through Web Audio.
const NAMES = ['music', 'sfx-win', 'sfx-lose', 'sfx-deliver', 'sfx-yay', 'sfx-pop', 'sfx-squawk', 'sfx-bell', 'sfx-whoosh', 'sfx-flap'];
const VOLUME = { music: .4, 'sfx-win': .9, 'sfx-lose': .6, 'sfx-deliver': .7, 'sfx-yay': .6, 'sfx-pop': .8, 'sfx-squawk': .4, 'sfx-bell': .6, 'sfx-whoosh': .6, 'sfx-flap': .3 };
const buffers = {};
let ctx, out, music, muted = false;

// Called from the first tap: browsers only allow sound after one.
export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 1;
  out.connect(ctx.destination);
  for (const name of NAMES) {
    fetch(`public/assets/audio/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => {
      buffers[name] = b;
      if (name === 'music') startMusic();
    }).catch(() => {}); // the game plays on without that sound
  }
}

function startMusic() {
  const b = buffers.music, d = b.getChannelData(0);
  let from = 0, to = d.length - 1;
  while (from < to && Math.abs(d[from]) < .004) from++;
  while (to > from && Math.abs(d[to]) < .004) to--;
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.loop = true;
  s.loopStart = from / b.sampleRate;
  s.loopEnd = to / b.sampleRate;
  music = ctx.createGain();
  music.gain.value = VOLUME.music;
  s.connect(music).connect(out);
  s.start(0, s.loopStart);
}

export function play(name, rate = 1, length) {
  if (!buffers[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buffers[name];
  s.playbackRate.value = rate;
  g.gain.value = VOLUME[name];
  s.connect(g).connect(out);
  s.start(0, 0, length ?? s.buffer.duration);
}

export function quietMusic(on) {
  if (music) music.gain.setTargetAtTime(VOLUME.music * (on ? .25 : 1), ctx.currentTime, .15);
}
export function toggleMute() {
  muted = !muted;
  if (out) out.gain.value = muted ? 0 : 1;
  return muted;
}
export function sleepAudio(asleep) {
  if (ctx) asleep ? ctx.suspend() : ctx.resume();
}
