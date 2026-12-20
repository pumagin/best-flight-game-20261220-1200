// Manta Relay — synthesised sound: electric fan hum, slipstream, cues.
// No audio files; everything is WebAudio, started on first interaction.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.windGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.destination);
    // Ducted-fan hum: two detuned saws through a lowpass.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const oscA = ctx.createOscillator(); oscA.type = 'sawtooth'; oscA.frequency.value = 62;
    const oscB = ctx.createOscillator(); oscB.type = 'triangle'; oscB.frequency.value = 124;
    oscA.connect(filter); oscB.connect(filter);
    filter.connect(gain); gain.connect(this.master);
    oscA.start(); oscB.start();
    this.engine = { oscA, oscB, filter, gain };
    // Slipstream: looped filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.92 + (Math.random() * 2 - 1) * 0.08;
      data[i] = last * 2.4;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.8;
  }

  setFlight(throttle, speed, flying) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const hum = flying ? 0.015 + throttle * 0.075 : 0;
    this.engine.gain.gain.setTargetAtTime(hum, t, 0.12);
    this.engine.oscA.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.12, t, 0.1);
    this.engine.oscB.frequency.setTargetAtTime(104 + throttle * 176 + speed * 0.24, t, 0.1);
    this.engine.filter.frequency.setTargetAtTime(320 + throttle * 900, t, 0.15);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.16, speed / 900) : 0, t, 0.2);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  cue(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'objective':
        this.tone(880, 0.22, 'sine', 0.16);
        this.tone(1318, 0.34, 'sine', 0.16, 0.09);
        break;
      case 'pickup':
        this.tone(1174, 0.16, 'triangle', 0.15);
        this.tone(1568, 0.24, 'triangle', 0.13, 0.07);
        break;
      case 'flare': this.tone(620, 0.5, 'sine', 0.1, 0, 240); break;
      case 'miss': this.tone(330, 0.3, 'triangle', 0.12, 0, 247); break;
      case 'thud': this.tone(88, 0.32, 'sine', 0.3, 0, 44); break;
      case 'land': this.tone(196, 0.2, 'triangle', 0.14); break;
      case 'takeoff': this.tone(523, 0.3, 'triangle', 0.1, 0, 784); break;
      case 'start': this.tone(659, 0.18, 'triangle', 0.1); break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.16, i * 0.13));
        break;
      case 'lose':
        [392, 330, 262].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.15, i * 0.18));
        break;
      case 'stall': this.tone(1244, 0.14, 'square', 0.05); break;
      default: break;
    }
  }
}
