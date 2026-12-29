// Synthesized WebAudio: granite slide rumble, collision clicks, brush hiss,
// delivery thock and a small brass chime for scoring. No audio files; the
// context is created on the first user gesture, M mutes.

export function createSound() {
  let ctx = null, master = null, slideGain = null, sweepGain = null, muted = false;

  function noiseBuffer() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { // brownish noise: stone, not static
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    const buffer = noiseBuffer();
    const mkLoop = (type, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(filter); filter.connect(gain); gain.connect(master);
      src.start();
      return gain;
    };
    slideGain = mkLoop('lowpass', 420, 0.6);   // granite on slate
    sweepGain = mkLoop('bandpass', 2400, 0.8); // brush bristles
    return true;
  }

  function blip(freq, dur, gainValue, type = 'sine', slideTo = null) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(now); osc.stop(now + dur + 0.02);
  }

  return {
    unlock: ensure,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.9;
    },
    /** Continuous levels, called each frame: speed 0..1, sweeping boolean. */
    levels(speed01, sweeping) {
      if (!ctx) return;
      const now = ctx.currentTime;
      slideGain.gain.setTargetAtTime(Math.min(0.5, speed01 * 0.55), now, 0.08);
      sweepGain.gain.setTargetAtTime(sweeping ? 0.16 : 0, now, 0.05);
    },
    release() { blip(150, 0.16, 0.35, 'triangle', 70); },
    click(strength = 0.6) { // granite clack: short bright knock + body
      blip(2100 + Math.random() * 500, 0.05, 0.12 + strength * 0.25, 'square');
      blip(340, 0.09, 0.1 + strength * 0.2, 'triangle', 190);
    },
    score() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.35, 0.14, 'triangle'), i * 110)); },
    ui() { blip(880, 0.07, 0.08, 'sine'); },
  };
}
