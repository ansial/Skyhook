import {
  ARENA_HALF_SIZE,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
} from './arenaData.ts';
import type {
  ArenaBox,
  ArenaRamp,
  GrapplePoint,
  InputState,
  PlayerState,
  RayHit,
  Vec3,
} from './types.ts';

export const GRAVITY = 28.0;
export const JUMP_VELOCITY = 13.8;
export const GROUND_MAX_SPEED = 14.5;
export const GROUND_ACCEL = 95.0;
export const GROUND_FRICTION = 10.5;
export const AIR_ACCEL = 32.0;
export const AIR_MAX_WISH_SPEED = 11.0;

export const GRAPPLE_MAX_RANGE = 60.0;
export const GRAPPLE_PULL_ACCEL = 40.0;
export const GRAPPLE_UP_ASSIST = 9.8;
export const GRAPPLE_MAX_SPEED = 34.0;
export const GRAPPLE_COOLDOWN = 0.25;
export const GRAPPLE_RELEASE_LIFT = 2.4;

export function createInitialPlayer(spawn: {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}): PlayerState {
  const hpBits = new Uint8Array(1);
  hpBits[0] = 200;
  return {
    pos: { x: spawn.x, y: spawn.y, z: spawn.z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: spawn.yaw,
    pitch: spawn.pitch,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    grapple: {
      active: false,
      point: null,
      cooldown: 0,
      maxLength: 0,
      wasAirborneDetachTimer: 0,
    },
    hpBits,
    maxHp: 200,
    scoped: false,
    ammo: 10,
    maxAmmo: 10,
    reloading: false,
    reloadTimer: 0,
    boltTimer: 0,
    recoilPitch: 0,
  };
}

export function getLookDirection(yaw: number, pitch: number): Vec3 {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp,
  };
}

export function raycastBoxes(
  origin: Vec3,
  dir: Vec3,
  boxes: ArenaBox[],
  maxDistance: number,
  requireGrappleable = false
): RayHit | null {
  let closest: RayHit | null = null;
  let bestDist = maxDistance;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (requireGrappleable && b.grappleable === false) continue;

    let tmin = 0;
    let tmax = bestDist;
    let hitNormalX = 0;
    let hitNormalY = 0;
    let hitNormalZ = 0;

    // X slab
    if (Math.abs(dir.x) < 1e-7) {
      if (origin.x < b.minX || origin.x > b.maxX) continue;
    } else {
      const invD = 1 / dir.x;
      let t1 = (b.minX - origin.x) * invD;
      let t2 = (b.maxX - origin.x) * invD;
      let nx = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nx = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNormalX = nx;
        hitNormalY = 0;
        hitNormalZ = 0;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(dir.y) < 1e-7) {
      if (origin.y < b.minY || origin.y > b.maxY) continue;
    } else {
      const invD = 1 / dir.y;
      let t1 = (b.minY - origin.y) * invD;
      let t2 = (b.maxY - origin.y) * invD;
      let ny = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        ny = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNormalX = 0;
        hitNormalY = ny;
        hitNormalZ = 0;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dir.z) < 1e-7) {
      if (origin.z < b.minZ || origin.z > b.maxZ) continue;
    } else {
      const invD = 1 / dir.z;
      let t1 = (b.minZ - origin.z) * invD;
      let t2 = (b.maxZ - origin.z) * invD;
      let nz = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nz = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNormalX = 0;
        hitNormalY = 0;
        hitNormalZ = nz;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    if (tmin > 0.2 && tmin < bestDist) {
      bestDist = tmin;
      closest = {
        distance: tmin,
        point: {
          x: origin.x + dir.x * tmin,
          y: origin.y + dir.y * tmin,
          z: origin.z + dir.z * tmin,
        },
        normal: { x: hitNormalX, y: hitNormalY, z: hitNormalZ },
        boxId: b.id,
      };
    }
  }

  return closest;
}

/**
 * Finds the best grapple anchor along the player's aim ray.
 * Prioritizes magnetic sky rings within a narrow aim cone (dot >= 0.965),
 * falling back to any solid grappleable surface box hit.
 */
