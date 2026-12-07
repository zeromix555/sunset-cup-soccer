// Sunset Cup Soccer — all sounds are synthesized with WebAudio. No audio
// files are loaded, so the game plays with zero network requests.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  kick(power) {
    this.tone(150 + 60 * (power || 0.5), 0.12, 'triangle', 0.35, 55);
    this.noise(0.06, 0.12, 900);
  }

  pass() {
    this.tone(220, 0.08, 'triangle', 0.2, 140);
  }

  bounce() {
    this.tone(90, 0.07, 'sine', 0.16, 50);
  }

  whistle(blasts) {
    const n = blasts || 1;
    for (let i = 0; i < n; i++) {
      const delay = i * 0.28;
      setTimeout(() => this.tone(2350, 0.22, 'square', 0.12), delay * 1000);
    }
  }

  goalCheer() {
    this.noise(1.6, 0.4, 2400);
    this.tone(523, 0.5, 'triangle', 0.16);
    setTimeout(() => this.tone(659, 0.5, 'triangle', 0.16), 140);
    setTimeout(() => this.tone(784, 0.8, 'triangle', 0.18), 280);
  }

  click() {
    this.tone(660, 0.05, 'square', 0.08);
  }
}
