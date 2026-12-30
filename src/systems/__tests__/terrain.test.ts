import { describe, expect, it } from 'vitest';
import { getGroundHeight, getSurfaceType } from '../terrain';

describe('terrain heightfield & surface classification', () => {
  it('stays completely flat at y = 0 inside the 6.8m cobblestone plaza', () => {
    expect(getGroundHeight(0, 0)).toBe(0);
    expect(getGroundHeight(3.2, -4.1)).toBe(0);
    expect(getGroundHeight(6.8, 0)).toBe(0);
    expect(getSurfaceType(0, 2.8)).toBe('plaza');
  });

  it('slopes smoothly and monotonically from plaza rim down to -0.52m at the shoreline', () => {
    const h7 = getGroundHeight(0, -7.5);
    const h10 = getGroundHeight(0, -10.5);
    const h13 = getGroundHeight(0, -13.5);
    const hEnd = getGroundHeight(0, -14.5);
    expect(h7).toBeLessThan(0);
    expect(h10).toBeLessThan(h7);
    expect(h13).toBeLessThan(h10);
    expect(hEnd).toBeCloseTo(-0.52, 4);
    expect(getGroundHeight(0, -20)).toBeCloseTo(-0.52, 4);
  });

  it('classifies plaza, dry sand, and shallow water_edge zones accurately', () => {
    expect(getSurfaceType(0, 6.7)).toBe('plaza');
    expect(getSurfaceType(0, -9.5)).toBe('sand');
    expect(getSurfaceType(0, -13.5)).toBe('water_edge');
  });
});
