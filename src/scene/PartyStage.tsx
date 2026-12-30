import { useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { assetUrl, BIRTHDAY_INFO, PALETTE, WORLD_LAYOUT } from '../config/birthday';
import { createAnimeToonMaterial, convertHierarchyToAnimeToon } from '../shaders/toonMaterial';
import type { CelebrationController } from '../systems/celebration';
import { PhotoEaselDisplay } from './PhotoEaselDisplay';

const DRACO_PATH = assetUrl('draco/');
const BEARS_GLB_URL = assetUrl('models/teddy-bears.glb');
const PROPS_GLB_URL = assetUrl('models/party-props.glb');

useGLTF.preload(BEARS_GLB_URL, DRACO_PATH);
useGLTF.preload(PROPS_GLB_URL, DRACO_PATH);

function createPinkBannerTexture(maxAniso: number): THREE.CanvasTexture {
  const scale = 2; // Ultra-HD 2048x640 supersampled banner text!
  const w = 1024;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;

  const draw = () => {
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Warm pastel pink fabric banner background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ef96ac');
    bg.addColorStop(0.5, PALETTE.bannerPink);
    bg.addColorStop(1, '#dc7490');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft double cream stitched border
    ctx.strokeStyle = 'rgba(255, 251, 245, 0.78)';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Pastel decorative bunting triangles hanging along top edge
    const triColors = [PALETTE.buntingPink, PALETTE.buntingYellow, PALETTE.buntingBlue, '#ffffff'];
    const triCount = 16;
    const triW = (w - 48) / triCount;
    for (let i = 0; i < triCount; i++) {
      const x0 = 24 + i * triW;
      ctx.fillStyle = triColors[i % triColors.length];
      ctx.beginPath();
      ctx.moveTo(x0, 20);
      ctx.lineTo(x0 + triW, 20);
      ctx.lineTo(x0 + triW * 0.5, 76);
      ctx.closePath();
      ctx.fill();
    }

    // Little sparkles flanking text
    const drawSparkle = (sx: number, sy: number, r: number) => {
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.quadraticCurveTo(sx + r * 0.18, sy - r * 0.18, sx + r, sy);
      ctx.quadraticCurveTo(sx + r * 0.18, sy + r * 0.18, sx, sy + r);
      ctx.quadraticCurveTo(sx - r * 0.18, sy + r * 0.18, sx - r, sy);
      ctx.quadraticCurveTo(sx - r * 0.18, sy - r * 0.18, sx, sy - r);
      ctx.closePath();
      ctx.fill();
    };
    drawSparkle(98, 186, 20);
    drawSparkle(136, 146, 10);
    drawSparkle(w - 98, 186, 20);
    drawSparkle(w - 136, 146, 10);

    // Script "Happy Birthday" lettering
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 116px "Dancing Script", "Playfair Display", Georgia, serif';
    ctx.shadowColor = 'rgba(128, 36, 62, 0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = PALETTE.bannerCream;
    ctx.fillText(BIRTHDAY_INFO.bannerText, w / 2, 188);
    ctx.restore();
    ctx.restore();

    tex.needsUpdate = true;
  };

  draw();
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(draw);
  }
  return tex;
}

interface BalloonSpec {
  baseX: number;
  baseY: number;
  baseZ: number;
  anchorX: number;
  anchorZ: number;
  color: string;
  scale: number;
  phase: number;
}

