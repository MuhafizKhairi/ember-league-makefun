// Ember League — synthesised sound effects (WebAudio, no audio files).
// Everything is guarded: no AudioContext exists until the first user
// gesture, and every call is safe when audio is muted or unavailable.
export class SoundBoard {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerNoise = null;
  }

  ensure() {
    if (this.ctx || this.muted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.cheerNoise = buf;
    } catch { this.ctx = null; }
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  tone(freqFrom, freqTo, seconds, type, gainValue) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freqFrom, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
      gain.gain.setValueAtTime(gainValue || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch { /* sound is decoration, never fatal */ }
  }

  kick(power) { this.tone(170 + power * 60, 55, 0.09, "triangle", 0.16 + power * 0.1); }
  click() { this.tone(660, 520, 0.05, "square", 0.05); }
  bounce() { this.tone(120, 70, 0.06, "sine", 0.06); }

  whistle(blasts) {
    if (!this.ctx || this.muted) return;
    try {
      for (let i = 0; i < blasts; i++) {
        const t = this.ctx.currentTime + i * 0.28;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(2450, t + 0.08);
        gain.gain.setValueAtTime(0.045, t);
        gain.gain.setValueAtTime(0.045, t + 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.22);
      }
    } catch { /* ignore */ }
  }

  cheer(seconds) {
    if (!this.ctx || this.muted || !this.cheerNoise) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.cheerNoise;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(900, t);
      filter.frequency.linearRampToValueAtTime(1400, t + seconds * 0.5);
      filter.Q.value = 0.8;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + seconds + 0.05);
    } catch { /* ignore */ }
  }
}
