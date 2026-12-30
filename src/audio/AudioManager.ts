import type { FireworkPattern } from '../systems/celebration';

export interface AudioElementLike {
  loop: boolean;
  preload: string;
  volume: number;
  muted: boolean;
  paused: boolean;
  play(): Promise<void>;
  pause(): void;
}

export interface AudioStatus {
  readonly isMuted: boolean;
  readonly isPlaying: boolean;
  readonly needsUnlock: boolean;
}

export interface AudioManagerDeps {
  createAudio?: (src: string) => AudioElementLike;
  createAudioContext?: () => AudioContext | null;
}

const TARGET_MUSIC_VOLUME = 0.65;
const OCEAN_SURF_GAIN = 0.11; // ~15% subtle coastal surf beneath music

type Listener = () => void;

export class AudioManager {
  private readonly musicUrl: string;
  private readonly deps: AudioManagerDeps;
  private audioEl: AudioElementLike | null = null;
  private ctx: AudioContext | null = null;
  private masterSfxGain: GainNode | null = null;
  private sparkBedGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private fadeRafId = 0;

  private isMuted = false;
  private isPlaying = false;
  private needsUnlock = false;
  private isHidden = false;
  private disposed = false;

  private listeners = new Set<Listener>();
  private status: AudioStatus = { isMuted: false, isPlaying: false, needsUnlock: false };

  constructor(musicUrl: string, deps: AudioManagerDeps = {}) {
    this.musicUrl = musicUrl;
    this.deps = deps;
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getStatus = (): AudioStatus => this.status;

  private emit(): void {
    this.status = {
      isMuted: this.isMuted,
      isPlaying: this.isPlaying,
      needsUnlock: this.needsUnlock,
    };
    for (const l of this.listeners) l();
  }

  private ensureAudioElement(): AudioElementLike {
    if (this.audioEl) return this.audioEl;
    if (this.deps.createAudio) {
      this.audioEl = this.deps.createAudio(this.musicUrl);
    } else {
      const el = new Audio(this.musicUrl);
      el.crossOrigin = 'anonymous';
      this.audioEl = el;
    }
    this.audioEl.loop = true;
    this.audioEl.preload = 'auto';
    this.audioEl.volume = 0.01;
    this.audioEl.muted = this.isMuted;
    return this.audioEl;
  }

  private ensureWebAudio(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (this.deps.createAudioContext) {
      this.ctx = this.deps.createAudioContext();
    } else if (typeof window !== 'undefined') {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        try {
          this.ctx = new Ctor();
        } catch {
          this.ctx = null;
        }
      }
    }
    if (!this.ctx) return null;

    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(this.isMuted ? 0 : 1, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterSfxGain = master;

    // Shared 2.5s pink/white noise buffer for ocean surf + candle blow + sparks + fireworks
    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * 2.5);
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    this.noiseBuffer = buf;

    // 1. Subtle Lofi Ocean Wave Ambience (~15% gentle surf swell)
    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = buf;
    surfSrc.loop = true;

    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.setValueAtTime(340, ctx.currentTime);
    surfFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    const surfLfo = ctx.createOscillator();
    surfLfo.frequency.setValueAtTime(0.14, ctx.currentTime);
    const surfLfoDepth = ctx.createGain();
    surfLfoDepth.gain.setValueAtTime(160, ctx.currentTime);
    surfLfo.connect(surfLfoDepth);
    surfLfoDepth.connect(surfFilter.frequency);

    const surfGain = ctx.createGain();
    surfGain.gain.setValueAtTime(OCEAN_SURF_GAIN, ctx.currentTime);
    surfSrc.connect(surfFilter);
    surfFilter.connect(surfGain);
    surfGain.connect(master);
    surfSrc.start();
    surfLfo.start();

    // 2. Continuous Cold-Spark Fizzle Bed (gated smoothly by setColdSparkIntensity)
    const sparkSrc = ctx.createBufferSource();
    sparkSrc.buffer = buf;
    sparkSrc.loop = true;

    const sparkFilter = ctx.createBiquadFilter();
    sparkFilter.type = 'bandpass';
    sparkFilter.frequency.setValueAtTime(4200, ctx.currentTime);
    sparkFilter.Q.setValueAtTime(0.9, ctx.currentTime);

    const sparkGain = ctx.createGain();
    sparkGain.gain.setValueAtTime(0, ctx.currentTime);
    sparkSrc.connect(sparkFilter);
    sparkFilter.connect(sparkGain);
    sparkGain.connect(master);
    sparkSrc.start();
    this.sparkBedGain = sparkGain;

    return ctx;
  }

