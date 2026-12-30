import * as THREE from 'three';

export const windUniforms = {
  uTime: { value: 0 },
};

/**
 * Adds ultra-lightweight GPU vertex breeze sway to palm fronds & coastal flowers.
 */
export function applyFoliageWind(material: THREE.Material, amplitude = 0.08): void {
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uWindTime = windUniforms.uTime;
    shader.uniforms.uWindAmp = { value: amplitude };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindAmp;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float swayH = clamp(position.y * 0.55 + abs(position.z) * 0.35, 0.0, 1.6);
         float phase = position.x * 1.3 + position.z * 1.1;
         transformed.x += sin(uWindTime * 1.9 + phase) * uWindAmp * swayH;
         transformed.z += cos(uWindTime * 1.5 + phase * 0.8) * uWindAmp * 0.65 * swayH;`,
      );
  };
  material.customProgramCacheKey = () => `foliage-wind-${amplitude.toFixed(3)}`;
}
