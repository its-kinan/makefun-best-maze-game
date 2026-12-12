// Sound with no audio files: every effect is a few WebAudio oscillators.
// The context is created on the first user gesture (browser policy), and the
// whole bank can be muted with M. In demo/screenshot mode it stays silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create/resume the context; call from any click or key press. */
  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** One enveloped oscillator note. */
  tone(freq, { type = 'sine', dur = 0.15, gain = 0.2, delay = 0, slideTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step(wading) {
    this.tone(wading ? 180 : 240, { type: 'triangle', dur: 0.07, gain: 0.05, slideTo: wading ? 120 : 170 });
  }

  bump() {
    this.tone(90, { type: 'square', dur: 0.08, gain: 0.06 });
  }

  gem() {
    this.tone(1320, { dur: 0.12, gain: 0.14 });
    this.tone(1760, { dur: 0.18, gain: 0.12, delay: 0.06 });
  }

  keyPickup() {
    [880, 1174, 1568].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.16, gain: 0.16, delay: i * 0.07 }));
  }

  gateOpen() {
    this.tone(140, { type: 'square', dur: 0.35, gain: 0.14, slideTo: 70 });
    this.tone(523, { type: 'triangle', dur: 0.3, gain: 0.14, delay: 0.12 });
    this.tone(784, { type: 'triangle', dur: 0.4, gain: 0.14, delay: 0.22 });
  }

  oil() {
    this.tone(520, { type: 'sine', dur: 0.25, gain: 0.14, slideTo: 940 });
  }

  caught() {
    this.tone(392, { type: 'sawtooth', dur: 0.5, gain: 0.16, slideTo: 98 });
    this.tone(196, { type: 'sawtooth', dur: 0.6, gain: 0.12, delay: 0.08, slideTo: 65 });
  }

  heartbeat() {
    this.tone(64, { type: 'sine', dur: 0.14, gain: 0.3 });
    this.tone(58, { type: 'sine', dur: 0.12, gain: 0.22, delay: 0.16 });
  }

  levelClear() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone(f, { type: 'triangle', dur: 0.34, gain: 0.17, delay: i * 0.11 }));
  }

  gameOver() {
    [440, 349, 262, 196].forEach((f, i) =>
      this.tone(f, { type: 'triangle', dur: 0.42, gain: 0.16, delay: i * 0.17 }));
  }
}