export function findGrappleTarget(
  eyeOrigin: Vec3,
  aimDir: Vec3,
  grapplePoints: GrapplePoint[],
  boxes: ArenaBox[],
  maxRange = GRAPPLE_MAX_RANGE
): Vec3 | null {
  let bestPoint: Vec3 | null = null;
  let bestScore = -1;

  for (let i = 0; i < grapplePoints.length; i++) {
    const gp = grapplePoints[i];
    const dx = gp.x - eyeOrigin.x;
    const dy = gp.y - eyeOrigin.y;
    const dz = gp.z - eyeOrigin.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 2.5 || dist > maxRange) continue;

    const dot = (dx * aimDir.x + dy * aimDir.y + dz * aimDir.z) / dist;
    if (dot >= 0.965) {
      // Check line of sight isn't blocked right in front of the player
      const block = raycastBoxes(eyeOrigin, { x: dx / dist, y: dy / dist, z: dz / dist }, boxes, dist - gp.radius, false);
      if (!block && dot > bestScore) {
        bestScore = dot;
        bestPoint = { x: gp.x, y: gp.y, z: gp.z };
      }
    }
  }

  if (bestPoint) return bestPoint;

  const boxHit = raycastBoxes(eyeOrigin, aimDir, boxes, maxRange, true);
  if (boxHit) return boxHit.point;

  // Allow grappling onto outer terrain/floor if aimed downward? Only above ground ledges & blocks
  return null;
}

export function getRampSurfaceY(x: number, z: number, ramp: ArenaRamp): number | null {
  if (x < ramp.minX || x > ramp.maxX || z < ramp.minZ || z > ramp.maxZ) {
    return null;
  }
  let t = 0;
  switch (ramp.highSide) {
    case 'north':
      t = (ramp.maxZ - z) / (ramp.maxZ - ramp.minZ);
      break;
    case 'south':
      t = (z - ramp.minZ) / (ramp.maxZ - ramp.minZ);
      break;
    case 'east':
      t = (x - ramp.minX) / (ramp.maxX - ramp.minX);
      break;
    case 'west':
      t = (ramp.maxX - x) / (ramp.maxX - ramp.minX);
      break;
  }
  t = Math.max(0, Math.min(1, t));
  return ramp.lowY + (ramp.highY - ramp.lowY) * t;
}

export interface PhysicsStepResult {
  jumped: boolean;
  landed: boolean;
  grappleAttached: boolean;
  grappleDetached: boolean;
}

