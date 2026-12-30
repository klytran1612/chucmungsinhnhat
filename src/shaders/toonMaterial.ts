import * as THREE from 'three';
import { PALETTE } from '../config/birthday';

let cachedGradientMap: THREE.DataTexture | null = null;

/**
 * 3-step pastel anime cel-shading gradient map.
 * Keeps shadowed bands luminous and warm rather than dark or muddy.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (cachedGradientMap) return cachedGradientMap;
  const data = new Uint8Array([
    162, 162, 162, 255,
    220, 220, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

export interface AnimeToonOptions extends THREE.MeshToonMaterialParameters {
  rimColor?: string;
  rimStrength?: number;
}

export function createAnimeToonMaterial(params: AnimeToonOptions = {}): THREE.MeshToonMaterial {
  const { rimColor = '#fff4d6', rimStrength = 0.22, ...matParams } = params;
  const mat = new THREE.MeshToonMaterial({
    gradientMap: getToonGradientMap(),
    ...matParams,
  });

  if (rimStrength > 0.001) {
    const rimCol = new THREE.Color(rimColor);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimCol };
      shader.uniforms.uRimStrength = { value: rimStrength };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uRimColor;
           uniform float uRimStrength;`,
        )
        .replace(
          '#include <dithering_fragment>',
          `float rimNdotV = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
           float rimTerm = smoothstep(0.55, 0.96, 1.0 - rimNdotV) * uRimStrength;
           gl_FragColor.rgb += uRimColor * rimTerm;
           #include <dithering_fragment>`,
        );
    };
    mat.customProgramCacheKey = () => `anime-toon-rim-${rimColor}-${rimStrength.toFixed(2)}`;
  }

  return mat;
}

function createInvertedHullOutlineMaterial(thickness: number, colorHex: string): THREE.MeshLambertMaterial {
  // MeshLambertMaterial always declares objectNormal & supports SkinnedMesh bone deformation cleanly
  const mat = new THREE.MeshLambertMaterial({
    color: new THREE.Color('#000000'),
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 1.0,
    side: THREE.BackSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineWidth = { value: thickness };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uOutlineWidth;`,
      )
      .replace(
        '#include <skinning_vertex>',
        `#include <skinning_vertex>
         transformed += normalize(objectNormal) * uOutlineWidth;`,
      );
  };
  mat.customProgramCacheKey = () => `anime-outline-lambert-${thickness.toFixed(4)}-${colorHex}`;
  return mat;
}

function upgradeSingleMaterial(
  orig: THREE.Material,
  hasVertexColors: boolean,
  rimStrength: number,
): THREE.MeshToonMaterial {
  const std = orig as THREE.MeshStandardMaterial;
  const hasMap = Boolean(std.map);
  if (std.map) {
    std.map.colorSpace = THREE.SRGBColorSpace;
  }
  return createAnimeToonMaterial({
    color: hasMap ? new THREE.Color('#ffffff') : std.color ? std.color.clone() : new THREE.Color('#ffffff'),
    map: std.map ?? null,
    vertexColors: hasVertexColors || Boolean(std.vertexColors),
    side: std.side,
    transparent: std.transparent,
    opacity: std.opacity,
    rimStrength,
  });
}

export interface ConvertToonOptions {
  addOutline?: boolean;
  outlineThickness?: number;
  outlineColor?: string;
  rimStrength?: number;
}

/**
 * Converts all meshes in a loaded GLB hierarchy to unified Soft Anime Cel-Lofi toon materials,
 * preserving UV maps and vertex colors, and optionally adding thin animated inverted-hull outlines.
 */
export function convertHierarchyToAnimeToon(
  root: THREE.Object3D,
  options: ConvertToonOptions = {},
): void {
  const {
    addOutline = false,
    outlineThickness = 0.012,
    outlineColor = PALETTE.outline,
    rimStrength = 0.2,
  } = options;

  const outlineMat = addOutline
    ? createInvertedHullOutlineMaterial(outlineThickness, outlineColor)
    : null;

  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !obj.userData.isAnimeOutline) {
      meshes.push(obj as THREE.Mesh);
    }
  });

  for (const mesh of meshes) {
    const hasVC = Boolean(mesh.geometry.getAttribute('color'));
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => upgradeSingleMaterial(m, hasVC, rimStrength));
    } else if (mesh.material) {
      mesh.material = upgradeSingleMaterial(mesh.material, hasVC, rimStrength);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    if (outlineMat && mesh.parent && !mesh.userData.hasOutlineChild) {
      mesh.userData.hasOutlineChild = true;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        const sk = mesh as THREE.SkinnedMesh;
        const outSk = new THREE.SkinnedMesh(sk.geometry, outlineMat);
        outSk.name = `${sk.name}_Outline`;
        outSk.userData.isAnimeOutline = true;
        outSk.position.copy(sk.position);
        outSk.quaternion.copy(sk.quaternion);
        outSk.scale.copy(sk.scale);
        outSk.frustumCulled = false;
        outSk.bind(sk.skeleton, sk.bindMatrix);
        mesh.parent.add(outSk);
      } else {
        const outMesh = new THREE.Mesh(mesh.geometry, outlineMat);
        outMesh.name = `${mesh.name}_Outline`;
        outMesh.userData.isAnimeOutline = true;
        outMesh.position.copy(mesh.position);
        outMesh.quaternion.copy(mesh.quaternion);
        outMesh.scale.copy(mesh.scale);
        mesh.parent.add(outMesh);
      }
    }
  }
}
