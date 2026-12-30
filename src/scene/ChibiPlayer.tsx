import { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { assetUrl } from '../config/birthday';
import { convertHierarchyToAnimeToon } from '../shaders/toonMaterial';
import {
  clearCelebrationCameraAssist,
  computeAspectCameraDefaults,
  createCameraRigState,
  stepCameraRig,
  triggerCelebrationCameraAssist,
} from '../systems/camera';
import type { CelebrationController, CelebrationPhase } from '../systems/celebration';
import { consumeCandleAction, consumeJump, getBlendedMoveInput } from '../systems/input';
import {
  type CharacterAnimState,
  createInitialPlayerState,
  stepPlayerMotion,
} from '../systems/movement';
import { getGroundHeight } from '../systems/terrain';

const CHIBI_GLB_URL = assetUrl('models/chibi-khanhly.glb');
const DRACO_PATH = assetUrl('draco/');

useGLTF.preload(CHIBI_GLB_URL, DRACO_PATH);

function createBlobShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size * 0.48);
    g.addColorStop(0, 'rgba(74, 44, 42, 0.42)');
    g.addColorStop(0.55, 'rgba(74, 44, 42, 0.20)');
    g.addColorStop(1, 'rgba(74, 44, 42, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface ChibiPlayerProps {
  celebration: CelebrationController;
  onTriggerCandleAction: () => void;
  onStepDust?: (x: number, y: number, z: number, count: number) => void;
}

const _moveInput = { x: 0, y: 0 };
const _camPosOut = { x: 0, y: 0, z: 0 };
const _camLookOut = { x: 0, y: 0, z: 0 };

