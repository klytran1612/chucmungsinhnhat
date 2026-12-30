import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { assetUrl, BIRTHDAY_INFO } from '../config/birthday';

interface PhotoEaselDisplayProps {
  anchor: THREE.Object3D | null;
}

const BOARD_W = 0.9;
const BOARD_H = 1.2;

// Layout proportions in logical 1024x1360 coordinates (drawn at 2x = 2048x2720 Ultra-HD)
const LOGICAL_W = 1024;
const LOGICAL_H = 1360;
const PHOTO_BOX_X = 68;
const PHOTO_BOX_Y = 66;
const PHOTO_BOX_W = LOGICAL_W - 136; // 888
const PHOTO_BOX_H = 920;

// Exact 3D photo plane dimensions & offset matching the archival matte window
const INSET_W = BOARD_W * (PHOTO_BOX_W / LOGICAL_W);
const INSET_H = BOARD_H * (PHOTO_BOX_H / LOGICAL_H);
const INSET_CENTER_Y = BOARD_H * (0.5 - (PHOTO_BOX_Y + PHOTO_BOX_H * 0.5) / LOGICAL_H);

/**
 * Creates a razor-sharp shader material with negative mipmap bias (-0.75) and subtle unsharp mask
 * so tilted 3D photos & Vietnamese typography stay crisp at native resolution (zero mipmap blur).
 */
