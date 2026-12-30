import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type DustEmitterFn = (x: number, y: number, z: number, count: number) => void;

interface AmbientParticlesProps {
  dustEmitterRef: MutableRefObject<DustEmitterFn | null>;
  particleScale?: number;
}

interface Petal {
  x: number;
  y: number;
  z: number;
  vy: number;
  phase: number;
  rotSpeed: number;
}

interface DustPuff {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

const MAX_DUST = 40;
const _dummy = new THREE.Object3D();

/**
 * Gently drifting pastel coastal petals + zero-GC pooled footstep/landing sand dust puffs.
 */
export function AmbientParticles({ dustEmitterRef, particleScale = 1 }: AmbientParticlesProps) {
  const petalCount = Math.round(38 * Math.max(0.55, particleScale));
  const petalRef = useRef<THREE.InstancedMesh>(null);
  const dustRef = useRef<THREE.InstancedMesh>(null);

  const petalMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const dustMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fff4e0',
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    [],
  );

  const petalsRef = useRef<Petal[]>([]);
  const dustPoolRef = useRef<DustPuff[]>([]);
  const dustCursorRef = useRef(0);

  useEffect(() => {
    const palette = [new THREE.Color('#ffbfd0'), new THREE.Color('#ffe0a8'), new THREE.Color('#fff5eb')];
    const list: Petal[] = [];
    for (let i = 0; i < petalCount; i++) {
      list.push({
        x: (Math.random() - 0.5) * 15,
        y: 0.5 + Math.random() * 4.8,
        z: (Math.random() - 0.5) * 15,
        vy: 0.16 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        rotSpeed: 0.9 + Math.random() * 1.3,
      });
      if (petalRef.current) {
        petalRef.current.setColorAt(i, palette[i % palette.length]);
      }
    }
    petalsRef.current = list;
    if (petalRef.current?.instanceColor) petalRef.current.instanceColor.needsUpdate = true;

    const dust: DustPuff[] = Array.from({ length: MAX_DUST }, () => ({
      active: false,
      x: 0,
      y: -20,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 1,
      maxAge: 0.45,
    }));
    dustPoolRef.current = dust;

    if (dustRef.current) {
      _dummy.position.set(0, -20, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      for (let i = 0; i < MAX_DUST; i++) dustRef.current.setMatrixAt(i, _dummy.matrix);
      dustRef.current.instanceMatrix.needsUpdate = true;
    }

    dustEmitterRef.current = (x, y, z, count) => {
      const pool = dustPoolRef.current;
      for (let k = 0; k < count; k++) {
        const d = pool[dustCursorRef.current];
        dustCursorRef.current = (dustCursorRef.current + 1) % pool.length;
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.45 + Math.random() * 0.75;
        d.active = true;
        d.x = x + (Math.random() - 0.5) * 0.18;
        d.y = y;
        d.z = z + (Math.random() - 0.5) * 0.18;
        d.vx = Math.cos(ang) * spd;
        d.vy = 0.35 + Math.random() * 0.42;
        d.vz = Math.sin(ang) * spd;
        d.age = 0;
        d.maxAge = 0.36 + Math.random() * 0.18;
      }
    };

    return () => {
      dustEmitterRef.current = null;
      petalMat.dispose();
      dustMat.dispose();
    };
  }, [dustEmitterRef, petalCount, petalMat, dustMat]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;

    if (petalRef.current) {
      const list = petalsRef.current;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.y -= p.vy * dt;
        if (p.y < 0.08) p.y = 5.2;
        _dummy.position.set(
          p.x + Math.sin(t * 0.75 + p.phase) * 0.48,
          p.y,
          p.z + Math.cos(t * 0.62 + p.phase) * 0.36,
        );
        _dummy.rotation.set(t * p.rotSpeed + p.phase, t * p.rotSpeed * 0.7, Math.sin(t + p.phase));
        _dummy.scale.set(0.065, 0.095, 1);
        _dummy.updateMatrix();
        petalRef.current.setMatrixAt(i, _dummy.matrix);
      }
      petalRef.current.instanceMatrix.needsUpdate = true;
    }

    if (dustRef.current) {
      const pool = dustPoolRef.current;
      let dirty = false;
      for (let i = 0; i < pool.length; i++) {
        const d = pool[i];
        if (!d.active) continue;
        d.age += dt;
        if (d.age >= d.maxAge) {
          d.active = false;
          _dummy.position.set(0, -20, 0);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          dustRef.current.setMatrixAt(i, _dummy.matrix);
          dirty = true;
          continue;
        }
        dirty = true;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.vx *= 1 - dt * 4.0;
        d.vz *= 1 - dt * 4.0;
        const life = 1 - d.age / d.maxAge;
        const rad = (0.04 + (1 - life) * 0.075) * Math.sin(life * Math.PI);
        _dummy.position.set(d.x, d.y, d.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(Math.max(0.001, rad));
        _dummy.updateMatrix();
        dustRef.current.setMatrixAt(i, _dummy.matrix);
      }
      if (dirty) {
        dustRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group name="AmbientParticles">
      <instancedMesh ref={petalRef} args={[undefined, petalMat, petalCount]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
      <instancedMesh ref={dustRef} args={[undefined, dustMat, MAX_DUST]} frustumCulled={false}>
        <sphereGeometry args={[1, 7, 6]} />
      </instancedMesh>
    </group>
  );
}
