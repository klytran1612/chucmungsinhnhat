import * as THREE from 'three';
import { PALETTE, WORLD_LAYOUT } from '../config/birthday';
import { SUN_DIRECTION } from './skyShader';

export function createAnimeOceanMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(PALETTE.oceanDeep) },
      uShallow: { value: new THREE.Color(PALETTE.oceanShallow) },
      uFoam: { value: new THREE.Color(PALETTE.oceanFoam) },
      uHorizon: { value: new THREE.Color('#c6ecff') },
      uSunDir: { value: SUN_DIRECTION.clone() },
      uShoreRadius: { value: WORLD_LAYOUT.beachSlopeEndRadius - 0.6 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float dist = length(wp.xz);
        // Gentle subtle ocean swell away from the sandbar edge
        float swell = sin(wp.x * 0.24 + uTime * 1.15) * cos(wp.z * 0.20 + uTime * 0.95) * 0.045;
        wp.y += swell * smoothstep(13.0, 26.0, dist);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform float uShoreRadius;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float dist = length(vWorldPos.xz);
        float shoreDist = dist - uShoreRadius;

        // Pastel shallow turquoise -> deep cerulean azure
        float shallowMask = 1.0 - smoothstep(0.0, 14.0, shoreDist);
        vec3 waterCol = mix(uDeep, uShallow, shallowMask);

        // Stylized horizontal anime wave ripples
        float wave1 = sin(vWorldPos.z * 1.35 + uTime * 1.8 + sin(vWorldPos.x * 0.45) * 1.4);
        float wave2 = sin(vWorldPos.z * 2.4 - uTime * 1.3 + vWorldPos.x * 0.3);
        float band = smoothstep(0.62, 0.92, wave1 * 0.6 + wave2 * 0.4);
        waterCol = mix(waterCol, uShallow * 1.14, band * 0.28 * (1.0 - smoothstep(30.0, 95.0, dist)));

        // Rhythmic anime shoreline white foam rings lapping the cove
        float angle = atan(vWorldPos.z, vWorldPos.x);
        float wobble = sin(angle * 7.0 + uTime * 0.7) * 0.32 + cos(angle * 11.0 - uTime * 0.9) * 0.22;
        float dFoam = shoreDist + wobble;
        float innerFoam = smoothstep(1.35, 0.05, dFoam) * smoothstep(-1.4, -0.1, dFoam);
        float waveCycle = fract(dFoam * 0.32 - uTime * 0.24);
        float outerRipple = smoothstep(0.06, 0.16, waveCycle) * smoothstep(0.28, 0.16, waveCycle);
        outerRipple *= smoothstep(6.2, 1.2, dFoam) * smoothstep(0.1, 0.9, dFoam);
        float foamMask = clamp(innerFoam * 0.88 + outerRipple * 0.65, 0.0, 1.0);
        waterCol = mix(waterCol, uFoam, foamMask);

        // Sparkling anime sunlit ocean shimmer toward upper-right sun
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), halfVec), 0.0), 42.0);
        float glintWave = smoothstep(0.35, 0.95, sin(vWorldPos.z * 3.1 + uTime * 2.6 + vWorldPos.x * 0.9));
        float sparkle = spec * (0.45 + 0.95 * glintWave) * smoothstep(130.0, 16.0, dist);
        waterCol += vec3(1.0, 0.97, 0.86) * sparkle * 0.85;

        // Soft seamless coastal horizon mist
        float horizonFade = smoothstep(58.0, 148.0, dist);
        waterCol = mix(waterCol, uHorizon, horizonFade);

        gl_FragColor = vec4(waterCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
