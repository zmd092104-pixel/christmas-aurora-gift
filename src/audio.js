/**
 * Original procedural Web Audio API winter music box & aurora ambient synthesizer.
 * Zero external audio assets needed; cleanly starts upon name-gate user interaction.
 */
export class WinterAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.running = false;
    this.stepTimer = null;
    this.stepIndex = 0;

    // Gentle wintry crystalline celesta motif (original winter lullaby progression in F major / D minor)
    this.melody = [
      // Bar 1 (Fmaj7)
      523.25, 659.25, 783.99, 698.46, 659.25, 587.33, 523.25, 0,
      // Bar 2 (Dm9)
      587.33, 659.25, 698.46, 880.00, 783.99, 698.46, 659.25, 0,
      // Bar 3 (Bbmaj7)
      466.16, 587.33, 698.46, 880.00, 783.99, 659.25, 587.33, 0,
      // Bar 4 (C9sus4 -> C)
      523.25, 587.33, 659.25, 783.99, 1046.50, 783.99, 659.25, 0,
    ];
    this.bass = [
      174.61, 0, 0, 0, 220.00, 0, 0, 0,
      146.83, 0, 0, 0, 220.00, 0, 0, 0,
      116.54, 0, 0, 0, 174.61, 0, 0, 0,
      130.81, 0, 0, 0, 196.00, 0, 0, 0,
    ];
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.setValueAtTime(this.muted ? 0.0001 : 0.28, this.ctx.currentTime);

    // Subtle stereo-like delay for cavernous icy aurora shimmer
    this.delay = this.ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.38;
    this.delayFeedback = this.ctx.createGain();
    this.delayFeedback.gain.value = 0.34;
    this.delayFilter = this.ctx.createBiquadFilter();
    this.delayFilter.type = 'lowpass';
    this.delayFilter.frequency.value = 2600;

    this.delay.connect(this.delayFilter);
    this.delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delay);
    this.delayFilter.connect(this.master);

    this.master.connect(this.ctx.destination);
  }

  start() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.running) return;
    this.running = true;

    const tick = () => {
      if (!this.running) return;
      const now = this.ctx.currentTime;
      const idx = this.stepIndex % this.melody.length;
      const note = this.melody[idx];
      const bassNote = this.bass[idx];

      if (note > 0 && !this.muted) {
        this.playCelesta(note, now, 0.16, 1.85);
      }
      if (bassNote > 0 && !this.muted) {
        this.playPadChord(bassNote, now, 2.5);
      }

      this.stepIndex++;
      this.stepTimer = window.setTimeout(tick, 430);
    };

    tick();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.28, now, 0.08);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playCelesta(freq, startTime, volume = 0.16, duration = 1.6) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const ovGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, startTime);

    ovGain.gain.setValueAtTime(0.22, startTime);
    ovGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    overtone.connect(ovGain);
    ovGain.connect(env);
    env.connect(this.master);
    env.connect(this.delay);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 0.05);
    overtone.stop(startTime + duration + 0.05);
  }

  playPadChord(rootFreq, startTime, duration = 2.4) {
    if (!this.ctx || !this.master) return;
    const ratios = [1.0, 1.5, 2.0];
    for (const r of ratios) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(rootFreq * r, startTime);
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(0.042 / r, startTime + 0.45);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(env);
      env.connect(this.master);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    }
  }

  playSparkleCue(kind) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const arp =
      kind === 'burst'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : kind === 'star'
          ? [783.99, 1046.5, 1318.5, 1567.98, 2093.0]
          : [440.0, 554.37, 659.25, 880.0, 1046.5];

    arp.forEach((freq, i) => {
      this.playCelesta(freq, now + i * 0.075, 0.11, 1.5);
    });
  }
}
