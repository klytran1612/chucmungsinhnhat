import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelebrationController, FireworkCue, FireworkPattern } from '../systems/celebration';

interface FireworksShowProps {
  celebration: CelebrationController;
  particleScale?: number;
  onFireworkLaunch?: () => void;
  onFireworkBurst?: (pattern: FireworkPattern) => void;
}

interface ActiveRocket {
  active: boolean;
  cue: FireworkCue | null;
  x: number;
  y: number;
  z: number;
  startY: number;
  elapsed: number;
  flightDuration: number;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  age: number;
  maxAge: number;
  size: number;
  drag: number;
  gravity: number;
  twinkle: number;
  crackleSplit: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  z: number;
  vy: number;
  swayPhase: number;
  rotSpeed: number;
  colorIdx: number;
}

const MAX_ROCKETS = 10;
const CONFETTI_COUNT = 64;
const CONFETTI_COLORS = ['#ff6b9d', '#ffd452', '#52dcff', '#c57cff', '#5ef29e', '#ff8c5a', '#ffffff'];

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _dummy = new THREE.Object3D();

/**
 * Realistic multi-color, multi-pattern aerial fireworks over the ocean + celebratory confetti ribbons.
 * Uses incandescent white-core + vivid saturated halo NormalBlending points so every color shines
 * realistically even against the sunny daytime coastal sky.
 */
