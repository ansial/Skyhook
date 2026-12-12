import { CHARACTER_SCALE } from './arenaData.ts';
import { getLookDirection, raycastBoxes } from './physics.ts';
import type { ArenaBox, BotEntity, PlayerState, Vec3 } from './types.ts';

export const MAX_HEALTH = 200;
export const SNIPER_BODY_DAMAGE = 100;
export const SNIPER_HEAD_DAMAGE = 200;
export const SNIPER_BOLT_TIME = 0.72;
export const SNIPER_RELOAD_TIME = 3.5;
export const SNIPER_MAX_RANGE = 220;

export const BOT_HEAD_CENTER_Y = 1.62 * CHARACTER_SCALE;
export const BOT_HEAD_RADIUS = 0.36 * CHARACTER_SCALE;
export const BOT_BODY_RADIUS = 0.56 * CHARACTER_SCALE;
export const BOT_BODY_HEIGHT = 1.55 * CHARACTER_SCALE;

export function getTargetHitboxDimensions(
  crouching = false,
  sliding = false
): { headCenterY: number; bodyHeight: number } {
  if (sliding) {
    return {
      headCenterY: 0.82 * CHARACTER_SCALE,
      bodyHeight: 0.8 * CHARACTER_SCALE,
    };
  }
  if (crouching) {
    return {
      headCenterY: 1.05 * CHARACTER_SCALE,
      bodyHeight: 1.02 * CHARACTER_SCALE,
    };
  }
  return { headCenterY: BOT_HEAD_CENTER_Y, bodyHeight: BOT_BODY_HEIGHT };
}

export function getHealth(entity: { hpBits: Uint8Array }): number {
  return entity.hpBits[0];
}

export function setHealth(
  entity: { hpBits: Uint8Array; maxHp: number },
  value: number
): number {
  const clamped = Math.max(0, Math.min(entity.maxHp, value | 0));
  entity.hpBits[0] = clamped;
  return clamped;
}

export function damageEntity(
  entity: { hpBits: Uint8Array; maxHp: number },
  amount: number
): number {
  return setHealth(entity, entity.hpBits[0] - (amount | 0));
}

/**
 * Restores half of the player's missing health using integer bit-shift arithmetic.
 * Returns the exact amount of HP healed.
 */
export function regenHalfMissingHealth(player: PlayerState): number {
  const current = player.hpBits[0];
  const missing = Math.max(0, player.maxHp - current);
  const heal = missing >> 1;
  player.hpBits[0] = current + heal;
  return heal;
}

export interface ShotResolution {
  fired: boolean;
  hitBotId: string | null;
  headshot: boolean;
  killed: boolean;
  healed: number;
  airshot: boolean;
  grappleShot: boolean;
  damage: number;
  endPoint: Vec3;
}

function intersectRaySphere(
  origin: Vec3,
  dir: Vec3,
  center: Vec3,
  radius: number
): number | null {
  const ocX = origin.x - center.x;
  const ocY = origin.y - center.y;
  const ocZ = origin.z - center.z;
  const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0.1 ? t : null;
}

function intersectRayBotCylinder(
  origin: Vec3,
  dir: Vec3,
  botPos: Vec3,
  radius: number,
  height: number
): number | null {
  const ocX = origin.x - botPos.x;
  const ocZ = origin.z - botPos.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-6) return null;
  const b = 2 * (ocX * dir.x + ocZ * dir.z);
  const c = ocX * ocX + ocZ * ocZ - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t1 = (-b - sqrtD) / (2 * a);
  const t2 = (-b + sqrtD) / (2 * a);

  const candidates = [t1, t2];
  for (let i = 0; i < candidates.length; i++) {
    const t = candidates[i];
    if (t > 0.1) {
      const yAtT = origin.y + dir.y * t;
      if (yAtT >= botPos.y && yAtT <= botPos.y + height) {
        return t;
      }
    }
  }
  return null;
}

