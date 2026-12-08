// Synthesised sound: no audio files, everything is WebAudio oscillators and
// filtered noise. Created lazily on the first user gesture (browsers block
// audio before one); M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = [];

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise(dur, gain, filterFreq, when = 0, sweepTo = null) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo !== null) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    filter.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted) {
        for (const n of cheerNodes) { try { n.stop(); } catch { /* already stopped */ } }
        cheerNodes = [];
      }
      return muted;
    },
    isMuted() { return muted; },
    kick(power = 0.5) {
      noise(0.09, 0.25 + power * 0.3, 300, 0, 120);
      tone(120, 0.1, 'sine', 0.3 + power * 0.25, 0, 55);
    },
    whistle(long = false) {
      // A referee's pea whistle: two blasts, the second longer.
      tone(2350, long ? 0.5 : 0.16, 'square', 0.055, 0);
      tone(2480, long ? 0.5 : 0.16, 'square', 0.04, 0);
      tone(2350, long ? 0.7 : 0.22, 'square', 0.055, long ? 0.55 : 0.22);
      tone(2480, long ? 0.7 : 0.22, 'square', 0.04, long ? 0.55 : 0.22);
    },
    goalCheer() {
      // Crowd roar: a swell of noise, then a whistle.
      noise(1.8, 0.32, 700, 0, 1400);
      noise(1.4, 0.2, 1400, 0.15, 2400);
      tone(523, 0.35, 'triangle', 0.12, 0.1);
      tone(659, 0.35, 'triangle', 0.12, 0.25);
      tone(784, 0.6, 'triangle', 0.14, 0.4);
      this.whistle(false);
      void cheerNodes;
    },
    save() {
      tone(880, 0.12, 'triangle', 0.1, 0, 660);
      noise(0.12, 0.14, 900, 0, 500);
    },
    click() {
      tone(660, 0.06, 'triangle', 0.08);
    },
  };
}
