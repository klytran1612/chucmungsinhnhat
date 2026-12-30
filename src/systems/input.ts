/**
 * Zero-GC shared mutable input state consumed inside R3F useFrame.
 * Combines keyboard (WASD/Arrows/Space/E), virtual joystick, touch jump, and coalesced orbit/pinch.
 */
export interface SharedInputState {
  joyX: number;
  joyY: number;
  keys: Record<string, boolean>;
  jumpQueued: boolean;
  actionQueued: boolean;
  orbitDragging: boolean;
  pendingYawDelta: number;
  pendingPitchDelta: number;
  pendingZoomDelta: number;
  swipeVelYaw: number;
  swipeVelPitch: number;
  lastSwipeTs: number;
  userTouchedCamera: boolean;
}

export const inputState: SharedInputState = {
  joyX: 0,
  joyY: 0,
  keys: {},
  jumpQueued: false,
  actionQueued: false,
  orbitDragging: false,
  pendingYawDelta: 0,
  pendingPitchDelta: 0,
  pendingZoomDelta: 0,
  swipeVelYaw: 0,
  swipeVelPitch: 0,
  lastSwipeTs: 0,
  userTouchedCamera: false,
};

export function queueJump(): void {
  inputState.jumpQueued = true;
}

export function consumeJump(): boolean {
  if (!inputState.jumpQueued) return false;
  inputState.jumpQueued = false;
  return true;
}

export function queueCandleAction(): void {
  inputState.actionQueued = true;
}

export function consumeCandleAction(): boolean {
  if (!inputState.actionQueued) return false;
  inputState.actionQueued = false;
  return true;
}

export function getBlendedMoveInput(out: { x: number; y: number }): void {
  let x = inputState.joyX;
  let y = inputState.joyY;
  const k = inputState.keys;
  if (k['KeyW'] || k['ArrowUp']) y -= 1;
  if (k['KeyS'] || k['ArrowDown']) y += 1;
  if (k['KeyA'] || k['ArrowLeft']) x -= 1;
  if (k['KeyD'] || k['ArrowRight']) x += 1;

  const mag = Math.hypot(x, y);
  if (mag > 1) {
    out.x = x / mag;
    out.y = y / mag;
  } else {
    out.x = x;
    out.y = y;
  }
}

export function resetInputState(): void {
  inputState.joyX = 0;
  inputState.joyY = 0;
  for (const key of Object.keys(inputState.keys)) {
    inputState.keys[key] = false;
  }
  inputState.jumpQueued = false;
  inputState.actionQueued = false;
  inputState.orbitDragging = false;
  inputState.pendingYawDelta = 0;
  inputState.pendingPitchDelta = 0;
  inputState.pendingZoomDelta = 0;
  inputState.swipeVelYaw = 0;
  inputState.swipeVelPitch = 0;
  inputState.userTouchedCamera = false;
}
