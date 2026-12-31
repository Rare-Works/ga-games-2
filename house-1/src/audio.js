// Music that loops without a gap, and the small sounds.
import { own, files } from './assets.js';
const NAMES = ['s-pick', 's-put', 's-putsoft', 's-turn', 's-coin', 's-buy', 's-door-open', 's-door-close', 's-step-wood', 's-step-grass-1', 's-step-grass-2', 's-step-stone-1', 's-step-stone-2', 's-rustle', 's-pluck', 's-star', 's-talk', 's-click', 's-no', 's-lamp', 's-crickets'];
const VOL = { 's-step-wood': .28, 's-step-grass-1': .3, 's-step-grass-2': .3, 's-step-stone-1': .25, 's-step-stone-2': .25, 's-talk': .4, 's-click': .35, 's-no': .35, 's-coin': .5, 's-turn': .5, 's-lamp': .5, 's-star': .55 };
export class Sound {
  constructor() { this.buf = {}; this.musicOn = localStorage.getItem('nestlewick-music') !== '0'; this.fxOn = localStorage.getItem('nestlewick-fx') !== '0'; this.last = {}; this.look = 0; }
  // Browsers only allow sound after the first click or key
  async start() {
    if (this.ctx) { this.ctx.resume(); return; }
    this.ctx = new AudioContext(); this.mus = this.ctx.createGain(); this.mus.gain.value = this.musicOn ? 1 : 0; this.mus.connect(this.ctx.destination); this.fx = this.ctx.createGain(); this.fx.gain.value = this.fxOn ? 1 : 0; this.fx.connect(this.ctx.destination);
    this.music(this.look); await Promise.all(NAMES.map(async n => { try { this.buf[n] = await this.get(own(n)); } catch (e) { console.warn('Sound missing', n, e); } })); this.night(this.dark || 0);
  }
  get(u) { return fetch(u).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)); }
  async music(look) {
    this.look = look; if (!this.ctx) return; const mine = this.token = {}; if (this.song) { const o = this.song; o.g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + .8); setTimeout(() => o.s.stop(), 900); this.song = null; }
    const b = await this.get(files(look, 'music')[0]); if (this.token !== mine) return; const d = b.getChannelData(0); let a = 0, z = d.length - 1; while (a < z && Math.abs(d[a]) < .003) a++; while (z > a && Math.abs(d[z]) < .003) z--;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = a / b.sampleRate; s.loopEnd = z / b.sampleRate; g.gain.value = 0; g.gain.linearRampToValueAtTime(.32, this.ctx.currentTime + 2); s.connect(g).connect(this.mus); s.start(0, s.loopStart); this.song = { s, g };
  }
  play(n, vol = 1, rate = 1) { const b = this.buf[n]; if (!b || !this.fxOn) return; const t = this.ctx.currentTime; if (t - (this.last[n] || -1) < .05) return; this.last[n] = t; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = (VOL[n] || .6) * vol; s.connect(g).connect(this.fx); s.start(); }
  night(k) { this.dark = k; if (!this.ctx || !this.buf['s-crickets']) return; if (!this.cr) { const s = this.ctx.createBufferSource(); s.buffer = this.buf['s-crickets']; s.loop = true; this.cr = this.ctx.createGain(); this.cr.gain.value = 0; s.connect(this.cr).connect(this.fx); s.start(); } this.cr.gain.setTargetAtTime(Math.max(0, k - .5) * .22, this.ctx.currentTime, 1); }
  setMusic(on) { this.musicOn = on; localStorage.setItem('nestlewick-music', on ? '1' : '0'); if (this.mus) this.mus.gain.value = on ? 1 : 0; }
  setFx(on) { this.fxOn = on; localStorage.setItem('nestlewick-fx', on ? '1' : '0'); if (this.fx) this.fx.gain.value = on ? 1 : 0; }
}
