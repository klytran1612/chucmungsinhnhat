import { WORLD_LAYOUT } from '../config/birthday';

export type SurfaceType = 'plaza' | 'sand' | 'water_edge';

/**
 * Analytical 360-degree coastal island heightfield.
 * - Flat y = 0 inside the cobblestone plaza (r <= 6.8m)
 * - Smooth cosine ramp from r = 6.8m to r = 14.5m descending to y = -0.52m
 */
export function getGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const { plazaRadius, beachSlopeEndRadius, sandBottomY } = WORLD_LAYOUT;
  if (r <= plazaRadius) return 0;
  if (r >= beachSlopeEndRadius) return sandBottomY;

  const t = (r - plazaRadius) / (beachSlopeEndRadius - plazaRadius);
  // Smooth cosine / Hermite ease so walking off the cobblestone feels effortless
  const smooth = 0.5 - 0.5 * Math.cos(t * Math.PI);
  return smooth * sandBottomY;
}

export function getSurfaceType(x: number, z: number): SurfaceType {
  const r = Math.hypot(x, z);
  if (r <= WORLD_LAYOUT.plazaRadius) return 'plaza';
  if (r >= WORLD_LAYOUT.playableRadius - 1.1) return 'water_edge';
  return 'sand';
}
