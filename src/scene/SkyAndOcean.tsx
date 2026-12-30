import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WORLD_LAYOUT } from '../config/birthday';
import { createAnimeOceanMaterial } from '../shaders/oceanShader';
import { createCoastalSkyMaterial } from '../shaders/skyShader';
import { createAnimeToonMaterial } from '../shaders/toonMaterial';

interface CloudSpec {
  pos: [number, number, number];
  scale: number;
  speed: number;
}

const CLOUD_SPECS: readonly CloudSpec[] = [
  { pos: [-46, 19, -86], scale: 1.45, speed: 0.38 },
  { pos: [-16, 22, -98], scale: 1.75, speed: 0.28 },
  { pos: [14, 24, -104], scale: 1.35, speed: 0.32 },
  { pos: [48, 18, -88], scale: 1.6, speed: 0.35 },
  { pos: [-68, 16, -42], scale: 1.3, speed: 0.24 },
  { pos: [68, 17, -40], scale: 1.4, speed: 0.26 },
  { pos: [-26, 21, 78], scale: 1.5, speed: 0.25 },
  { pos: [32, 20, 82], scale: 1.35, speed: 0.3 },
];

const CLOUD_PUFFS: readonly { ox: number; oy: number; oz: number; sx: number; sy: number; sz: number }[] = [
  { ox: 0, oy: 0.5, oz: 0, sx: 4.76, sy: 2.89, sz: 3.06 },
  { ox: -3.3, oy: -0.3, oz: 0.3, sx: 3.1, sy: 1.94, sz: 2.3 },
  { ox: 3.5, oy: -0.2, oz: -0.2, sx: 3.48, sy: 2.18, sz: 2.46 },
  { ox: 1.1, oy: 1.4, oz: 0.1, sx: 2.2, sy: 1.72, sz: 1.76 },
];

const SAILBOATS: readonly { x: number; z: number; rotY: number; phase: number; scale: number }[] = [
  { x: -16.5, z: -48, rotY: 0.35, phase: 0.2, scale: 1.0 },
  { x: 24.0, z: -56, rotY: -0.45, phase: 1.8, scale: 1.15 },
  { x: -34.0, z: -64, rotY: 0.65, phase: 3.4, scale: 0.9 },
];

const _dummy = new THREE.Object3D();

export function SkyAndOcean() {
  const skyMat = useMemo(() => createCoastalSkyMaterial(), []);
  const oceanMat = useMemo(() => createAnimeOceanMaterial(), []);
  const cloudMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fffef9',
        fog: true,
      }),
    [],
  );
  const headlandMat = useMemo(
    () => createAnimeToonMaterial({ color: '#78b892', rimColor: '#dff8ff', rimStrength: 0.24 }),
    [],
  );
  const sailMat = useMemo(
    () => createAnimeToonMaterial({ color: '#fffdf8', rimStrength: 0.15 }),
    [],
  );
  const hullMat = useMemo(
    () => createAnimeToonMaterial({ color: '#c48660', rimStrength: 0.1 }),
    [],
  );

  // Batched all 32 cloud puffs into 1 InstancedMesh (cuts 31 draw calls!)
  const cloudsInstRef = useRef<THREE.InstancedMesh>(null);
  const boatRefs = useRef<(THREE.Group | null)[]>([]);

  useEffect(() => {
    return () => {
      skyMat.dispose();
      oceanMat.dispose();
      cloudMat.dispose();
      headlandMat.dispose();
      sailMat.dispose();
      hullMat.dispose();
    };
  }, [skyMat, oceanMat, cloudMat, headlandMat, sailMat, hullMat]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    oceanMat.uniforms.uTime.value = t % 628.3185;

    if (cloudsInstRef.current) {
      let idx = 0;
      for (let i = 0; i < CLOUD_SPECS.length; i++) {
        const spec = CLOUD_SPECS[i];
        const driftX = spec.pos[0] + Math.sin(t * 0.045 * spec.speed + i * 1.3) * 5.5;
        const driftY = spec.pos[1] + Math.sin(t * 0.35 + i) * 0.35;
        for (let p = 0; p < CLOUD_PUFFS.length; p++) {
          const pf = CLOUD_PUFFS[p];
          _dummy.position.set(
            driftX + pf.ox * spec.scale,
            driftY + pf.oy * spec.scale,
            spec.pos[2] + pf.oz * spec.scale,
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(pf.sx * spec.scale, pf.sy * spec.scale, pf.sz * spec.scale);
          _dummy.updateMatrix();
          cloudsInstRef.current.setMatrixAt(idx++, _dummy.matrix);
        }
      }
      cloudsInstRef.current.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < SAILBOATS.length; i++) {
      const b = boatRefs.current[i];
      if (!b) continue;
      const spec = SAILBOATS[i];
      b.position.y = WORLD_LAYOUT.oceanY + 0.05 + Math.sin(t * 1.4 + spec.phase) * 0.09;
      b.rotation.z = Math.sin(t * 1.15 + spec.phase) * 0.06;
    }
  });

  return (
    <group name="SkyAndOcean">
      {/* Bright anime coastal sky dome */}
      <mesh material={skyMat} renderOrder={-10}>
        <sphereGeometry args={[175, 28, 18]} />
      </mesh>

      {/* 360-degree animated anime turquoise ocean */}
      <mesh
        position={[0, WORLD_LAYOUT.oceanY, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={oceanMat}
        receiveShadow={false}
      >
        <circleGeometry args={[165, 72]} />
      </mesh>

      {/* All 32 fluffy cumulus cloud puffs in 1 single InstancedMesh draw call */}
      <instancedMesh
        ref={cloudsInstRef}
        args={[undefined, cloudMat, CLOUD_SPECS.length * CLOUD_PUFFS.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 10, 8]} />
      </instancedMesh>

      {/* Distant soft-green coastal hills/headlands framing far horizon */}
      <mesh material={headlandMat} position={[-56, -0.8, -76]} scale={[2.6, 0.55, 1.1]}>
        <sphereGeometry args={[10, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
      </mesh>
      <mesh material={headlandMat} position={[-38, -0.9, -86]} scale={[1.8, 0.38, 0.9]}>
        <sphereGeometry args={[9, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
      </mesh>
      <mesh material={headlandMat} position={[62, -0.8, -74]} scale={[2.5, 0.52, 1.0]}>
        <sphereGeometry args={[10, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
      </mesh>

      {/* Cute distant white sailboats gently bobbing on the sea */}
      {SAILBOATS.map((boat, idx) => (
        <group
          key={idx}
          ref={(el) => {
            boatRefs.current[idx] = el;
          }}
          position={[boat.x, WORLD_LAYOUT.oceanY + 0.05, boat.z]}
          rotation={[0, boat.rotY, 0]}
          scale={boat.scale}
        >
          <mesh material={hullMat} position={[0, 0.12, 0]} scale={[1.8, 0.45, 0.7]}>
            <boxGeometry args={[0.7, 0.42, 0.65]} />
          </mesh>
          <mesh material={sailMat} position={[0.06, 0.95, 0]} rotation={[0, 0, -0.06]}>
            <coneGeometry args={[0.52, 1.45, 3]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
