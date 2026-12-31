// Music, day and night sounds, and short effects. Music and effects can be switched off on their own.
// Some of the files are whole recordings: a sound fades out after this many seconds.
const LONGEST = { build: 1.6, win: 11, unlock: 3 };
export class Sound {
  constructor() { this.music = localStorage.getItem('town-1-music') !== 'off'; this.fx = localStorage.getItem('town-1-fx') !== 'off'; this.sets = {}; this.last = {}; this.night = 0; }
  start() { if (!this.ctx) { this.ctx = new AudioContext(); } this.ctx.resume(); this.on = true; if (this.want) this.use(...this.want); }
  use(look, files, volume) {
    this.want = [look, files, volume]; this.volume = volume; this.look = look; if (!this.on) return;
    if (!this.sets[look]) {
      const s = this.sets[look] = { loops: {}, fx: {} };
      for (const k of ['music', 'amb-day', 'amb-night']) { const a = new Audio(files[k]); a.loop = true; a.volume = 0; s.loops[k] = a; }
      for (const k in files) if (k.startsWith('sfx-')) fetch(files[k]).then((r) => { if (!r.ok) throw new Error(files[k] + ' ' + r.status); return r.arrayBuffer(); }).then((b) => this.ctx.decodeAudioData(b)).then((b) => { s.fx[k] = b; }).catch((e) => console.error('Sound not loaded:', e.message));
    }
  }
  // Called every frame: slides every loop to the volume it should have.
  step(dt, night) {
    if (!this.on) return;
    for (const look in this.sets) for (const k in this.sets[look].loops) {
      const a = this.sets[look].loops[k], here = look === this.look && !document.hidden, want = !here ? 0 : k === 'music' ? (this.music ? this.volume : 0) : this.fx ? (k === 'amb-day' ? 1 - night : night) * 0.3 : 0;
      a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(want - a.volume) * Math.min(Math.abs(want - a.volume), dt * 0.6)));
      if (want > 0 && a.paused) a.play().catch(() => {}); else if (want === 0 && a.volume === 0 && !a.paused) a.pause();
    }
  }
  hush() { for (const s of Object.values(this.sets)) for (const a of Object.values(s.loops)) { a.volume = 0; a.pause(); } }
  play(name, vol = 0.6, gap = 0.05, rate = 1) {
    if (!this.on || !this.fx) return; const now = this.ctx.currentTime, b = this.sets[this.look]?.fx['sfx-' + name]; if (!b || now - (this.last[name] ?? -9) < gap) return; this.last[name] = now;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); g.gain.value = vol; s.connect(g).connect(this.ctx.destination);
    const long = LONGEST[name] || 4; s.start(); if (b.duration > long) { g.gain.setValueAtTime(vol, now + long - 0.4); g.gain.linearRampToValueAtTime(0, now + long); s.stop(now + long); }
  }
  flip(what) { this[what] = !this[what]; localStorage.setItem('town-1-' + what, this[what] ? 'on' : 'off'); }
}
