import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE, WORLD_LAYOUT } from '../config/birthday';
import { applyFoliageWind, windUniforms } from '../shaders/foliageWind';
import { createAnimeToonMaterial } from '../shaders/toonMaterial';
import { getGroundHeight } from '../systems/terrain';

function createPalmFrondGeometry(): THREE.BufferGeometry {
  // Arched tapered tropical palm frond built cleanly as a single smooth curved blade strip
  const segs = 9;
  const positions: number[] = [];
  const indices: number[] = [];
  const len = 3.1;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * len;
    const y = Math.sin(t * Math.PI * 0.85) * 0.52 - t * t * 0.92;
    const halfW = Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.42 + 0.03;
    const droop = halfW * 0.28;

    // Left edge, raised center spine, right edge
    positions.push(-halfW, y - droop, z);
    positions.push(0, y + 0.04, z);
    positions.push(halfW, y - droop, z);
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row, next, row + 1, row + 1, next, next + 1);
    indices.push(row + 1, next + 1, row + 2, row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const segsY = 12;
  const segsR = 9;
  const h = 5.6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsY; i++) {
    const t = i / segsY;
    const y = t * h;
    const curveX = Math.sin(t * Math.PI * 0.65) * 0.65;
    const r = (0.28 * (1 - t) + 0.13 * t) * (1 + Math.sin(t * Math.PI * 10) * 0.05);

    for (let j = 0; j < segsR; j++) {
      const a = (j / segsR) * Math.PI * 2;
      positions.push(curveX + Math.cos(a) * r, y, Math.sin(a) * r);
    }
  }

  for (let i = 0; i < segsY; i++) {
    for (let j = 0; j < segsR; j++) {
      const jn = (j + 1) % segsR;
      const a = i * segsR + j;
      const b = i * segsR + jn;
      const c = (i + 1) * segsR + jn;
      const d = (i + 1) * segsR + j;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const PALM_LOCAL_CROWN_X = Math.sin(Math.PI * 0.65) * 0.65;
const PALM_LOCAL_CROWN_Y = 5.55;

/**
 * Computes Three.js Y-rotation so local +X (the trunk's lean direction) curves cleanly inward toward (0, 0).
 */
export function computePalmTrunkRotationY(px: number, pz: number): number {
  return Math.atan2(pz, -px);
}

/**
 * Computes exact world-space palm crown anchor matching the curved trunk tip under Three.js Ry(rotY).
 */
export function computePalmCrownWorldPos(px: number, py: number, pz: number, scale: number): THREE.Vector3 {
  const rotY = computePalmTrunkRotationY(px, pz);
  const offset = PALM_LOCAL_CROWN_X * scale;
  return new THREE.Vector3(
    px + offset * Math.cos(rotY),
    py + PALM_LOCAL_CROWN_Y * scale,
    pz - offset * Math.sin(rotY),
  );
}

function createHibiscusGeometry(): THREE.BufferGeometry {
  // Cute 5-petal tropical hibiscus cup (30 triangles per blossom -> ultra-fast instanced!)
  const positions: number[] = [];
  const indices: number[] = [];
  const centerIdx = 0;
  positions.push(0, 0.02, 0);

  let cursor = 1;
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const aL = a - 0.52;
    const aR = a + 0.52;
    const rMid = 0.12;
    const rTip = 0.18;
    const i1 = cursor++;
    const i2 = cursor++;
    const i3 = cursor++;
    positions.push(Math.cos(aL) * rMid, 0.05, Math.sin(aL) * rMid);
    positions.push(Math.cos(a) * rTip, 0.075, Math.sin(a) * rTip);
    positions.push(Math.cos(aR) * rMid, 0.05, Math.sin(aR) * rMid);
    indices.push(centerIdx, i1, i2, centerIdx, i2, i3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function TropicalFlora() {
  const trunkGeo = useMemo(() => createPalmTrunkGeometry(), []);
  const frondGeo = useMemo(() => createPalmFrondGeometry(), []);
  const hibiscusGeo = useMemo(() => createHibiscusGeometry(), []);

  const trunkMat = useMemo(
    () => createAnimeToonMaterial({ color: '#a8764c', rimStrength: 0.12 }),
    [],
  );
  const coconutMat = useMemo(
    () => createAnimeToonMaterial({ color: '#785032', rimStrength: 0.12 }),
    [],
  );
  const frondMat = useMemo(() => {
    const m = createAnimeToonMaterial({
      color: PALETTE.foliageBright,
      side: THREE.DoubleSide,
      rimColor: '#e8ffb8',
      rimStrength: 0.22,
    });
    applyFoliageWind(m, 0.11);
    return m;
  }, []);
  const bushMat = useMemo(() => {
    const m = createAnimeToonMaterial({
      color: PALETTE.foliageDark,
      rimColor: '#c9f2a8',
      rimStrength: 0.18,
    });
    applyFoliageWind(m, 0.045);
    return m;
  }, []);
  const pampasMat = useMemo(() => {
    const m = createAnimeToonMaterial({
      color: '#ffffff',
      rimColor: '#ffe9f0',
      rimStrength: 0.24,
    });
    applyFoliageWind(m, 0.085);
    return m;
  }, []);
  const flowerMat = useMemo(() => {
    const m = createAnimeToonMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      rimStrength: 0.18,
    });
    applyFoliageWind(m, 0.04);
    return m;
  }, []);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const frondRef = useRef<THREE.InstancedMesh>(null);
  const coconutRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const pampasRef = useRef<THREE.InstancedMesh>(null);
  const flowerRef = useRef<THREE.InstancedMesh>(null);

  // Precompute deterministic coastal flora layouts (open center ocean view & open +Z spawn camera corridor!)
  const floraData = useMemo(() => {
    let seed = 20261231;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const trunks: THREE.Matrix4[] = [];
    const fronds: THREE.Matrix4[] = [];
    const coconuts: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    WORLD_LAYOUT.palmPositions.forEach(([px, pz, lean], idx) => {
      const py = getGroundHeight(px, pz) - 0.1;
      const scale = 0.92 + (idx % 3) * 0.11;
      const rotY = computePalmTrunkRotationY(px, pz);
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunks.push(dummy.matrix.clone());

      // Exact world-space crown tip locked cleanly onto the curved trunk top!
      const crownPos = computePalmCrownWorldPos(px, py, pz, scale);
      const crownX = crownPos.x;
      const crownY = crownPos.y;
      const crownZ = crownPos.z;

      const frondCount = 9;
      for (let f = 0; f < frondCount; f++) {
        const ang = (f / frondCount) * Math.PI * 2 + idx * 0.5;
        dummy.position.set(crownX, crownY + (f % 2) * 0.12, crownZ);
        dummy.rotation.set(0.18 + (f % 2) * 0.22 + lean * 0.3, ang, 0);
        dummy.scale.setScalar(scale * (0.9 + (f % 3) * 0.08));
        dummy.updateMatrix();
        fronds.push(dummy.matrix.clone());
      }

      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI * 2 + idx;
        dummy.position.set(
          crownX + Math.cos(a) * 0.22,
          crownY - 0.24,
          crownZ + Math.sin(a) * 0.22,
        );
        dummy.rotation.set(0, a, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        coconuts.push(dummy.matrix.clone());
      }
    });

    // Coastal flower border arcs flanking left & right plaza rim (keeps -Z ocean vista & +Z spawn camera clean!)
    const bushes: { mat: THREE.Matrix4; col: THREE.Color }[] = [];
    const pampas: { mat: THREE.Matrix4; col: THREE.Color }[] = [];
    const flowers: { mat: THREE.Matrix4; col: THREE.Color }[] = [];

    const flowerPalette = [
      new THREE.Color(PALETTE.hibiscusPink),
      new THREE.Color('#ff9ab0'),
      new THREE.Color('#f7c582'),
      new THREE.Color('#fff5e0'),
    ];
    const pampasPalette = [
      new THREE.Color(PALETTE.pampasPink),
      new THREE.Color('#f7bfd0'),
      new THREE.Color('#f7c582'),
    ];
    const bushPalette = [
      new THREE.Color('#4f9458'),
      new THREE.Color('#5fa662'),
      new THREE.Color('#6eb464'),
    ];

    // Angular arcs: Left edge (135° to 232°), Right edge (-52° to +45°), leaving center -Z (-90°) & +Z (+90°) open
    const arcRanges: [number, number][] = [
      [Math.PI * 0.62, Math.PI * 1.18], // left flank + left foreground corner
      [-Math.PI * 0.18, Math.PI * 0.38], // right flank + right foreground corner
    ];

    for (const [aStart, aEnd] of arcRanges) {
      const clusters = 15;
      for (let i = 0; i < clusters; i++) {
        const u = i / (clusters - 1);
        const ang = THREE.MathUtils.lerp(aStart, aEnd, u) + (rand() - 0.5) * 0.08;
        const rad = WORLD_LAYOUT.plazaRadius + 0.35 + rand() * 1.35;
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;
        const y = getGroundHeight(x, z);

        // Lush foliage mound
        dummy.position.set(x, y + 0.24, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        const bs = 0.42 + rand() * 0.38;
        dummy.scale.set(bs * 1.25, bs * 0.85, bs * 1.2);
        dummy.updateMatrix();
        bushes.push({
          mat: dummy.matrix.clone(),
          col: bushPalette[(rand() * bushPalette.length) | 0],
        });

        // Soft feathery rounded pink pampas plumes (2-3 per cluster)
        const pCount = 2 + (i % 2);
        for (let p = 0; p < pCount; p++) {
          const px = x + (rand() - 0.5) * 0.55;
          const pz = z + (rand() - 0.5) * 0.55;
          const py = getGroundHeight(px, pz);
          const ph = 0.45 + rand() * 0.32;
          dummy.position.set(px, py + ph * 0.92, pz);
          dummy.rotation.set((rand() - 0.5) * 0.32, rand() * Math.PI * 2, (rand() - 0.5) * 0.32);
          dummy.scale.set(0.14 + rand() * 0.04, ph, 0.14 + rand() * 0.04);
          dummy.updateMatrix();
          pampas.push({
            mat: dummy.matrix.clone(),
            col: pampasPalette[(rand() * pampasPalette.length) | 0],
          });
        }

        // Cute tropical pink/peach hibiscus flowers nestled in bush
        const fCount = 3;
        for (let f = 0; f < fCount; f++) {
          const fx = x + (rand() - 0.5) * 0.68;
          const fz = z + (rand() - 0.5) * 0.68;
          const fy = getGroundHeight(fx, fz) + 0.36 + rand() * 0.32;
          dummy.position.set(fx, fy, fz);
          dummy.rotation.set((rand() - 0.5) * 0.8, rand() * Math.PI * 2, (rand() - 0.5) * 0.8);
          dummy.scale.setScalar(0.85 + rand() * 0.55);
          dummy.updateMatrix();
          flowers.push({
            mat: dummy.matrix.clone(),
            col: flowerPalette[(rand() * flowerPalette.length) | 0],
          });
        }
      }
    }

    return { trunks, fronds, coconuts, bushes, pampas, flowers };
  }, []);

  useEffect(() => {
    if (trunkRef.current) {
      floraData.trunks.forEach((m, i) => trunkRef.current!.setMatrixAt(i, m));
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (frondRef.current) {
      floraData.fronds.forEach((m, i) => frondRef.current!.setMatrixAt(i, m));
      frondRef.current.instanceMatrix.needsUpdate = true;
    }
    if (coconutRef.current) {
      floraData.coconuts.forEach((m, i) => coconutRef.current!.setMatrixAt(i, m));
      coconutRef.current.instanceMatrix.needsUpdate = true;
    }
    if (bushRef.current) {
      floraData.bushes.forEach((item, i) => {
        bushRef.current!.setMatrixAt(i, item.mat);
        bushRef.current!.setColorAt(i, item.col);
      });
      bushRef.current.instanceMatrix.needsUpdate = true;
      if (bushRef.current.instanceColor) bushRef.current.instanceColor.needsUpdate = true;
    }
    if (pampasRef.current) {
      floraData.pampas.forEach((item, i) => {
        pampasRef.current!.setMatrixAt(i, item.mat);
        pampasRef.current!.setColorAt(i, item.col);
      });
      pampasRef.current.instanceMatrix.needsUpdate = true;
      if (pampasRef.current.instanceColor) pampasRef.current.instanceColor.needsUpdate = true;
    }
    if (flowerRef.current) {
      floraData.flowers.forEach((item, i) => {
        flowerRef.current!.setMatrixAt(i, item.mat);
        flowerRef.current!.setColorAt(i, item.col);
      });
      flowerRef.current.instanceMatrix.needsUpdate = true;
      if (flowerRef.current.instanceColor) flowerRef.current.instanceColor.needsUpdate = true;
    }
  }, [floraData]);

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
      frondGeo.dispose();
      hibiscusGeo.dispose();
      trunkMat.dispose();
      coconutMat.dispose();
      frondMat.dispose();
      bushMat.dispose();
      pampasMat.dispose();
      flowerMat.dispose();
    };
  }, [trunkGeo, frondGeo, hibiscusGeo, trunkMat, coconutMat, frondMat, bushMat, pampasMat, flowerMat]);

  useFrame(({ clock }) => {
    windUniforms.uTime.value = clock.elapsedTime % 628.3185;
  });

  return (
    <group name="TropicalFlora">
      {/* All 8 Curved Palm Trunks batched in 1 single InstancedMesh draw call */}
      <instancedMesh
        ref={trunkRef}
        args={[trunkGeo, trunkMat, floraData.trunks.length]}
        castShadow
        receiveShadow
      />

      {/* Instanced Swaying Palm Fronds */}
      <instancedMesh
        ref={frondRef}
        args={[frondGeo, frondMat, floraData.fronds.length]}
        castShadow
      />

      {/* Instanced Coconuts */}
      <instancedMesh ref={coconutRef} args={[undefined, coconutMat, floraData.coconuts.length]}>
        <sphereGeometry args={[0.15, 8, 6]} />
      </instancedMesh>

      {/* Instanced Coastal Bush Mounds */}
      <instancedMesh
        ref={bushRef}
        args={[undefined, bushMat, floraData.bushes.length]}
        receiveShadow
      >
        <dodecahedronGeometry args={[0.68, 1]} />
      </instancedMesh>

      {/* Instanced Soft Fluffy Pink Pampas Plumes */}
      <instancedMesh ref={pampasRef} args={[undefined, pampasMat, floraData.pampas.length]}>
        <capsuleGeometry args={[0.62, 1.35, 6, 10]} />
      </instancedMesh>

      {/* Instanced Hibiscus Blossoms */}
      <instancedMesh ref={flowerRef} args={[hibiscusGeo, flowerMat, floraData.flowers.length]} />
    </group>
  );
}
