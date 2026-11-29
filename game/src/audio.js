// Synthesized sound with WebAudio: no audio files, everything is generated
// from oscillators and noise bursts. Hits thump, blocks tick, bolts zap, and
// announcements get a short horn. Sound starts on the first user gesture,
// as browsers require; until then every call is a silent no-op.

export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, gain, filterFreq) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    hit(heavy) { noise(0.09, heavy ? 0.5 : 0.32, heavy ? 900 : 1400); tone(heavy ? 90 : 140, 0.1, 'sine', 0.4, 45); },
    block() { tone(520, 0.06, 'square', 0.12, 380); },
    whiff() { noise(0.07, 0.08, 2400); },
    bolt() { tone(880, 0.22, 'sawtooth', 0.14, 220); },
    jump() { tone(300, 0.12, 'sine', 0.08, 520); },
    ko() { tone(160, 0.7, 'sawtooth', 0.3, 40); noise(0.5, 0.4, 700); },
    announce() { tone(392, 0.14, 'square', 0.14); setTimeout(() => tone(587, 0.2, 'square', 0.14), 130); },
    select() { tone(660, 0.07, 'square', 0.12); },
  };
}