export function FireworksShow({
  celebration,
  particleScale = 1,
  onFireworkLaunch,
  onFireworkBurst,
}: FireworksShowProps) {
  const maxParticles = Math.round(2100 * Math.max(0.55, particleScale));

  const { geometry, material, posArr, colArr, sizeArr, alphaArr } = useMemo(() => {
    const pos = new Float32Array(maxParticles * 3);
    const col = new Float32Array(maxParticles * 3);
    const siz = new Float32Array(maxParticles);
    const alp = new Float32Array(maxParticles);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NormalBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (680.0 / max(2.0, -mv.z)), 4.0, 68.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;

          // Vivid saturated daytime firework bloom + blazing incandescent center core
          float core = smoothstep(0.42, 0.04, d);
          float ring = smoothstep(0.95, 0.25, d);
          vec3 col = mix(vColor * 1.1, vec3(1.0, 0.99, 0.95), core * 0.72);
          float alpha = clamp((core * 1.0 + ring * 0.92) * vAlpha, 0.0, 1.0);

          gl_FragColor = vec4(col, alpha);
          #include <colorspace_fragment>
        }
      `,
    });

    return {
      geometry: geo,
      material: mat,
      posArr: pos,
      colArr: col,
      sizeArr: siz,
      alphaArr: alp,
    };
  }, [maxParticles]);

  const pointsRef = useRef<THREE.Points>(null);
  const confettiRef = useRef<THREE.InstancedMesh>(null);
  const confettiMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [],
  );

  // Zero-GC pools
  const rocketsRef = useRef<ActiveRocket[]>([]);
  const particlesRef = useRef<BurstParticle[]>([]);
  const cursorRef = useRef(0);
  const confettiPoolRef = useRef<ConfettiPiece[]>([]);

  useEffect(() => {
    rocketsRef.current = Array.from({ length: MAX_ROCKETS }, () => ({
      active: false,
      cue: null,
      x: 0,
      y: 0,
      z: 0,
      startY: 0.4,
      elapsed: 0,
      flightDuration: 0.65,
    }));

    particlesRef.current = Array.from({ length: maxParticles }, () => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 1,
      g: 1,
      b: 1,
      age: 1,
      maxAge: 1,
      size: 0,
      drag: 0.96,
      gravity: 3.4,
      twinkle: 0,
      crackleSplit: false,
    }));

    const conf: ConfettiPiece[] = [];
    const cTmp = new THREE.Color();
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      conf.push({
        x: (Math.random() - 0.5) * 11,
        y: 3.5 + Math.random() * 5.2,
        z: -5 + Math.random() * 8,
        vy: 0.55 + Math.random() * 0.6,
        swayPhase: Math.random() * Math.PI * 2,
        rotSpeed: 2.2 + Math.random() * 3.5,
        colorIdx: i % CONFETTI_COLORS.length,
      });
      if (confettiRef.current) {
        cTmp.set(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
        confettiRef.current.setColorAt(i, cTmp);
      }
    }
    confettiPoolRef.current = conf;
    if (confettiRef.current?.instanceColor) {
      confettiRef.current.instanceColor.needsUpdate = true;
    }

    return () => {
      geometry.dispose();
      material.dispose();
      confettiMat.dispose();
    };
  }, [geometry, material, confettiMat, maxParticles]);

  const spawnParticle = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: THREE.Color,
    maxAge: number,
    size: number,
    drag: number,
    gravity: number,
    twinkle: number,
    crackleSplit = false,
  ) => {
    const pool = particlesRef.current;
    if (pool.length === 0) return;
    const p = pool[cursorRef.current];
    cursorRef.current = (cursorRef.current + 1) % pool.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.r = color.r;
    p.g = color.g;
    p.b = color.b;
    p.age = 0;
    p.maxAge = maxAge;
    p.size = size;
    p.drag = drag;
    p.gravity = gravity;
    p.twinkle = twinkle;
    p.crackleSplit = crackleSplit;
  };

  const explodeShell = (cue: FireworkCue) => {
    onFireworkBurst?.(cue.pattern);
    _c1.set(cue.primaryColor);
    _c2.set(cue.secondaryColor);
    const s = cue.scale;

    // Bright central burst flash sprite
    spawnParticle(cue.x, cue.burstY, cue.z, 0, 0, 0, _c2, 0.24, 3.6 * s, 0.9, 0, 0);

    const density = Math.max(0.55, particleScale);

    if (cue.pattern === 'chrysanthemum') {
      // Dense spherical shell with trailing comet arcs
      const count = Math.round(115 * density);
      for (let i = 0; i < count; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const speed = (6.4 + Math.random() * 1.4) * s;
        const vx = Math.sin(phi) * Math.cos(theta) * speed;
        const vy = Math.cos(phi) * speed;
        const vz = Math.sin(phi) * Math.sin(theta) * speed;
        const col = i % 3 === 0 ? _c2 : _c1;
        spawnParticle(cue.x, cue.burstY, cue.z, vx, vy, vz, col, 1.45 + Math.random() * 0.45, 0.95 * s, 0.955, 3.0, 0.25);
        // Trailing spark right behind tip for lush comet tail look
        spawnParticle(cue.x, cue.burstY, cue.z, vx * 0.74, vy * 0.74, vz * 0.74, _c2, 1.15 + Math.random() * 0.35, 0.58 * s, 0.95, 3.2, 0.4);
      }
    } else if (cue.pattern === 'willow') {
      // Graceful golden cascading weeping willow arcs with heavy shimmer
      const count = Math.round(95 * density);
      for (let i = 0; i < count; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const speed = (5.2 + Math.random() * 1.2) * s;
        const vx = Math.sin(phi) * Math.cos(theta) * speed;
        const vy = Math.cos(phi) * speed + 1.2;
        const vz = Math.sin(phi) * Math.sin(theta) * speed;
        // 3 layered droplets per willow strand for cascading trail feel
        for (let k = 0; k < 3; k++) {
          const mult = 1 - k * 0.18;
          spawnParticle(
            cue.x,
            cue.burstY,
            cue.z,
            vx * mult,
            vy * mult,
            vz * mult,
            k === 0 ? _c2 : _c1,
            1.95 + Math.random() * 0.55 - k * 0.2,
            (0.9 - k * 0.18) * s,
            0.942,
            4.6,
            0.65,
          );
        }
      }
    } else if (cue.pattern === 'peony') {
      // Dual concentric multi-color spheres (vivid core + contrasting outer ring)
      const outerN = Math.round(90 * density);
      const innerN = Math.round(48 * density);
      for (let i = 0; i < outerN; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / outerN);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const speed = (7.2 + Math.random() * 0.9) * s;
        spawnParticle(
          cue.x,
          cue.burstY,
          cue.z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          _c1,
          1.4 + Math.random() * 0.35,
          1.05 * s,
          0.955,
          2.8,
          0.2,
        );
      }
      for (let i = 0; i < innerN; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / innerN);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const speed = (3.8 + Math.random() * 0.6) * s;
        spawnParticle(
          cue.x,
          cue.burstY,
          cue.z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          _c2,
          1.25 + Math.random() * 0.3,
          0.95 * s,
          0.958,
          2.4,
          0.35,
        );
      }
    } else if (cue.pattern === 'heart') {
      // Parametric birthday heart facing the plaza cleanly!
      const count = Math.round(96 * density);
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        const speedScale = 0.44 * s;
        const vx = hx * speedScale;
        const vy = hy * speedScale;
        const vz = (Math.random() - 0.5) * 0.85;
        spawnParticle(cue.x, cue.burstY, cue.z, vx, vy, vz, _c1, 1.75 + Math.random() * 0.25, 1.15 * s, 0.948, 1.85, 0.45);
        // Inner soft sparkle outline
        if (i % 2 === 0) {
          spawnParticle(cue.x, cue.burstY, cue.z, vx * 0.62, vy * 0.62, vz, _c2, 1.45, 0.72 * s, 0.95, 1.7, 0.75);
        }
      }
    } else {
      // Crackle / Palm finale: bold radiant streaks splitting into twinkling micro-sparks!
      const count = Math.round(78 * density);
      for (let i = 0; i < count; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const speed = (7.4 + Math.random() * 1.6) * s;
        spawnParticle(
          cue.x,
          cue.burstY,
          cue.z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          i % 2 === 0 ? _c1 : _c2,
          0.95 + Math.random() * 0.25,
          1.12 * s,
          0.955,
          3.2,
          0.55,
          true,
        );
      }
    }
  };

  const launchRocket = (cue: FireworkCue) => {
    const rockets = rocketsRef.current;
    for (let i = 0; i < rockets.length; i++) {
      if (!rockets[i].active) {
        rockets[i].active = true;
        rockets[i].cue = cue;
        rockets[i].x = cue.x;
        rockets[i].startY = 0.2;
        rockets[i].y = 0.2;
        rockets[i].z = cue.z;
        rockets[i].elapsed = 0;
        rockets[i].flightDuration = 0.58 + Math.random() * 0.16;
        onFireworkLaunch?.();
        return;
      }
    }
    // Fallback if all rocket slots busy: burst right away
    explodeShell(cue);
  };

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = clock.elapsedTime;

    // Advance celebration timeline and catch scheduled firework cues
    celebration.step(dt, launchRocket);

    // 1. Step rising firework rockets + emit glittering ascent comet trails
    const rockets = rocketsRef.current;
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      if (!r.active || !r.cue) continue;
      r.elapsed += dt;
      const u = Math.min(1, r.elapsed / r.flightDuration);
      // Smooth ease-out climb
      const ease = 1 - Math.pow(1 - u, 2.1);
      r.y = r.startY + (r.cue.burstY - r.startY) * ease;

      // Golden ascent comet spark
      _c2.set('#fff0b5');
      spawnParticle(
        r.x + (Math.random() - 0.5) * 0.14,
        r.y,
        r.z + (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.6,
        -1.6 - Math.random() * 1.2,
        (Math.random() - 0.5) * 0.6,
        _c2,
        0.34,
        0.62,
        0.94,
        2.0,
        0.5,
      );

      if (u >= 1) {
        const cue = r.cue;
        r.active = false;
        r.cue = null;
        explodeShell(cue);
      }
    }

    // 2. Step pooled firework burst particles (zero GC)
    const pool = particlesRef.current;
    let alive = 0;
    const dragStep = Math.pow(0.955, dt * 60);

    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) {
        alphaArr[i] = 0;
        sizeArr[i] = 0;
        continue;
      }

      p.age += dt;
      if (p.age >= p.maxAge) {
        if (p.crackleSplit) {
          // Spawn crisp twinkling secondary crackle sub-sparks!
          p.crackleSplit = false;
          _c1.setRGB(p.r, p.g, p.b);
          for (let k = 0; k < 3; k++) {
            const ang = Math.random() * Math.PI * 2;
            const elev = (Math.random() - 0.5) * Math.PI;
            const sp = 1.6 + Math.random() * 1.8;
            spawnParticle(
              p.x,
              p.y,
              p.z,
              Math.cos(ang) * Math.cos(elev) * sp,
              Math.sin(elev) * sp,
              Math.sin(ang) * Math.cos(elev) * sp,
              _c1,
              0.38 + Math.random() * 0.22,
              0.66,
              0.92,
              2.6,
              0.95,
              false,
            );
          }
        }
        p.active = false;
        alphaArr[i] = 0;
        sizeArr[i] = 0;
        continue;
      }

      alive++;
      const dragPow = p.drag === 0.955 ? dragStep : Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow - p.gravity * dt;
      p.vz *= dragPow;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const life = 1 - p.age / p.maxAge;
      const shimmer = p.twinkle > 0 ? 1 - p.twinkle * 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 38 + i * 2.7)) : 1;

      posArr[i * 3] = p.x;
      posArr[i * 3 + 1] = p.y;
      posArr[i * 3 + 2] = p.z;

      colArr[i * 3] = p.r;
      colArr[i * 3 + 1] = p.g;
      colArr[i * 3 + 2] = p.b;

      sizeArr[i] = p.size * (0.35 + 0.65 * Math.pow(life, 0.55));
      alphaArr[i] = Math.pow(life, 0.72) * shimmer;
    }

    if (pointsRef.current) {
      pointsRef.current.visible = alive > 0;
    }
    if (alive > 0) {
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aColor.needsUpdate = true;
      geometry.attributes.aSize.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
    }

    // 3. Celebratory pastel confetti ribbons fluttering over the plaza (matches reference image #2)
    const confettiActive = celebration.getSnapshot().confettiActive;
    if (confettiRef.current) {
      confettiRef.current.visible = confettiActive;
      if (confettiActive) {
        const conf = confettiPoolRef.current;
        for (let i = 0; i < conf.length; i++) {
          const cf = conf[i];
          cf.y -= cf.vy * dt;
          if (cf.y < 0.25) {
            cf.y = 6.2 + Math.random() * 2.4;
            cf.x = (Math.random() - 0.5) * 11;
            cf.z = -5.2 + Math.random() * 8.2;
          }
          const swayX = Math.sin(elapsed * 2.1 + cf.swayPhase) * 0.35;
          const swayZ = Math.cos(elapsed * 1.7 + cf.swayPhase) * 0.25;
          _dummy.position.set(cf.x + swayX, cf.y, cf.z + swayZ);
          _dummy.rotation.set(
            elapsed * cf.rotSpeed + cf.swayPhase,
            elapsed * cf.rotSpeed * 0.8,
            Math.sin(elapsed * 2.5 + cf.swayPhase),
          );
          _dummy.scale.set(0.065, 0.14, 0.01);
          _dummy.updateMatrix();
          confettiRef.current.setMatrixAt(i, _dummy.matrix);
        }
        confettiRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group name="FireworksShow">
      <points
        ref={pointsRef}
        geometry={geometry}
        material={material}
        frustumCulled={false}
        visible={false}
        renderOrder={8}
      />
      <instancedMesh
        ref={confettiRef}
        args={[undefined, confettiMat, CONFETTI_COUNT]}
        frustumCulled={false}
        visible={false}
        renderOrder={7}
      >
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
    </group>
  );
}
