// All sound is synthesised here. The score is generated bar by bar and drifts with the state of the company:
// calm companies get a slow major-seventh waltz-ish shuffle; troubled ones lose the major, then the melody.

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Chord = [bass, ...voicing]
const CALM = [[41, 57, 60, 64, 67], [38, 57, 60, 65, 69], [43, 55, 59, 65, 69], [36, 55, 59, 64, 67]];
const UNEASY = [[38, 57, 60, 65, 69], [46, 57, 62, 65, 70], [43, 55, 58, 62, 65], [45, 55, 61, 64, 67]];
const DIRE = [[38, 53, 57, 62, 64], [37, 53, 56, 61, 64], [36, 51, 55, 60, 63], [33, 52, 55, 61, 64]];
const SCALE = [[72, 74, 76, 79, 81, 84], [72, 74, 77, 79, 81, 82], [74, 75, 77, 81, 82]];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.music = 0.5;
    this.sfx = 0.7;
    this.muted = false;
    this.yielding = false; // another app is playing: effects only
    this.tension = 0; // 0..1, set by the game
    this.playing = false;
    this.wantRun = true;
    this.step = 0;
    this.nextAt = 0;
    this.melody = 2;
    this.timer = 0;
  }

  // Must be called from a user gesture the first time.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.build(new AC());
      } catch (e) {
        this.ctx = null;
        return;
      }
    }
    if (this.wantRun && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  build(ctx) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 2400;
    this.musicBus.connect(this.tone);
    this.tone.connect(comp);
    // A short feedback echo stands in for a room.
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.31;
    const back = ctx.createGain();
    back.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    this.tone.connect(echo);
    echo.connect(back);
    back.connect(echo);
    echo.connect(wet);
    wet.connect(comp);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(comp);
    const len = Math.floor(ctx.sampleRate * 0.5);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes(true);
    this.nextAt = ctx.currentTime + 0.2;
    this.timer = setInterval(() => this.schedule(), 60);
  }

  applyVolumes(now) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const set = (p, v) => (now ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.08));
    set(this.musicBus.gain, this.muted || this.yielding ? 0 : this.music * this.music * 0.9);
    set(this.sfxBus.gain, this.muted ? 0 : this.sfx * this.sfx * 1.1);
  }

  // Stand aside for (or come back from) somebody else's music.
  yieldMusic(on) {
    this.yielding = !!on;
    this.applyVolumes(false);
  }

  configure({ music, sfx, muted }) {
    this.music = music;
    this.sfx = sfx;
    this.muted = muted;
    this.applyVolumes(false);
  }

  suspend() {
    this.wantRun = false;
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resume() {
    this.wantRun = true;
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  // ---- voices ----
  env(bus, t, peak, attack, dur) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(bus);
    return g;
  }

  osc(type, f, t, dur, out, f2) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  keys(n, t, dur, vel) {
    const f = midi(n);
    this.osc('sine', f, t, dur, this.env(this.musicBus, t, vel, 0.012, dur));
    this.osc('sine', f * 2, t, dur * 0.5, this.env(this.musicBus, t, vel * 0.22, 0.006, dur * 0.5));
    this.osc('triangle', f * 1.003, t, dur * 0.8, this.env(this.musicBus, t, vel * 0.25, 0.02, dur * 0.8));
  }

  bass(n, t, dur, vel) {
    this.osc('triangle', midi(n), t, dur, this.env(this.musicBus, t, vel, 0.018, dur));
    this.osc('sine', midi(n), t, dur, this.env(this.musicBus, t, vel * 0.7, 0.01, dur));
  }

  hiss(bus, t, dur, vel, freq, q = 0.8, type = 'bandpass') {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    s.connect(f);
    f.connect(this.env(bus, t, vel, 0.004, dur));
    s.start(t, Math.random() * 0.2);
    s.stop(t + dur + 0.05);
  }

  schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (this.nextAt < c.currentTime) this.nextAt = c.currentTime + 0.05;
    this.tone.frequency.setTargetAtTime(this.playing ? 2600 - this.tension * 1500 : 1500, c.currentTime, 0.8);
    while (this.nextAt < c.currentTime + 0.25) {
      if (this.music > 0 && !this.muted && !this.yielding) this.beat(this.nextAt);
      const bpm = 82 + this.tension * 14;
      const swing = this.step % 2 === 0 ? 1.16 : 0.84;
      this.nextAt += (60 / bpm / 2) * swing;
      this.step++;
    }
  }

  beat(t) {
    const s = this.step % 8; // eighths in a bar
    const bar = Math.floor(this.step / 8);
    const mood = this.tension > 0.72 ? 2 : this.tension > 0.42 ? 1 : 0;
    const chord = [CALM, UNEASY, DIRE][mood][bar % 4];
    const quiet = !this.playing;
    const r = Math.random;
    if (s === 0) this.bass(chord[0], t, 1.1, 0.3);
    if (s === 5 && !quiet) this.bass(chord[0] + (r() < 0.5 ? 7 : 12), t, 0.5, 0.2);
    if (s === 0 || (s === 3 && r() < 0.7)) {
      for (let i = 1; i < chord.length; i++) this.keys(chord[i], t + i * 0.012, s === 0 ? 1.9 : 0.8, s === 0 ? 0.075 : 0.045);
    }
    if (mood < 2 && bar % 8 > 1 && r() < (quiet ? 0.22 : 0.4) && s !== 0) {
      const sc = SCALE[mood];
      this.melody = Math.max(0, Math.min(sc.length - 1, this.melody + Math.floor(r() * 3) - 1));
      this.keys(sc[this.melody], t, 0.9, 0.07);
    }
    if (mood === 2 && s % 2 === 0) this.osc('sine', midi(chord[0] + 12), t, 0.16, this.env(this.musicBus, t, 0.12, 0.01, 0.16));
    if (!quiet) {
      if (s % 2 === 1) this.hiss(this.musicBus, t, 0.05, 0.05, 7000, 0.7, 'highpass');
      if (s === 2 || s === 6) this.hiss(this.musicBus, t, 0.13, 0.085, 1900, 0.6);
    }
  }

  // ---- effects ----
  play(name) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.muted || this.sfx <= 0) return;
    const t = c.currentTime + 0.005;
    const b = this.sfxBus;
    const note = (type, f, at, dur, vel, f2) => this.osc(type, f, t + at, dur, this.env(b, t + at, vel, 0.006, dur), f2);
    switch (name) {
      case 'tap': note('sine', 420, 0, 0.05, 0.12, 330); break;
      case 'tab': this.hiss(b, t, 0.05, 0.16, 2600); note('sine', 300, 0, 0.05, 0.08); break;
      case 'buy': // a till: two bells and a drawer
        note('triangle', 1046, 0, 0.16, 0.16); note('triangle', 1568, 0.07, 0.28, 0.16);
        this.hiss(b, t + 0.02, 0.09, 0.12, 3200); break;
      case 'invest':
        note('triangle', 523, 0, 0.18, 0.16); note('triangle', 659, 0.08, 0.18, 0.16); note('triangle', 1046, 0.16, 0.4, 0.18);
        this.hiss(b, t, 0.12, 0.14, 900); break;
      case 'on': // a rubber stamp
        note('sine', 150, 0, 0.18, 0.55, 58); this.hiss(b, t, 0.08, 0.35, 700, 0.5); note('sawtooth', 98, 0.09, 0.32, 0.06, 82); break;
      case 'off': this.hiss(b, t, 0.16, 0.16, 1500); note('sine', 392, 0.04, 0.14, 0.12); note('sine', 523, 0.13, 0.22, 0.12); break;
      case 'deny': note('square', 160, 0, 0.09, 0.06); note('square', 130, 0.1, 0.13, 0.06); break;
      case 'bad': note('sawtooth', 196, 0, 0.34, 0.09, 176); note('sawtooth', 147, 0.2, 0.55, 0.1, 118); this.hiss(b, t + 0.2, 0.3, 0.07, 400); break;
      case 'news': for (let i = 0; i < 5; i++) this.hiss(b, t + i * 0.055, 0.03, 0.2, 2400 + (i % 2) * 700); break;
      case 'dilemma': note('triangle', 587, 0, 0.3, 0.15); note('triangle', 440, 0.16, 0.5, 0.15); break;
      case 'bell':
        [1, 2.01, 2.76, 5.4].forEach((m, i) => { note('sine', 440 * m, 0, 1.9 / (i + 1), 0.17 / (i + 1)); note('sine', 440 * m, 0.32, 2.2 / (i + 1), 0.15 / (i + 1)); }); break;
      case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => note('triangle', f, i * 0.11, 0.6, 0.15)); break;
      case 'lose': [392, 349, 311, 233].forEach((f, i) => note('triangle', f, i * 0.2, 0.7, 0.16)); break;
      case 'achievement': [784, 988, 1175, 1568].forEach((f, i) => note('sine', f, i * 0.075, 0.42, 0.13)); break;
      default: break;
    }
  }
}
