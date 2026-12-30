import { WORLD_LAYOUT } from '../config/birthday';

export type CelebrationPhase = 'lit' | 'blowing' | 'celebrating' | 'extinguished';
export type FireworkPattern = 'chrysanthemum' | 'willow' | 'peony' | 'heart' | 'crackle';

export interface FireworkCue {
  readonly id: number;
  readonly time: number;
  readonly x: number;
  readonly z: number;
  readonly burstY: number;
  readonly pattern: FireworkPattern;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly scale: number;
}

export interface CelebrationSnapshot {
  readonly phase: CelebrationPhase;
  readonly elapsed: number;
  readonly nearCake: boolean;
  readonly actionLabel: 'Thổi nến' | 'Thắp lại nến' | null;
  readonly flameScale: number;
  readonly smokeProgress: number;
  readonly fountainIntensities: readonly number[];
  readonly confettiActive: boolean;
}

const BLOW_END_TIME = 0.6;
const SMOKE_START_TIME = 0.14;
const SMOKE_END_TIME = 1.58;
const SHOW_END_TIME = 14.5;

// 18 choreographed multi-pattern realistic shells spanning all 5 patterns over ~14 seconds
export const FIREWORK_SCHEDULE: readonly FireworkCue[] = [
  // Opening bright welcome bursts
  { id: 1, time: 0.72, x: -4.8, z: -21, burstY: 11.5, pattern: 'chrysanthemum', primaryColor: '#ff5ea8', secondaryColor: '#fff0a8', scale: 1.05 },
  { id: 2, time: 1.15, x: 5.2, z: -22, burstY: 12.2, pattern: 'peony', primaryColor: '#4be3ff', secondaryColor: '#ffe066', scale: 1.0 },
  { id: 3, time: 1.85, x: 0.0, z: -24, burstY: 14.0, pattern: 'heart', primaryColor: '#ff4d8d', secondaryColor: '#ffd4e5', scale: 1.18 },
  // Rhythmic multi-color mid-section
  { id: 4, time: 2.75, x: -8.2, z: -23, burstY: 12.5, pattern: 'willow', primaryColor: '#ffd966', secondaryColor: '#fff7cc', scale: 1.1 },
  { id: 5, time: 3.3, x: 7.8, z: -24, burstY: 13.0, pattern: 'chrysanthemum', primaryColor: '#b76cff', secondaryColor: '#66f2ff', scale: 1.05 },
  { id: 6, time: 4.15, x: -2.4, z: -25, burstY: 14.8, pattern: 'peony', primaryColor: '#ff784f', secondaryColor: '#ffea70', scale: 1.1 },
  { id: 7, time: 4.85, x: 3.6, z: -23, burstY: 11.8, pattern: 'crackle', primaryColor: '#52f29c', secondaryColor: '#fff4a8', scale: 1.0 },
  { id: 8, time: 5.7, x: -6.5, z: -26, burstY: 15.2, pattern: 'willow', primaryColor: '#ffcf56', secondaryColor: '#ffe8a3', scale: 1.15 },
  { id: 9, time: 6.3, x: 6.4, z: -26, burstY: 15.0, pattern: 'heart', primaryColor: '#ff66b2', secondaryColor: '#ffffff', scale: 1.15 },
  { id: 10, time: 7.25, x: 0.4, z: -24, burstY: 13.6, pattern: 'chrysanthemum', primaryColor: '#48dcff', secondaryColor: '#c978ff', scale: 1.15 },
  { id: 11, time: 8.1, x: -9.0, z: -25, burstY: 13.2, pattern: 'peony', primaryColor: '#ff5277', secondaryColor: '#ffd86b', scale: 1.05 },
  { id: 12, time: 8.65, x: 9.2, z: -25, burstY: 13.4, pattern: 'peony', primaryColor: '#61f2a2', secondaryColor: '#4de6ff', scale: 1.05 },
  { id: 13, time: 9.5, x: -3.2, z: -27, burstY: 16.0, pattern: 'crackle', primaryColor: '#ffb347', secondaryColor: '#fff0b3', scale: 1.15 },
  { id: 14, time: 10.15, x: 3.4, z: -27, burstY: 16.2, pattern: 'willow', primaryColor: '#ffe073', secondaryColor: '#ffffff', scale: 1.2 },
  // Synchronized Grand Finale salvo (11.1 - 12.3s)
  { id: 15, time: 11.1, x: -7.5, z: -24, burstY: 14.5, pattern: 'chrysanthemum', primaryColor: '#c966ff', secondaryColor: '#ff85c8', scale: 1.15 },
  { id: 16, time: 11.35, x: 7.5, z: -24, burstY: 14.5, pattern: 'chrysanthemum', primaryColor: '#4be3ff', secondaryColor: '#ffe36e', scale: 1.15 },
  { id: 17, time: 11.75, x: 0.0, z: -26, burstY: 17.2, pattern: 'heart', primaryColor: '#ff4785', secondaryColor: '#ffe5f0', scale: 1.35 },
  { id: 18, time: 12.25, x: 0.0, z: -28, burstY: 18.0, pattern: 'crackle', primaryColor: '#ffd859', secondaryColor: '#ffffff', scale: 1.32 },
];

// Wave ignition order from center arch outward to plaza edges
const FOUNTAIN_IGNITE_DELAYS = [0.95, 0.8, 0.68, 0.55, 0.55, 0.68, 0.8, 0.95] as const;

type Listener = () => void;

