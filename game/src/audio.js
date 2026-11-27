// Gobble Dash — all sound is synthesised with WebAudio, no audio files.
// One clear job: every gobble, thud, chirp and the farmyard pluck loop.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    // A cheerful plucked loop in A minor pentatonic (Hz).
    this.melody = [220, 261.6, 329.6, 392, 440, 392, 329.6, 261.6,
      220, 261.6, 329.6, 440, 523.3, 440, 329.6, 261.6];
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopMusic();
    return this.muted;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, lowpass) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 900;
    const gain = ctx.createGain();
    gain.gain.value = vol || 0.15;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
  }

  // The turkey's own voice: two quick low gobbles.
  gobble() {
    this.tone(320, 0.09, 'square', 0.07, 0, 180);
    this.tone(280, 0.12, 'square', 0.07, 0.1, 150);
  }

  jump() {
    this.tone(300, 0.16, 'sine', 0.1, 0, 620);
  }

  dash() {
    this.noise(0.18, 0.1, 2400);
    this.tone(500, 0.14, 'triangle', 0.07, 0, 900);
  }

  pickup() {
    this.tone(880, 0.08, 'sine', 0.1);
    this.tone(1318, 0.12, 'sine', 0.09, 0.07);
  }

  feather() {
    this.tone(660, 0.1, 'triangle', 0.1);
    this.tone(990, 0.1, 'triangle', 0.1, 0.09);
    this.tone(1320, 0.18, 'triangle', 0.1, 0.18);
  }

  hit() {
    this.noise(0.22, 0.22, 500);
    this.tone(140, 0.3, 'sawtooth', 0.14, 0, 55);
  }

  knife() {
    this.tone(1400, 0.2, 'sawtooth', 0.05, 0, 300);
  }

  caught() {
    this.tone(392, 0.22, 'sawtooth', 0.12, 0, 370);
    this.tone(311, 0.22, 'sawtooth', 0.12, 0.2, 290);
    this.tone(233, 0.5, 'sawtooth', 0.13, 0.4, 110);
  }

  escaped() {
    const notes = [523.3, 659.3, 784, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.11, i * 0.12));
    this.tone(1318, 0.5, 'triangle', 0.1, 0.5);
  }

  lunge() {
    this.tone(180, 0.18, 'square', 0.09, 0, 420);
  }

  startMusic() {
    if (this.muted || this.musicTimer) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const f = this.melody[this.musicStep % this.melody.length];
      this.tone(f, 0.22, 'triangle', 0.045);
      if (this.musicStep % 4 === 2) this.tone(f / 2, 0.3, 'sine', 0.05);
      this.musicStep++;
    }, 240);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