interface MagnetismCandidate {
  bot: BotEntity;
  headshot: boolean;
  hitPoint: Vec3;
  score: number;
}

function findMagnetizedBotHit(
  eyeOrigin: Vec3,
  aimDir: Vec3,
  bots: BotEntity[],
  boxes: ArenaBox[]
): MagnetismCandidate | null {
  let best: MagnetismCandidate | null = null;

  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];
    if (!bot.alive) continue;

    // 1. Subtle head magnetism envelope
    const headCenter: Vec3 = {
      x: bot.pos.x,
      y: bot.pos.y + BOT_HEAD_CENTER_Y,
      z: bot.pos.z,
    };
    const hx = headCenter.x - eyeOrigin.x;
    const hy = headCenter.y - eyeOrigin.y;
    const hz = headCenter.z - eyeOrigin.z;
    const tHead = hx * aimDir.x + hy * aimDir.y + hz * aimDir.z;

    if (tHead > 0.5 && tHead <= SNIPER_MAX_RANGE) {
      const rayX = eyeOrigin.x + aimDir.x * tHead;
      const rayY = eyeOrigin.y + aimDir.y * tHead;
      const rayZ = eyeOrigin.z + aimDir.z * tHead;
      const perpHead = Math.hypot(
        headCenter.x - rayX,
        headCenter.y - rayY,
        headCenter.z - rayZ
      );
      const maxHeadCatch = BOT_HEAD_RADIUS + Math.min(0.18, tHead * 0.015);
      if (perpHead <= maxHeadCatch) {
        const distHead = Math.hypot(hx, hy, hz);
        const dirToHead: Vec3 = {
          x: hx / distHead,
          y: hy / distHead,
          z: hz / distHead,
        };
        const wallBlock = raycastBoxes(
          eyeOrigin,
          dirToHead,
          boxes,
          Math.max(0.1, distHead - BOT_HEAD_RADIUS * 0.5),
          false
        );
        if (!wallBlock) {
          const edgeMiss = Math.max(0, perpHead - BOT_HEAD_RADIUS);
          const score = edgeMiss / Math.max(1, tHead);
          if (!best || score < best.score) {
            best = {
              bot,
              headshot: true,
              hitPoint: headCenter,
              score,
            };
          }
          continue;
        }
      }
    }

    // 2. Body center-mass magnetism envelope (clamped along torso vertical span)
    const bodyCenterX = bot.pos.x;
    const bodyCenterZ = bot.pos.z;
    const midY = bot.pos.y + BOT_BODY_HEIGHT * 0.55;
    const bx = bodyCenterX - eyeOrigin.x;
    const by = midY - eyeOrigin.y;
    const bz = bodyCenterZ - eyeOrigin.z;
    const tBody = bx * aimDir.x + by * aimDir.y + bz * aimDir.z;

    if (tBody > 0.5 && tBody <= SNIPER_MAX_RANGE) {
      const rayX = eyeOrigin.x + aimDir.x * tBody;
      const rayY = eyeOrigin.y + aimDir.y * tBody;
      const rayZ = eyeOrigin.z + aimDir.z * tBody;
      const clampedY = Math.max(
        bot.pos.y + 0.25,
        Math.min(bot.pos.y + BOT_BODY_HEIGHT - 0.1, rayY)
      );
      const perpBody = Math.hypot(
        bodyCenterX - rayX,
        clampedY - rayY,
        bodyCenterZ - rayZ
      );
      const maxBodyCatch = BOT_BODY_RADIUS + Math.min(0.38, tBody * 0.028);
      if (perpBody <= maxBodyCatch) {
        const targetPoint: Vec3 = { x: bodyCenterX, y: clampedY, z: bodyCenterZ };
        const tx = targetPoint.x - eyeOrigin.x;
        const ty = targetPoint.y - eyeOrigin.y;
        const tz = targetPoint.z - eyeOrigin.z;
        const distBody = Math.hypot(tx, ty, tz);
        const dirToBody: Vec3 = {
          x: tx / distBody,
          y: ty / distBody,
          z: tz / distBody,
        };
        const wallBlock = raycastBoxes(
          eyeOrigin,
          dirToBody,
          boxes,
          Math.max(0.1, distBody - BOT_BODY_RADIUS * 0.5),
          false
        );
        if (!wallBlock) {
          const edgeMiss = Math.max(0, perpBody - BOT_BODY_RADIUS);
          const score = (edgeMiss + 0.04) / Math.max(1, tBody);
          if (!best || score < best.score) {
            best = {
              bot,
              headshot: false,
              hitPoint: targetPoint,
              score,
            };
          }
        }
      }
    }
  }

  return best;
}