export function stepPlayerPhysics(
  player: PlayerState,
  input: InputState,
  boxes: ArenaBox[],
  ramps: ArenaRamp[],
  grapplePoints: GrapplePoint[],
  dt: number
): PhysicsStepResult {
  const result: PhysicsStepResult = {
    jumped: false,
    landed: false,
    grappleAttached: false,
    grappleDetached: false,
  };

  if (player.grapple.cooldown > 0) {
    player.grapple.cooldown = Math.max(0, player.grapple.cooldown - dt);
  }
  if (player.grapple.wasAirborneDetachTimer > 0) {
    player.grapple.wasAirborneDetachTimer = Math.max(0, player.grapple.wasAirborneDetachTimer - dt);
  }

  // Update coyote & jump buffer timers
  if (player.grounded) {
    player.coyoteTimer = 0.12;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = 0.12;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // Movement wish direction on XZ plane from yaw
  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);

  const moveForward = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const moveRight = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  let wishX = forwardX * moveForward + rightX * moveRight;
  let wishZ = forwardZ * moveForward + rightZ * moveRight;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 0.001) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  // === SPACEBAR DUAL-ROLE: JUMP ON GROUND, GRAPPLE IN AIR ===
  const canJump = player.grounded || player.coyoteTimer > 0;

  if (canJump && player.jumpBufferTimer > 0) {
    player.vel.y = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    result.jumped = true;
  } else if (!player.grounded && player.coyoteTimer <= 0) {
    // Player is genuinely airborne: Space activates & holds the Grapple Hook!
    if (
      (input.jumpJustPressed || (input.jumpHeld && !player.grapple.active)) &&
      player.grapple.cooldown <= 0 &&
      !player.grapple.active
    ) {
      // Only attach automatically on jumpHeld if it's a fresh press while airborne,
      // OR if jumpJustPressed happened in the air. (Prevents auto-grappling on the same jump press!)
      if (input.jumpJustPressed) {
        const eyeOrigin: Vec3 = {
          x: player.pos.x,
          y: player.pos.y + PLAYER_EYE_HEIGHT,
          z: player.pos.z,
        };
        const aimDir = getLookDirection(player.yaw, player.pitch);
        const target = findGrappleTarget(eyeOrigin, aimDir, grapplePoints, boxes);
        if (target) {
          player.grapple.active = true;
          player.grapple.point = target;
          const dist = Math.hypot(
            target.x - player.pos.x,
            target.y - (player.pos.y + 1.0),
            target.z - player.pos.z
          );
          player.grapple.maxLength = dist;
          // Balanced initial impulse toward hook (snappy launch without jarring whip)
          const nx = (target.x - player.pos.x) / Math.max(0.01, dist);
          const ny = (target.y - (player.pos.y + 1.0)) / Math.max(0.01, dist);
          const nz = (target.z - player.pos.z) / Math.max(0.01, dist);
          player.vel.x += nx * 5.5;
          player.vel.y = Math.max(player.vel.y + 3.2, ny * 8.5 + 2.5);
          player.vel.z += nz * 5.5;
          result.grappleAttached = true;
        }
      }
    }

    // Release Space or reached anchor -> detach cleanly preserving momentum
    if (player.grapple.active && (!input.jumpHeld || input.jumpJustReleased)) {
      player.grapple.active = false;
      player.grapple.point = null;
      player.grapple.cooldown = GRAPPLE_COOLDOWN;
      player.grapple.wasAirborneDetachTimer = 1.6;
      player.vel.y += GRAPPLE_RELEASE_LIFT;
      result.grappleDetached = true;
    }
  }

  // If player touches ground while grapple was active, auto-detach
  if (player.grounded && player.grapple.active) {
    player.grapple.active = false;
    player.grapple.point = null;
    player.grapple.cooldown = GRAPPLE_COOLDOWN;
    result.grappleDetached = true;
  }

  // Horizontal ground/air acceleration
  if (player.grounded) {
    // Apply ground friction
    const speed = Math.hypot(player.vel.x, player.vel.z);
    if (speed > 0.001) {
      const drop = speed * GROUND_FRICTION * dt;
      const newSpeed = Math.max(0, speed - drop) / speed;
      player.vel.x *= newSpeed;
      player.vel.z *= newSpeed;
    }

    // Ground acceleration
    const targetSpeed = player.scoped ? GROUND_MAX_SPEED * 0.58 : GROUND_MAX_SPEED;
    const currentProj = player.vel.x * wishX + player.vel.z * wishZ;
    const addSpeed = targetSpeed - currentProj;
    if (addSpeed > 0) {
      const accelSpeed = Math.min(GROUND_ACCEL * dt, addSpeed);
      player.vel.x += accelSpeed * wishX;
      player.vel.z += accelSpeed * wishZ;
    }
  } else {
    // Air strafe acceleration (preserves high grapple momentum!)
    const currentProj = player.vel.x * wishX + player.vel.z * wishZ;
    const addSpeed = AIR_MAX_WISH_SPEED - currentProj;
    if (addSpeed > 0) {
      const accelSpeed = Math.min(AIR_ACCEL * dt, addSpeed);
      player.vel.x += accelSpeed * wishX;
      player.vel.z += accelSpeed * wishZ;
    }

    // Grapple tether pull & swing physics
    if (player.grapple.active && player.grapple.point) {
      const gp = player.grapple.point;
      const dx = gp.x - player.pos.x;
      const dy = gp.y - (player.pos.y + 1.0);
      const dz = gp.z - player.pos.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist < 2.3) {
        // Reached grapple anchor -> pop over ledge and detach
        player.grapple.active = false;
        player.grapple.point = null;
        player.grapple.cooldown = GRAPPLE_COOLDOWN;
        player.grapple.wasAirborneDetachTimer = 1.6;
        player.vel.y = Math.max(player.vel.y, 7.5);
        result.grappleDetached = true;
      } else {
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;

        // Scoping mid-grapple slows pull slightly for steadier aerial hangtime aim
        const pullScale = player.scoped ? 0.62 : 1.0;
        const maxSpeed = player.scoped ? GRAPPLE_MAX_SPEED * 0.72 : GRAPPLE_MAX_SPEED;

        player.vel.x += nx * GRAPPLE_PULL_ACCEL * pullScale * dt;
        player.vel.y += (ny * GRAPPLE_PULL_ACCEL * pullScale + GRAPPLE_UP_ASSIST) * dt;
        player.vel.z += nz * GRAPPLE_PULL_ACCEL * pullScale * dt;

        // Smooth air-steering influence while swinging
        player.vel.x += wishX * 14.0 * dt;
        player.vel.z += wishZ * 14.0 * dt;

        // Cap total speed cleanly
        const totalSpeed = Math.hypot(player.vel.x, player.vel.y, player.vel.z);
        if (totalSpeed > maxSpeed) {
          const scale = maxSpeed / totalSpeed;
          player.vel.x *= scale;
          player.vel.y *= scale;
          player.vel.z *= scale;
        }
      }
    }

    // Gravity (extra hangtime glide when scoping mid-air)
    const gravScale = player.grapple.active
      ? player.scoped
        ? 0.42
        : 0.55
      : player.scoped
        ? 0.78
        : 1.0;
    player.vel.y -= GRAVITY * gravScale * dt;
  }

  // Integrate position with AABB + Ramp collision resolution
  const wasGrounded = player.grounded;

  // Track which ramps the player is currently on/above before horizontal movement
  const wasOnRamp = ramps.map((r) => {
    const surf = getRampSurfaceY(player.pos.x, player.pos.z, r);
    return surf !== null && player.pos.y >= surf - 0.45;
  });

  // Move X
  player.pos.x += player.vel.x * dt;
  resolveHorizontalCollisions(player, boxes, 'x');
  resolveRampHorizontalCollisions(player, ramps, wasOnRamp);

  // Move Z
  player.pos.z += player.vel.z * dt;
  resolveHorizontalCollisions(player, boxes, 'z');
  resolveRampHorizontalCollisions(player, ramps, wasOnRamp);

  // Clamp inside outer arena perimeter
  const bound = ARENA_HALF_SIZE - PLAYER_RADIUS - 0.1;
  if (player.pos.x < -bound) {
    player.pos.x = -bound;
    if (player.vel.x < 0) player.vel.x = 0;
  } else if (player.pos.x > bound) {
    player.pos.x = bound;
    if (player.vel.x > 0) player.vel.x = 0;
  }
  if (player.pos.z < -bound) {
    player.pos.z = -bound;
    if (player.vel.z < 0) player.vel.z = 0;
  } else if (player.pos.z > bound) {
    player.pos.z = bound;
    if (player.vel.z > 0) player.vel.z = 0;
  }

  // Move Y (with swept ceiling/floor checks so high grapple/fall speeds never tunnel)
  const prevPosY = player.pos.y;
  player.pos.y += player.vel.y * dt;
  let newGrounded = false;

  // Check box ceilings & floors
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      player.pos.x + PLAYER_RADIUS > b.minX &&
      player.pos.x - PLAYER_RADIUS < b.maxX &&
      player.pos.z + PLAYER_RADIUS > b.minZ &&
      player.pos.z - PLAYER_RADIUS < b.maxZ
    ) {
      // Landing on top of box
      if (
        player.vel.y <= 0 &&
        player.pos.y <= b.maxY &&
        (prevPosY >= b.maxY - 0.25 || player.pos.y >= b.maxY - 1.2)
      ) {
        player.pos.y = b.maxY;
        player.vel.y = 0;
        newGrounded = true;
      } else if (
        // Hitting head on underside of bridge/tower/catwalk
        player.vel.y > 0 &&
        player.pos.y + PLAYER_HEIGHT > b.minY &&
        player.pos.y < b.minY &&
        (prevPosY + PLAYER_HEIGHT <= b.minY + 0.25 ||
          player.pos.y + PLAYER_HEIGHT < b.minY + 1.0)
      ) {
        player.pos.y = b.minY - PLAYER_HEIGHT;
        player.vel.y = -1.0;
      }
    }
  }

  // Check ramps (smooth slope traversal)
  for (let i = 0; i < ramps.length; i++) {
    const ramp = ramps[i];
    const rampY = getRampSurfaceY(player.pos.x, player.pos.z, ramp);
    if (rampY !== null) {
      if (
        player.vel.y <= 1.5 &&
        player.pos.y <= rampY + 0.35 &&
        (prevPosY >= rampY - 0.25 || player.pos.y >= rampY - 1.1)
      ) {
        player.pos.y = rampY;
        if (player.vel.y < 0) player.vel.y = 0;
        newGrounded = true;
      }
    }
  }

  // Safety floor clamp at y = 0
  if (player.pos.y < 0) {
    player.pos.y = 0;
    player.vel.y = 0;
    newGrounded = true;
  }

  player.grounded = newGrounded;
  if (!wasGrounded && newGrounded) {
    result.landed = true;
  }

  return result;
}

