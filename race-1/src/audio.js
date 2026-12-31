// Sounds and music. Everything starts after the first tap, as browsers ask.
const BASE = 'public/assets/';
const SFX = ['beep', 'boing', 'boink', 'bonk', 'cheer', 'chime', 'click', 'coin', 'confetti', 'ding', 'drop', 'grab', 'inflate', 'kaching', 'laugh-a', 'laugh-b', 'laugh-c',
  'pins', 'rattle', 'ready', 'slip', 'soda', 'spin', 'splat', 'squeak', 'throw', 'trick', 'whistle-up', 'zip'];
const store = (k, d) => { try { return localStorage.getItem('race-1.' + k) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('race-1.' + k, v); } catch { /* private window */ } };

export const audio = {
  ctx: null, buf: {}, sound: store('sound', '1') === '1', music: store('music', '1') === '1', now: null, tracks: {}, last: {},
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.out = this.ctx.createGain(); this.out.gain.value = this.sound ? 0.8 : 0; this.out.connect(this.ctx.destination);
    const load = async (name, url) => { try { this.buf[name] = await this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); } catch (e) { console.warn('sound', name, e); } };
    for (const n of SFX) load(n, `${BASE}audio/sfx-${n}.mp3`);
    for (const n of ['ready', 'go', 'finished', 'victory']) load('voice-' + n, `${BASE}voice/voice-${n}.mp3`);
    for (const n of ['menu', 'race']) { const a = new Audio(`${BASE}audio/music-${n}.mp3`); a.loop = true; a.preload = 'auto'; this.tracks[n] = a; }
    if (this.want) this.playMusic(this.want);
  },
  play(name, vol = 1, rate = 1, gap = 0.05) {
    if (!this.ctx || !this.buf[name] || !this.sound) return;
    const t = this.ctx.currentTime; if (t - (this.last[name] ?? -9) < gap) return; this.last[name] = t;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.buf[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.out); s.start();
    return s;
  },
  roll(level, rate) { // the rattle of your own cart
    if (!this.ctx || !this.buf.rattle) return;
    if (!this.rattle) {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.buf.rattle; s.loop = true; s.loopStart = 3; s.loopEnd = 11;
      g.gain.value = 0; s.connect(g).connect(this.out); s.start(0, 3); this.rattle = { s, g };
    }
    this.rattle.g.gain.setTargetAtTime(level, this.ctx.currentTime, 0.1); this.rattle.s.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.1);
  },
  playMusic(name, rate = 1) {
    this.want = name;
    for (const [k, a] of Object.entries(this.tracks)) {
      a.volume = k === 'menu' ? 0.4 : 0.38;
      if (k === name && this.music) { if (this.now !== name) a.currentTime = 0; a.playbackRate = rate; a.play().catch(() => {}); } else a.pause();
    }
    this.now = name;
  },
  hush(on) { if (!this.ctx) return; if (on) { this.roll(0, 1); this.tracks[this.want]?.pause(); this.ctx.suspend(); } else { this.ctx.resume(); if (this.music) this.tracks[this.want]?.play().catch(() => {}); } },
  setSound(v) { this.sound = v; save('sound', v ? '1' : '0'); if (this.out) this.out.gain.value = v ? 0.8 : 0; },
  setMusic(v) { this.music = v; save('music', v ? '1' : '0'); const a = this.tracks[this.want]; if (a) v ? a.play().catch(() => {}) : a.pause(); },
  store, save,
};
