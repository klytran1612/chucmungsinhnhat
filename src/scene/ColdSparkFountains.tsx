import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE, WORLD_LAYOUT } from '../config/birthday';
import { createAnimeToonMaterial } from '../shaders/toonMaterial';
import type { CelebrationController } from '../systems/celebration';

interface ColdSparkFountainsProps {
  celebration: CelebrationController;
  particleScale?: number;
}

interface SparkParticle {
  machineIdx: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  active: boolean;
}

const _dummy = new THREE.Object3D();
const _vel = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _col = new THREE.Color();
const _white = new THREE.Color('#ffffff');

function createPlumeGeometry(): THREE.BufferGeometry {
  // Crossed double vertical planes (X-shape) rising from y = 0 to y = 1 so fountain plume looks volumetric from 360°
  const wBottom = 0.14;
  const wTop = 0.56;
  const positions = new Float32Array([
    // Plane 1 (XY)
    -wBottom, 0, 0,  wBottom, 0, 0,  wTop, 1, 0,
    -wBottom, 0, 0,  wTop, 1, 0,    -wTop, 1, 0,
    // Plane 2 (ZY)
    0, 0, -wBottom,  0, 0, wBottom,  0, 1, wTop,
    0, 0, -wBottom,  0, 1, wTop,     0, 1, -wTop,
  ]);
  const uvs = new Float32Array([
    0, 0,  1, 0,  1, 1,
    0, 0,  1, 1,  0, 1,
    0, 0,  1, 0,  1, 1,
    0, 0,  1, 1,  0, 1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 8 sleek stage cold-spark machines arranged along the curved cobblestone plaza rim & behind arch,
 * shooting luminous multi-colored spark plumes matching reference image #2.
 */
export function ColdSparkFountains({
  celebration,
  particleScale = 1,
}: ColdSparkFountainsProps) {
  const machines = WORLD_LAYOUT.sparkMachinePositions;
  const maxSparks = Math.round(480 * Math.max(0.5, particleScale));

  const boxRef = useRef<THREE.InstancedMesh>(null);
  const nozzleRef = useRef<THREE.InstancedMesh>(null);
  const sparkRef = useRef<THREE.InstancedMesh>(null);
  const plumeRefs = useRef<(THREE.Mesh | null)[]>([]);

  const boxMat = useMemo(
    () => createAnimeToonMaterial({ color: PALETTE.sparkMachineBody, rimStrength: 0.14 }),
    [],
  );
  const nozzleMat = useMemo(
    () => createAnimeToonMaterial({ color: PALETTE.sparkMachineNozzle, rimStrength: 0.25 }),
    [],
  );
  const sparkMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        toneMapped: false,
      }),
    [],
  );
  const plumeGeo = useMemo(() => createPlumeGeometry(), []);

  // Daytime-readable glowing core shader for each of the 8 colorful cold-spark jets
  const plumeMats = useMemo(
    () =>
      machines.map(
        (m) =>
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
            blending: THREE.NormalBlending,
            uniforms: {
              uTime: { value: 0 },
              uIntensity: { value: 0 },
              uColor: { value: new THREE.Color(m.color) },
            },
            vertexShader: /* glsl */ `
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: /* glsl */ `
              uniform float uTime;
              uniform float uIntensity;
              uniform vec3 uColor;
              varying vec2 vUv;

              void main() {
                if (uIntensity <= 0.01) discard;
                float cx = abs(vUv.x - 0.5) * 2.0; // 0 at center, 1 at edge
                float y = vUv.y;

                // Animated upward high-speed sparkling striations
                float streak1 = sin(vUv.x * 26.0 + sin(y * 8.0 - uTime * 22.0) * 1.4) * 0.5 + 0.5;
                float streak2 = sin(vUv.x * 42.0 - y * 14.0 + uTime * 31.0) * 0.5 + 0.5;
                float sparks = mix(0.65, 1.18, streak1 * 0.6 + streak2 * 0.4);

                // Tapered jet silhouette: bright radiant plume widening into glittering shower
                float radial = pow(max(0.0, 1.0 - cx), 1.35);
                float vertical = smoothstep(0.0, 0.06, y) * pow(max(0.0, 1.0 - y), 0.58);
                float alpha = radial * vertical * sparks * min(1.0, uIntensity) * 0.96;
                if (alpha < 0.02) discard;

                // White-hot incandescent inner core + hyper-vivid chromatic halo (mirrors reference image #2!)
                float core = smoothstep(0.52, 0.0, cx) * (1.0 - y * 0.35);
                vec3 col = mix(uColor * 1.2, vec3(1.0, 0.99, 0.96), core * 0.86);

                gl_FragColor = vec4(col, alpha);
                #include <colorspace_fragment>
              }
            `,
          }),
      ),
    [machines],
  );

  // Pre-allocated spark particle pool & dt-independent spawn accumulators (zero GC in useFrame)
  const poolRef = useRef<SparkParticle[]>([]);
  const spawnCursorRef = useRef(0);
  const spawnAccumRef = useRef<number[]>(new Array(8).fill(0));
  const hadLiveSparksRef = useRef(false);
  const machineColors = useMemo(() => machines.map((m) => new THREE.Color(m.color)), [machines]);

  useEffect(() => {
    const arr: SparkParticle[] = [];
    for (let i = 0; i < maxSparks; i++) {
      arr.push({
        machineIdx: i % machines.length,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 1,
        maxAge: 0.6,
        active: false,
      });
    }
    poolRef.current = arr;

    // Position the 8 sleek stage spark boxes cleanly around the plaza arc
    if (boxRef.current && nozzleRef.current) {
      machines.forEach((m, i) => {
        const rotY = Math.atan2(-m.pos[0], -m.pos[2]);
        _dummy.position.set(m.pos[0], m.pos[1] + 0.16, m.pos[2]);
        _dummy.rotation.set(0, rotY, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        boxRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(m.pos[0], m.pos[1] + 0.33, m.pos[2]);
        _dummy.updateMatrix();
        nozzleRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      boxRef.current.instanceMatrix.needsUpdate = true;
      nozzleRef.current.instanceMatrix.needsUpdate = true;
    }

    // Hide all spark streaks initially
    if (sparkRef.current) {
      _dummy.position.set(0, -20, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      for (let i = 0; i < maxSparks; i++) {
        sparkRef.current.setMatrixAt(i, _dummy.matrix);
        sparkRef.current.setColorAt(i, _white);
      }
      sparkRef.current.instanceMatrix.needsUpdate = true;
      if (sparkRef.current.instanceColor) sparkRef.current.instanceColor.needsUpdate = true;
    }
  }, [machines, maxSparks]);

  useEffect(() => {
    return () => {
      boxMat.dispose();
      nozzleMat.dispose();
      sparkMat.dispose();
      plumeGeo.dispose();
      plumeMats.forEach((m) => m.dispose());
    };
  }, [boxMat, nozzleMat, sparkMat, plumeGeo, plumeMats]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const intensities = celebration.getSnapshot().fountainIntensities;
    let anyActive = false;

    // 1. Update 8 glowing core plumes & spawn fresh sparks from active nozzles
    const pool = poolRef.current;
    for (let mIdx = 0; mIdx < machines.length; mIdx++) {
      const intensity = intensities[mIdx] ?? 0;
      const pMat = plumeMats[mIdx];
      const pMesh = plumeRefs.current[mIdx];
      pMat.uniforms.uTime.value = t;
      pMat.uniforms.uIntensity.value = intensity;

      if (pMesh) {
        pMesh.visible = intensity > 0.01;
        if (intensity > 0.01) {
          anyActive = true;
          const jetH = (3.4 + (mIdx === 3 || mIdx === 4 ? 0.6 : 0.2)) * (0.45 + 0.62 * intensity);
          pMesh.scale.set(0.85 + 0.22 * intensity, jetH, 0.85 + 0.22 * intensity);
        }
      }

      if (intensity > 0.05 && pool.length > 0) {
        const mPos = machines[mIdx].pos;
        // dt-based spawn accumulator (~140 sparks/sec per active fountain) so 60Hz & 120Hz look identical
        spawnAccumRef.current[mIdx] += dt * intensity * 140 * Math.max(0.5, particleScale);
        const spawnCount = Math.min(8, Math.floor(spawnAccumRef.current[mIdx]));
        spawnAccumRef.current[mIdx] -= spawnCount;
        for (let s = 0; s < spawnCount; s++) {
          const p = pool[spawnCursorRef.current];
          spawnCursorRef.current = (spawnCursorRef.current + 1) % pool.length;
          const ang = Math.random() * Math.PI * 2;
          const spread = 0.25 + Math.random() * 0.95;
          p.machineIdx = mIdx;
          p.x = mPos[0] + (Math.random() - 0.5) * 0.08;
          p.y = mPos[1] + 0.35;
          p.z = mPos[2] + (Math.random() - 0.5) * 0.08;
          p.vx = Math.cos(ang) * spread;
          p.vy = (6.2 + Math.random() * 3.6) * (0.65 + 0.42 * intensity);
          p.vz = Math.sin(ang) * spread;
          p.age = 0;
          p.maxAge = 0.48 + Math.random() * 0.38;
          p.active = true;
        }
      } else {
        spawnAccumRef.current[mIdx] = 0;
      }
    }

    // 2. Skip 480-slot matrix loop completely when idle (saves mobile CPU/battery!)
    if (!sparkRef.current) return;
    if (!anyActive && !hadLiveSparksRef.current) {
      sparkRef.current.visible = false;
      return;
    }

    let aliveCount = 0;
    let dirty = false;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.maxAge || p.y < 0.04) {
        p.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        sparkRef.current.setMatrixAt(i, _dummy.matrix);
        dirty = true;
        continue;
      }

      aliveCount++;
      dirty = true;
      p.vy -= 8.8 * dt;
      p.vx *= 1 - dt * 1.1;
      p.vz *= 1 - dt * 1.1;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const life = 1 - p.age / p.maxAge;
      const flicker = 0.7 + 0.3 * Math.sin(t * 48 + i * 3.7);
      const streakLen = (0.14 + Math.hypot(p.vx, p.vy, p.vz) * 0.035) * life;

      _vel.set(p.vx, p.vy, p.vz).normalize();
      _quat.setFromUnitVectors(_up, _vel);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(0.018 * life * flicker, streakLen, 0.018 * life * flicker);
      _dummy.updateMatrix();
      sparkRef.current.setMatrixAt(i, _dummy.matrix);

      // Hot white near nozzle transitioning into vibrant fountain hue
      _col.copy(_white).lerp(machineColors[p.machineIdx], Math.min(1, p.age / (p.maxAge * 0.55)));
      sparkRef.current.setColorAt(i, _col);
    }

    hadLiveSparksRef.current = aliveCount > 0;
    sparkRef.current.visible = anyActive || aliveCount > 0;
    if (dirty) {
      sparkRef.current.instanceMatrix.needsUpdate = true;
      if (sparkRef.current.instanceColor) sparkRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group name="ColdSparkFountains">
      {/* 8 Sleek Compact Cold-Spark Stage Machines (2 draw calls total) */}
      <instancedMesh ref={boxRef} args={[undefined, boxMat, machines.length]} castShadow receiveShadow>
        <boxGeometry args={[0.25, 0.32, 0.25]} />
      </instancedMesh>
      <instancedMesh ref={nozzleRef} args={[undefined, nozzleMat, machines.length]}>
        <cylinderGeometry args={[0.055, 0.068, 0.05, 10]} />
      </instancedMesh>

      {/* 8 Colorful Luminous Tapered Fountain Plumes */}
      {machines.map((m, idx) => (
        <mesh
          key={m.id}
          ref={(el) => {
            plumeRefs.current[idx] = el;
          }}
          geometry={plumeGeo}
          material={plumeMats[idx]}
          position={[m.pos[0], m.pos[1] + 0.34, m.pos[2]]}
          visible={false}
          renderOrder={5}
        />
      ))}

      {/* Pooled Glittering Upward Spark Streaks (1 draw call total across all 8 machines) */}
      <instancedMesh
        ref={sparkRef}
        args={[undefined, sparkMat, maxSparks]}
        frustumCulled={false}
        visible={false}
        renderOrder={6}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
    </group>
  );
}