function resolveRampHorizontalCollisions(
  player: PlayerState,
  ramps: ArenaRamp[],
  wasOnRamp: boolean[]
): void {
  for (let i = 0; i < ramps.length; i++) {
    if (wasOnRamp[i]) continue;
    const r = ramps[i];
    if (player.pos.y + PLAYER_HEIGHT <= r.lowY + 0.05) continue;

    if (
      player.pos.x + PLAYER_RADIUS > r.minX &&
      player.pos.x - PLAYER_RADIUS < r.maxX &&
      player.pos.z + PLAYER_RADIUS > r.minZ &&
      player.pos.z - PLAYER_RADIUS < r.maxZ
    ) {
      const cx = Math.max(r.minX, Math.min(r.maxX, player.pos.x));
      const cz = Math.max(r.minZ, Math.min(r.maxZ, player.pos.z));
      const surfaceY = getRampSurfaceY(cx, cz, r);
      if (surfaceY === null || player.pos.y >= surfaceY - 0.45) {
        continue;
      }

      const penLeft = player.pos.x + PLAYER_RADIUS - r.minX;
      const penRight = r.maxX - (player.pos.x - PLAYER_RADIUS);
      const penNorth = player.pos.z + PLAYER_RADIUS - r.minZ;
      const penSouth = r.maxZ - (player.pos.z - PLAYER_RADIUS);
      const minPen = Math.min(penLeft, penRight, penNorth, penSouth);

      if (minPen === penLeft) {
        player.pos.x = r.minX - PLAYER_RADIUS;
        if (player.vel.x > 0) player.vel.x = 0;
      } else if (minPen === penRight) {
        player.pos.x = r.maxX + PLAYER_RADIUS;
        if (player.vel.x < 0) player.vel.x = 0;
      } else if (minPen === penNorth) {
        player.pos.z = r.minZ - PLAYER_RADIUS;
        if (player.vel.z > 0) player.vel.z = 0;
      } else {
        player.pos.z = r.maxZ + PLAYER_RADIUS;
        if (player.vel.z < 0) player.vel.z = 0;
      }
    }
  }
}

