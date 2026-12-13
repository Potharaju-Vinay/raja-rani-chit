import { Howl, Howler } from 'howler';

export type MusicMode = 'none' | 'lobby' | 'gameplay' | 'tense';
export type SfxKey =
  | 'shuffle'
  | 'flip'
  | 'tap'
  | 'raja'
  | 'police'
  | 'drumroll'
  | 'caught'
  | 'escaped'
  | 'tickup'
  | 'pop'
  | 'chat'
  | 'beep';

/**
 * Howler.js audio engine with preloaded SFX sprite & lobby track,
 * lazy-loaded gameplay/tense/fanfare tracks, synchronous iOS/Chrome Web Audio unlock,
 * separate music & effects volume sliders, and tab-visibility pause/resume.
 */
class SoundEngine {
  private unlocked = false;
  private muted = false;
  private musicVolume = 0.8;
  private effectsVolume = 0.95;
  private musicEnabled = true;
  private hapticsEnabled = true;
  private currentMode: MusicMode = 'none';
  private activePlayingMode: MusicMode = 'none';
  private pausedByVisibility = false;

  private lobbyMusic: Howl | null = null;
  private gameplayMusic: Howl | null = null;
  private tenseMusic: Howl | null = null;
  private fanfareSfx: Howl | null = null;
  private sfxSprite: Howl | null = null;