export function resolveSniperShot(
  player: PlayerState,
  eyeOrigin: Vec3,
  aimDir: Vec3,
  bots: BotEntity[],
  boxes: ArenaBox[]
): ShotResolution {
  if (
    player.reloading ||
    player.reloadTimer > 0 ||
    player.boltTimer > 0 ||
    player.ammo <= 0
  ) {
    return {
      fired: false,
      hitBotId: null,
      headshot: false,
      killed: false,
      healed: 0,
      airshot: false,
      grappleShot: false,
      damage: 0,
      endPoint: eyeOrigin,
    };
  }

  player.ammo -= 1;
  player.boltTimer = SNIPER_BOLT_TIME;
  player.recoilPitch += player.scoped ? 0.032 : 0.048;

  if (player.ammo === 0) {
    player.reloading = true;
    player.reloadTimer = SNIPER_RELOAD_TIME;
  }

  const wallHit = raycastBoxes(eyeOrigin, aimDir, boxes, SNIPER_MAX_RANGE, false);
  const maxCheckDist = wallHit ? wallHit.distance : SNIPER_MAX_RANGE;

  let bestBot: BotEntity | null = null;
  let bestDist = maxCheckDist;
  let bestHeadshot = false;

  // Pass 1: Strict exact-ray hit detection (direct headshots & body hits always take priority)
  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];
    if (!bot.alive) continue;

    // Head hitbox sphere centered at y + BOT_HEAD_CENTER_Y
    const headCenter: Vec3 = {
      x: bot.pos.x,
      y: bot.pos.y + BOT_HEAD_CENTER_Y,
      z: bot.pos.z,
    };
    const headT = intersectRaySphere(eyeOrigin, aimDir, headCenter, BOT_HEAD_RADIUS);
    if (headT !== null && headT < bestDist) {
      bestDist = headT;
      bestBot = bot;
      bestHeadshot = true;
      continue;
    }

    // Body hitbox cylinder [y, y + BOT_BODY_HEIGHT]
    const bodyT = intersectRayBotCylinder(
      eyeOrigin,
      aimDir,
      bot.pos,
      BOT_BODY_RADIUS,
      BOT_BODY_HEIGHT
    );
    if (bodyT !== null && bodyT < bestDist) {
      bestDist = bodyT;
      bestBot = bot;
      bestHeadshot = false;
    }
  }

  let endPoint: Vec3 = {
    x: eyeOrigin.x + aimDir.x * bestDist,
    y: eyeOrigin.y + aimDir.y * bestDist,
    z: eyeOrigin.z + aimDir.z * bestDist,
  };

  // Pass 2: Always-on subtle bullet magnetism fallback for unobstructed near-misses
  if (!bestBot) {
    const magHit = findMagnetizedBotHit(eyeOrigin, aimDir, bots, boxes);
    if (magHit) {
      bestBot = magHit.bot;
      bestHeadshot = magHit.headshot;
      endPoint = magHit.hitPoint;
    }
  }

  if (!bestBot) {
    return {
      fired: true,
      hitBotId: null,
      headshot: false,
      killed: false,
      healed: 0,
      airshot: false,
      grappleShot: false,
      damage: 0,
      endPoint,
    };
  }

  const damage = bestHeadshot ? SNIPER_HEAD_DAMAGE : SNIPER_BODY_DAMAGE;
  const remainingHp = damageEntity(bestBot, damage);
  bestBot.hitFlashTimer = 0.09;

  const killed = remainingHp <= 0;
  let healed = 0;
  if (killed) {
    bestBot.alive = false;
    bestBot.koTimer = 0.42;
    bestBot.respawnTimer = 3.2;
    bestBot.telegraphTimer = 0;
    healed = regenHalfMissingHealth(player);
    player.ammo = player.maxAmmo;
    player.reloading = false;
    player.reloadTimer = 0;
    player.scoped = false;
    player.vel.x -= aimDir.x * 4.8;
    player.vel.z -= aimDir.z * 4.8;
    if (!player.grounded) {
      player.vel.y -= aimDir.y * 2.4;
    }
    player.recoilPitch += 0.022;
  }

  const airshot = !player.grounded;
  const grappleShot =
    player.grapple.active || player.grapple.wasAirborneDetachTimer > 0;

  return {
    fired: true,
    hitBotId: bestBot.id,
    headshot: bestHeadshot,
    killed,
    healed,
    airshot,
    grappleShot,
    damage,
    endPoint,
  };
}