function createCrispPhotoShaderMaterial(sharpenStrength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    toneMapped: false,
    fog: false,
    uniforms: {
      uMap: { value: null as THREE.Texture | null },
      uUvRepeat: { value: new THREE.Vector2(1, 1) },
      uUvOffset: { value: new THREE.Vector2(0, 0) },
      uTexelSize: { value: new THREE.Vector2(1 / 1536, 1 / 2048) },
      uSharpen: { value: sharpenStrength },
      uMipBias: { value: -0.75 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec2 uUvRepeat;
      uniform vec2 uUvOffset;
      uniform vec2 uTexelSize;
      uniform float uSharpen;
      uniform float uMipBias;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv * uUvRepeat + uUvOffset;
        vec2 uvMin = uUvOffset + uTexelSize * 0.5;
        vec2 uvMax = uUvOffset + uUvRepeat - uTexelSize * 0.5;
        vec4 c = texture2D(uMap, uv, uMipBias);

        // Adaptive screen-space unsharp mask (matches raw pixels up close & stays tack-sharp from afar)
        if (uSharpen > 0.001) {
          vec2 d = max(uTexelSize, fwidth(uv) * 0.55);
          vec3 n = texture2D(uMap, clamp(uv + vec2(0.0, d.y), uvMin, uvMax), uMipBias).rgb;
          vec3 s = texture2D(uMap, clamp(uv - vec2(0.0, d.y), uvMin, uvMax), uMipBias).rgb;
          vec3 e = texture2D(uMap, clamp(uv + vec2(d.x, 0.0), uvMin, uvMax), uMipBias).rgb;
          vec3 w = texture2D(uMap, clamp(uv - vec2(d.x, 0.0), uvMin, uvMax), uMipBias).rgb;
          vec3 blur = (n + s + e + w) * 0.25;
          c.rgb = clamp(c.rgb + (c.rgb - blur) * uSharpen, 0.0, 1.0);
        }

        gl_FragColor = vec4(c.rgb, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Renders Khánh Ly's easel display with TWO dedicated crisp layers:
 * 1. Ultra-HD 2048x2720 archival matte & high-contrast Vietnamese typography ("Happy Birthday / Khánh Ly / 31/12/2026")
 * 2. Dedicated native-resolution WebGL photo plane uploading public/khanhly.png at 100% raw pixels (zero 2D downscale!)
 */
export function PhotoEaselDisplay({ anchor }: PhotoEaselDisplayProps) {
  const { gl } = useThree();
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const photoTexRef = useRef<THREE.Texture | null>(null);

  const maxAniso = useMemo(() => {
    try {
      return Math.max(8, gl.capabilities.getMaxAnisotropy());
    } catch {
      return 16;
    }
  }, [gl]);

  // Layer 1: Ultra-HD 2048x2720 archival matte & Vietnamese typography canvas
  const { matteTexture, drawMatte, matteMat } = useMemo(() => {
    const scale = 2; // 2048 x 2720 supersampled HiDPI text!
    const canvas = document.createElement('canvas');
    canvas.width = LOGICAL_W * scale;
    canvas.height = LOGICAL_H * scale;
    const ctx = canvas.getContext('2d');

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAniso;

    const draw = () => {
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Warm cream archival matte card
      const bgGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      bgGrad.addColorStop(0, '#fffdf8');
      bgGrad.addColorStop(1, '#f7ecdc');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Crisp rose-gold inner frame border
      ctx.strokeStyle = '#d39f74';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 24, LOGICAL_W - 48, LOGICAL_H - 48);

      // Soft drop shadow & white recessed window backing (covered by native photo plane)
      ctx.save();
      ctx.shadowColor = 'rgba(72, 42, 32, 0.20)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(PHOTO_BOX_X - 10, PHOTO_BOX_Y - 10, PHOTO_BOX_W + 20, PHOTO_BOX_H + 20);
      ctx.restore();

      ctx.strokeStyle = '#d9ac84';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(PHOTO_BOX_X - 10, PHOTO_BOX_Y - 10, PHOTO_BOX_W + 20, PHOTO_BOX_H + 20);

      // Clean placeholder fill inside window while khanhly.png finishes decoding
      const ph = ctx.createLinearGradient(PHOTO_BOX_X, PHOTO_BOX_Y, PHOTO_BOX_X, PHOTO_BOX_Y + PHOTO_BOX_H);
      ph.addColorStop(0, '#f5dce2');
      ph.addColorStop(1, '#fbead8');
      ctx.fillStyle = ph;
      ctx.fillRect(PHOTO_BOX_X, PHOTO_BOX_Y, PHOTO_BOX_W, PHOTO_BOX_H);

      // Crisp decorative divider line + rose diamond
      const divY = 1028;
      ctx.strokeStyle = '#cf926c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(150, divY);
      ctx.lineTo(LOGICAL_W / 2 - 22, divY);
      ctx.moveTo(LOGICAL_W / 2 + 22, divY);
      ctx.lineTo(LOGICAL_W - 150, divY);
      ctx.stroke();

      ctx.fillStyle = '#e27490';
      ctx.beginPath();
      ctx.moveTo(LOGICAL_W / 2, divY - 10);
      ctx.lineTo(LOGICAL_W / 2 + 10, divY);
      ctx.lineTo(LOGICAL_W / 2, divY + 10);
      ctx.lineTo(LOGICAL_W / 2 - 10, divY);
      ctx.closePath();
      ctx.fill();

      // High-contrast razor-sharp Vietnamese Typography
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // "Happy Birthday"
      ctx.font = '700 64px "Quicksand", "Playfair Display", sans-serif';
      ctx.fillStyle = '#7e243a';
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(126, 36, 58, 0.38)';
      ctx.strokeText(BIRTHDAY_INFO.easelGreeting, LOGICAL_W / 2, 1094);
      ctx.fillText(BIRTHDAY_INFO.easelGreeting, LOGICAL_W / 2, 1094);

      // "Khánh Ly" (crisp dark espresso-burgundy for maximum legibility at any distance)
      ctx.font = '800 96px "Playfair Display", Georgia, serif';
      ctx.fillStyle = '#3b111c';
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = 'rgba(59, 17, 28, 0.35)';
      ctx.strokeText(BIRTHDAY_INFO.honoree, LOGICAL_W / 2, 1188);
      ctx.fillText(BIRTHDAY_INFO.honoree, LOGICAL_W / 2, 1188);

      // "31/12/2026"
      ctx.font = '700 54px "Quicksand", sans-serif';
      ctx.fillStyle = '#8d3647';
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(141, 54, 71, 0.32)';
      ctx.strokeText(BIRTHDAY_INFO.dateText, LOGICAL_W / 2, 1274);
      ctx.fillText(BIRTHDAY_INFO.dateText, LOGICAL_W / 2, 1274);

      ctx.restore();
      tex.needsUpdate = true;
    };

    draw();

    const mat = createCrispPhotoShaderMaterial(0.28);
    mat.uniforms.uMap.value = tex;
    mat.uniforms.uTexelSize.value.set(1 / canvas.width, 1 / canvas.height);
    mat.uniforms.uMipBias.value = -0.8;

    return { matteTexture: tex, drawMatte: draw, matteMat: mat };
  }, [maxAniso]);

  // Layer 2: Dedicated full-native-resolution photo plane shader material
  const photoMat = useMemo(() => {
    const mat = createCrispPhotoShaderMaterial(0.32);
    mat.uniforms.uMipBias.value = -0.85;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
    return mat;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

      // Upload raw native 1536x2048 pixels straight to GPU (zero 2D canvas blur/downscale!)
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;

      // Exact aspect-ratio cover UV crop anchored slightly upward (object-position: 50% 36%)
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = INSET_W / INSET_H;
      if (imgAspect > boxAspect) {
        const repX = boxAspect / imgAspect;
        photoMat.uniforms.uUvRepeat.value.set(repX, 1);
        photoMat.uniforms.uUvOffset.value.set((1 - repX) * 0.5, 0);
      } else {
        const repY = imgAspect / boxAspect;
        // WebGL UV v=0 is bottom, v=1 is top -> anchor top-middle cleanly on face & fan!
        photoMat.uniforms.uUvRepeat.value.set(1, repY);
        photoMat.uniforms.uUvOffset.value.set(0, (1 - repY) * 0.64);
      }

      photoMat.uniforms.uMap.value = tex;
      photoMat.uniforms.uTexelSize.value.set(1 / img.naturalWidth, 1 / img.naturalHeight);
      photoTexRef.current = tex;
      setPhotoLoaded(true);
    };
    img.src = assetUrl(BIRTHDAY_INFO.photoUrl);

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) drawMatte();
      });
    }

    return () => {
      cancelled = true;
      matteTexture.dispose();
      matteMat.dispose();
      photoMat.dispose();
      photoTexRef.current?.dispose();
      photoTexRef.current = null;
    };
  }, [drawMatte, matteMat, matteTexture, maxAniso, photoMat]);

  if (!anchor) return null;

  return createPortal(
    <group>
      {/* Ultra-HD 2048x2720 Archival Matte & Crisp Vietnamese Typography */}
      <mesh position={[0, 0, 0.008]} material={matteMat}>
        <planeGeometry args={[BOARD_W, BOARD_H]} />
      </mesh>

      {/* Dedicated 100% Native-Resolution Photo Plane (khanhly.png straight to GPU!) */}
      <mesh
        position={[0, INSET_CENTER_Y, 0.012]}
        material={photoMat}
        visible={photoLoaded}
      >
        <planeGeometry args={[INSET_W, INSET_H]} />
      </mesh>
    </group>,
    anchor,
  );
}
