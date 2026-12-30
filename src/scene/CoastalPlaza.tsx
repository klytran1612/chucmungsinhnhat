import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { PALETTE, WORLD_LAYOUT } from '../config/birthday';
import { createAnimeToonMaterial } from '../shaders/toonMaterial';
import { getGroundHeight } from '../systems/terrain';

/**
 * Generates a warm hand-painted radial cobblestone plaza texture inspired by the reference illustration.
 */
function createCobblestoneTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) {
    const fallback = new THREE.CanvasTexture(c);
    fallback.colorSpace = THREE.SRGBColorSpace;
    return fallback;
  }

  const cx = size * 0.5;
  const cy = size * 0.5;
  const maxR = size * 0.49;

  // Warm soft grout base
  ctx.fillStyle = PALETTE.cobbleGrout;
  ctx.fillRect(0, 0, size, size);

  const stoneColors = [
    PALETTE.cobbleLight,
    PALETTE.cobbleMid,
    PALETTE.cobbleWarm,
    '#e2cfb8',
    '#d3bca4',
    '#ebdccc',
  ];

  // Deterministic pseudo-random helper
  let seed = 31122026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Concentric cobblestone rings radiating gracefully from center
  const ringCount = 15;
  const ringW = maxR / ringCount;
  for (let rIdx = 0; rIdx < ringCount; rIdx++) {
    const rIn = rIdx * ringW + 3;
    const rOut = (rIdx + 1) * ringW - 3;
    const circum = Math.PI * 2 * ((rIn + rOut) * 0.5);
    const stones = Math.max(8, Math.round(circum / 44));
    const step = (Math.PI * 2) / stones;
    const offset = (rIdx % 2) * step * 0.5;

    for (let s = 0; s < stones; s++) {
      const a0 = offset + s * step + 0.015;
      const a1 = offset + (s + 1) * step - 0.015;

      ctx.beginPath();
      ctx.arc(cx, cy, rOut, a0, a1);
      ctx.arc(cx, cy, rIn, a1, a0, true);
      ctx.closePath();

      ctx.fillStyle = stoneColors[(rand() * stoneColors.length) | 0];
      ctx.fill();

      // Subtle warm anime sunlit stone rim highlight
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Center medallion stone
  ctx.beginPath();
  ctx.arc(cx, cy, ringW - 4, 0, Math.PI * 2);
  ctx.fillStyle = '#ebdcc9';
  ctx.fill();

  // Scattered delicate fallen pink & cream petals on the plaza stones
  const petalCols = ['#f4a2b6', '#ffd68c', '#fff4e6', '#f28ca6'];
  for (let i = 0; i < 65; i++) {
    const rad = 60 + rand() * (maxR - 85);
    const ang = rand() * Math.PI * 2;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = petalCols[(rand() * petalCols.length) | 0];
    ctx.beginPath();
    ctx.ellipse(0, 0, 5 + rand() * 5, 2.5 + rand() * 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds the 360-degree radial coastal beach sand mesh whose vertex height matches
 * getGroundHeight(x, z) identically from plaza rim down into shallow water.
 */
export function createSandyBeachGeometry(): THREE.BufferGeometry {
  const segsR = 24;
  const segsT = 64;
  const innerR = WORLD_LAYOUT.plazaRadius - 0.35;
  const outerR = 21.5;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const dryCol = new THREE.Color(PALETTE.sandDry);
  const wetCol = new THREE.Color(PALETTE.sandWet);
  const tmpCol = new THREE.Color();

  for (let ir = 0; ir <= segsR; ir++) {
    const u = ir / segsR;
    const r = innerR + (outerR - innerR) * u;
    const wetBlend = THREE.MathUtils.smoothstep(r, 11.8, 15.2);
    tmpCol.copy(dryCol).lerp(wetCol, wetBlend);

    for (let it = 0; it <= segsT; it++) {
      const ang = (it / segsT) * Math.PI * 2;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      let y = getGroundHeight(x, z);
      // Slight gentle submerge past beach slope end so beach blends softly under ocean plane
      if (r > WORLD_LAYOUT.beachSlopeEndRadius) {
        const extra = (r - WORLD_LAYOUT.beachSlopeEndRadius) / (outerR - WORLD_LAYOUT.beachSlopeEndRadius);
        y -= extra * 0.55;
      }
      // Keep inside rim flush just 1cm below cobblestone disc to prevent z-fighting
      if (r <= WORLD_LAYOUT.plazaRadius) {
        y -= 0.015;
      }
      positions.push(x, y, z);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const rowLen = segsT + 1;
  for (let ir = 0; ir < segsR; ir++) {
    for (let it = 0; it < segsT; it++) {
      const a = ir * rowLen + it;
      const b = a + 1;
      const c = (ir + 1) * rowLen + it;
      const d = c + 1;
      // Counter-clockwise from above so vertex normals face +Y upward (FrontSide visible!)
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function CoastalPlaza() {
  const cobbleTex = useMemo(() => createCobblestoneTexture(), []);
  const beachGeo = useMemo(() => createSandyBeachGeometry(), []);

  const plazaMat = useMemo(
    () =>
      createAnimeToonMaterial({
        map: cobbleTex,
        rimStrength: 0.06,
      }),
    [cobbleTex],
  );
  const curbMat = useMemo(
    () => createAnimeToonMaterial({ color: '#c4ae98', rimStrength: 0.1 }),
    [],
  );
  const sandMat = useMemo(
    () =>
      createAnimeToonMaterial({
        vertexColors: true,
        rimColor: '#fff6de',
        rimStrength: 0.08,
      }),
    [],
  );
  const lanternBodyMat = useMemo(
    () => createAnimeToonMaterial({ color: '#d49a4c', rimStrength: 0.18 }),
    [],
  );
  const lanternGlowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffe9a3',
      }),
    [],
  );

  useEffect(() => {
    return () => {
      cobbleTex.dispose();
      beachGeo.dispose();
      plazaMat.dispose();
      curbMat.dispose();
      sandMat.dispose();
      lanternBodyMat.dispose();
      lanternGlowMat.dispose();
    };
  }, [cobbleTex, beachGeo, plazaMat, curbMat, sandMat, lanternBodyMat, lanternGlowMat]);

  return (
    <group name="CoastalPlaza">
      {/* Circular hand-painted cobblestone birthday plaza (y = 0) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} material={plazaMat} receiveShadow>
        <circleGeometry args={[WORLD_LAYOUT.plazaRadius, 56]} />
      </mesh>

      {/* Low flush decorative stone curb (purely visual, walkable smoothly) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} material={curbMat} receiveShadow>
        <torusGeometry args={[WORLD_LAYOUT.plazaRadius, 0.055, 8, 64]} />
      </mesh>

      {/* 360-degree walkable sandy beach sloping gently to water edge */}
      <mesh geometry={beachGeo} material={sandMat} receiveShadow />

      {/* Two warm golden low lanterns framing front plaza corners */}
      {WORLD_LAYOUT.lanternPositions.map((pos, idx) => (
        <group key={idx} position={[pos[0], pos[1], pos[2]]}>
          <mesh position={[0, 0.05, 0]} material={lanternBodyMat} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.19, 0.1, 6]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} material={lanternGlowMat}>
            <cylinderGeometry args={[0.11, 0.13, 0.26, 6]} />
          </mesh>
          <mesh position={[0, 0.42, 0]} material={lanternBodyMat} castShadow>
            <coneGeometry args={[0.2, 0.18, 6]} />
          </mesh>
          <mesh position={[0, 0.54, 0]} material={lanternBodyMat}>
            <torusGeometry args={[0.045, 0.012, 6, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
