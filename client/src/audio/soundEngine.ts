/**
 * Lightweight Web Audio synthesizer for royal-arcade sound effects, ambient music,
 * heartbeat tension, wrong-guess gasp, and optional mobile haptic feedback.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.75;
  private musicEnabled = false;
  private hapticsEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('rrpc_muted') === '1';
      const savedVol = Number(localStorage.getItem('rrpc_volume'));
      if (!Number.isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
        this.volume = savedVol;
      }
      const savedHap = localStorage.getItem('rrpc_haptics');
      if (savedHap === '0') this.hapticsEnabled = false;
    } catch {
      this.muted = false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.01 || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public isHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('rrpc_muted', muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (muted) {
      this.stopMusic();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('rrpc_volume', String(this.volume));
    } catch {
      // ignore
    }
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
    try {
      localStorage.setItem('rrpc_haptics', enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      // ignore unsupported platforms
    }
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled && !this.muted) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  public startMusic(): void {
    if (this.muted || !this.musicEnabled || this.musicTimer !== null) return;
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0];
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled) return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      this.playTone(freq, 0.45, 'triangle', 0.035);
    }, 650);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playButtonTap(): void {
    this.playTone(620, 0.045, 'sine', 0.04);
    this.vibrate(12);
  }

  public playShuffle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (let i = 0; i < 5; i++) {
      this.playNoiseBurst(ctx.currentTime + i * 0.12, 0.08, 1200 + i * 250, 0.06);
    }
    this.vibrate([20, 40, 20]);
  }

  public playChitFlip(): void {
    this.playTone(523.25, 0.12, 'sine', 0.08);
    window.setTimeout(() => this.playTone(659.25, 0.16, 'triangle', 0.07), 70);
    this.vibrate(25);
  }

  public playRajaReveal(): void {
    [392.0, 493.88, 587.33, 783.99].forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, 0.25, 'triangle', 0.09), idx * 95);
    });
    this.vibrate([30, 30, 50]);
  }

  public playPoliceReveal(): void {
    this.playTone(349.23, 0.16, 'sawtooth', 0.05);
    window.setTimeout(() => this.playTone(523.25, 0.28, 'triangle', 0.08), 110);
    this.vibrate([40, 40, 40]);
  }

  public playHeartbeat(): void {
    this.playTone(72, 0.11, 'sine', 0.16);
    window.setTimeout(() => this.playTone(58, 0.14, 'sine', 0.13), 130);
    this.vibrate([25, 55, 25]);
  }

  public playGasp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx.currentTime, 0.32, 950, 0.09);
    this.playTone(293.66, 0.25, 'sawtooth', 0.05);
    window.setTimeout(() => this.playTone(220, 0.35, 'sawtooth', 0.05), 110);
    this.vibrate([80, 40, 120]);
  }

  public playDrumRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (let i = 0; i < 12; i++) {
      this.playNoiseBurst(ctx.currentTime + i * 0.095, 0.06, 220 + i * 24, 0.07);
    }
  }

  public playCatchSuccess(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, 0.24, 'triangle', 0.1), idx * 90);
    });
    this.vibrate([35, 30, 75]);
  }

  public playChorEscape(): void {
    this.playGasp();
  }

  public playPodiumCelebration(): void {
    this.playDrumRoll();
    window.setTimeout(() => {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, idx) => {
        window.setTimeout(() => this.playTone(n, 0.35, 'triangle', 0.11), idx * 110);
      });
      this.vibrate([60, 40, 60, 40, 120]);
    }, 900);
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    baseVolume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const gainLevel = Math.max(0.001, baseVolume * this.volume);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    filterFreq: number,
    baseVolume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const gainLevel = Math.max(0.001, baseVolume * this.volume);
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }
}

export const soundEngine = new SoundEngine();
