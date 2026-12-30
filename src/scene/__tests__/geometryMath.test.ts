import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WORLD_LAYOUT } from '../../config/birthday';
import { createSandyBeachGeometry } from '../CoastalPlaza';
import { computePalmCrownWorldPos, computePalmTrunkRotationY, createPalmTrunkGeometry } from '../TropicalFlora';

describe('beach geometry & palm crown math (Critical #1 & #2 regressions)', () => {
  it('Critical #1: sandy beach mesh normals face upward (+Y) so it is never backface-culled', () => {
    const geo = createSandyBeachGeometry();
    const norm = geo.getAttribute('normal');
    expect(norm.count).toBeGreaterThan(100);

    let minY = Infinity;
    for (let i = 0; i < norm.count; i++) {
      const ny = norm.getY(i);
      if (ny < minY) minY = ny;
    }
    expect(minY).toBeGreaterThan(0.8);
    geo.dispose();
  });

  it('Critical #2: palm crown position stays locked to the curved trunk top tip for every palm', () => {
    const trunkGeo = createPalmTrunkGeometry();
    const posAttr = trunkGeo.getAttribute('position');
    // Find actual top-ring centroid of trunk geometry in local space
    let topSumX = 0;
    let topSumY = 0;
    let topSumZ = 0;
    let topCount = 0;
    let maxY = -Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      if (posAttr.getY(i) > maxY) maxY = posAttr.getY(i);
    }
    for (let i = 0; i < posAttr.count; i++) {
      if (posAttr.getY(i) >= maxY - 0.01) {
        topSumX += posAttr.getX(i);
        topSumY += posAttr.getY(i);
        topSumZ += posAttr.getZ(i);
        topCount++;
      }
    }
    const localTip = new THREE.Vector3(topSumX / topCount, topSumY / topCount, topSumZ / topCount);

    const dummy = new THREE.Object3D();
    WORLD_LAYOUT.palmPositions.forEach(([px, pz], idx) => {
      const scale = 0.92 + (idx % 3) * 0.11;
      const py = -0.3;
      const rotY = computePalmTrunkRotationY(px, pz);
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();

      const actualTrunkTop = localTip.clone().applyMatrix4(dummy.matrix);
      const computedCrown = computePalmCrownWorldPos(px, py, pz, scale);

      expect(actualTrunkTop.distanceTo(computedCrown)).toBeLessThan(0.12);
    });

    trunkGeo.dispose();
  });
});
