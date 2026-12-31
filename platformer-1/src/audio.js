// Music and sounds, one set per look. Nothing plays before the first key press or click (browser rule).
import { ASSETS } from './view.js';

const SFX = ['jump', 'djump', 'land', 'coin', 'spring', 'hurt', 'stomp', 'goal', 'power', 'checkpoint', 'crumble', 'shoot', 'boss-hit', 'boss-die', 'slam'];
const FOR = { jump: 'jump', djump: 'djump', land: 'land', coin: 'coin', heart: 'power', spring: 'spring', hurt: 'hurt', shieldbreak: 'hurt', stomp: 'stomp', goal: 'goal', secret: 'goal', power: 'power', checkpoint: 'checkpoint', crumble: 'crumble', shoot: 'shoot', bosshit: 'boss-hit', bossdie: 'goal', burst: 'boss-die', slam: 'slam', roar: 'slam', bossjump: 'spring' };
const LEVEL = { land: 0.35, coin: 0.5, jump: 0.45, djump: 0.45, shoot: 0.45, crumble: 0.5, 'boss-die': 0.5 };

export class Sound {
  cache = new Map(); volume = 0.8;
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.42; this.musicBus.connect(this.master);
      this.setVolume(this.volume); if (this.want) this.music(...this.want);
      if (this.look) this.use(this.look);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  buffer(url) {
    if (!this.cache.has(url)) this.cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error('sound missing: ' + url); return r.arrayBuffer(); }).then((b) => this.ctx.decodeAudioData(b)));
    return this.cache.get(url);
  }
  use(look) { this.look = look; this.ready = {}; if (this.ctx) for (const n of SFX) this.buffer(`${ASSETS}${look}/audio/sfx-${n}.wav`).then((b) => { if (this.look === look) this.ready[n] = b; }, (e) => console.error(e)); }
  play(type) {
    const n = FOR[type], b = n && this.ready?.[n]; if (!b || !this.ctx || this.volume === 0) return;
    const now = this.ctx.currentTime; this.last ??= {}; if (now - (this.last[n] || -1) < 0.045) return; this.last[n] = now;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = type === 'coin' ? this.step(now) : 0.97 + Math.random() * 0.06; g.gain.value = LEVEL[n] ?? 0.6; s.connect(g).connect(this.master); s.start();
  }
  // coins picked up in a row climb a little in pitch
  step(now) { this.run = now - (this.coinAt || 0) < 0.6 ? Math.min(7, (this.run || 0) + 1) : 0; this.coinAt = now; return 2 ** (this.run / 12); }
  async music(look, name) {
    this.want = [look, name]; if (!this.ctx) return;
    const id = look + name; if (this.id === id) return; this.id = id;
    const old = this.track; this.track = null;
    if (old) { old.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15); old.s.stop(this.ctx.currentTime + 0.9); }
    let b; try { b = await this.buffer(`${ASSETS}${look}/audio/${name}.mp3`); } catch (e) { console.error(e); return; }
    if (this.id !== id) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), [from, to] = edges(b);
    s.buffer = b; s.loop = true; s.loopStart = from; s.loopEnd = to; g.gain.value = 0; g.gain.setTargetAtTime(1, this.ctx.currentTime, 0.2); s.connect(g).connect(this.musicBus); s.start(0, from); this.track = { s, g, length: to - from };
  }
  duck(on) { this.musicBus?.gain.setTargetAtTime(on ? 0.16 : 0.42, this.ctx.currentTime, 0.15); }
}

// where the sound starts and ends, so a loop has no silent gap
function edges(b) {
  const d = b.getChannelData(0), n = d.length; let i = 0, j = n - 1;
  while (i < n && Math.abs(d[i]) < 0.004) i++; while (j > i && Math.abs(d[j]) < 0.004) j--;
  return i >= j ? [0, b.duration] : [i / b.sampleRate, (j + 1) / b.sampleRate];
}