export function startSniperReload(player: PlayerState): boolean {
  if (player.reloading || player.reloadTimer > 0 || player.ammo >= player.maxAmmo) {
    return false;
  }
  player.reloading = true;
  player.reloadTimer = SNIPER_RELOAD_TIME;
  player.scoped = false;
  return true;
}

export function tickWeaponAndVitals(player: PlayerState, dt: number): void {
  if (player.boltTimer > 0) {
    player.boltTimer = Math.max(0, player.boltTimer - dt);
  }
  if (player.reloading) {
    player.reloadTimer -= dt;
    if (player.reloadTimer <= 0) {
      player.reloading = false;
      player.reloadTimer = 0;
      player.ammo = player.maxAmmo;
    }
  }
  if (player.recoilPitch > 0) {
    player.recoilPitch = Math.max(0, player.recoilPitch - dt * 0.16);
  }
}

export interface AimAssistStep {
  yawDelta: number;
  pitchDelta: number;
  nearTarget: boolean;
}

export function computeAimAssistStep(
  _playerYaw: number,
  _playerPitch: number,
  _scoped: boolean,
  _eyeOrigin: Vec3,
  _bots: BotEntity[],
  _boxes: ArenaBox[],
  _dt: number
): AimAssistStep {
  return { yawDelta: 0, pitchDelta: 0, nearTarget: false };
}

export const BOT_AIM_MAX_RANGE = 48.0;
export const BOT_AREA_FOLLOW_RANGE = 44.0;
export const BOT_MAX_CONCURRENT_ATTACKERS = 2;

export const BOT_SHOT_DAMAGE: Record<'marksman' | 'rusher' | 'overwatch', number> = {
  rusher: 20,
  marksman: 24,
  overwatch: 32,
};

export const BOT_FIRE_COOLDOWN_RANGE: Record<
  'marksman' | 'rusher' | 'overwatch',
  readonly [number, number]
> = {
  rusher: [2.8, 3.8],
  marksman: [3.4, 4.6],
  overwatch: [4.2, 5.6],
};

export const BOT_TELEGRAPH_DURATION: Record<
  'marksman' | 'rusher' | 'overwatch',
  number
> = {
  rusher: 0.72,
  marksman: 0.84,
  overwatch: 0.96,
};

