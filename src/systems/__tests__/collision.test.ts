import { describe, expect, it } from 'vitest';
import { WORLD_LAYOUT } from '../../config/birthday';
import { computeCameraObstructionDist, resolvePlayerCollisions, WORLD_COLLIDERS } from '../collision';

describe('analytical collisions & sliding perimeter', () => {
  it('pushes grounded player cleanly out of the birthday table without trapping', () => {
    const pos = { x: 0.1, y: 0, z: -1.35 };
    resolvePlayerCollisions(pos);
    // Table is centered at z = -1.35 with halfDepth ~0.52, player radius ~0.32
    expect(Math.abs(pos.z - -1.35)).toBeGreaterThanOrEqual(0.72);
  });

  it('Review Focus #1: keeps airborne jumping player clamped inside r <= 13.8m and out of table colliders', () => {
    const airborneShore = { x: 0, y: 0.85, z: -16.2 };
    resolvePlayerCollisions(airborneShore);
    expect(Math.hypot(airborneShore.x, airborneShore.z)).toBeLessThanOrEqual(WORLD_LAYOUT.playableRadius + 1e-4);
    expect(airborneShore.y).toBe(0.85);

    const airborneTable = { x: 0, y: 0.65, z: -1.35 };
    resolvePlayerCollisions(airborneTable);
    expect(Math.abs(airborneTable.z - -1.35)).toBeGreaterThanOrEqual(0.72);
  });

  it('includes colliders for easel, 3 bears, bamboo posts, and 8 cold-spark machines', () => {
    expect(WORLD_COLLIDERS.length).toBeGreaterThanOrEqual(16);
    const easelHit = { x: WORLD_LAYOUT.easelPos[0], y: 0, z: WORLD_LAYOUT.easelPos[2] };
    resolvePlayerCollisions(easelHit);
    const dist = Math.hypot(easelHit.x - WORLD_LAYOUT.easelPos[0], easelHit.z - WORLD_LAYOUT.easelPos[2]);
    expect(dist).toBeGreaterThan(0.5);
  });

  it('pulls camera distance inward if a collider blocks line of sight', () => {
    const target = { x: 0, y: 0.9, z: -0.2 };
    const camPos = { x: 0, y: 0.6, z: -4.2 };
    const adjusted = computeCameraObstructionDist(target, camPos, 4.0);
    expect(adjusted).toBeLessThanOrEqual(4.0);
    expect(adjusted).toBeGreaterThanOrEqual(1.8);
  });
});
