// Procedural audio: no files, no network. A small WebAudio synth voices the
// lantern world — soft stone steps, ink-star chimes that climb with the
// streak, the brass key, the golden lock, warden wings when one is near,
// and a low flooded-vault drone whose root note sinks with each depth.

const DEPTH_ROOTS = [110, 98, 87.3, 82.4, 73.4, 65.4]; // A2 down to C2

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.drone = null;
    this.lastStepAt = 0;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.15, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.12, gain = 0.1, freq = 900, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t0);
  }

  step(sprinting) {
    const now = performance.now();
    if (now - this.lastStepAt < (sprinting ? 170 : 240)) return;
    this.lastStepAt = now;
    this.noise({ dur: 0.06, gain: sprinting ? 0.05 : 0.032, freq: sprinting ? 700 : 520 });
  }

  bump() { this.tone({ freq: 90, end: 55, type: 'triangle', dur: 0.09, gain: 0.08 }); }

  chart(streak) {
    // A paper-and-ink tick; pitch climbs a pentatonic ladder with the streak.
    const ladder = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const note = ladder[Math.min(ladder.length - 1, Math.max(0, streak - 1))];
    this.tone({ freq: note, type: 'triangle', dur: 0.09, gain: 0.035 });
  }

  star(streak) {
    const base = 784 * Math.pow(2, Math.min(4, streak) / 12);
    this.tone({ freq: base, dur: 0.22, gain: 0.12 });
    this.tone({ freq: base * 1.5, dur: 0.3, gain: 0.09, delay: 0.06 });
    this.tone({ freq: base * 2, dur: 0.36, gain: 0.06, delay: 0.12 });
  }

  key() {
    [659.25, 880, 1318.5].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.28, gain: 0.11, delay: i * 0.09 }));
    this.noise({ dur: 0.08, gain: 0.05, freq: 3200, delay: 0.02 });
  }

  unlock() {
    this.noise({ dur: 0.1, gain: 0.12, freq: 1800 });
    [392, 523.25, 659.25, 783.99].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.12, delay: 0.08 + i * 0.11 }));
  }

  locked() {
    this.tone({ freq: 196, type: 'square', dur: 0.12, gain: 0.05 });
    this.tone({ freq: 185, type: 'square', dur: 0.16, gain: 0.05, delay: 0.13 });
  }

  hammer() {
    this.noise({ dur: 0.22, gain: 0.22, freq: 380 });
    this.tone({ freq: 70, end: 38, type: 'triangle', dur: 0.3, gain: 0.2 });
    this.noise({ dur: 0.4, gain: 0.08, freq: 2400, delay: 0.05 });
  }

  chalk() { this.noise({ dur: 0.14, gain: 0.05, freq: 2600 }); }

  flask() {
    this.tone({ freq: 440, end: 880, type: 'sine', dur: 0.25, gain: 0.1 });
    this.noise({ dur: 0.18, gain: 0.04, freq: 1200 });
  }

  wardenTouch() {
    this.tone({ freq: 1244, end: 622, type: 'sawtooth', dur: 0.32, gain: 0.07 });
    this.noise({ dur: 0.3, gain: 0.12, freq: 900 });
  }

  keyStolen() {
    [1318.5, 880, 659.25].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.24, gain: 0.11, delay: i * 0.1 }));
  }

  tide() {
    this.noise({ dur: 1.4, gain: 0.07, freq: 420 });
    this.tone({ freq: 98, end: 65, type: 'sine', dur: 1.2, gain: 0.08 });
  }

  depthClear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.6, gain: 0.12, delay: i * 0.13 }));
  }

  victory() {
    [392, 523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1568].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.8, gain: 0.12, delay: i * 0.16 }));
  }

  startDrone(depthIndex) {
    if (!this.ctx || this.muted) return;
    this.stopDrone();
    const root = DEPTH_ROOTS[Math.min(DEPTH_ROOTS.length - 1, depthIndex)];
    const gain = this.ctx.createGain();
    gain.gain.value = 0.028;
    const oscA = this.ctx.createOscillator();
    oscA.type = 'sine'; oscA.frequency.value = root;
    const oscB = this.ctx.createOscillator();
    oscB.type = 'triangle'; oscB.frequency.value = root * 1.5;
    const gainB = this.ctx.createGain(); gainB.gain.value = 0.4;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain).connect(gain.gain);
    oscA.connect(gain); oscB.connect(gainB).connect(gain);
    gain.connect(this.master);
    oscA.start(); oscB.start(); lfo.start();
    this.drone = { gain, oscA, oscB, lfo };
  }

  stopDrone() {
    if (!this.drone) return;
    const { gain, oscA, oscB, lfo } = this.drone;
    const t = this.ctx.currentTime;
    gain.gain.linearRampToValueAtTime(0.0001, t + 0.4);
    [oscA, oscB, lfo].forEach((o) => o.stop(t + 0.5));
    this.drone = null;
  }
}
