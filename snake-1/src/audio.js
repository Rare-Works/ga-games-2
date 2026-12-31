// Music, background and effects. Each look has its own files under the same names.
import { artPaths } from './art.js';

const EFFECTS = ['eat', 'power', 'gate-sound', 'crash', 'portal-sound', 'win'];
const LEVEL = { eat: 0.8, power: 0.7, 'gate-sound': 0.8, crash: 0.9, 'portal-sound': 0.6, win: 0.8, lose: 0.5, click: 0.5 };
const MUSIC = 0.42;

export class Sound {
  constructor(muted) {
    this.muted = muted;
    this.sets = {};
    this.look = '';
    this.wanted = 1;
  }

  // Browsers only allow sound after a key or a click.
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 1;
      this.out.connect(this.ctx.destination);
      this.shared = this.read('', ['lose', 'click']);
      if (this.look) this.play(this.look);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  async read(look, names) {
    const at = await artPaths(look);
    const set = {};
    await Promise.all(names.map(async (n) => {
      try { set[n] = await this.ctx.decodeAudioData(await (await fetch(at(n))).arrayBuffer()); }
      catch (e) { console.warn('No sound for', look, n, e); }
    }));
    return set;
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03);
  }

  // Fades to the music and background of a look.
  async play(look) {
    this.look = look;
    if (!this.ctx) return;
    this.sets[look] ||= this.read(look, ['music', 'ambience', ...EFFECTS]);
    const set = await this.sets[look];
    if (this.look !== look || this.playing === look) return;
    this.playing = look;
    const now = this.ctx.currentTime;
    for (const l of this.loops || []) { l.gain.gain.setTargetAtTime(0, now, 0.25); l.src.stop(now + 1.5); }
    this.loops = [['music', MUSIC], ['ambience', 0.22]].filter(([n]) => set[n]).map(([n, volume]) => {
      const src = this.ctx.createBufferSource();
      src.buffer = set[n];
      src.loop = true;
      // An mp3 has a moment of silence at both ends: loop between the first and the last sound.
      const d = set[n].getChannelData(0);
      let a = 0;
      let b = d.length - 1;
      while (a < b && Math.abs(d[a]) < 0.002) a++;
      while (b > a && Math.abs(d[b]) < 0.002) b--;
      src.loopStart = a / set[n].sampleRate;
      src.loopEnd = b / set[n].sampleRate;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(volume * (n === 'music' ? this.wanted : 1), now, 0.5);
      src.connect(gain).connect(this.out);
      src.start(now, src.loopStart);
      return { src, gain, music: n === 'music' };
    });
  }

  // 1 while playing, less in menus.
  musicLevel(v) {
    this.wanted = v;
    for (const l of this.loops || []) if (l.music) l.gain.gain.setTargetAtTime(MUSIC * v, this.ctx.currentTime, 0.2);
  }

  async effect(name, rate = 1, seconds = 2.6) {
    if (!this.ctx) return;
    const set = await (name === 'lose' || name === 'click' ? this.shared : this.sets[this.look]);
    if (!set?.[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = set[name];
    src.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.value = LEVEL[name];
    if (set[name].duration > seconds) gain.gain.setTargetAtTime(0, now + seconds - 0.6, 0.2);
    src.connect(gain).connect(this.out);
    src.start(now);
    src.stop(now + seconds + 1);
  }
}