export function isBotPositionBlocked(
  x: number,
  y: number,
  z: number,
  boxes: ArenaBox[],
  margin = 0.75
): boolean {
  const minBodyY = y + 0.35;
  const maxBodyY = y + BOT_BODY_HEIGHT;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.id === 'floor-main' || b.id === 'underground-floor') continue;
    if (
      x > b.minX - margin &&
      x < b.maxX + margin &&
      z > b.minZ - margin &&
      z < b.maxZ + margin &&
      maxBodyY > b.minY + 0.05 &&
      minBodyY < b.maxY - 0.05
    ) {
      return true;
    }
  }
  return false;
}

export function hasBotGroundSupportAt(
  x: number,
  z: number,
  y: number,
  boxes: ArenaBox[],
  minFloorY = 0
): boolean {
  if (Math.abs(y - minFloorY) <= 0.12) {
    return true;
  }
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      b.id === 'floor-main' ||
      b.id === 'underground-floor' ||
      b.id.startsWith('border-')
    ) {
      continue;
    }
    if (
      x >= b.minX + 0.5 &&
      x <= b.maxX - 0.5 &&
      z >= b.minZ + 0.5 &&
      z <= b.maxZ - 0.5 &&
      Math.abs(b.maxY - y) <= 0.15
    ) {
      return true;
    }
  }
  return false;
}

export function getBotSupportY(
  x: number,
  z: number,
  currentY: number,
  boxes: ArenaBox[],
  ramps: Array<{
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    lowY: number;
    highY: number;
    highSide: 'north' | 'south' | 'east' | 'west';
  }>,
  minFloorY = 0
): number {
  let supportY = minFloorY;
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    if (x >= r.minX - 0.3 && x <= r.maxX + 0.3 && z >= r.minZ - 0.3 && z <= r.maxZ + 0.3) {
      let t = 0;
      if (r.highSide === 'south') {
        t = (z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ);
      } else if (r.highSide === 'north') {
        t = (r.maxZ - z) / Math.max(0.01, r.maxZ - r.minZ);
      } else if (r.highSide === 'east') {
        t = (x - r.minX) / Math.max(0.01, r.maxX - r.minX);
      } else {
        t = (r.maxX - x) / Math.max(0.01, r.maxX - r.minX);
      }
      const clampedT = Math.max(0, Math.min(1, t));
      const rampY = r.lowY + (r.highY - r.lowY) * clampedT;
      if (rampY <= currentY + 1.25 && rampY > supportY) {
        supportY = rampY;
      }
    }
  }

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      b.id === 'floor-main' ||
      b.id === 'underground-floor' ||
      b.id.startsWith('border-')
    ) {
      continue;
    }
    if (x >= b.minX - 0.35 && x <= b.maxX + 0.35 && z >= b.minZ - 0.35 && z <= b.maxZ + 0.35) {
      if (b.maxY <= currentY + 0.95 && b.maxY > supportY) {
        supportY = b.maxY;
      }
    }
  }
  return supportY;
}

