import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetUrl, BIRTHDAY_INFO, PALETTE, WORLD_LAYOUT } from '../birthday';
import { detectDeviceProfile } from '../performance';

describe('birthday config & project invariants', () => {
  it('uses Khánh Ly 31/12/2026 with zero legacy template strings', () => {
    expect(BIRTHDAY_INFO.honoree).toBe('Khánh Ly');
    expect(BIRTHDAY_INFO.dateText).toBe('31/12/2026');
    expect(BIRTHDAY_INFO.title).toBe('Happy Birthday Khánh Ly');
    expect(BIRTHDAY_INFO.photoUrl).toBe('/khanhly.png');
    expect(BIRTHDAY_INFO.musicUrl).toBe('/happybirthdaymusic.mp3');

    const rootHtml = readFileSync(resolve('index.html'), 'utf8');
    expect(rootHtml).toContain('Happy Birthday Khánh Ly');
    expect(rootHtml).not.toMatch(/Hong Nguyen|06-12-2026|Enchanted Birthday Garden/i);
  });

  it('defines 8 curved cold-spark fountain machines matching the rainbow palette', () => {
    expect(WORLD_LAYOUT.sparkMachinePositions).toHaveLength(8);
    expect(WORLD_LAYOUT.plazaRadius).toBe(6.8);
    expect(WORLD_LAYOUT.playableRadius).toBe(13.8);
    expect(WORLD_LAYOUT.easelPos[0]).toBeCloseTo(2.35, 2);
    expect(PALETTE.outline).toBe('#4a2c2a');
  });

  it('vendors local Draco decoders and preserves legacy archive', () => {
    expect(existsSync(resolve('public/draco/draco_decoder.wasm'))).toBe(true);
    expect(existsSync(resolve('public/draco/draco_decoder.js'))).toBe(true);
    expect(existsSync(resolve('legacy/index-garden.html'))).toBe(true);
  });

  it('caps DPR safely for desktop vs mobile profiles and resolves relative GitHub Pages asset URLs', () => {
    const profile = detectDeviceProfile();
    expect(profile.maxDpr).toBeLessThanOrEqual(2);
    expect(profile.minDpr).toBeGreaterThanOrEqual(0.75);
    expect(assetUrl('/khanhly.png')).toMatch(/khanhly\.png$/);
    expect(assetUrl('/khanhly.png')).not.toMatch(/\/\//);
    expect(assetUrl('models/chibi-khanhly.glb')).toMatch(/models\/chibi-khanhly\.glb$/);
  });
});
