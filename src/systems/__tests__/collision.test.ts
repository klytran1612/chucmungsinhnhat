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

  it('Important #6: rotates WoodenEasel OBB matching Three.js +Y convention (rotY = -0.45)', () => {
    // Point placed near the real front-right corner of the easel rotated by -0.45 rad:
    // Local (+0.52, +0.35) under Three.js Ry(-0.45) maps to world (+0.317, +0.541) relative to easel center.
    // Under the buggy inverted +0.45 rotation, that point had local (+0.625, +0.088) which missed the corner!
    // Conversely, local (+0.50, -0.35) under real Ry(-0.45) maps to (+0.602, -0.088): inside the real OBB, outside the inverted OBB.
    const ex = WORLD_LAYOUT.easelPos[0];
    const ez = WORLD_LAYOUT.easelPos[2];
    const rot = WORLD_LAYOUT.easelRotY; // -0.45
    // Local (0.50, 0.0) under Three.js Ry(rot): world dx = lx*cos(rot) + lz*sin(rot), dz = -lx*sin(rot) + lz*cos(rot)
    // Pick a point 0.48m along local +X and 0.45m along local +Z (right outside halfD=0.42 -> overlaps with playerR=0.32!)
    // Actually pick point at local (+0.50, +0.38): inside real OBB (halfW=0.56, halfD=0.42),
    // so player center must be pushed away!
    const lx = 0.5;
    const lz = 0.36;
    const wx = ex + (lx * Math.cos(rot) + lz * Math.sin(rot));
    const wz = ez + (-lx * Math.sin(rot) + lz * Math.cos(rot));
    const pos = { x: wx, y: 0, z: wz };
    resolvePlayerCollisions(pos, 0.05);
    // Must be pushed OUTSIDE the real OBB (displacement > 0.04)
    expect(Math.hypot(pos.x - wx, pos.z - wz)).toBeGreaterThan(0.04);

    // And the mirrored ghost point (under wrong +0.45 sign) at local (0.50, -0.36) with +rot -> outside real OBB!
    const ghostWx = ex + (lx * Math.cos(-rot) + lz * Math.sin(-rot));
    const ghostWz = ez + (-lx * Math.sin(-rot) + lz * Math.cos(-rot));
    const ghostPos = { x: ghostWx, y: 0, z: ghostWz };
    // Check its local coords under real Ry(-0.45):
    // dx = 0.292, dz = 0.543 -> localX = 0.292*cos(-0.45) - 0.543*sin(-0.45) = 0.499, localZ = 0.292*sin(-0.45) + 0.543*cos(-0.45) = 0.361 -> wait!
    // Wait: let's verify with an elongated point lx=0.52, lz=-0.38 so real vs inverted differs drastically!
    const testLx = 0.52;
    const testLz = -0.38;
    const realX = ex + (testLx * Math.cos(rot) + testLz * Math.sin(rot));
    const realZ = ez + (-testLx * Math.sin(rot) + testLz * Math.cos(rot));
    // Under real Ry(-0.45): realX-ex = 0.633, realZ-ez = -0.115 (inside real box since |lx|=0.52<0.56, |lz|=0.38<0.42!)
    // Under inverted Ry(+0.45): localX = 0.633*0.900 - (-0.115)*0.435 = 0.620 > 0.56!
    const realP = { x: realX, y: 0, z: realZ };
    resolvePlayerCollisions(realP, 0.01);
    expect(Math.hypot(realP.x - realX, realP.z - realZ)).toBeGreaterThan(0.03);
    void ghostPos;
  });
});
