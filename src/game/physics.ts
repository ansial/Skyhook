import {
  ARENA_HALF_SIZE,
  getPostureEyeHeight,
  PLAYER_CROUCH_HEIGHT,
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
export const CROUCH_MAX_SPEED = 7.2;
export const GROUND_ACCEL = 95.0;
export const GROUND_FRICTION = 10.5;
export const AIR_ACCEL = 32.0;
export const AIR_MAX_WISH_SPEED = 11.0;

export const SLIDE_TRIGGER_SPEED = 7.5;
export const SLIDE_BOOST_SPEED = 22.5;
export const SLIDE_MAX_SPEED = 30.0;
export const SLIDE_DURATION = 0.72;
export const SLIDE_FRICTION = 2.6;
export const SLIDE_COOLDOWN = 0.35;
export const SLIDE_JUMP_SPEED_BONUS = 2.2;

export const GRAPPLE_MAX_RANGE = 60.0;
export const GRAPPLE_PULL_ACCEL = 44.0;
export const GRAPPLE_UP_ASSIST = 10.5;
export const GRAPPLE_MAX_SPEED = 36.0;
export const GRAPPLE_COOLDOWN = 0.25;
export const GRAPPLE_RELEASE_LIFT = 3.2;
export const GRAPPLE_REEL_RATE = 16.0;
export const GRAPPLE_TENSION_STIFFNESS = 38.0;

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
    crouching: false,
    sliding: false,
    slideTimer: 0,
    slideCooldown: 0,
    slideDir: { x: -Math.sin(spawn.yaw), y: 0, z: -Math.cos(spawn.yaw) },
    eyeHeight: PLAYER_EYE_HEIGHT,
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
  maxRange = GRAPPLE_MAX_RANGE,
  ringMinDot = 0.965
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
    if (dot >= ringMinDot) {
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
  if (boxHit) {
    if (boxHit.boxId.startsWith('deck-')) {
      // On the surface looking down at the deck floor, ignore top-face floor hits
      if (boxHit.normal.y > 0.5 && eyeOrigin.y > 0.2) {
        return null;
      }
      // Underground looking at a shaft/hatch opening edge -> hook the top lip to vault onto the surface
      if (Math.abs(boxHit.normal.y) < 0.5 && eyeOrigin.y <= 0.2) {
        return {
          x: boxHit.point.x - boxHit.normal.x * 0.45,
          y: Math.max(boxHit.point.y, 1.25),
          z: boxHit.point.z - boxHit.normal.z * 0.45,
        };
      }
    }
    return boxHit.point;
  }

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
  slid: boolean;
  grappleAttached: boolean;
  grappleDetached: boolean;
}

export function hasHeadroomToStand(player: PlayerState, boxes: ArenaBox[]): boolean {
  const standTop = player.pos.y + PLAYER_HEIGHT;
  const crouchTop = player.pos.y + PLAYER_CROUCH_HEIGHT - 0.05;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      player.pos.x + PLAYER_RADIUS > b.minX &&
      player.pos.x - PLAYER_RADIUS < b.maxX &&
      player.pos.z + PLAYER_RADIUS > b.minZ &&
      player.pos.z - PLAYER_RADIUS < b.maxZ &&
      b.minY < standTop &&
      b.maxY > crouchTop &&
      b.minY >= player.pos.y + 0.35
    ) {
      return false;
    }
  }
  return true;
}

function initiateSlide(
  player: PlayerState,
  wishX: number,
  wishZ: number,
  wishLen: number
): boolean {
  const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
  if (player.slideCooldown > 0 || horizSpeed < SLIDE_TRIGGER_SPEED) {
    return false;
  }

  let dirX = player.vel.x;
  let dirZ = player.vel.z;
  let dirLen = horizSpeed;
  if (wishLen > 0.001 && horizSpeed < 10.5) {
    dirX = wishX;
    dirZ = wishZ;
    dirLen = wishLen;
  }
  if (dirLen < 0.001) {
    dirX = -Math.sin(player.yaw);
    dirZ = -Math.cos(player.yaw);
    dirLen = 1;
  }
  dirX /= dirLen;
  dirZ /= dirLen;

  const boostSpeed = Math.min(
    SLIDE_MAX_SPEED,
    Math.max(SLIDE_BOOST_SPEED, horizSpeed + 3.2)
  );
  player.vel.x = dirX * boostSpeed;
  player.vel.z = dirZ * boostSpeed;
  player.slideDir = { x: dirX, y: 0, z: dirZ };
  player.sliding = true;
  player.crouching = true;
  player.slideTimer = SLIDE_DURATION;
  return true;
}

