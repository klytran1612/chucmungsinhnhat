import { computeCameraObstructionDist } from './collision';
import { inputState } from './input';
import { getGroundHeight } from './terrain';

export interface AspectCameraDefaults {
  fov: number;
  dist: number;
  pitch: number;
  targetOffsetY: number;
  targetOffsetZ: number;
}

export interface CameraRigState {
  yaw: number;
  pitch: number;
  dist: number;
  targetYaw: number;
  targetPitch: number;
  targetDist: number;
  followX: number;
  followY: number;
  followZ: number;
  lookLift: number;
  assistActive: boolean;
  assistCancelledByUser: boolean;
}

const MIN_PITCH = 0.06;
const MAX_PITCH = 1.05;
const MIN_DIST = 2.8;
const MAX_DIST = 9.8;

/**
 * Computes responsive default camera framing by viewport aspect ratio.
 * Portrait smartphones pull back slightly and widen FOV so frame 1 keeps the chibi,
 * cake, 3 teddy bears, pink banner, AND Khánh Ly's photo easel cleanly inside view.
 */
export function computeAspectCameraDefaults(aspect: number): AspectCameraDefaults {
  const clampedAspect = Math.max(0.4, Math.min(2.2, aspect || 1.77));
  // t = 0 for portrait (<= 0.85), t = 1 for landscape (>= 1.25)
  const t = Math.max(0, Math.min(1, (clampedAspect - 0.85) / (1.25 - 0.85)));
  const lerp = (a: number, b: number) => a + (b - a) * t;

  return {
    fov: lerp(56, 46),
    dist: lerp(8.15, 5.2),
    pitch: lerp(0.22, 0.24),
    targetOffsetY: lerp(1.14, 1.04),
    targetOffsetZ: lerp(-0.35, 0.0),
  };
}

export function createCameraRigState(
  aspect: number,
  spawnX: number,
  spawnY: number,
  spawnZ: number,
): CameraRigState {
  const d = computeAspectCameraDefaults(aspect);
  return {
    yaw: 0,
    pitch: d.pitch,
    dist: d.dist,
    targetYaw: 0,
    targetPitch: d.pitch,
    targetDist: d.dist,
    followX: spawnX,
    followY: spawnY,
    followZ: spawnZ,
    lookLift: 0,
    assistActive: false,
    assistCancelledByUser: false,
  };
}

export function triggerCelebrationCameraAssist(rig: CameraRigState, aspect: number): void {
  const d = computeAspectCameraDefaults(aspect);
  rig.assistActive = true;
  rig.assistCancelledByUser = false;
  // Gently lower pitch slightly to frame sky fireworks + 8 cold-spark columns and ease out a touch
  rig.targetPitch = Math.max(MIN_PITCH, 0.1);
  rig.targetDist = Math.min(MAX_DIST, Math.max(rig.targetDist, d.dist + 1.1));
}

export function clearCelebrationCameraAssist(rig: CameraRigState): void {
  rig.assistActive = false;
}

const _targetScratch = { x: 0, y: 0, z: 0 };
const _desiredCamScratch = { x: 0, y: 0, z: 0 };

/**
 * Zero-GC critically-damped spring third-person camera with coalesced swipe inertia,
 * ground-height clearance, obstacle pull-in, and non-intrusive celebration assist.
 */