function resolveHorizontalCollisions(
  player: PlayerState,
  boxes: ArenaBox[],
  axis: 'x' | 'z'
): void {
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    // Vertical overlap check (allow stepping up 0.45m curbs cleanly)
    if (
      player.pos.y + PLAYER_HEIGHT <= b.minY + 0.05 ||
      player.pos.y >= b.maxY - 0.45
    ) {
      continue;
    }

    if (
      player.pos.x + PLAYER_RADIUS > b.minX &&
      player.pos.x - PLAYER_RADIUS < b.maxX &&
      player.pos.z + PLAYER_RADIUS > b.minZ &&
      player.pos.z - PLAYER_RADIUS < b.maxZ
    ) {
      if (axis === 'x') {
        if (player.vel.x > 0) {
          player.pos.x = b.minX - PLAYER_RADIUS;
        } else if (player.vel.x < 0) {
          player.pos.x = b.maxX + PLAYER_RADIUS;
        } else {
          // Push out along nearest edge
          const dMin = Math.abs(player.pos.x - b.minX);
          const dMax = Math.abs(b.maxX - player.pos.x);
          player.pos.x = dMin < dMax ? b.minX - PLAYER_RADIUS : b.maxX + PLAYER_RADIUS;
        }
        player.vel.x = 0;
      } else {
        if (player.vel.z > 0) {
          player.pos.z = b.minZ - PLAYER_RADIUS;
        } else if (player.vel.z < 0) {
          player.pos.z = b.maxZ + PLAYER_RADIUS;
        } else {
          const dMin = Math.abs(player.pos.z - b.minZ);
          const dMax = Math.abs(b.maxZ - player.pos.z);
          player.pos.z = dMin < dMax ? b.minZ - PLAYER_RADIUS : b.maxZ + PLAYER_RADIUS;
        }
        player.vel.z = 0;
      }
    }
  }
}