  constructor() {
    Howler.autoUnlock = true;

    try {
      this.muted = localStorage.getItem('rrpc_muted') === '1';
      const mv = Number(localStorage.getItem('rrpc_music_vol'));
      if (!Number.isNaN(mv) && mv >= 0 && mv <= 1) this.musicVolume = mv;
      const ev = Number(localStorage.getItem('rrpc_sfx_vol'));
      if (!Number.isNaN(ev) && ev >= 0 && ev <= 1) this.effectsVolume = ev;
      const savedMusic = localStorage.getItem('rrpc_music');
      if (savedMusic === '0') this.musicEnabled = false;
      const savedHap = localStorage.getItem('rrpc_haptics');
      if (savedHap === '0') this.hapticsEnabled = false;
    } catch {
      // ignore storage failures
    }

    Howler.mute(this.muted);

    if (typeof window !== 'undefined') {
      // Preload lobby music + SFX sprite quietly so first tap starts audio with zero delay
      this.ensureSfxSprite();
      this.getMusicHowl('lobby');

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pausedByVisibility = true;
          this.stopAllMusic();
        } else if (this.pausedByVisibility) {
          this.pausedByVisibility = false;
          if (this.unlocked && !this.muted && this.musicEnabled && this.currentMode !== 'none') {
            this.playMusicMode(this.currentMode);
          }
        }
      });
    }
  }

  private ensureSfxSprite(): Howl | null {
    if (typeof window === 'undefined') return null;
    if (!this.sfxSprite) {
      this.sfxSprite = new Howl({
        src: ['/audio/sfx-sprite.mp3'],
        volume: this.effectsVolume,
        preload: true,
        sprite: {
          shuffle: [0, 820],
          flip: [1000, 480],
          tap: [2000, 180],
          raja: [3000, 850],
          police: [4000, 800],
          drumroll: [5000, 1300],
          caught: [7000, 900],
          escaped: [8000, 950],
          tickup: [9000, 220],
          pop: [10000, 220],
          chat: [11000, 350],
          beep: [12000, 240],
        },
      });
    }
    return this.sfxSprite;
  }

  private getMusicHowl(mode: Exclude<MusicMode, 'none'>): Howl {
    if (mode === 'lobby') {
      if (!this.lobbyMusic) {
        this.lobbyMusic = new Howl({
          src: ['/audio/music-lobby.mp3'],
          loop: true,
          preload: true,
          volume: this.musicVolume,
        });
      }
      return this.lobbyMusic;
    }
    if (mode === 'gameplay') {
      if (!this.gameplayMusic) {
        this.gameplayMusic = new Howl({
          src: ['/audio/music-gameplay.mp3'],
          loop: true,
          preload: true,
          volume: this.musicVolume,
        });
      }
      return this.gameplayMusic;
    }
    if (!this.tenseMusic) {
      this.tenseMusic = new Howl({
        src: ['/audio/music-tense.mp3'],
        loop: true,
        preload: true,
        volume: Math.min(1, this.musicVolume),
      });
    }
    return this.tenseMusic;
  }

  public unlockOnUserGesture(): void {
    this.ensureSfxSprite();
    try {
      const ctx = Howler.ctx;
      if (ctx) {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        // Play a 1-sample silent buffer synchronously to satisfy strict iOS Safari gesture unlock
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      }
    } catch {
      // ignore
    }

    const wasUnlocked = this.unlocked;
    this.unlocked = true;

    if (!wasUnlocked && this.currentMode !== 'none' && !this.muted && this.musicEnabled) {
      this.playMusicMode(this.currentMode);
    }
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getEffectsVolume(): number {
    return this.effectsVolume;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public isHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
    try {
      localStorage.setItem('rrpc_muted', muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (muted) {
      this.stopAllMusic();
    } else if (this.unlocked && this.musicEnabled && this.currentMode !== 'none') {
      this.playMusicMode(this.currentMode);
    }
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('rrpc_music_vol', String(this.musicVolume));
    } catch {
      // ignore
    }
    this.lobbyMusic?.volume(this.musicVolume);
    this.gameplayMusic?.volume(this.musicVolume);
    this.tenseMusic?.volume(this.musicVolume);
  }

  public setEffectsVolume(vol: number): void {
    this.effectsVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('rrpc_sfx_vol', String(this.effectsVolume));
    } catch {
      // ignore
    }
    this.sfxSprite?.volume(this.effectsVolume);
    this.fanfareSfx?.volume(this.effectsVolume);
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
    try {
      localStorage.setItem('rrpc_haptics', enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    try {
      localStorage.setItem('rrpc_music', this.musicEnabled ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.musicEnabled && !this.muted && this.unlocked && this.currentMode !== 'none') {
      this.playMusicMode(this.currentMode);
    } else {
      this.stopAllMusic();
    }
    return this.musicEnabled;
  }

  public setMusicMode(mode: MusicMode): void {
    this.currentMode = mode;
    if (!this.unlocked || this.muted || !this.musicEnabled || this.pausedByVisibility) {
      if (mode === 'none') this.stopAllMusic();
      return;
    }
    if (this.activePlayingMode === mode) return;
    this.playMusicMode(mode);
  }

  private playMusicMode(mode: MusicMode): void {
    this.stopAllMusic();
    if (mode === 'none') return;
    const track = this.getMusicHowl(mode);
    track.volume(this.musicVolume);
    this.activePlayingMode = mode;

    const startTrack = () => {
      if (
        this.currentMode === mode &&
        !this.muted &&
        this.musicEnabled &&
        !this.pausedByVisibility &&
        !track.playing()
      ) {
        track.play();
      }
    };

    if (track.state() === 'loaded') {
      startTrack();
    } else {
      track.once('load', startTrack);
    }
  }

  private stopAllMusic(): void {
    this.activePlayingMode = 'none';
    this.lobbyMusic?.stop();
    this.gameplayMusic?.stop();
    this.tenseMusic?.stop();
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      // ignore
    }
  }

  private playWebAudioFallback(freq = 640, dur = 0.08): void {
    try {
      const ctx = Howler.ctx;
      if (!ctx || this.muted || this.effectsVolume <= 0.01) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.18 * this.effectsVolume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.01);
    } catch {
      // ignore
    }
  }

  private playSfx(key: SfxKey): void {
    if (this.muted || this.effectsVolume <= 0.01 || !this.unlocked) return;
    const sprite = this.ensureSfxSprite();
    if (!sprite) return;
    sprite.volume(this.effectsVolume);
    if (sprite.state() === 'loaded') {
      sprite.play(key);
    } else {
      this.playWebAudioFallback(key === 'beep' ? 880 : 620, 0.08);
    }
  }

  public playButtonTap(): void {
    this.unlockOnUserGesture();
    this.playSfx('tap');
    this.vibrate(10);
  }

  public playShuffle(): void {
    this.playSfx('shuffle');
    this.vibrate([20, 40, 20]);
  }

  public playChitFlip(): void {
    this.unlockOnUserGesture();
    this.playSfx('flip');
    this.vibrate(25);
  }

  public playRajaReveal(): void {
    this.playSfx('raja');
    this.vibrate([30, 30, 50]);
  }

  public playPoliceReveal(): void {
    this.playSfx('police');
    this.vibrate([40, 40, 40]);
  }

  public playDrumRoll(): void {
    this.playSfx('drumroll');
  }

  public playCatchSuccess(): void {
    this.playSfx('caught');
    this.vibrate([35, 30, 75]);
  }

  public playChorEscape(): void {
    this.playSfx('escaped');
    this.vibrate([80, 40, 120]);
  }

  public playTickUp(): void {
    this.playSfx('tickup');
  }

  public playEmojiPop(): void {
    this.playSfx('pop');
  }

  public playChatNotification(): void {
    this.playSfx('chat');
  }

  public playCountdownBeep(): void {
    this.playSfx('beep');
    this.vibrate([20, 40, 20]);
  }

  public playPodiumCelebration(): void {
    this.stopAllMusic();
    if (this.muted || this.effectsVolume <= 0.01 || !this.unlocked) return;
    if (!this.fanfareSfx) {
      this.fanfareSfx = new Howl({
        src: ['/audio/sfx-fanfare.mp3'],
        preload: true,
        volume: this.effectsVolume,
      });
    }
    const fanfare = this.fanfareSfx;
    fanfare.volume(this.effectsVolume);
    if (fanfare.state() === 'loaded') {
      fanfare.play();
    } else {
      fanfare.once('load', () => {
        if (!this.muted) fanfare.play();
      });
    }
    this.vibrate([60, 40, 60, 40, 120]);
  }
}

export const soundEngine = new SoundEngine();
