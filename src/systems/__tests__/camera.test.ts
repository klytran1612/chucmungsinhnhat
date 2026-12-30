import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WORLD_LAYOUT } from '../../config/birthday';
import {
  computeAspectCameraDefaults,
  createCameraRigState,
  stepCameraRig,
  triggerCelebrationCameraAssist,
} from '../camera';
import { inputState } from '../input';
import { getGroundHeight } from '../terrain';

describe('spring-arm third-person camera & portrait framing', () => {
  it('Review Focus #4: frames Khánh Ly photo easel inside [-0.92, +0.92] NDC on portrait mobile (390x844)', () => {
    const aspect = 390 / 844;
    const defaults = computeAspectCameraDefaults(aspect);
    expect(defaults.fov).toBeGreaterThanOrEqual(52);
    expect(defaults.dist).toBeGreaterThanOrEqual(6.4);

    const rig = createCameraRigState(aspect, 0, 0, 2.8);
    const camPos = { x: 0, y: 0, z: 0 };
    const lookAt = { x: 0, y: 0, z: 0 };
    stepCameraRig(rig, 0.016, 0, 0, 2.8, aspect, camPos, lookAt);

    const cam = new THREE.PerspectiveCamera(defaults.fov, aspect, 0.1, 200);
    cam.position.set(camPos.x, camPos.y, camPos.z);
    cam.lookAt(lookAt.x, lookAt.y, lookAt.z);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();

    const easelCenter = new THREE.Vector3(
      WORLD_LAYOUT.easelPos[0],
      1.1,
      WORLD_LAYOUT.easelPos[2],
    );
    const ndc = easelCenter.project(cam);
    expect(Math.abs(ndc.x)).toBeLessThanOrEqual(0.92);
    expect(ndc.z).toBeLessThan(1.0);
  });

  it('Review Focus #3: cancels firework tilt-up assist immediately when user drags or zooms camera', () => {
    const aspect = 16 / 9;
    const rig = createCameraRigState(aspect, 0, 0, 2.8);
    triggerCelebrationCameraAssist(rig, aspect);
    expect(rig.assistActive).toBe(true);

    // Simulate user starting an orbit drag
    inputState.pendingYawDelta = 0.08;
    inputState.userTouchedCamera = true;
    const camPos = { x: 0, y: 0, z: 0 };
    const lookAt = { x: 0, y: 0, z: 0 };
    stepCameraRig(rig, 0.016, 0, 0, 2.8, aspect, camPos, lookAt);

    expect(rig.assistActive).toBe(false);
    expect(rig.assistCancelledByUser).toBe(true);
    // Clean up shared singleton
    inputState.pendingYawDelta = 0;
    inputState.userTouchedCamera = false;
  });

  it('keeps camera above analytical ground height + 0.45m clearance', () => {
    const aspect = 16 / 9;
    const rig = createCameraRigState(aspect, 0, -0.45, -12.5);
    rig.targetPitch = 0.02;
    rig.pitch = 0.02;
    const camPos = { x: 0, y: 0, z: 0 };
    const lookAt = { x: 0, y: 0, z: 0 };
    stepCameraRig(rig, 0.016, 0, -0.45, -12.5, aspect, camPos, lookAt);

    const floorY = getGroundHeight(camPos.x, camPos.z);
    expect(camPos.y).toBeGreaterThanOrEqual(floorY + 0.44);
  });

  it('Important #4: eases lookLift smoothly (no 0.52m teleport) and syncs targetPitch/targetDist on user cancel', () => {
    const aspect = 16 / 9;
    const rig = createCameraRigState(aspect, 0, 0, 2.8);
    const camA = { x: 0, y: 0, z: 0 };
    const lookA = { x: 0, y: 0, z: 0 };
    const camB = { x: 0, y: 0, z: 0 };
    const lookB = { x: 0, y: 0, z: 0 };

    stepCameraRig(rig, 0.016, 0, 0, 2.8, aspect, camA, lookA);
    triggerCelebrationCameraAssist(rig, aspect);
    // First frame after triggering assist must NOT jump +0.52m instantaneously!
    stepCameraRig(rig, 0.016, 0, 0, 2.8, aspect, camB, lookB);
    expect(Math.abs(lookB.y - lookA.y)).toBeLessThan(0.12);

    // Advance a bit mid-assist, then user grabs camera -> targetPitch must sync to current pitch (no lurch to 0.10!)
    for (let i = 0; i < 6; i++) {
      stepCameraRig(rig, 0.016, 0, 0, 2.8, aspect, camB, lookB);
    }
    const pitchBeforeCancel = rig.pitch;
    inputState.userTouchedCamera = true;
    inputState.pendingYawDelta = 0.05;
    stepCameraRig(rig, 0.016, 0, 0, 2.8, aspect, camB, lookB);
    expect(Math.abs(rig.targetPitch - pitchBeforeCancel)).toBeLessThan(0.015);
    inputState.pendingYawDelta = 0;
    inputState.userTouchedCamera = false;
  });
});
