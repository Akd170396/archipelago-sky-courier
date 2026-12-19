// Small synthesized soundscape: engine hum, wind, ring chime and a soft
// landing thud. Everything is generated; no audio files are loaded.
export class SkyAudio {
  constructor() {
    this.ctx = null;
    this.engine = null;
    this.windGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === "undefined") return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 72;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    this.engine = { osc, gain, filter };

    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 900;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
    this.windGain = windGain;
  }

  update(state) {
    if (!this.ctx || !this.engine) return;
    const flying = state.mode === "flying" && !this.muted;
    const t = this.ctx.currentTime;
    this.engine.osc.frequency.setTargetAtTime(58 + state.throttle * 96, t, 0.12);
    this.engine.gain.gain.setTargetAtTime(flying ? 0.018 + state.throttle * 0.03 : 0, t, 0.2);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.05, state.speed / 5200) : 0, t, 0.25);
  }

  chime() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    [880, 1318].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.09 + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.09);
      osc.stop(ctx.currentTime + i * 0.09 + 0.55);
    });
  }

  thud() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(96, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.28);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
