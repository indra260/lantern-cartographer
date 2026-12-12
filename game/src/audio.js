// Procedural WebAudio: no audio files, no network. Every sound is a few
// oscillators or a burst of filtered noise, shaped to the flooded-library
// theme — watery plucks, a brass key chime, a heavy door, moth wings.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;

  function unlock() {
    if (context) {
      if (context.state === "suspended") context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    context = new AudioCtor();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
  }

  function tone(freq, duration, type = "sine", volume = 0.2, slideTo = null, delay = 0) {
    if (!context || muted) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noiseBurst(duration, volume, filterFreq, delay = 0) {
    if (!context || muted) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  }

  // A slow pentatonic drip-melody under the run; called once per frame.
  const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
  const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 1];
  function updateMusic(dt, playing) {
    if (!context || muted || !playing) return;
    musicTimer -= dt;
    if (musicTimer > 0) return;
    musicTimer = 0.62;
    const note = SCALE[MELODY[musicStep % MELODY.length]];
    musicStep += 1;
    tone(note, 0.9, "triangle", 0.055);
    if (musicStep % 4 === 0) tone(note / 2, 1.6, "sine", 0.05);
    if (musicStep % 8 === 6) noiseBurst(0.35, 0.012, 900); // a distant drip
  }

  return {
    unlock,
    updateMusic,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    step(sprinting) { noiseBurst(0.07, sprinting ? 0.05 : 0.032, 700); },
    splash() { noiseBurst(0.28, 0.11, 1200); tone(180, 0.22, "sine", 0.05, 90); },
    bump() { tone(96, 0.09, "square", 0.045, 70); },
    star() { tone(880, 0.16, "sine", 0.14); tone(1318, 0.24, "sine", 0.11, null, 0.07); },
    oil() { tone(392, 0.2, "triangle", 0.13, 587); },
    chalk() { noiseBurst(0.12, 0.07, 2600); },
    marker() { tone(660, 0.1, "triangle", 0.1); tone(660, 0.1, "triangle", 0.07, null, 0.11); },
    key() {
      tone(1046, 0.18, "triangle", 0.16);
      tone(1568, 0.3, "triangle", 0.14, null, 0.1);
      noiseBurst(0.08, 0.05, 4200, 0.04);
    },
    door() {
      tone(73, 0.7, "sawtooth", 0.09, 55);
      noiseBurst(0.55, 0.1, 500);
      tone(523, 0.4, "triangle", 0.1, null, 0.35);
    },
    locked() { tone(196, 0.14, "square", 0.08); tone(185, 0.18, "square", 0.08, null, 0.13); },
    hammer() { noiseBurst(0.3, 0.22, 800); tone(65, 0.35, "sine", 0.22, 40); noiseBurst(0.5, 0.08, 2400, 0.05); },
    wardenNear() { tone(1175, 0.12, "sine", 0.05, 880); },
    hit() {
      tone(440, 0.35, "sawtooth", 0.12, 110);
      noiseBurst(0.3, 0.14, 1000);
    },
    click() { tone(740, 0.07, "triangle", 0.09); },
    clear() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, "triangle", 0.14, null, i * 0.11));
    },
    win() {
      [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, "triangle", 0.15, null, i * 0.13));
      noiseBurst(0.8, 0.04, 3000, 0.5);
    },
  };
}
