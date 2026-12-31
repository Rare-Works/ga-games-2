// Music, room sound and effects. Long recordings with several steps or groans in a row are cut into pieces here.
const SHARED = {
  'groan-1': 'audio', 'groan-2': 'audio', 'groan-3': 'audio', 'groan-5': 'audio', bodyfall: 'audio', stab: 'audio', swing: 'audio', reload: 'audio', click: 'audio',
  page: 'audio', unlock: 'audio', drawer: 'audio', heartbeat: 'audio', gasp: 'audio', gate: 'audio', roar: 'audio', 'groan-4': 'voice', grunt: 'voice',
};
const OWN = ['music-explore', 'music-boss', 'music-safe', 'ambience', 'thunder', 'step', 'door-open', 'shot', 'boss-cry'];
const LOOPS = new Set(['music-explore', 'music-boss', 'music-safe', 'ambience', 'heartbeat']);

export class Sound {
  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.squash = this.ctx.createDynamicsCompressor();
    this.master.connect(this.squash).connect(this.ctx.destination);
    this.shared = {};
    this.looks = {};
    this.playing = {};
    this.muted = false;
    this.volume = 0.9;
    this.master.gain.value = this.volume;
  }

  unlock() { if (this.ctx.state === 'suspended') this.ctx.resume(); }

  toggleMute() {
    this.muted = !this.muted;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  async read(url, name) {
    const buffer = await this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
    return { buffer, ...(LOOPS.has(name) ? this.trim(buffer) : { pieces: this.cut(buffer) }) };
  }

  async loadShared() {
    await Promise.all(Object.entries(SHARED).map(async ([n, dir]) => { this.shared[n] = await this.read(`assets/${dir}/${n}.mp3`, n); }));
  }

  async loadLook(id) {
    if (this.looks[id]) return;
    const set = {};
    await Promise.all(OWN.map(async (n) => { set[n] = await this.read(`assets/options/${id}/audio/${n}.mp3`, n); }));
    this.looks[id] = set;
  }

  // An mp3 has a little silence at both ends: leave it out of the loop.
  trim(buffer) {
    const d = buffer.getChannelData(0);
    let a = 0, b = d.length - 1;
    while (a < b && Math.abs(d[a]) < 0.003) a++;
    while (b > a && Math.abs(d[b]) < 0.003) b--;
    return { from: a / buffer.sampleRate, to: b / buffer.sampleRate };
  }

  // Where each separate sound in a recording starts and how long it lasts.
  cut(buffer) {
    const d = buffer.getChannelData(0), hop = Math.round(buffer.sampleRate * 0.02), level = [];
    let peak = 0;
    for (let i = 0; i < d.length; i += hop) {
      let m = 0;
      for (let j = i; j < i + hop && j < d.length; j += 4) m = Math.max(m, Math.abs(d[j]));
      level.push(m);
      peak = Math.max(peak, m);
    }
    const pieces = [];
    let start = -1, quiet = 0;
    level.forEach((m, i) => {
      if (m > peak * 0.12) { if (start < 0) start = i; quiet = 0; } else if (start >= 0 && ++quiet > 7) { pieces.push([start, i - quiet]); start = -1; }
    });
    if (start >= 0) pieces.push([start, level.length]);
    return pieces.filter(([a, b]) => b - a > 1).map(([a, b]) => [Math.max(0, a * 0.02 - 0.02), (b - a) * 0.02 + 0.12]);
  }

  find(name) { return this.looks[this.look]?.[name] || this.shared[name]; }

  // One sound. opt: vol, rate, pan (-1..1), delay, max (seconds), piece (one random part of it)
  play(name, opt = {}) {
    const s = this.find(name);
    if (!s || this.ctx.state !== 'running') return 0;
    const { vol = 1, rate = 1, pan = 0, delay = 0, max = 99, piece = false } = opt;
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), side = this.ctx.createStereoPanner();
    src.buffer = s.buffer;
    src.playbackRate.value = rate;
    side.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(gain).connect(side).connect(this.master);
    const [from, length] = piece && s.pieces?.length ? s.pieces[Math.floor(Math.random() * s.pieces.length)] : [0, s.buffer.duration];
    const time = Math.min(length, max) / rate, at = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(vol, at);
    gain.gain.setValueAtTime(vol, at + Math.max(0, time - 0.12));
    gain.gain.linearRampToValueAtTime(0, at + time);
    src.start(at, from, Math.min(length, max) + 0.05);
    return time;
  }

  // Keep one loop going on a named track; a new name fades over.
  loop(track, name, vol, fade = 2) {
    const now = this.playing[track], key = name && `${this.look}/${name}`;
    if (now && now.key === key) { now.gain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.4); return; }
    if (now) {
      now.gain.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3);
      now.src.stop(this.ctx.currentTime + fade * 2);
      delete this.playing[track];
    }
    const s = name && this.find(name);
    if (!s) return;
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = s.buffer;
    src.loop = true;
    src.loopStart = s.from;
    src.loopEnd = s.to;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(vol, this.ctx.currentTime, fade / 3);
    src.connect(gain).connect(this.master);
    src.start(0, s.from);
    this.playing[track] = { src, gain, key };
  }
}
