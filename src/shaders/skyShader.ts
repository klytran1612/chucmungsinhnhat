import * as THREE from 'three';
import { PALETTE } from '../config/birthday';

// Upper-right sunlit direction matching both reference illustrations
export const SUN_DIRECTION = new THREE.Vector3(0.42, 0.56, -0.71).normalize();

export function createCoastalSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(PALETTE.skyZenith) },
      uMid: { value: new THREE.Color(PALETTE.skyMid) },
      uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      uSunDir: { value: SUN_DIRECTION.clone() },
      uSunCore: { value: new THREE.Color(PALETTE.sunCore) },
      uSunHalo: { value: new THREE.Color(PALETTE.sunHalo) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunCore;
      uniform vec3 uSunHalo;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Soft 3-stop anime coastal sky gradient
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.85, h));

        // Warm sun glow + crisp anime sunlit disc
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 10.0) * 0.42 + pow(sunDot, 48.0) * 0.48;
        float disc = smoothstep(0.9965, 0.9985, sunDot);

        col += uSunHalo * halo;
        col = mix(col, uSunCore, disc);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
