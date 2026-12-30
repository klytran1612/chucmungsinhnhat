import { WORLD_LAYOUT } from '../config/birthday';

export interface CircleCollider {
  readonly kind: 'circle';
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface BoxCollider {
  readonly kind: 'box';
  readonly x: number;
  readonly z: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly rotY?: number;
}

export type WorldCollider = CircleCollider | BoxCollider;

export const WORLD_COLLIDERS: readonly WorldCollider[] = [
  // Birthday banquet table + front gift fringe
  {
    kind: 'box',
    x: WORLD_LAYOUT.tablePos[0],
    z: WORLD_LAYOUT.tablePos[2],
    halfW: 1.08,
    halfD: 0.54,
  },
  // Left & right gift clusters tucked by table sides
  { kind: 'circle', x: -1.48, z: -1.25, radius: 0.52 },
  { kind: 'circle', x: 1.48, z: -1.28, radius: 0.44 },
  // Three giant seated teddy bears
  { kind: 'circle', x: WORLD_LAYOUT.bearPositions[0][0], z: WORLD_LAYOUT.bearPositions[0][2], radius: 0.56 },
  { kind: 'circle', x: WORLD_LAYOUT.bearPositions[1][0], z: WORLD_LAYOUT.bearPositions[1][2], radius: 0.66 },
  { kind: 'circle', x: WORLD_LAYOUT.bearPositions[2][0], z: WORLD_LAYOUT.bearPositions[2][2], radius: 0.56 },
  // Bamboo arch wooden posts
  { kind: 'circle', x: -WORLD_LAYOUT.archWidth * 0.5, z: WORLD_LAYOUT.archPos[2], radius: 0.22 },
  { kind: 'circle', x: WORLD_LAYOUT.archWidth * 0.5, z: WORLD_LAYOUT.archPos[2], radius: 0.22 },
  // Wooden photo easel (oriented box)
  {
    kind: 'box',
    x: WORLD_LAYOUT.easelPos[0],
    z: WORLD_LAYOUT.easelPos[2],
    halfW: 0.56,
    halfD: 0.42,
    rotY: WORLD_LAYOUT.easelRotY,
  },
  // Foreground golden lanterns
  ...WORLD_LAYOUT.lanternPositions.map(
    (p): CircleCollider => ({ kind: 'circle', x: p[0], z: p[2], radius: 0.28 }),
  ),
  // 8 sleek stage cold-spark fountain machines
  ...WORLD_LAYOUT.sparkMachinePositions.map(
    (s): CircleCollider => ({ kind: 'circle', x: s.pos[0], z: s.pos[2], radius: 0.22 }),
  ),
  // Palm tree trunks framing the beach
  ...WORLD_LAYOUT.palmPositions.map(
    (p): CircleCollider => ({ kind: 'circle', x: p[0], z: p[1], radius: 0.44 }),
  ),
];

const DEFAULT_PLAYER_RADIUS = 0.32;

function resolveCircleVsBox(
  pos: { x: number; z: number },
  playerR: number,
  box: BoxCollider,
): void {
  const rot = box.rotY ?? 0;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  // Three.js +Y rotation maps local (lx, lz) -> world (lx*cos + lz*sin, -lx*sin + lz*cos)
  // Inverse (world -> local) applies -rot: (dx*cos - dz*sin, dx*sin + dz*cos)
  const dx = pos.x - box.x;
  const dz = pos.z - box.z;
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;

  const clampedX = Math.max(-box.halfW, Math.min(box.halfW, lx));
  const clampedZ = Math.max(-box.halfD, Math.min(box.halfD, lz));
  const diffX = lx - clampedX;
  const diffZ = lz - clampedZ;
  const distSq = diffX * diffX + diffZ * diffZ;

  if (distSq >= playerR * playerR) return;

  let pushLx = 0;
  let pushLz = 0;
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const overlap = playerR - dist;
    pushLx = (diffX / dist) * overlap;
    pushLz = (diffZ / dist) * overlap;
  } else {
    // Center is inside box: push out along shallowest axis
    const penX = box.halfW - Math.abs(lx);
    const penZ = box.halfD - Math.abs(lz);
    if (penX < penZ) {
      pushLx = (lx >= 0 ? 1 : -1) * (penX + playerR);
    } else {
      pushLz = (lz >= 0 ? 1 : -1) * (penZ + playerR);
    }
  }

  // Rotate push vector back from local -> world (+rot)
  pos.x += pushLx * cosR + pushLz * sinR;
  pos.z += -pushLx * sinR + pushLz * cosR;
}

/**
 * Zero-GC two-pass analytical collider resolution + playable beach shoreline clamp.
 * Runs horizontally regardless of player altitude y (prevents airborne escape).
 */
export function resolvePlayerCollisions(
  pos: { x: number; y: number; z: number },
  playerRadius = DEFAULT_PLAYER_RADIUS,
): void {
  const maxR = WORLD_LAYOUT.playableRadius;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < WORLD_COLLIDERS.length; i++) {
      const col = WORLD_COLLIDERS[i];
      if (col.kind === 'circle') {
        const dx = pos.x - col.x;
        const dz = pos.z - col.z;
        const minDist = col.radius + playerRadius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = (minDist - dist) / dist;
            pos.x += dx * push;
            pos.z += dz * push;
          } else {
            pos.z += minDist;
          }
        }
      } else {
        resolveCircleVsBox(pos, playerRadius, col);
      }
    }

    // Clamp cleanly inside shallow turquoise water perimeter
    const rSq = pos.x * pos.x + pos.z * pos.z;
    if (rSq > maxR * maxR) {
      const r = Math.sqrt(rSq);
      const scale = maxR / r;
      pos.x *= scale;
      pos.z *= scale;
    }
  }
}

/**
 * Samples ray from camera look target to desired camera position against tall stage props
 * so the camera pulls in softly rather than clipping inside the table, easel, or giant bears.
 */
export function computeCameraObstructionDist(
  target: { x: number; y: number; z: number },
  camPos: { x: number; y: number; z: number },
  desiredDist: number,
): number {
  const dx = camPos.x - target.x;
  const dy = camPos.y - target.y;
  const dz = camPos.z - target.z;
  const steps = 6;
  const minDist = 1.8;

  for (let s = 2; s <= steps; s++) {
    const t = s / steps;
    const sx = target.x + dx * t;
    const sy = target.y + dy * t;
    const sz = target.z + dz * t;
    if (sy > 1.75) continue;

    // Check against primary solid props (table, bears, easel)
    for (let i = 0; i < 9; i++) {
      const col = WORLD_COLLIDERS[i];
      if (!col) continue;
      if (col.kind === 'circle') {
        const cx = sx - col.x;
        const cz = sz - col.z;
        const rad = col.radius + 0.25;
        if (cx * cx + cz * cz < rad * rad) {
          return Math.max(minDist, desiredDist * ((s - 1) / steps));
        }
      } else {
        const rot = col.rotY ?? 0;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        const rx = (sx - col.x) * cosR - (sz - col.z) * sinR;
        const rz = (sx - col.x) * sinR + (sz - col.z) * cosR;
        if (Math.abs(rx) < col.halfW + 0.22 && Math.abs(rz) < col.halfD + 0.22) {
          return Math.max(minDist, desiredDist * ((s - 1) / steps));
        }
      }
    }
  }
  return desiredDist;
}