const BALLOON_SPECS: readonly BalloonSpec[] = [
  // Left pastel balloon bouquet
  { baseX: -2.18, baseY: 1.55, baseZ: -1.65, anchorX: -1.92, anchorZ: -1.55, color: '#f69eb6', scale: 0.25, phase: 0.1 },
  { baseX: -2.42, baseY: 1.88, baseZ: -1.85, anchorX: -1.92, anchorZ: -1.55, color: '#fde28a', scale: 0.23, phase: 1.2 },
  { baseX: -1.96, baseY: 2.02, baseZ: -1.78, anchorX: -1.92, anchorZ: -1.55, color: '#fff8ec', scale: 0.24, phase: 2.1 },
  { baseX: -2.26, baseY: 1.25, baseZ: -1.42, anchorX: -1.92, anchorZ: -1.55, color: '#f4a9c4', scale: 0.22, phase: 3.3 },
  { baseX: -1.85, baseY: 1.66, baseZ: -1.98, anchorX: -1.92, anchorZ: -1.55, color: '#d6b2fa', scale: 0.22, phase: 4.0 },
  // Right pastel balloon bouquet
  { baseX: 1.98, baseY: 1.68, baseZ: -2.32, anchorX: 1.88, anchorZ: -2.2, color: '#9cd4f5', scale: 0.24, phase: 0.7 },
  { baseX: 2.22, baseY: 1.96, baseZ: -2.15, anchorX: 1.88, anchorZ: -2.2, color: '#fde393', scale: 0.22, phase: 1.9 },
  { baseX: 1.86, baseY: 1.38, baseZ: -2.02, anchorX: 1.88, anchorZ: -2.2, color: '#f6a8c6', scale: 0.21, phase: 2.8 },
];

export interface PartyStageProps {
  celebration: CelebrationController;
  onCandleTipsReady?: (tips: THREE.Vector3[]) => void;
}

const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

