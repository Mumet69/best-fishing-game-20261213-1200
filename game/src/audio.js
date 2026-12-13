// Synthesized sound: no audio files, just WebAudio oscillators and noise.
// Everything is created lazily on the first user gesture (autoplay rules).
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; }
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination); }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master); osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, { gain = 0.12, freq = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(this.master); src.start(t0);
  }
  cast()    { this.noise(0.35, { freq: 1400, gain: 0.07 }); this.tone(520, 0.3, { slide: -260, gain: 0.05 }); }
  splash(big = false) { this.noise(big ? 0.5 : 0.28, { freq: big ? 600 : 950, gain: big ? 0.22 : 0.12 }); }
  nibble()  { this.tone(880, 0.09, { type: 'triangle', gain: 0.1 }); }
  bite()    { this.tone(1180, 0.14, { type: 'square', gain: 0.09 }); this.tone(1560, 0.2, { delay: 0.09, gain: 0.1 }); }
  reel()    { this.tone(190, 0.05, { type: 'sawtooth', gain: 0.025 }); }
  snap()    { this.noise(0.18, { freq: 2600, gain: 0.2 }); this.tone(140, 0.4, { slide: -80, gain: 0.12 }); }
  coin()    { this.tone(1320, 0.09, { type: 'triangle', gain: 0.1 }); this.tone(1760, 0.16, { delay: 0.07, type: 'triangle', gain: 0.1 }); }
  fanfare(rarity = 0) {
    const base = [523, 587, 659, 784, 1046][Math.min(4, rarity)];
    [0, 4, 7, 12].forEach((step, i) =>
      this.tone(base * Math.pow(2, step / 12), 0.34, { type: 'triangle', gain: 0.13, delay: i * 0.1 }));
    if (rarity >= 3) this.noise(0.7, { freq: 5200, gain: 0.05, delay: 0.2 });
  }
  buy()     { this.coin(); this.tone(740, 0.18, { delay: 0.14, type: 'triangle', gain: 0.1 }); }
  denied()  { this.tone(220, 0.18, { type: 'square', gain: 0.06 }); }
  bell()    { this.tone(660, 1.1, { gain: 0.1 }); this.tone(990, 0.8, { gain: 0.05 }); }
}