export function stepPlayerPhysics(
  player: PlayerState,
  input: InputState,
  boxes: ArenaBox[],
  ramps: ArenaRamp[],
  grapplePoints: GrapplePoint[],
  dt: number,
  minFloorY = 0
): PhysicsStepResult {
  const result: PhysicsStepResult = {
    jumped: false,
    landed: false,
    slid: false,
    grappleAttached: false,
    grappleDetached: false,
  };

  if (player.grapple.cooldown > 0) {
    player.grapple.cooldown = Math.max(0, player.grapple.cooldown - dt);
  }
  if (player.grapple.wasAirborneDetachTimer > 0) {
    player.grapple.wasAirborneDetachTimer = Math.max(0, player.grapple.wasAirborneDetachTimer - dt);
  }
  if (player.slideCooldown > 0) {
    player.slideCooldown = Math.max(0, player.slideCooldown - dt);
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

  const hasAnalog =
    input.analogX !== undefined &&
    input.analogY !== undefined &&
    (Math.abs(input.analogX) > 0.01 || Math.abs(input.analogY) > 0.01);
  const moveForward = hasAnalog
    ? input.analogY!
    : (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const moveRight = hasAnalog
    ? input.analogX!
    : (input.right ? 1 : 0) - (input.left ? 1 : 0);

  let wishX = forwardX * moveForward + rightX * moveRight;
  let wishZ = forwardZ * moveForward + rightZ * moveRight;
  const wishLen = Math.hypot(wishX, wishZ);
  const rawInputMag = hasAnalog ? Math.min(1, Math.hypot(moveForward, moveRight)) : 1;
  const analogSpeedScale = !hasAnalog
    ? 1
    : rawInputMag >= 0.72
      ? 1
      : 0.35 + (rawInputMag / 0.72) * 0.65;
  if (wishLen > 0.001) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  // === CROUCH & SLIDE STATE TRANSITIONS ===
  if (player.sliding) {
    player.slideTimer -= dt;
    const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
    if (!player.grounded || !input.crouchHeld || player.slideTimer <= 0 || horizSpeed < 5.8) {
      player.sliding = false;
      player.slideCooldown = SLIDE_COOLDOWN;
    } else if (wishLen > 0.001) {
      // Subtle steering curve during slide
      const steerBlend = 1.8 * dt;
      const sx = player.slideDir.x + wishX * steerBlend;
      const sz = player.slideDir.z + wishZ * steerBlend;
      const sLen = Math.hypot(sx, sz) || 1;
      player.slideDir.x = sx / sLen;
      player.slideDir.z = sz / sLen;
      player.vel.x = player.slideDir.x * horizSpeed;
      player.vel.z = player.slideDir.z * horizSpeed;
    }
  } else if (player.grounded && input.crouchJustPressed) {
    if (initiateSlide(player, wishX, wishZ, wishLen)) {
      result.slid = true;
    }
  }

  if (player.sliding) {
    player.crouching = true;
  } else if (input.crouchHeld) {
    player.crouching = true;
  } else if (player.crouching && hasHeadroomToStand(player, boxes)) {
    player.crouching = false;
  }

  // === SPACEBAR DUAL-ROLE: JUMP ON GROUND, GRAPPLE IN AIR ===
  const canJump = player.grounded || player.coyoteTimer > 0;

  if (canJump && player.jumpBufferTimer > 0) {
    if (player.sliding) {
      // Slide-jump preserves momentum with a small forward boost
      const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
      if (horizSpeed > 0.1) {
        const boosted = Math.min(SLIDE_MAX_SPEED, horizSpeed + SLIDE_JUMP_SPEED_BONUS);
        player.vel.x = (player.vel.x / horizSpeed) * boosted;
        player.vel.z = (player.vel.z / horizSpeed) * boosted;
      }
      player.sliding = false;
      player.slideCooldown = SLIDE_COOLDOWN;
    }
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
      if (input.jumpJustPressed) {
        const eyeOrigin: Vec3 = {
          x: player.pos.x,
          y: player.pos.y + player.eyeHeight,
          z: player.pos.z,
        };
        const aimDir = getLookDirection(player.yaw, player.pitch);
        const target = findGrappleTarget(
          eyeOrigin,
          aimDir,
          grapplePoints,
          boxes,
          GRAPPLE_MAX_RANGE,
          input.grappleMinDot ?? 0.965
        );
        if (target) {
          player.grapple.active = true;
          player.grapple.point = target;
          const dist = Math.hypot(
            target.x - player.pos.x,
            target.y - (player.pos.y + 1.0),
            target.z - player.pos.z
          );
          player.grapple.maxLength = dist;
          const nx = (target.x - player.pos.x) / Math.max(0.01, dist);
          const ny = (target.y - (player.pos.y + 1.0)) / Math.max(0.01, dist);
          const nz = (target.z - player.pos.z) / Math.max(0.01, dist);
          player.vel.x += nx * 6.0;
          player.vel.y = Math.max(player.vel.y + 3.4, ny * 9.0 + 2.8);
          player.vel.z += nz * 6.0;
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
    if (player.sliding) {
      const speed = Math.hypot(player.vel.x, player.vel.z);
      if (speed > 0.001) {
        const drop = speed * SLIDE_FRICTION * dt;
        const newSpeed = Math.max(0, speed - drop) / speed;
        player.vel.x *= newSpeed;
        player.vel.z *= newSpeed;
      }
    } else {
      // Apply ground friction
      const speed = Math.hypot(player.vel.x, player.vel.z);
      if (speed > 0.001) {
        const drop = speed * GROUND_FRICTION * dt;
        const newSpeed = Math.max(0, speed - drop) / speed;
        player.vel.x *= newSpeed;
        player.vel.z *= newSpeed;
      }

      // Ground acceleration (reduced max speed when crouching or scoped)
      const baseMax = player.crouching ? CROUCH_MAX_SPEED : GROUND_MAX_SPEED;
      const targetSpeed = (player.scoped ? baseMax * 0.58 : baseMax) * analogSpeedScale;
      const currentProj = player.vel.x * wishX + player.vel.z * wishZ;
      const addSpeed = targetSpeed - currentProj;
      if (addSpeed > 0) {
        const accelSpeed = Math.min(GROUND_ACCEL * dt, addSpeed);
        player.vel.x += accelSpeed * wishX;
        player.vel.z += accelSpeed * wishZ;
      }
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

    // Grapple in-between hybrid physics: dynamic pendulum swing arc + responsive motorized winch pull
    if (player.grapple.active && player.grapple.point) {
      const gp = player.grapple.point;
      const toAnchorX = gp.x - player.pos.x;
      const toAnchorY = gp.y - (player.pos.y + 1.0);
      const toAnchorZ = gp.z - player.pos.z;
      const dist = Math.hypot(toAnchorX, toAnchorY, toAnchorZ);

      if (dist < 2.4) {
        // Reached grapple anchor -> pop over ledge and detach cleanly onto upper surfaces
        const climbingUp = toAnchorY > 0.2 || (gp.y >= 0 && player.pos.y < gp.y);
        player.grapple.active = false;
        player.grapple.point = null;
        player.grapple.cooldown = GRAPPLE_COOLDOWN;
        player.grapple.wasAirborneDetachTimer = 1.6;
        player.vel.y = Math.max(player.vel.y, climbingUp ? 9.6 : 7.8);
        result.grappleDetached = true;
      } else {
        // Unit vector pointing towards anchor
        const nx = toAnchorX / dist;
        const ny = toAnchorY / dist;
        const nz = toAnchorZ / dist;

        // Radial unit vector pointing outward from anchor
        const rx = -nx;
        const ry = -ny;
        const rz = -nz;

        // Reel in rope length smoothly while active
        const pullScale = player.scoped ? 0.65 : 1.0;
        const maxSpeed = player.scoped ? GRAPPLE_MAX_SPEED * 0.75 : GRAPPLE_MAX_SPEED;
        const reelSpeed = GRAPPLE_REEL_RATE * pullScale;
        player.grapple.maxLength = Math.max(
          2.0,
          Math.min(player.grapple.maxLength, dist) - reelSpeed * dt
        );

        // Hybrid tether constraint: balances realistic pendulum swing with responsive motorized pull
        const currentRope = Math.max(2.0, player.grapple.maxLength);
        if (dist >= currentRope) {
          // Outward radial velocity (v · r_hat)
          const radialVel = player.vel.x * rx + player.vel.y * ry + player.vel.z * rz;
          if (radialVel > 0) {
            // Remove outward radial velocity so motion curves cleanly into a pendulum arc
            player.vel.x -= rx * radialVel;
            player.vel.y -= ry * radialVel;
            player.vel.z -= rz * radialVel;

            // Slingshot conversion: redirect 65% of outward energy tangentially along trajectory
            const tanSpeed = Math.hypot(player.vel.x, player.vel.y, player.vel.z);
            if (tanSpeed > 0.05) {
              const boostFactor = (radialVel * 0.65) / tanSpeed;
              player.vel.x += player.vel.x * boostFactor;
              player.vel.y += player.vel.y * boostFactor;
              player.vel.z += player.vel.z * boostFactor;
            }
          }
          // Elastic cable tension if cable is stretched
          const stretch = dist - currentRope;
          if (stretch > 0) {
            const tensionForce = stretch * GRAPPLE_TENSION_STIFFNESS;
            player.vel.x += nx * tensionForce * dt;
            player.vel.y += ny * tensionForce * dt;
            player.vel.z += nz * tensionForce * dt;
          }
        }

        // Active inward motorized winch pull with upward assist (in-between responsive pull)
        const pullAccel = GRAPPLE_PULL_ACCEL * pullScale;
        player.vel.x += nx * pullAccel * dt;
        player.vel.y += (ny * pullAccel + GRAPPLE_UP_ASSIST) * dt;
        player.vel.z += nz * pullAccel * dt;

        // Tangential air-strafe steering influence: steer and pump swing arc
        if (wishLen > 0.001) {
          const wishRadial = wishX * rx + wishZ * rz;
          const tanWishX = wishX - rx * wishRadial;
          const tanWishZ = wishZ - rz * wishRadial;
          player.vel.x += tanWishX * 18.0 * dt;
          player.vel.z += tanWishZ * 18.0 * dt;
        }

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

  const playerHeight =
    player.crouching || player.sliding ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;

  // Move X
  player.pos.x += player.vel.x * dt;
  resolveHorizontalCollisions(player, boxes, 'x', playerHeight);
  resolveRampHorizontalCollisions(player, ramps, wasOnRamp, playerHeight);

  // Move Z
  player.pos.z += player.vel.z * dt;
  resolveHorizontalCollisions(player, boxes, 'z', playerHeight);
  resolveRampHorizontalCollisions(player, ramps, wasOnRamp, playerHeight);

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
        player.pos.y + playerHeight > b.minY &&
        player.pos.y < b.minY &&
        (prevPosY + playerHeight <= b.minY + 0.25 ||
          player.pos.y + playerHeight < b.minY + 1.0)
      ) {
        player.pos.y = b.minY - playerHeight;
        player.vel.y = -1.0;
      }
    }
  }

  // Check ramps (smooth slope traversal + downhill slide sustain)
  for (let i = 0; i < ramps.length; i++) {
    const ramp = ramps[i];
    const rampY = getRampSurfaceY(player.pos.x, player.pos.z, ramp);
    if (rampY !== null) {
      if (
        player.vel.y <= 1.5 &&
        player.pos.y <= rampY + 0.35 &&
        (prevPosY >= rampY - 0.25 || player.pos.y >= rampY - 1.1)
      ) {
        const slopeDrop = player.pos.y - rampY;
        player.pos.y = rampY;
        if (player.vel.y < 0) player.vel.y = 0;
        newGrounded = true;
        if (player.sliding && slopeDrop > 0.01) {
          const hs = Math.hypot(player.vel.x, player.vel.z);
          if (hs > 0.1) {
            const boost = Math.min(SLIDE_MAX_SPEED, hs + slopeDrop * 8.0);
            player.vel.x = (player.vel.x / hs) * boost;
            player.vel.z = (player.vel.z / hs) * boost;
          }
        }
      }
    }
  }

  // Safety floor clamp at minFloorY (supports negative underground levels like Map C)
  if (player.pos.y < minFloorY || (player.pos.y === minFloorY && player.vel.y <= 0)) {
    player.pos.y = minFloorY;
    if (player.vel.y < 0) player.vel.y = 0;
    newGrounded = true;
  }

  player.grounded = newGrounded;
  if (!wasGrounded && newGrounded) {
    result.landed = true;
    // Holding crouch while landing with momentum transitions straight into a slide
    if (input.crouchHeld && !player.sliding) {
      if (initiateSlide(player, wishX, wishZ, wishLen)) {
        result.slid = true;
      }
    }
  }

  // Smoothly interpolate camera eye height to current posture
  const targetEyeHeight = getPostureEyeHeight(player.crouching, player.sliding);
  const eyeAlpha = 1 - Math.exp(-16 * dt);
  player.eyeHeight += (targetEyeHeight - player.eyeHeight) * eyeAlpha;

  return result;
}

function resolveRampHorizontalCollisions(
  player: PlayerState,
  ramps: ArenaRamp[],
  wasOnRamp: boolean[],
  playerHeight: number
): void {
  for (let i = 0; i < ramps.length; i++) {
    if (wasOnRamp[i]) continue;
    const r = ramps[i];
    if (player.pos.y + playerHeight <= r.lowY + 0.05) continue;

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
  axis: 'x' | 'z',
  playerHeight: number
): void {
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    // Vertical overlap check (allow stepping up 0.45m curbs cleanly)
    if (
      player.pos.y + playerHeight <= b.minY + 0.05 ||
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
