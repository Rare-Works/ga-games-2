import { base } from './looks.js';
const FILES = { shot: 1, melee: 1, hit: 1, 'step-1': 1, 'step-2': 1, button: 1, reload: 1, heal: 1, die: 1, roar: 1 };
export class Sound {
  constructor() { this.music = true; this.sfx = true; this.buffers = {}; this.played = {}; this.tunes = {}; }
  start() { // browsers only allow sound after a click
    if (!this.ctx) { this.ctx = new AudioContext(); this.out = this.ctx.createGain(); this.out.gain.value = 0.8; this.out.connect(this.ctx.destination); }
    this.ctx.resume(); this.awake = true; this.tune();
  }
  async load(look) {
    if (this.buffers[look]) return;
    const b = this.buffers[look] = {};
    const ctx = this.ctx || new OfflineAudioContext(1, 1, 44100);
    const get = async (name, stem) => {
      for (const ext of look === 'gloop' && /^(melee|reload|heal)$/.test(name) ? ['mp3'] : ['wav']) {
        const r = await fetch(`${base(look)}${stem}.${ext}`); if (!r.ok) { console.error('sound missing', look, name); continue; }
        b[name] = await ctx.decodeAudioData(await r.arrayBuffer());
      }
    };
    await Promise.all([...Object.keys(FILES).map(n => get(n, 'audio/' + n)), get('hurt', 'voice/hurt')]);
  }
  use(look) { this.look = look; this.tune(); }
  tune() {
    for (const [k, a] of Object.entries(this.tunes)) if (k !== this.look || !this.music || !this.awake) a.pause();
    if (!this.look || !this.music || !this.awake) return;
    const a = this.tunes[this.look] ||= Object.assign(new Audio(base(this.look) + 'audio/music.mp3'), { loop: true, volume: 0.32 });
    a.play().catch(e => { if (e.name !== 'AbortError') console.warn('music did not start:', e.message); });
  }
  play(name, vol = 1, rate = 1) {
    const buf = this.buffers[this.look]?.[name];
    if (!this.ctx || !this.sfx || !buf) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.out); s.start();
    const id = this.look + '/' + name; this.played[id] = (this.played[id] || 0) + 1;
  }
  step(big) { this.foot = !this.foot; this.play(this.foot ? 'step-1' : 'step-2', big ? 0.9 : 0.55, (big ? 0.72 : 1) * (0.94 + Math.random() * 0.12)); }
}
