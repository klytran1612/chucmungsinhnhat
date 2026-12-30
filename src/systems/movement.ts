import { WORLD_LAYOUT } from '../config/birthday';
import type { CelebrationPhase } from './celebration';
import { resolvePlayerCollisions } from './collision';
import { getGroundHeight } from './terrain';

export type CharacterAnimState = 'Idle' | 'Walk' | 'Jump' | 'Celebrate';

export interface PlayerMotionState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  bankRoll: number;
  isGrounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  squashX: number;
  squashY: number;
  squashZ: number;
  animState: CharacterAnimState;
  walkSpeedScale: number;
  justLanded: boolean;
  stepDustEvent: boolean;
  stepAccum: number;
  celebratingPoseTimer: number;
}

const MAX_MOVE_SPEED = 4.45;
const GROUND_ACCEL = 14.0;
const GROUND_DECEL = 16.5;
const AIR_ACCEL = 8.0;
const JUMP_VELOCITY = 5.6;
const GRAVITY = -18.5;
const FALL_GRAVITY_MULT = 1.32;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER_TIME = 0.12;
const TURN_RATE = 14.0;

export function createInitialPlayerState(): PlayerMotionState {
  const [sx, sy, sz] = WORLD_LAYOUT.spawnPos;
  return {
    x: sx,
    y: sy,
    z: sz,
    vx: 0,
    vz: 0,
    vy: 0,
    yaw: WORLD_LAYOUT.spawnYaw,
    bankRoll: 0,
    isGrounded: true,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    squashX: 1,
    squashY: 1,
    squashZ: 1,
    animState: 'Idle',
    walkSpeedScale: 1,
    justLanded: false,
    stepDustEvent: false,
    stepAccum: 0,
    celebratingPoseTimer: 0,
  };
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Steps Steam-smooth chibi locomotion, coyote/buffered jumping, squash-and-stretch,
 * turning bank roll, analytical terrain height, and animation state selection.
 */
export function stepPlayerMotion(
  state: PlayerMotionState,
  dt: number,
  camYaw: number,
  moveX: number,
  moveY: number,
  jumpPressed: boolean,
  celebrationPhase: CelebrationPhase,
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  state.justLanded = false;
  state.stepDustEvent = false;

  // --- 1. Jump buffering & coyote timer ---
  if (jumpPressed) {
    state.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - safeDt);
  }

  if (state.isGrounded) {
    state.coyoteTimer = COYOTE_TIME;
  } else if (state.coyoteTimer > 0) {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - safeDt);
  }

  // --- 2. Camera-relative desired horizontal velocity ---
  const inputMag = Math.hypot(moveX, moveY);
  let targetVx = 0;
  let targetVz = 0;

  if (inputMag > 0.06) {
    const clamped = Math.min(1, inputMag);
    const nx = moveX / inputMag;
    const ny = moveY / inputMag;
    const sinY = Math.sin(camYaw);
    const cosY = Math.cos(camYaw);
    // Forward is (-sinY, -cosY), right is (cosY, -sinY); joystick up has ny < 0
    targetVx = (-sinY * -ny + cosY * nx) * MAX_MOVE_SPEED * clamped;
    targetVz = (-cosY * -ny - sinY * nx) * MAX_MOVE_SPEED * clamped;
  }

  const rate =
    inputMag > 0.06 ? (state.isGrounded ? GROUND_ACCEL : AIR_ACCEL) : GROUND_DECEL;
  const blend = 1 - Math.exp(-safeDt * rate);
  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;

  const horizSpeed = Math.hypot(state.vx, state.vz);
  if (horizSpeed < 0.015 && inputMag <= 0.06) {
    state.vx = 0;
    state.vz = 0;
  }

  state.x += state.vx * safeDt;
  state.z += state.vz * safeDt;

  // Resolve collisions horizontally regardless of altitude y (Review Focus #1)
  resolvePlayerCollisions(state);

  // --- 3. Smooth facing yaw & subtle lean/bank into turns ---
  let targetBank = 0;
  if (inputMag > 0.06 && horizSpeed > 0.12) {
    const desiredYaw = Math.atan2(state.vx, state.vz);
    const diff = shortestAngleDiff(state.yaw, desiredYaw);
    const turnAlpha = 1 - Math.exp(-safeDt * TURN_RATE);
    state.yaw += diff * turnAlpha;
    targetBank = Math.max(-0.11, Math.min(0.11, -diff * 0.24 * (horizSpeed / MAX_MOVE_SPEED)));
  } else if (celebrationPhase === 'blowing') {
    // Gently turn toward the birthday cake when blowing out candles
    const toCakeX = WORLD_LAYOUT.cakePos[0] - state.x;
    const toCakeZ = WORLD_LAYOUT.cakePos[2] - state.z;
    const desiredYaw = Math.atan2(toCakeX, toCakeZ);
    const diff = shortestAngleDiff(state.yaw, desiredYaw);
    state.yaw += diff * (1 - Math.exp(-safeDt * 10));
  } else if (celebrationPhase === 'celebrating') {
    // Turn cheerfully back toward the viewer (+Z) while clasping hands in joy (matches reference image #2!)
    const diff = shortestAngleDiff(state.yaw, 0);
    state.yaw += diff * (1 - Math.exp(-safeDt * 7.5));
  }
  state.bankRoll += (targetBank - state.bankRoll) * (1 - Math.exp(-safeDt * 12));

  // --- 4. Jump trigger (coyote + buffer) & asymmetric gravity ---
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = JUMP_VELOCITY;
    state.isGrounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    // Playful takeoff stretch
    state.squashX = 0.9;
    state.squashY = 1.14;
    state.squashZ = 0.9;
  }

  const groundY = getGroundHeight(state.x, state.z);
  if (!state.isGrounded) {
    const g = state.vy < 0 ? GRAVITY * FALL_GRAVITY_MULT : GRAVITY;
    state.vy += g * safeDt;
    state.y += state.vy * safeDt;

    if (state.y <= groundY) {
      state.y = groundY;
      state.vy = 0;
      state.isGrounded = true;
      state.justLanded = true;
      // Soft cartoon landing squash
      state.squashX = 1.12;
      state.squashY = 0.86;
      state.squashZ = 1.12;
      // Immediately honor jump buffered just prior to touchdown!
      if (state.jumpBufferTimer > 0) {
        state.vy = JUMP_VELOCITY;
        state.isGrounded = false;
        state.coyoteTimer = 0;
        state.jumpBufferTimer = 0;
        state.squashX = 0.9;
        state.squashY = 1.14;
        state.squashZ = 0.9;
      }
    }
  } else {
    // Hug gentle coastal sand slope smoothly when grounded
    state.y = groundY;
    state.vy = 0;
  }

  // --- 5. Spring-damped squash & stretch recovery ---
  const squashRecover = 1 - Math.exp(-safeDt * 14);
  state.squashX += (1 - state.squashX) * squashRecover;
  state.squashY += (1 - state.squashY) * squashRecover;
  state.squashZ += (1 - state.squashZ) * squashRecover;

  // --- 6. Footstep dust cadence ---
  if (state.isGrounded && horizSpeed > 0.7) {
    state.stepAccum += horizSpeed * safeDt;
    if (state.stepAccum >= 1.35) {
      state.stepAccum = 0;
      state.stepDustEvent = true;
    }
  } else {
    state.stepAccum = 0;
  }

  // --- 7. Animation state selection (movement always overrides Celebrate immediately!) ---
  if (!state.isGrounded) {
    state.animState = 'Jump';
    state.walkSpeedScale = 1;
  } else if (horizSpeed > 0.22 || inputMag > 0.08) {
    state.animState = 'Walk';
    state.walkSpeedScale = Math.max(0.65, Math.min(1.65, (horizSpeed / MAX_MOVE_SPEED) * 1.45));
  } else if (celebrationPhase === 'celebrating') {
    state.animState = 'Celebrate';
    state.walkSpeedScale = 1;
  } else {
    state.animState = 'Idle';
    state.walkSpeedScale = 1;
  }
}