export function ChibiPlayer({
  celebration,
  onTriggerCandleAction,
  onStepDust,
}: ChibiPlayerProps) {
  const { scene: gltfScene, animations } = useGLTF(CHIBI_GLB_URL, DRACO_PATH);
  const { camera, size } = useThree();

  const characterScene = useMemo(() => {
    const cloned = cloneSkinned(gltfScene);
    convertHierarchyToAnimeToon(cloned, {
      addOutline: true,
      outlineThickness: 0.011,
      rimStrength: 0.24,
    });
    return cloned;
  }, [gltfScene]);

  const playerRootRef = useRef<THREE.Group>(null);
  const modelPivotRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const shadowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: createBlobShadowTexture(),
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  const { actions } = useAnimations(animations, modelPivotRef);
  const currentAnimRef = useRef<CharacterAnimState | null>(null);

  const initialAspect = size.width / Math.max(1, size.height);
  const motionRef = useRef(createInitialPlayerState());
  const camRigRef = useRef(
    createCameraRigState(
      initialAspect,
      motionRef.current.x,
      motionRef.current.y,
      motionRef.current.z,
    ),
  );
  const prevPhaseRef = useRef<CelebrationPhase>('lit');
  const lastAspectRef = useRef(initialAspect);

  // Start Idle clip smoothly on mount
  useEffect(() => {
    const idle = actions['Idle'];
    if (idle) {
      idle.reset().fadeIn(0.2).play();
      currentAnimRef.current = 'Idle';
    }
    return () => {
      Object.values(actions).forEach((a) => a?.stop());
    };
  }, [actions]);

  useEffect(() => {
    return () => {
      shadowMat.map?.dispose();
      shadowMat.dispose();
    };
  }, [shadowMat]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const motion = motionRef.current;
    const camRig = camRigRef.current;
    const aspect = size.width / Math.max(1, size.height);

    // Sync responsive aspect FOV & default framing cleanly on orientation change
    if (Math.abs(aspect - lastAspectRef.current) > 0.05) {
      const defaults = computeAspectCameraDefaults(aspect);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = defaults.fov;
        camera.updateProjectionMatrix();
      }
      if (!camRig.assistActive) {
        camRig.targetDist = defaults.dist;
      }
      lastAspectRef.current = aspect;
    } else if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = computeAspectCameraDefaults(aspect).fov;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    // Read unified input (keyboard + virtual joystick + jump + E action)
    getBlendedMoveInput(_moveInput);
    const jumpPressed = consumeJump();
    const actionPressed = consumeCandleAction();

    const snap = celebration.getSnapshot();
    if (actionPressed && snap.nearCake && snap.actionLabel !== null) {
      onTriggerCandleAction();
    }

    // Trigger gentle camera tilt-up assist when fireworks begin; clear when celebration finishes
    if (snap.phase === 'celebrating' && prevPhaseRef.current !== 'celebrating') {
      triggerCelebrationCameraAssist(camRig, aspect);
    } else if (snap.phase !== 'celebrating' && prevPhaseRef.current === 'celebrating') {
      clearCelebrationCameraAssist(camRig);
    }
    prevPhaseRef.current = snap.phase;

    // Step Steam-smooth locomotion, jumping, terrain & sliding collisions
    stepPlayerMotion(motion, dt, camRig.yaw, _moveInput.x, _moveInput.y, jumpPressed, snap.phase);

    // Update birthday cake proximity trigger
    celebration.updateProximity(motion.x, motion.z);

    // Emit soft pooled dust puffs on steps & landings
    if (motion.justLanded) {
      onStepDust?.(motion.x, motion.y + 0.04, motion.z, 6);
    } else if (motion.stepDustEvent) {
      onStepDust?.(motion.x, motion.y + 0.03, motion.z, 2);
    }

    // Cross-fade skeletal animation clip smoothly (0.16s blend)
    if (currentAnimRef.current !== motion.animState) {
      const prev = currentAnimRef.current ? actions[currentAnimRef.current] : null;
      const next = actions[motion.animState];
      if (next) {
        next.reset().setEffectiveWeight(1);
        if (prev && prev !== next) {
          prev.crossFadeTo(next, 0.16, false);
        }
        next.play();
        currentAnimRef.current = motion.animState;
      }
    }
    const walkAction = actions['Walk'];
    if (walkAction && currentAnimRef.current === 'Walk') {
      walkAction.timeScale = motion.walkSpeedScale;
    }

    // Apply transforms to chibi root & squash/bank pivot
    if (playerRootRef.current) {
      playerRootRef.current.position.set(motion.x, motion.y, motion.z);
      playerRootRef.current.rotation.y = motion.yaw;
    }
    if (modelPivotRef.current) {
      modelPivotRef.current.scale.set(motion.squashX, motion.squashY, motion.squashZ);
      modelPivotRef.current.rotation.z = motion.bankRoll;
    }

    // Update soft height-reactive ground blob shadow right beneath character shoes
    if (shadowRef.current) {
      const groundY = getGroundHeight(motion.x, motion.z);
      const altitude = Math.max(0, motion.y - groundY);
      const s = Math.max(0.45, 1 - altitude * 0.42);
      shadowRef.current.position.set(motion.x, groundY + 0.014, motion.z);
      shadowRef.current.scale.setScalar(s);
      shadowMat.opacity = Math.max(0.18, 0.9 - altitude * 0.55);
    }

    // Step critically-damped spring third-person camera
    stepCameraRig(
      camRig,
      dt,
      motion.x,
      motion.y,
      motion.z,
      aspect,
      _camPosOut,
      _camLookOut,
    );
    camera.position.set(_camPosOut.x, _camPosOut.y, _camPosOut.z);
    camera.lookAt(_camLookOut.x, _camLookOut.y, _camLookOut.z);
  });

  return (
    <group name="ChibiPlayerRig">
      <group ref={playerRootRef} position={[motionRef.current.x, motionRef.current.y, motionRef.current.z]}>
        <group ref={modelPivotRef}>
          <primitive object={characterScene} />
        </group>
      </group>

      {/* Crisp soft ground contact shadow (always readable even on low-end mobile GPUs) */}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} material={shadowMat} renderOrder={2}>
        <planeGeometry args={[0.72, 0.72]} />
      </mesh>
    </group>
  );
}