export function pickRandomBotSpawn(
  presetSpawns: ReadonlyArray<{ x: number; y: number; z: number }>,
  playerPos: Vec3,
  otherBots: ReadonlyArray<{ id: string; alive: boolean; pos: Vec3 }>,
  selfBotId: string,
  boxes: ArenaBox[],
  halfSize = 68,
  rng: () => number = Math.random,
  minFloorY = 0
): Vec3 {
  const candidates: Vec3[] = [];
  const limit = Math.max(20, halfSize - 8);

  // Add randomized floor / upper-deck positions across the whole arena
  for (let i = 0; i < 28; i++) {
    const cx = (rng() * 2 - 1) * limit;
    const cz = (rng() * 2 - 1) * limit;
    const candY = minFloorY < 0 && rng() < 0.45 ? 0 : minFloorY;
    if (
      hasBotGroundSupportAt(cx, cz, candY, boxes, minFloorY) &&
      !isBotPositionBlocked(cx, candY, cz, boxes, 0.9)
    ) {
      candidates.push({ x: cx, y: candY, z: cz });
    }
  }

  // Mix in elevated perches / preset spawns so bots also appear on roofs & catwalks
  for (let i = 0; i < presetSpawns.length; i++) {
    const p = presetSpawns[i];
    if (
      hasBotGroundSupportAt(p.x, p.z, p.y, boxes, minFloorY) &&
      !isBotPositionBlocked(p.x, p.y, p.z, boxes, 0.65)
    ) {
      candidates.push({ x: p.x, y: p.y, z: p.z });
    }
  }

  const pickFrom = (minPlayerDist: number, minBotDist: number): Vec3[] =>
    candidates.filter((c) => {
      const pDist = Math.hypot(c.x - playerPos.x, c.z - playerPos.z);
      if (pDist < minPlayerDist) return false;
      for (let i = 0; i < otherBots.length; i++) {
        const ob = otherBots[i];
        if (!ob.alive || ob.id === selfBotId) continue;
        if (Math.hypot(c.x - ob.pos.x, c.z - ob.pos.z) < minBotDist) {
          return false;
        }
      }
      return true;
    });

  let pool = pickFrom(18, 6);
  if (pool.length === 0) pool = pickFrom(10, 4);
  if (pool.length === 0) pool = candidates;
  if (pool.length === 0) {
    return { x: (rng() * 2 - 1) * 18, y: minFloorY, z: -24 };
  }
  const chosen = pool[Math.floor(rng() * pool.length)];
  return { x: chosen.x, y: chosen.y, z: chosen.z };
}

export function pickRandomBotRoamTarget(
  botPos: Vec3,
  boxes: ArenaBox[],
  halfSize = 68,
  rng: () => number = Math.random,
  minFloorY = 0
): Vec3 {
  const limit = Math.max(20, halfSize - 8);
  const targetY =
    minFloorY < 0
      ? botPos.y < minFloorY + 4
        ? minFloorY
        : 0
      : 0;
  for (let attempt = 0; attempt < 24; attempt++) {
    const tx = (rng() * 2 - 1) * limit;
    const tz = (rng() * 2 - 1) * limit;
    if (Math.hypot(tx - botPos.x, tz - botPos.z) < 10) continue;
    if (
      hasBotGroundSupportAt(tx, tz, targetY, boxes, minFloorY) &&
      !isBotPositionBlocked(tx, targetY, tz, boxes, 0.85)
    ) {
      return { x: tx, y: targetY, z: tz };
    }
  }
  const fallback = {
    x: botPos.x > 0 ? -24 : 24,
    y: minFloorY,
    z: botPos.z > 0 ? -24 : 24,
  };
  if (
    hasBotGroundSupportAt(fallback.x, fallback.z, fallback.y, boxes, minFloorY) &&
    !isBotPositionBlocked(fallback.x, fallback.y, fallback.z, boxes, 0.85)
  ) {
    return fallback;
  }
  return { x: 0, y: minFloorY, z: 0 };
}

export interface BotAimCheck {
  inRange: boolean;
  hasLineOfSight: boolean;
  distance: number;
}

export function checkBotAimLineOfSight(
  botPos: Vec3,
  playerEye: Vec3,
  boxes: ArenaBox[],
  maxRange = BOT_AIM_MAX_RANGE
): BotAimCheck {
  const botEye: Vec3 = {
    x: botPos.x,
    y: botPos.y + 1.55 * CHARACTER_SCALE,
    z: botPos.z,
  };
  const dx = playerEye.x - botEye.x;
  const dy = playerEye.y - botEye.y;
  const dz = playerEye.z - botEye.z;
  const distance = Math.hypot(dx, dy, dz);

  if (distance > maxRange) {
    return { inRange: false, hasLineOfSight: false, distance };
  }
  if (distance < 0.001) {
    return { inRange: true, hasLineOfSight: true, distance };
  }

  const dir: Vec3 = { x: dx / distance, y: dy / distance, z: dz / distance };
  const wallHit = raycastBoxes(botEye, dir, boxes, distance, false);
  return {
    inRange: true,
    hasLineOfSight: !wallHit,
    distance,
  };
}

