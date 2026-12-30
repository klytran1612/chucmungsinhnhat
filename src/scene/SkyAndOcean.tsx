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

const SAILBOATS: readonly { x: number; z: number; rotY: number; phase: number; scale: number }[] = [
  { x: -16.5, z: -48, rotY: 0.35, phase: 0.2, scale: 1.0 },
  { x: 24.0, z: -56, rotY: -0.45, phase: 1.8, scale: 1.15 },
  { x: -34.0, z: -64, rotY: 0.65, phase: 3.4, scale: 0.9 },
];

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

  const cloudRefs = useRef<(THREE.Group | null)[]>([]);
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

    for (let i = 0; i < CLOUD_SPECS.length; i++) {
      const grp = cloudRefs.current[i];
      if (!grp) continue;
      const spec = CLOUD_SPECS[i];
      const drift = Math.sin(t * 0.045 * spec.speed + i * 1.3) * 5.5;
      grp.position.x = spec.pos[0] + drift;
      grp.position.y = spec.pos[1] + Math.sin(t * 0.35 + i) * 0.35;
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

      {/* Fluffy stylized anime cumulus cloud clusters */}
      {CLOUD_SPECS.map((c, idx) => (
        <group
          key={idx}
          ref={(el) => {
            cloudRefs.current[idx] = el;
          }}
          position={c.pos}
          scale={c.scale}
        >
          <mesh material={cloudMat} position={[0, 0.5, 0]} scale={[1.4, 0.85, 0.9]}>
            <sphereGeometry args={[3.4, 12, 10]} />
          </mesh>
          <mesh material={cloudMat} position={[-3.3, -0.3, 0.3]} scale={[1.15, 0.72, 0.85]}>
            <sphereGeometry args={[2.7, 10, 8]} />
          </mesh>
          <mesh material={cloudMat} position={[3.5, -0.2, -0.2]} scale={[1.2, 0.75, 0.85]}>
            <sphereGeometry args={[2.9, 10, 8]} />
          </mesh>
          <mesh material={cloudMat} position={[1.1, 1.4, 0.1]} scale={[1.0, 0.78, 0.8]}>
            <sphereGeometry args={[2.2, 10, 8]} />
          </mesh>
        </group>
      ))}

      {/* Distant soft-green coastal hills/headlands framing far horizon */}
      <mesh material={headlandMat} position={[-56, -0.8, -76]} scale={[2.6, 0.55, 1.1]}>
        <sphereGeometry args={[10, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
      </mesh>
      <mesh material={headlandMat} position={[-38, -0.9, -86]} scale={[1.8, 0.38, 0.9]}>
        <sphereGeometry args={[9, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
      </mesh>
      <mesh material={headlandMat} position={[62, -0.8, -74]} scale={[2.5, 0.52, 1.0]}>
        <sphereGeometry args={[10, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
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