export function PartyStage({ celebration, onCandleTipsReady }: PartyStageProps) {
  const { gl } = useThree();
  const bearsGltf = useGLTF(BEARS_GLB_URL, DRACO_PATH);
  const propsGltf = useGLTF(PROPS_GLB_URL, DRACO_PATH);

  const [easelAnchor, setEaselAnchor] = useState<THREE.Object3D | null>(null);
  const candleTipsRef = useRef<THREE.Vector3[]>([]);

  const bearsScene = useMemo(() => {
    const cloned = bearsGltf.scene.clone(true);
    convertHierarchyToAnimeToon(cloned, {
      addOutline: true,
      outlineThickness: 0.015,
      rimStrength: 0.22,
    });
    return cloned;
  }, [bearsGltf.scene]);

  const stagedProps = useMemo(() => {
    const cloned = propsGltf.scene.clone(true);
    convertHierarchyToAnimeToon(cloned, {
      addOutline: false,
      rimStrength: 0.14,
    });

    const tableGroup = new THREE.Group();
    const easelGroup = new THREE.Group();
    const pick = (name: string) => cloned.getObjectByName(name);

    for (const n of ['BirthdayTable', 'BirthdayCake', 'TableTreats', 'GiftClusterLeft', 'GiftClusterRight']) {
      const obj = pick(n);
      if (obj) tableGroup.add(obj);
    }
    for (const n of ['WoodenEasel', 'GiftClusterEasel']) {
      const obj = pick(n);
      if (obj) easelGroup.add(obj);
    }

    return { tableGroup, easelGroup };
  }, [propsGltf.scene]);

  const tableGroupRef = useRef<THREE.Group>(null);
  const easelGroupRef = useRef<THREE.Group>(null);
  const bannerMeshRef = useRef<THREE.Mesh>(null);
  const balloonRef = useRef<THREE.InstancedMesh>(null);
  const stringRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  const flameOuterRef = useRef<THREE.InstancedMesh>(null);
  const flameInnerRef = useRef<THREE.InstancedMesh>(null);
  const cakeLightRef = useRef<THREE.PointLight>(null);

  const maxAniso = useMemo(() => {
    try {
      return Math.max(8, gl.capabilities.getMaxAnisotropy());
    } catch {
      return 16;
    }
  }, [gl]);
  const bannerTex = useMemo(() => createPinkBannerTexture(maxAniso), [maxAniso]);
  const woodArchMat = useMemo(
    () => createAnimeToonMaterial({ color: PALETTE.woodMid, rimStrength: 0.14 }),
    [],
  );
  const ropeMat = useMemo(
    () => createAnimeToonMaterial({ color: '#d8b786', rimStrength: 0.08 }),
    [],
  );
  const balloonMat = useMemo(
    () => createAnimeToonMaterial({ color: '#ffffff', rimColor: '#ffffff', rimStrength: 0.32 }),
    [],
  );
  const stringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#d9c9ba' }),
    [],
  );
  const bulbMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#fff1b8', toneMapped: false }),
    [],
  );
  const flameOuterMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffad38', toneMapped: false }),
    [],
  );
  const flameInnerMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#fff9cf', toneMapped: false }),
    [],
  );

  // Locate EaselPhotoAnchor & world positions of CandleTip_0..8 after mount
  useEffect(() => {
    if (easelGroupRef.current) {
      easelGroupRef.current.updateMatrixWorld(true);
      const anchor = easelGroupRef.current.getObjectByName('EaselPhotoAnchor') ?? null;
      setEaselAnchor(anchor);
    }

    if (tableGroupRef.current) {
      tableGroupRef.current.updateMatrixWorld(true);
      const tips: THREE.Vector3[] = [];
      tableGroupRef.current.traverse((obj) => {
        if (/^CandleTip_\d+$/.test(obj.name)) {
          const wp = new THREE.Vector3();
          obj.getWorldPosition(wp);
          tips.push(wp);
        }
      });
      candleTipsRef.current = tips;
      onCandleTipsReady?.(tips);
    }
    // Hide all 12 instanced flame slots initially so unused slots never appear at (0,0,0)!
    if (flameOuterRef.current && flameInnerRef.current) {
      _dummy.position.set(0, -30, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      for (let i = 0; i < 12; i++) {
        flameOuterRef.current.setMatrixAt(i, _dummy.matrix);
        flameInnerRef.current.setMatrixAt(i, _dummy.matrix);
      }
      flameOuterRef.current.instanceMatrix.needsUpdate = true;
      flameInnerRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [stagedProps, onCandleTipsReady]);

  // Populate fairy light bulbs along the bamboo arch & balloon colors
  const bulbPositions = useMemo(() => {
    const pts: [number, number, number][] = [];
    const halfW = WORLD_LAYOUT.archWidth * 0.5;
    const h = WORLD_LAYOUT.archHeight;
    const z = WORLD_LAYOUT.archPos[2] + 0.08;
    // Top crossbar fairy string (catenary drape)
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const x = THREE.MathUtils.lerp(-halfW, halfW, u);
      const sag = Math.sin(u * Math.PI) * 0.14;
      pts.push([x, h - 0.1 - sag, z]);
    }
    // Side vertical posts fairy wrap
    for (const side of [-1, 1]) {
      for (let k = 1; k <= 5; k++) {
        const y = h - 0.42 * k;
        pts.push([side * halfW + Math.sin(k * 1.6) * 0.07, y, z]);
      }
    }
    return pts;
  }, []);

  useEffect(() => {
    if (bulbRef.current) {
      bulbPositions.forEach(([x, y, z], i) => {
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        bulbRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      bulbRef.current.instanceMatrix.needsUpdate = true;
    }
    if (balloonRef.current) {
      const col = new THREE.Color();
      BALLOON_SPECS.forEach((b, i) => {
        col.set(b.color);
        balloonRef.current!.setColorAt(i, col);
      });
      if (balloonRef.current.instanceColor) balloonRef.current.instanceColor.needsUpdate = true;
    }
  }, [bulbPositions]);

  useEffect(() => {
    return () => {
      bannerTex.dispose();
      woodArchMat.dispose();
      ropeMat.dispose();
      balloonMat.dispose();
      stringMat.dispose();
      bulbMat.dispose();
      flameOuterMat.dispose();
      flameInnerMat.dispose();
    };
  }, [bannerTex, woodArchMat, ropeMat, balloonMat, stringMat, bulbMat, flameOuterMat, flameInnerMat]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;

    // Gentle breeze sway on pink Happy Birthday fabric banner
    if (bannerMeshRef.current) {
      bannerMeshRef.current.rotation.x = Math.sin(t * 1.7) * 0.045;
    }

    // Swaying pastel balloons & anchored strings (zero GC)
    if (balloonRef.current && stringRef.current) {
      for (let i = 0; i < BALLOON_SPECS.length; i++) {
        const b = BALLOON_SPECS[i];
        const bx = b.baseX + Math.sin(t * 1.3 + b.phase) * 0.07;
        const by = b.baseY + Math.cos(t * 1.7 + b.phase) * 0.05;
        const bz = b.baseZ + Math.sin(t * 1.1 + b.phase * 0.7) * 0.05;

        _dummy.position.set(bx, by, bz);
        _dummy.rotation.set(Math.sin(t * 1.2 + b.phase) * 0.08, 0, Math.cos(t * 1.1 + b.phase) * 0.08);
        _dummy.scale.set(b.scale, b.scale * 1.18, b.scale);
        _dummy.updateMatrix();
        balloonRef.current.setMatrixAt(i, _dummy.matrix);

        // String connecting anchor on plaza up to bottom knot of balloon
        _vecA.set(b.anchorX, 0.28, b.anchorZ);
        _vecB.set(bx, by - b.scale * 1.12, bz);
        const len = _vecA.distanceTo(_vecB);
        _dummy.position.copy(_vecA).add(_vecB).multiplyScalar(0.5);
        _vecB.sub(_vecA).normalize();
        _quat.setFromUnitVectors(_up, _vecB);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(0.004, len, 0.004);
        _dummy.updateMatrix();
        stringRef.current.setMatrixAt(i, _dummy.matrix);
      }
      balloonRef.current.instanceMatrix.needsUpdate = true;
      stringRef.current.instanceMatrix.needsUpdate = true;
    }

    // Flickering birthday candle flames synchronized with celebration.flameScale
    const tips = candleTipsRef.current;
    const flameScale = celebration.getSnapshot().flameScale;
    if (flameOuterRef.current && flameInnerRef.current) {
      const activeCount = Math.min(tips.length, 12);
      for (let i = 0; i < 12; i++) {
        if (i >= activeCount || flameScale <= 0.005) {
          _dummy.position.set(0, -30, 0);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          flameOuterRef.current.setMatrixAt(i, _dummy.matrix);
          flameInnerRef.current.setMatrixAt(i, _dummy.matrix);
        } else {
          const tip = tips[i];
          const flick = 0.88 + Math.sin(t * 12.5 + i * 2.1) * 0.12 + Math.sin(t * 21.0 + i) * 0.06;
          const swayX = Math.sin(t * 9.0 + i * 1.7) * 0.004;
          _dummy.position.set(tip.x + swayX, tip.y + 0.02 * flameScale, tip.z);
          _dummy.rotation.set(0, 0, -swayX * 8);
          _dummy.scale.set(0.013 * flameScale, 0.036 * flick * flameScale, 0.013 * flameScale);
          _dummy.updateMatrix();
          flameOuterRef.current.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(tip.x + swayX * 0.6, tip.y + 0.014 * flameScale, tip.z);
          _dummy.scale.set(0.0075 * flameScale, 0.022 * flick * flameScale, 0.0075 * flameScale);
          _dummy.updateMatrix();
          flameInnerRef.current.setMatrixAt(i, _dummy.matrix);
        }
      }
      flameOuterRef.current.instanceMatrix.needsUpdate = true;
      flameInnerRef.current.instanceMatrix.needsUpdate = true;
    }

    if (cakeLightRef.current) {
      cakeLightRef.current.intensity =
        flameScale > 0.01 ? (0.75 + Math.sin(t * 11) * 0.12) * flameScale : 0;
    }
  });

  const halfArchW = WORLD_LAYOUT.archWidth * 0.5;
  const archH = WORLD_LAYOUT.archHeight;
  const archZ = WORLD_LAYOUT.archPos[2];

  return (
    <group name="PartyStage">
      {/* Three Giant Seated Chibi Teddy Bears (Blender GLB) */}
      <primitive object={bearsScene} position={[0, 0, -2.55]} />

      {/* Birthday Banquet Table, Cake (no '16'), Treats & Gift Boxes (Blender GLB) */}
      <group ref={tableGroupRef} position={[WORLD_LAYOUT.tablePos[0], WORLD_LAYOUT.tablePos[1], WORLD_LAYOUT.tablePos[2]]}>
        <primitive object={stagedProps.tableGroup} />
      </group>

      {/* Wooden Artist Easel + Gift Cluster (Blender GLB) */}
      <group
        ref={easelGroupRef}
        position={[WORLD_LAYOUT.easelPos[0], WORLD_LAYOUT.easelPos[1], WORLD_LAYOUT.easelPos[2]]}
        rotation={[0, WORLD_LAYOUT.easelRotY, 0]}
      >
        <primitive object={stagedProps.easelGroup} />
      </group>

      {/* Crisp Portrait Photo of Khánh Ly & Vietnamese Typography Mounted on Easel */}
      <PhotoEaselDisplay anchor={easelAnchor} />

      {/* Rustic Bamboo Arch + Warm Fairy Lights + Pink "Happy Birthday" Fabric Banner */}
      <group name="BambooArch">
        {/* Left & Right bamboo posts */}
        <mesh position={[-halfArchW, archH * 0.5, archZ]} material={woodArchMat} castShadow receiveShadow>
          <cylinderGeometry args={[0.068, 0.082, archH + 0.15, 10]} />
        </mesh>
        <mesh position={[halfArchW, archH * 0.5, archZ]} material={woodArchMat} castShadow receiveShadow>
          <cylinderGeometry args={[0.068, 0.082, archH + 0.15, 10]} />
        </mesh>
        {/* Top bamboo crossbar extending slightly past posts */}
        <mesh position={[0, archH - 0.12, archZ]} rotation={[0, 0, Math.PI / 2]} material={woodArchMat} castShadow>
          <cylinderGeometry args={[0.062, 0.062, WORLD_LAYOUT.archWidth + 0.65, 10]} />
        </mesh>
        {/* Rope lashings at both bamboo corner joints */}
        {[-halfArchW, halfArchW].map((lx, idx) => (
          <mesh key={idx} position={[lx, archH - 0.12, archZ]} rotation={[0.4, 0, 0.6]} material={ropeMat}>
            <torusGeometry args={[0.095, 0.024, 6, 12]} />
          </mesh>
        ))}

        {/* Pink "Happy Birthday" Fabric Banner hanging from top crossbar */}
        <mesh
          ref={bannerMeshRef}
          position={[0, archH - 0.7, archZ + 0.04]}
          castShadow
        >
          <planeGeometry args={[WORLD_LAYOUT.archWidth - 0.52, 1.06]} />
          <meshBasicMaterial map={bannerTex} side={THREE.DoubleSide} toneMapped={false} fog={false} />
        </mesh>

        {/* Warm Pastel-Gold Fairy Light Bulbs (1 draw call) */}
        <instancedMesh ref={bulbRef} args={[undefined, bulbMat, bulbPositions.length]}>
          <sphereGeometry args={[0.036, 7, 6]} />
        </instancedMesh>
      </group>

      {/* Floating Pastel Balloon Bouquets + Strings (2 draw calls total) */}
      <instancedMesh ref={balloonRef} args={[undefined, balloonMat, BALLOON_SPECS.length]} castShadow>
        <sphereGeometry args={[1, 14, 12]} />
      </instancedMesh>
      <instancedMesh ref={stringRef} args={[undefined, stringMat, BALLOON_SPECS.length]}>
        <cylinderGeometry args={[1, 1, 1, 5]} />
      </instancedMesh>

      {/* Animated Flickering Birthday Candle Flames (2 draw calls total) */}
      <instancedMesh ref={flameOuterRef} args={[undefined, flameOuterMat, 12]} frustumCulled={false}>
        <coneGeometry args={[1, 2.2, 7]} />
      </instancedMesh>
      <instancedMesh ref={flameInnerRef} args={[undefined, flameInnerMat, 12]} frustumCulled={false}>
        <coneGeometry args={[1, 2.0, 6]} />
      </instancedMesh>

      {/* Gentle warm glow over birthday cake when candles are lit */}
      <pointLight
        ref={cakeLightRef}
        position={[WORLD_LAYOUT.cakePos[0], WORLD_LAYOUT.cakePos[1] + 0.65, WORLD_LAYOUT.cakePos[2]]}
        color="#ffd28a"
        intensity={0.8}
        distance={3.6}
        decay={2}
      />
    </group>
  );
}
