import { describe, expect, it } from 'vitest';
import { CelebrationController, type FireworkCue } from '../celebration';

describe('CelebrationController state machine, proximity & fireworks schedule', () => {
  it('applies proximity hysteresis around birthday cake (enter <= 2.6m, exit > 2.8m)', () => {
    const ctrl = new CelebrationController();
    ctrl.updateProximity(0, 2.8); // dist to (0, -1.35) is 4.15m
    expect(ctrl.getSnapshot().nearCake).toBe(false);
    expect(ctrl.getSnapshot().actionLabel).toBeNull();

    ctrl.updateProximity(0, 1.0); // dist 2.35m <= 2.6m
    expect(ctrl.getSnapshot().nearCake).toBe(true);
    expect(ctrl.getSnapshot().actionLabel).toBe('Thổi nến');

    // In hysteresis band (2.7m) -> remains visible
    ctrl.updateProximity(0, 1.35);
    expect(ctrl.getSnapshot().nearCake).toBe(true);

    // Beyond 2.8m -> hides cleanly
    ctrl.updateProximity(0, 1.6); // dist 2.95m
    expect(ctrl.getSnapshot().nearCake).toBe(false);
    expect(ctrl.getSnapshot().actionLabel).toBeNull();
  });

  it('Review Focus #2: ignores duplicate triggerAction calls during blowing & celebrating, then allows relight', () => {
    const ctrl = new CelebrationController();
    ctrl.updateProximity(0, 0.6);

    expect(ctrl.triggerAction()).toBe('blow');
    expect(ctrl.getSnapshot().phase).toBe('blowing');
    expect(ctrl.getSnapshot().actionLabel).toBeNull();

    // Rapid duplicate taps during blowing must be no-op
    expect(ctrl.triggerAction()).toBeNull();
    expect(ctrl.triggerAction()).toBeNull();

    const cues: FireworkCue[] = [];
    // Advance through full ~14.6s celebration in 100ms ticks
    for (let i = 0; i < 150; i++) {
      ctrl.step(0.1, (cue) => cues.push(cue));
      if (i === 20) {
        // Duplicate tap mid-celebration must still be ignored
        expect(ctrl.triggerAction()).toBeNull();
      }
    }

    // Verify all 5 firework burst patterns fired and smoke completed rapidly
    const patterns = new Set(cues.map((c) => c.pattern));
    expect(patterns.has('chrysanthemum')).toBe(true);
    expect(patterns.has('willow')).toBe(true);
    expect(patterns.has('peony')).toBe(true);
    expect(patterns.has('heart')).toBe(true);
    expect(patterns.has('crackle')).toBe(true);

    // After show ends -> extinguished, near cake shows "Thắp lại nến"
    expect(ctrl.getSnapshot().phase).toBe('extinguished');
    expect(ctrl.getSnapshot().actionLabel).toBe('Thắp lại nến');
    expect(ctrl.getSnapshot().fountainIntensities.every((v) => v === 0)).toBe(true);

    // Relighting returns cleanly to lit with flames back at 1.0
    expect(ctrl.triggerAction()).toBe('relight');
    expect(ctrl.getSnapshot().phase).toBe('lit');
    expect(ctrl.getSnapshot().flameScale).toBe(1);
    expect(ctrl.getSnapshot().actionLabel).toBe('Thổi nến');
  });

  it('extinguishes flames smoothly, finishes wispy smoke by 1.6s, and ramps all 8 fountains', () => {
    const ctrl = new CelebrationController();
    ctrl.updateProximity(0, 0.5);
    ctrl.triggerAction();

    ctrl.step(0.35);
    expect(ctrl.getSnapshot().flameScale).toBe(0);
    expect(ctrl.getSnapshot().smokeProgress).toBeGreaterThan(0);
    expect(ctrl.getSnapshot().smokeProgress).toBeLessThan(1);

    ctrl.step(1.35); // t = 1.7s -> smoke done, fountains active
    expect(ctrl.getSnapshot().smokeProgress).toBe(1);
    expect(ctrl.getSnapshot().phase).toBe('celebrating');
    expect(ctrl.getSnapshot().fountainIntensities).toHaveLength(8);
    expect(ctrl.getSnapshot().fountainIntensities.every((v) => v > 0.5)).toBe(true);
  });
});