export class CelebrationController {
  private phase: CelebrationPhase = 'lit';
  private elapsed = 0;
  private nearCake = false;
  private nextCueIdx = 0;
  private fountainIntensities: number[] = new Array(8).fill(0);
  private listeners = new Set<Listener>();
  private snapshot: CelebrationSnapshot;

  constructor() {
    this.snapshot = this.buildSnapshot();
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): CelebrationSnapshot => this.snapshot;

  private computeActionLabel(): 'Thổi nến' | 'Thắp lại nến' | null {
    if (!this.nearCake) return null;
    if (this.phase === 'lit') return 'Thổi nến';
    if (this.phase === 'extinguished') return 'Thắp lại nến';
    return null;
  }

  private computeFlameScale(): number {
    if (this.phase === 'lit') return 1;
    if (this.phase === 'blowing') {
      return Math.max(0, 1 - this.elapsed / 0.22);
    }
    return 0;
  }

  private computeSmokeProgress(): number {
    if (this.phase === 'lit') return 0;
    if (this.phase === 'extinguished') return 1;
    if (this.elapsed <= SMOKE_START_TIME) return 0;
    if (this.elapsed >= SMOKE_END_TIME) return 1;
    return (this.elapsed - SMOKE_START_TIME) / (SMOKE_END_TIME - SMOKE_START_TIME);
  }

  private updateFountainIntensities(): void {
    if (this.phase !== 'celebrating' && this.phase !== 'blowing') {
      for (let i = 0; i < 8; i++) this.fountainIntensities[i] = 0;
      return;
    }

    const t = this.elapsed;
    for (let i = 0; i < 8; i++) {
      const start = FOUNTAIN_IGNITE_DELAYS[i];
      if (t < start || t >= 13.85) {
        this.fountainIntensities[i] = 0;
      } else if (t < start + 0.35) {
        this.fountainIntensities[i] = (t - start) / 0.35;
      } else if (t < 10.9) {
        // Gentle lively shimmer during main show
        this.fountainIntensities[i] = 0.86 + Math.sin(t * 5.2 + i * 0.9) * 0.1;
      } else if (t < 12.8) {
        // Grand finale boost!
        this.fountainIntensities[i] = 1.08 + Math.sin(t * 9.0 + i) * 0.08;
      } else {
        // Smooth graceful taper off
        const fade = 1 - (t - 12.8) / (13.85 - 12.8);
        this.fountainIntensities[i] = Math.max(0, fade);
      }
    }
  }

  private buildSnapshot(): CelebrationSnapshot {
    const confettiActive =
      (this.phase === 'celebrating' || this.phase === 'blowing') &&
      this.elapsed >= 0.85 &&
      this.elapsed <= 13.6;

    return {
      phase: this.phase,
      elapsed: this.elapsed,
      nearCake: this.nearCake,
      actionLabel: this.computeActionLabel(),
      flameScale: this.computeFlameScale(),
      smokeProgress: this.computeSmokeProgress(),
      fountainIntensities: this.fountainIntensities.slice(),
      confettiActive,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const l of this.listeners) l();
  }

  updateProximity(playerX: number, playerZ: number): void {
    const dx = playerX - WORLD_LAYOUT.cakePos[0];
    const dz = playerZ - WORLD_LAYOUT.cakePos[2];
    const dist = Math.hypot(dx, dz);

    const nextNear = this.nearCake
      ? dist <= WORLD_LAYOUT.candleExitRadius
      : dist <= WORLD_LAYOUT.candleTriggerRadius;

    if (nextNear !== this.nearCake) {
      this.nearCake = nextNear;
      this.emit();
    }
  }

  /**
   * Idempotent action trigger: ignores duplicate taps during blowing/celebrating (Review Focus #2).
   */
  triggerAction(): 'blow' | 'relight' | null {
    if (this.phase === 'lit') {
      this.phase = 'blowing';
      this.elapsed = 0;
      this.nextCueIdx = 0;
      this.updateFountainIntensities();
      this.emit();
      return 'blow';
    }
    if (this.phase === 'extinguished') {
      this.phase = 'lit';
      this.elapsed = 0;
      this.nextCueIdx = 0;
      this.updateFountainIntensities();
      this.emit();
      return 'relight';
    }
    return null;
  }

  step(dt: number, onFireworkCue?: (cue: FireworkCue) => void): void {
    if (this.phase !== 'blowing' && this.phase !== 'celebrating') return;

    const safeDt = Math.max(dt, 0);
    const prevPhase = this.phase;
    this.elapsed += safeDt;

    if (this.phase === 'blowing' && this.elapsed >= BLOW_END_TIME) {
      this.phase = 'celebrating';
    }

    while (
      this.nextCueIdx < FIREWORK_SCHEDULE.length &&
      this.elapsed >= FIREWORK_SCHEDULE[this.nextCueIdx].time
    ) {
      const cue = FIREWORK_SCHEDULE[this.nextCueIdx];
      this.nextCueIdx++;
      onFireworkCue?.(cue);
    }

    if (this.elapsed >= SHOW_END_TIME) {
      this.phase = 'extinguished';
      this.elapsed = SHOW_END_TIME;
    }

    this.updateFountainIntensities();

    // Always refresh snapshot values for 3D consumers, and notify React listeners on UI-visible phase change
    this.snapshot = this.buildSnapshot();
    if (this.phase !== prevPhase) {
      for (const l of this.listeners) l();
    }
  }

  reset(): void {
    this.phase = 'lit';
    this.elapsed = 0;
    this.nextCueIdx = 0;
    this.updateFountainIntensities();
    this.emit();
  }
}
