import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelebrationController } from '../systems/celebration';

interface CandleSmokeProps {
  candleTips: readonly THREE.Vector3[];
  celebration: CelebrationController;
}

const PUFFS_PER_CANDLE = 4;
const MAX_CANDLES = 12;
const MAX_PUFFS = MAX_CANDLES * PUFFS_PER_CANDLE;

/**
 * Delicate, fast-fading wispy smoke curls rising from each extinguished candle wick (~1.4s total).
 */
export function CandleSmoke({ candleTips, celebration }: CandleSmokeProps) {
  const { geometry, material, positions, alphas, sizes } = useMemo(() => {
    const pos = new Float32Array(MAX_PUFFS * 3);
    const alp = new Float32Array(MAX_PUFFS);
    const siz = new Float32Array(MAX_PUFFS);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        attribute float aSize;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (280.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;
          // Soft feathery wispy smoke cloud radial falloff
          float soft = pow(1.0 - d, 2.2);
          gl_FragColor = vec4(0.96, 0.95, 0.97, soft * vAlpha);
        }
      `,
    });

    return { geometry: geo, material: mat, positions: pos, alphas: alp, sizes: siz };
  }, []);

  const pointsRef = useRef<THREE.Points>(null);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ clock }) => {
    const snap = celebration.getSnapshot();
    const prog = snap.smokeProgress;
    const active = prog > 0.001 && prog < 0.999 && candleTips.length > 0;

    if (pointsRef.current) {
      pointsRef.current.visible = active;
    }
    if (!active) return;

    const t = clock.elapsedTime;
    const count = Math.min(candleTips.length, MAX_CANDLES);
    let idx = 0;

    for (let c = 0; c < count; c++) {
      const tip = candleTips[c];
      for (let p = 0; p < PUFFS_PER_CANDLE; p++) {
        // Stagger each puff slightly along the short ~1.4s wisp lifespan
        const localT = (prog - p * 0.14) / 0.58;
        if (localT <= 0 || localT >= 1) {
          alphas[idx] = 0;
          sizes[idx] = 0;
          idx++;
          continue;
        }

        const rise = localT * 0.34;
        const curlX = Math.sin(localT * 5.2 + c * 1.3 + p * 0.9 + t * 1.4) * (0.025 + localT * 0.045);
        const curlZ = Math.cos(localT * 4.4 + c * 0.8 + p * 1.2) * (0.02 + localT * 0.035);

        positions[idx * 3] = tip.x + curlX;
        positions[idx * 3 + 1] = tip.y + 0.015 + rise;
        positions[idx * 3 + 2] = tip.z + curlZ;

        // Gentle fade-in then airy swift fade-out
        const fadeIn = Math.min(1, localT / 0.18);
        const fadeOut = Math.pow(1 - localT, 1.65);
        alphas[idx] = fadeIn * fadeOut * 0.42;
        sizes[idx] = 0.05 + localT * 0.11;
        idx++;
      }
    }

    for (; idx < MAX_PUFFS; idx++) {
      alphas[idx] = 0;
      sizes[idx] = 0;
    }

    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aAlpha.needsUpdate = true;
    geometry.attributes.aSize.needsUpdate = true;
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} visible={false} />;
}