  private startMusicFadeIn(): void {
    const el = this.audioEl;
    if (!el) return;
    if (this.fadeRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.fadeRafId);
    }
    if (typeof performance === 'undefined' || typeof requestAnimationFrame === 'undefined') {
      el.volume = TARGET_MUSIC_VOLUME;
      return;
    }
    const startTs = performance.now();
    const startVol = Math.min(el.volume, TARGET_MUSIC_VOLUME);
    const duration = 1400;
    const step = (now: number) => {
      if (this.disposed || !this.audioEl) return;
      const t = Math.max(0, Math.min(1, (now - startTs) / duration));
      const nextVol = startVol + (TARGET_MUSIC_VOLUME - startVol) * t;
      this.audioEl.volume = Math.max(0, Math.min(1, nextVol));
      if (t < 1 && !this.audioEl.paused) {
        this.fadeRafId = requestAnimationFrame(step);
      }
    };
    this.fadeRafId = requestAnimationFrame(step);
  }

  async init(): Promise<void> {
    // Allow clean re-initialization across React StrictMode mount -> cleanup -> remount cycles
    this.disposed = false;
    const el = this.ensureAudioElement();
    if (this.isMuted || this.isHidden) {
      this.isPlaying = false;
      this.emit();
      return;
    }

    try {
      await el.play();
      // Guard against mute, tab hide, or dispose happening while play() was buffering
      if (this.disposed || this.isMuted || this.isHidden) {
        el.pause();
        this.isPlaying = false;
        this.emit();
        return;
      }
      this.isPlaying = true;
      this.needsUnlock = false;
      this.startMusicFadeIn();
      const ctx = this.ensureWebAudio();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // Expected on mobile browsers prior to first user gesture
      this.isPlaying = false;
      this.needsUnlock = true;
    }
    this.emit();
  }

  async unlock(): Promise<void> {
    if (this.disposed || this.isMuted || this.isHidden) return;
    const el = this.ensureAudioElement();
    const ctx = this.ensureWebAudio();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!this.isPlaying || this.needsUnlock || el.paused) {
      try {
        await el.play();
        if (this.disposed || this.isMuted || this.isHidden) {
          el.pause();
          this.isPlaying = false;
          this.emit();
          return;
        }
        this.isPlaying = true;
        this.needsUnlock = false;
        this.startMusicFadeIn();
      } catch {
        this.needsUnlock = true;
        this.isPlaying = false;
      }
      this.emit();
    }
  }

  toggleMute(): void {
    if (this.disposed) return;
    this.isMuted = !this.isMuted;
    const el = this.ensureAudioElement();
    el.muted = this.isMuted;

    if (this.isMuted) {
      el.pause();
      this.isPlaying = false;
      if (this.masterSfxGain && this.ctx) {
        this.masterSfxGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      this.emit();
    } else {
      if (this.masterSfxGain && this.ctx) {
        this.masterSfxGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.04);
      }
      void this.unlock();
    }
  }

  async handleVisibilityChange(hidden: boolean): Promise<void> {
    if (this.disposed) return;
    this.isHidden = hidden;

    if (hidden) {
      if (this.audioEl && !this.audioEl.paused) {
        this.audioEl.pause();
      }
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
      this.isPlaying = false;
      this.emit();
      return;
    }

    // Returning to foreground: preserve explicit mute state!
    if (this.isMuted) {
      this.isPlaying = false;
      this.emit();
      return;
    }
    await this.unlock();
  }

  /** Soft filtered breath puff when blowing out birthday candles */
  playCandleBlow(): void {
    if (this.isMuted || this.isHidden) return;
    const ctx = this.ensureWebAudio();
    if (!ctx || !this.masterSfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.34);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterSfxGain);
    src.start(now);
    src.stop(now + 0.38);
  }

  /** Smoothly tracks the 8 stage cold-spark fountains' sparkle fizzle bed */
  setColdSparkIntensity(level: number): void {
    if (!this.sparkBedGain || !this.ctx) return;
    const clamped = this.isMuted || this.isHidden ? 0 : Math.max(0, Math.min(1, level));
    this.sparkBedGain.gain.setTargetAtTime(clamped * 0.14, this.ctx.currentTime, 0.08);
  }

  /** Subtle rising firework rocket whistle */
  playFireworkLaunch(): void {
    if (this.isMuted || this.isHidden) return;
    const ctx = this.ensureWebAudio();
    if (!ctx || !this.masterSfxGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(1250 + Math.random() * 240, now + 0.38);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.42);

    osc.connect(gain);
    gain.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  /** Warm realistic aerial firework thump + crisp sparkling crackle pops */
  playFireworkBurst(pattern: FireworkPattern): void {
    if (this.isMuted || this.isHidden) return;
    const ctx = this.ensureWebAudio();
    if (!ctx || !this.masterSfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Warm distant bass boom
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pattern === 'heart' || pattern === 'crackle' ? 125 : 105, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.32);

    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(boomGain);
    boomGain.connect(this.masterSfxGain);
    osc.start(now);
    osc.stop(now + 0.4);

    // 2. Soft bursting air pop + shimmer crackle tail
    const popSrc = ctx.createBufferSource();
    popSrc.buffer = this.noiseBuffer;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(240, now + 0.55);

    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.22, now + 0.012);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    popSrc.connect(lp);
    lp.connect(popGain);
    popGain.connect(this.masterSfxGain);
    popSrc.start(now, Math.random() * 1.2, 0.65);

    // 3. Extra twinkling high crackle bursts for crackle & willow patterns
    const crackleCount = pattern === 'crackle' ? 5 : pattern === 'willow' ? 3 : 2;
    for (let i = 0; i < crackleCount; i++) {
      const t0 = now + 0.25 + i * 0.14 + Math.random() * 0.08;
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3200 + Math.random() * 1800, t0);

      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.0005, t0);
      cGain.gain.linearRampToValueAtTime(0.09, t0 + 0.01);
      cGain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.085);

      cSrc.connect(hp);
      hp.connect(cGain);
      cGain.connect(this.masterSfxGain);
      cSrc.start(t0, Math.random() * 1.5, 0.1);
    }
  }

  /** Tiny sweet sparkle chime when re-lighting the birthday candles */
  playRelightChime(): void {
    if (this.isMuted || this.isHidden) return;
    const ctx = this.ensureWebAudio();
    if (!ctx || !this.masterSfxGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5

    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0005, t0);
      gain.gain.linearRampToValueAtTime(0.08, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.36);

      osc.connect(gain);
      gain.connect(this.masterSfxGain!);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  dispose(): void {
    this.disposed = true;
    this.isPlaying = false;
    if (this.fadeRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = 0;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.ctx) {
      if (this.ctx.state !== 'closed') {
        this.ctx.close().catch(() => {});
      }
      this.ctx = null;
      this.masterSfxGain = null;
      this.sparkBedGain = null;
      this.noiseBuffer = null;
    }
    // Keep listeners intact so React StrictMode remounts preserve useSyncExternalStore subscriptions
  }
}