export const RESPAWN_SHIELD_DURATION = 0.5;

export function applyDamageWithShield(
  entity: { hpBits: Uint8Array; maxHp: number },
  amount: number,
  shieldTimer: number
): { blocked: boolean; remainingHp: number } {
  if (shieldTimer > 0) {
    return { blocked: true, remainingHp: getHealth(entity) };
  }
  return { blocked: false, remainingHp: damageEntity(entity, amount) };
}

export interface TargetRayCandidate {
  id: string;
  pos: Vec3;
  alive: boolean;
  crouching?: boolean;
  sliding?: boolean;
}

export interface TargetRayHitResult {
  targetId: string | null;
  headshot: boolean;
  endPoint: Vec3;
}

export function resolveTargetRayHit(
  eyeOrigin: Vec3,
  aimDir: Vec3,
  targets: TargetRayCandidate[],
  boxes: ArenaBox[]
): TargetRayHitResult {
  const wallHit = raycastBoxes(eyeOrigin, aimDir, boxes, SNIPER_MAX_RANGE, false);
  const maxCheckDist = wallHit ? wallHit.distance : SNIPER_MAX_RANGE;

  let bestTarget: TargetRayCandidate | null = null;
  let bestDist = maxCheckDist;
  let bestHeadshot = false;

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (!target.alive) continue;
    const dims = getTargetHitboxDimensions(target.crouching, target.sliding);

    const headCenter: Vec3 = {
      x: target.pos.x,
      y: target.pos.y + dims.headCenterY,
      z: target.pos.z,
    };
    const headT = intersectRaySphere(eyeOrigin, aimDir, headCenter, BOT_HEAD_RADIUS);
    if (headT !== null && headT < bestDist) {
      bestDist = headT;
      bestTarget = target;
      bestHeadshot = true;
      continue;
    }

    const bodyT = intersectRayBotCylinder(
      eyeOrigin,
      aimDir,
      target.pos,
      BOT_BODY_RADIUS,
      dims.bodyHeight
    );
    if (bodyT !== null && bodyT < bestDist) {
      bestDist = bodyT;
      bestTarget = target;
      bestHeadshot = false;
    }
  }

  let endPoint: Vec3 = {
    x: eyeOrigin.x + aimDir.x * bestDist,
    y: eyeOrigin.y + aimDir.y * bestDist,
    z: eyeOrigin.z + aimDir.z * bestDist,
  };

  if (!bestTarget) {
    let bestScore = Infinity;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (!target.alive) continue;
      const dims = getTargetHitboxDimensions(target.crouching, target.sliding);

      const headCenter: Vec3 = {
        x: target.pos.x,
        y: target.pos.y + dims.headCenterY,
        z: target.pos.z,
      };
      const hx = headCenter.x - eyeOrigin.x;
      const hy = headCenter.y - eyeOrigin.y;
      const hz = headCenter.z - eyeOrigin.z;
      const tHead = hx * aimDir.x + hy * aimDir.y + hz * aimDir.z;

      if (tHead > 0.5 && tHead <= SNIPER_MAX_RANGE) {
        const rayX = eyeOrigin.x + aimDir.x * tHead;
        const rayY = eyeOrigin.y + aimDir.y * tHead;
        const rayZ = eyeOrigin.z + aimDir.z * tHead;
        const perpHead = Math.hypot(
          headCenter.x - rayX,
          headCenter.y - rayY,
          headCenter.z - rayZ
        );
        const maxHeadCatch = BOT_HEAD_RADIUS + Math.min(0.18, tHead * 0.015);
        if (perpHead <= maxHeadCatch) {
          const distHead = Math.hypot(hx, hy, hz);
          const wallBlock = raycastBoxes(
            eyeOrigin,
            { x: hx / distHead, y: hy / distHead, z: hz / distHead },
            boxes,
            Math.max(0.1, distHead - BOT_HEAD_RADIUS * 0.5),
            false
          );
          if (!wallBlock) {
            const score = Math.max(0, perpHead - BOT_HEAD_RADIUS) / Math.max(1, tHead);
            if (score < bestScore) {
              bestScore = score;
              bestTarget = target;
              bestHeadshot = true;
              endPoint = headCenter;
            }
            continue;
          }
        }
      }

      const midY = target.pos.y + dims.bodyHeight * 0.55;
      const bx = target.pos.x - eyeOrigin.x;
      const by = midY - eyeOrigin.y;
      const bz = target.pos.z - eyeOrigin.z;
      const tBody = bx * aimDir.x + by * aimDir.y + bz * aimDir.z;

      if (tBody > 0.5 && tBody <= SNIPER_MAX_RANGE) {
        const rayX = eyeOrigin.x + aimDir.x * tBody;
        const rayY = eyeOrigin.y + aimDir.y * tBody;
        const rayZ = eyeOrigin.z + aimDir.z * tBody;
        const clampedY = Math.max(
          target.pos.y + 0.2,
          Math.min(target.pos.y + dims.bodyHeight - 0.08, rayY)
        );
        const perpBody = Math.hypot(
          target.pos.x - rayX,
          clampedY - rayY,
          target.pos.z - rayZ
        );
        const maxBodyCatch = BOT_BODY_RADIUS + Math.min(0.38, tBody * 0.028);
        if (perpBody <= maxBodyCatch) {
          const hitPoint: Vec3 = { x: target.pos.x, y: clampedY, z: target.pos.z };
          const tx = hitPoint.x - eyeOrigin.x;
          const ty = hitPoint.y - eyeOrigin.y;
          const tz = hitPoint.z - eyeOrigin.z;
          const distBody = Math.hypot(tx, ty, tz);
          const wallBlock = raycastBoxes(
            eyeOrigin,
            { x: tx / distBody, y: ty / distBody, z: tz / distBody },
            boxes,
            Math.max(0.1, distBody - BOT_BODY_RADIUS * 0.5),
            false
          );
          if (!wallBlock) {
            const score =
              (Math.max(0, perpBody - BOT_BODY_RADIUS) + 0.04) / Math.max(1, tBody);
            if (score < bestScore) {
              bestScore = score;
              bestTarget = target;
              bestHeadshot = false;
              endPoint = hitPoint;
            }
          }
        }
      }
    }
  }

  return {
    targetId: bestTarget ? bestTarget.id : null,
    headshot: bestTarget ? bestHeadshot : false,
    endPoint,
  };
}

export function hasClearCrosshairTarget(
  eyeOrigin: Vec3,
  aimDir: Vec3,
  bots: BotEntity[],
  boxes: ArenaBox[]
): boolean {
  const wallHit = raycastBoxes(eyeOrigin, aimDir, boxes, SNIPER_MAX_RANGE, false);
  const maxCheckDist = wallHit ? wallHit.distance : SNIPER_MAX_RANGE;

  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];
    if (!bot.alive) continue;

    const headCenter: Vec3 = {
      x: bot.pos.x,
      y: bot.pos.y + BOT_HEAD_CENTER_Y,
      z: bot.pos.z,
    };
    const headT = intersectRaySphere(eyeOrigin, aimDir, headCenter, BOT_HEAD_RADIUS);
    if (headT !== null && headT < maxCheckDist) {
      return true;
    }

    const bodyT = intersectRayBotCylinder(
      eyeOrigin,
      aimDir,
      bot.pos,
      BOT_BODY_RADIUS,
      BOT_BODY_HEIGHT
    );
    if (bodyT !== null && bodyT < maxCheckDist) {
      return true;
    }
  }

  return false;
}


