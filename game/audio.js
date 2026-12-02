// audio.js — every sound is synthesized with WebAudio. No audio files, no network.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch { /* audio stays off */ }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  collect(combo) {
    // Pitch climbs with the combo chain: collecting feels like climbing.
    const base = 520 + Math.min(combo, 12) * 45;
    this.tone(base, 0.09, 'sine', 0.14, base * 1.6);
    this.tone(base * 2, 0.06, 'triangle', 0.06);
  }

  dash() { this.tone(300, 0.16, 'sawtooth', 0.07, 900); }

  nearMiss() { this.tone(1150, 0.08, 'square', 0.05, 1500); }

  hit() {
    this.tone(180, 0.28, 'sawtooth', 0.16, 45);
    this.tone(90, 0.3, 'square', 0.1, 40);
  }

  shieldPop() { this.tone(700, 0.14, 'triangle', 0.12, 180); }

  powerup() {
    this.tone(660, 0.1, 'sine', 0.12);
    this.tone(880, 0.1, 'sine', 0.12, null, 0.08);
    this.tone(1320, 0.16, 'sine', 0.12, null, 0.16);
  }

  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.11, null, i * 0.07));
  }

  surge() {
    this.tone(120, 0.4, 'sawtooth', 0.1, 1600);
    this.tone(1400, 0.12, 'square', 0.05, 300, 0.1);
  }

  gameOver() {
    [392, 311, 233, 155].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.12, null, i * 0.16));
  }

  start() {
    [262, 392, 523].forEach((f, i) => this.tone(f, 0.1, 'square', 0.07, null, i * 0.06));
  }
}