export function stepCameraRig(
  rig: CameraRigState,
  dt: number,
  playerX: number,
  playerY: number,
  playerZ: number,
  aspect: number,
  outPos: { x: number; y: number; z: number },
  outLook: { x: number; y: number; z: number },
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  const defaults = computeAspectCameraDefaults(aspect);

  // Consume pending drag/wheel deltas and immediately yield celebration assist on manual input (Review Focus #3)
  const manualMoved =
    inputState.userTouchedCamera ||
    Math.abs(inputState.pendingYawDelta) > 1e-6 ||
    Math.abs(inputState.pendingPitchDelta) > 1e-6 ||
    Math.abs(inputState.pendingZoomDelta) > 1e-6;

  if (manualMoved) {
    if (rig.assistActive) {
      // Sync targets to live angles before cancelling so user touch never lurches toward assist pose
      rig.targetPitch = rig.pitch;
      rig.targetDist = rig.dist;
      rig.assistActive = false;
      rig.assistCancelledByUser = true;
    }
    rig.targetYaw += inputState.pendingYawDelta;
    rig.targetPitch = Math.max(
      MIN_PITCH,
      Math.min(MAX_PITCH, rig.targetPitch + inputState.pendingPitchDelta),
    );
    rig.targetDist = Math.max(
      MIN_DIST,
      Math.min(MAX_DIST, rig.targetDist + inputState.pendingZoomDelta),
    );
    inputState.pendingYawDelta = 0;
    inputState.pendingPitchDelta = 0;
    inputState.pendingZoomDelta = 0;
    inputState.userTouchedCamera = false;
  }

  // Apply flick swipe inertia when not dragging
  if (
    !inputState.orbitDragging &&
    (Math.abs(inputState.swipeVelYaw) > 0.002 || Math.abs(inputState.swipeVelPitch) > 0.002)
  ) {
    rig.targetYaw += inputState.swipeVelYaw * safeDt;
    rig.targetPitch = Math.max(
      MIN_PITCH,
      Math.min(MAX_PITCH, rig.targetPitch + inputState.swipeVelPitch * safeDt),
    );
    const decay = Math.exp(-safeDt * 7.5);
    inputState.swipeVelYaw *= decay;
    inputState.swipeVelPitch *= decay;
  }

  // Single-stage direct responsive orbit smoothing (zero double-lag)
  const orbitRate = inputState.orbitDragging ? 32 : rig.assistActive ? 3.2 : 16;
  const orbitAlpha = 1 - Math.exp(-safeDt * orbitRate);
  rig.yaw += (rig.targetYaw - rig.yaw) * orbitAlpha;
  rig.pitch += (rig.targetPitch - rig.pitch) * orbitAlpha;
  rig.dist += (rig.targetDist - rig.dist) * (1 - Math.exp(-safeDt * (rig.assistActive ? 3.2 : 13)));

  // Independent smooth spring follow of player position
  const followAlpha = 1 - Math.exp(-safeDt * 15);
  rig.followX += (playerX - rig.followX) * followAlpha;
  rig.followY += (playerY - rig.followY) * followAlpha;
  rig.followZ += (playerZ - rig.followZ) * followAlpha;

  // Smoothly damp look-target lift during fireworks assist so there is zero vertical jump
  const desiredLift = rig.assistActive ? 0.52 : 0;
  rig.lookLift += (desiredLift - rig.lookLift) * (1 - Math.exp(-safeDt * 4.5));
  _targetScratch.x = rig.followX;
  _targetScratch.y = rig.followY + defaults.targetOffsetY + rig.lookLift;
  _targetScratch.z = rig.followZ + defaults.targetOffsetZ;

  const horiz = Math.cos(rig.pitch) * rig.dist;
  _desiredCamScratch.x = _targetScratch.x + Math.sin(rig.yaw) * horiz;
  _desiredCamScratch.y = _targetScratch.y + Math.sin(rig.pitch) * rig.dist;
  _desiredCamScratch.z = _targetScratch.z + Math.cos(rig.yaw) * horiz;

  // Soft obstacle distance pull-in
  const clearDist = computeCameraObstructionDist(_targetScratch, _desiredCamScratch, rig.dist);
  const ratio = rig.dist > 0.001 ? clearDist / rig.dist : 1;

  outPos.x = _targetScratch.x + (_desiredCamScratch.x - _targetScratch.x) * ratio;
  outPos.z = _targetScratch.z + (_desiredCamScratch.z - _targetScratch.z) * ratio;
  const minFloorY = getGroundHeight(outPos.x, outPos.z) + 0.45;
  outPos.y = Math.max(minFloorY, _targetScratch.y + (_desiredCamScratch.y - _targetScratch.y) * ratio);

  outLook.x = _targetScratch.x;
  outLook.y = _targetScratch.y;
  outLook.z = _targetScratch.z;
}
