// Sounds and music with Web Audio. Files come from the game-assets slots.
const MUSIC = ['music-title', 'music-play', 'music-boss', 'jingle-win', 'jingle-final', 'jingle-nap'];
const SFX = ['bonk-1', 'bonk-2', 'swing', 'poof', 'boing', 'pop', 'bolt', 'yay', 'ready', 'button', 'star', 'ouch', 'confetti',
  'robot-off', 'robot-see', 'robot-happy', 'robot-throw', 'munch', 'egg', 'stomp'].map((n) => 'sfx-' + n);
const ROARS = ['roar-big', 'roar-horn', 'roar-trumpet'];

const ctx = new AudioContext();
const master = ctx.createGain();
master.connect(ctx.destination);
const musicBus = ctx.createGain();
musicBus.gain.value = 0.42;
musicBus.connect(master);

const buffers = {};
const lastPlayed = {};
let current = null;
let wanted = '';

export const audioFiles = [...MUSIC, ...SFX, ...ROARS];

export async function loadSound(name) {
  const res = await fetch(`assets/audio/${name}.mp3`);
  if (!res.ok) throw new Error(`Sound ${name}: ${res.status}`);
  buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
}

export function setMuted(muted) { master.gain.value = muted ? 0 : 1; }

// Browsers only let sound start after a tap or a key.
export function unlock() { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });

export function sfx(name, { volume = 1, rate = 1 } = {}) {
  const now = ctx.currentTime;
  if (now - (lastPlayed[name] ?? -1) < 0.05) return;
  lastPlayed[name] = now;
  const src = ctx.createBufferSource();
  src.buffer = buffers[name];
  src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(gain).connect(master);
  src.start();
}

export function music(name) {
  if (wanted === name) return;
  wanted = name;
  const now = ctx.currentTime;
  if (current) {
    current.gain.gain.setTargetAtTime(0, now, 0.2);
    current.src.stop(now + 1.2);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffers[name];
  src.loop = true;
  src.loopStart = 0.05;
  src.loopEnd = src.buffer.duration - 0.06;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.setTargetAtTime(1, now, 0.15);
  src.connect(gain).connect(musicBus);
  src.start();
  current = { src, gain };
}
