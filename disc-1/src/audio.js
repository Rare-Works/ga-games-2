const FILES = { music: 'music.mp3', birds: 'birds.mp3', ace: 'sfx-ace.ogg', birdie: 'sfx-birdie.ogg', holed: 'sfx-holed.ogg', finish: 'sfx-finish.ogg', click: 'sfx-click.ogg', select: 'sfx-select.ogg', error: 'sfx-error.ogg', chains: 'sfx-chains.mp3', throw: 'sfx-throw.mp3', tree: 'sfx-tree.mp3', leaves: 'sfx-leaves.mp3', metal: 'sfx-metal.mp3', splash: 'sfx-splash.mp3', cheer: 'sfx-cheer.mp3', land: 'sfx-land.mp3' };
let ctx, sfxGain, musicGain; const buf = {};
export const prefs = { sound: true, music: true };
export async function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new AudioContext(); sfxGain = ctx.createGain(); musicGain = ctx.createGain();
  sfxGain.connect(ctx.destination); musicGain.connect(ctx.destination); apply();
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => { try { buf[k] = await ctx.decodeAudioData(await (await fetch('public/assets/audio/' + f)).arrayBuffer()); } catch (e) { console.warn('sound failed: ' + f, e); } }));
  loop('music', 0.3); loop('birds', 0.9);
}
function loop(k, vol) {
  if (!buf[k]) return; const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[k]; s.loop = true; s.loopStart = 0.05; s.loopEnd = buf[k].duration - 0.05; g.gain.value = vol; s.connect(g).connect(musicGain); s.start(0, 0.05);
}
export function play(k, vol = 1, rate = 1) {
  if (!ctx || !buf[k]) return; const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(sfxGain); s.start();
}
export function apply() { if (!ctx) return; sfxGain.gain.value = prefs.sound ? 1 : 0; musicGain.gain.value = prefs.music ? 1 : 0; }
export function hold(paused) { if (musicGain) musicGain.gain.value = prefs.music ? (paused ? 0.35 : 1) : 0; }
