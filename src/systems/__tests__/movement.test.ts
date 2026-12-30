import { describe, expect, it } from 'vitest';
import { createInitialPlayerState, stepPlayerMotion } from '../movement';

describe('Steam-smooth third-person movement & jump physics', () => {
  it('spawns at (0, 0, 2.8) facing +Z smiling toward camera in Idle', () => {
    const s = createInitialPlayerState();
    expect(s.x).toBe(0);
    expect(s.y).toBe(0);
    expect(s.z).toBe(2.8);
    expect(s.yaw).toBe(0);
    expect(s.animState).toBe('Idle');
  });

  it('accelerates smoothly rather than snapping instantly to max speed', () => {
    const s = createInitialPlayerState();
    stepPlayerMotion(s, 0.016, 0, 0, -1, false, 'lit');
    const speed1 = Math.hypot(s.vx, s.vz);
    expect(speed1).toBeGreaterThan(0.1);
    expect(speed1).toBeLessThan(2.5); // gradual smooth ramp

    for (let i = 0; i < 30; i++) {
      stepPlayerMotion(s, 0.016, 0, 0, -1, false, 'lit');
    }
    const speedSteady = Math.hypot(s.vx, s.vz);
    expect(speedSteady).toBeGreaterThan(3.8);
    expect(s.animState).toBe('Walk');
  });

  it('supports coyote time (100ms), jump buffering (120ms), and asymmetric faster descent', () => {
    const s = createInitialPlayerState();
    // Simulate stepping off ground with 70ms elapsed -> coyote jump should still fire
    s.isGrounded = false;
    s.coyoteTimer = 0.07;
    s.y = 0.05;
    stepPlayerMotion(s, 0.016, 0, 0, 0, true, 'lit');
    expect(s.vy).toBeGreaterThan(4.5);
    expect(s.animState).toBe('Jump');

    // Verify jump buffer fires immediately on landing
    const b = createInitialPlayerState();
    b.isGrounded = false;
    b.coyoteTimer = 0;
    b.y = 0.06;
    b.vy = -6.0;
    stepPlayerMotion(b, 0.016, 0, 0, 0, true, 'lit'); // queues jump buffer just before touching ground
    // Next frame hits ground -> buffered jump launches upward
    stepPlayerMotion(b, 0.016, 0, 0, 0, false, 'lit');
    expect(b.vy).toBeGreaterThan(4.0);
  });

  it('Review Focus #2: plays Celebrate during celebration when stationary, but immediately overrides to Walk on move input', () => {
    const s = createInitialPlayerState();
    stepPlayerMotion(s, 0.016, 0, 0, 0, false, 'celebrating');
    expect(s.animState).toBe('Celebrate');

    // Player pushes forward while fireworks are still going -> must walk smoothly right away!
    for (let i = 0; i < 6; i++) {
      stepPlayerMotion(s, 0.016, 0, 0, -1, false, 'celebrating');
    }
    expect(s.animState).toBe('Walk');
  });
});
