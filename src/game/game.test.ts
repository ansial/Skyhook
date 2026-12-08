import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_BOXES,
  ARENA_RAMPS,
  GRAPPLE_POINTS,
  PLAYER_SPAWN,
} from './arenaData';
import {
  createInitialPlayer,
  findGrappleTarget,
  getLookDirection,
  GRAPPLE_MAX_RANGE,
  stepPlayerPhysics,
} from './physics';
import {
  applyDamageWithShield,
  BOT_AIM_MAX_RANGE,
  checkBotAimLineOfSight,
  computeAimAssistStep,
  damageEntity,
  getHealth,
  MAX_HEALTH,
  regenHalfMissingHealth,
  RESPAWN_SHIELD_DURATION,
  resolveSniperShot,
  setHealth,
  SNIPER_BODY_DAMAGE,
  SNIPER_HEAD_DAMAGE,
  startSniperReload,
  tickWeaponAndVitals,
} from './combat';
import { BotEntity, InputState } from './types';
import {
  computeCategoryVolume,
  DEFAULT_CONTROL_BINDINGS,
  formatControlCode,
  rebindControl,
} from './controls';
import { LANDING_SFX_START_OFFSET_SEC } from './audio';

function emptyInput(): InputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    jumpJustReleased: false,
  };
}

function makeTestBot(id: string, x: number, y: number, z: number): BotEntity {
  const hpBits = new Uint8Array(1);
  hpBits[0] = MAX_HEALTH;
  return {
    id,
    archetype: 'marksman',
    pos: { x, y, z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    hpBits,
    maxHp: MAX_HEALTH,
    alive: true,
    respawnTimer: 0,
    koTimer: 0,
    hitFlashTimer: 0,
    telegraphTimer: 0,
    attackCooldown: 1,
    patrolIndex: 0,
    patrolTargets: [],
    strafeDir: 1,
    strafeTimer: 1,
    hasLineOfSight: true,
    spawnAnimTimer: 0,
  };
}

test('WASD forward moves player north (-Z) when yaw is 0', () => {
  const player = createInitialPlayer(PLAYER_SPAWN);
  const startZ = player.pos.z;
  const input = emptyInput();
  input.forward = true;

  for (let i = 0; i < 10; i++) {
    stepPlayerPhysics(player, input, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);
  }

  assert.ok(player.pos.z < startZ, 'Player should move toward -Z');
  assert.ok(player.vel.z < -5, 'Player should gain forward velocity');
});

test('Space jumps when grounded and activates grapple hook when airborne', () => {
  const player = createInitialPlayer(PLAYER_SPAWN);
  const jumpInput = emptyInput();
  jumpInput.jumpJustPressed = true;
  jumpInput.jumpHeld = true;

  const jumpRes = stepPlayerPhysics(
    player,
    jumpInput,
    ARENA_BOXES,
    ARENA_RAMPS,
    GRAPPLE_POINTS,
    0.016
  );
  assert.equal(jumpRes.jumped, true);
  assert.equal(player.grounded, false);
  assert.equal(player.grapple.active, false);

  const airIdle = emptyInput();
  for (let i = 0; i < 6; i++) {
    stepPlayerPhysics(player, airIdle, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);
  }

  player.yaw = 0;
  player.pitch = Math.atan2(20 - (player.pos.y + 1.75), 56 - 26);

  const grappleInput = emptyInput();
  grappleInput.jumpJustPressed = true;
  grappleInput.jumpHeld = true;

  const grappleRes = stepPlayerPhysics(
    player,
    grappleInput,
    ARENA_BOXES,
    ARENA_RAMPS,
    GRAPPLE_POINTS,
    0.016
  );

  assert.equal(grappleRes.grappleAttached, true);
  assert.equal(player.grapple.active, true);
  assert.ok(player.grapple.point !== null);

  const holdInput = emptyInput();
  holdInput.jumpHeld = true;
  for (let i = 0; i < 8; i++) {
    stepPlayerPhysics(player, holdInput, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);
  }
  assert.ok(player.vel.z < -5, 'Grapple pull should accelerate player toward anchor');
  assert.ok(player.vel.y > 0, 'Grapple pull should lift player upward');

  const releaseInput = emptyInput();
  releaseInput.jumpJustReleased = true;
  const releaseRes = stepPlayerPhysics(
    player,
    releaseInput,
    ARENA_BOXES,
    ARENA_RAMPS,
    GRAPPLE_POINTS,
    0.016
  );
  assert.equal(releaseRes.grappleDetached, true);
  assert.equal(player.grapple.active, false);
});

test('200 HP bit storage: bodyshots deal 100, headshots deal 200, kills regen half missing HP', () => {
  const player = createInitialPlayer(PLAYER_SPAWN);
  assert.ok(player.hpBits instanceof Uint8Array);
  assert.equal(getHealth(player), 200);

  // Player takes 120 damage -> 80 HP remaining (120 missing)
  damageEntity(player, 120);
  assert.equal(getHealth(player), 80);

  player.grounded = false;
  player.pos = { x: 0, y: 10, z: 20 };
  player.yaw = 0;
  player.pitch = 0;

  // Headshot while scoped: deals 200, auto-unscopes, adds backfire pushback, regens half missing HP, refills mag to 10
  player.ammo = 3;
  player.scoped = true;
  player.vel = { x: 0, y: 0, z: 0 };
  const headBot = makeTestBot('test-head-bot', 0, 10 + 1.75 - 1.62, 0);
  const eye = { x: player.pos.x, y: player.pos.y + 1.75, z: player.pos.z };
  const dir = getLookDirection(player.yaw, player.pitch);
  const headShot = resolveSniperShot(player, eye, dir, [headBot], ARENA_BOXES);

  assert.equal(headShot.fired, true);
  assert.equal(headShot.headshot, true);
  assert.equal(headShot.killed, true);
  assert.equal(headShot.damage, SNIPER_HEAD_DAMAGE);
  assert.equal(headShot.healed, 60);
  assert.equal(getHealth(player), 140);
  assert.equal(getHealth(headBot), 0);
  assert.equal(player.ammo, 10);
  assert.equal(player.reloading, false);
  assert.equal(player.scoped, false);
  assert.ok(player.vel.z > 3.5, 'Kill backfire should push player slightly backward (+Z when aiming -Z)');

  // Bodyshot deals 100 damage (leaves 100 of 200 HP, consumes 1 round -> 9 remaining)
  tickWeaponAndVitals(player, 1.0);
  const bodyBot = makeTestBot('body-bot', 0, 10 + 1.75 - 0.8, -15);
  const bodyShot = resolveSniperShot(player, eye, dir, [bodyBot], ARENA_BOXES);
  assert.equal(bodyShot.fired, true);
  assert.equal(bodyShot.headshot, false);
  assert.equal(bodyShot.killed, false);
  assert.equal(bodyShot.damage, SNIPER_BODY_DAMAGE);
  assert.equal(getHealth(bodyBot), 100);
  assert.equal(getHealth(player), 140);
  assert.equal(player.ammo, 9);

  // Second bodyshot on last bullet (ammo=1 -> 0) still refills mag to 10 and cancels reload on kill!
  tickWeaponAndVitals(player, 1.0);
  player.ammo = 1;
  const bodyKill = resolveSniperShot(player, eye, dir, [bodyBot], ARENA_BOXES);
  assert.equal(bodyKill.killed, true);
  assert.equal(bodyKill.healed, 30);
  assert.equal(getHealth(player), 170);
  assert.equal(player.ammo, 10);
  assert.equal(player.reloading, false);
});

test('10-round mag reload completes in 1.32s and bit-health regen handles odd missing amounts cleanly', () => {
  const player = createInitialPlayer(PLAYER_SPAWN);
  assert.equal(player.maxAmmo, 10);
  assert.equal(player.ammo, 10);
  player.ammo = 2;
  assert.equal(startSniperReload(player), true);
  assert.equal(player.reloading, true);

  tickWeaponAndVitals(player, 1.1);
  assert.equal(player.reloading, true, 'Reload should still be in progress at 1.1s');
  tickWeaponAndVitals(player, 0.25);
  assert.equal(player.reloading, false, 'Reload should complete by 1.35s (1.32s duration)');
  assert.equal(player.ammo, 10);

  setHealth(player, 151); // missing 49 -> 49 >> 1 = 24
  const healed = regenHalfMissingHealth(player);
  assert.equal(healed, 24);
  assert.equal(getHealth(player), 175);
});

test('controls rebinding swaps conflicting keys and formats input labels cleanly', () => {
  assert.equal(formatControlCode('KeyW'), 'W');
  assert.equal(formatControlCode('Digit2'), '2');
  assert.equal(formatControlCode('Mouse0'), 'MB1');
  assert.equal(formatControlCode('Mouse2'), 'MB2');
  assert.equal(formatControlCode('ShiftLeft'), 'L-Shift');

  // Rebind inspect from KeyT to KeyR (currently bound to reload) -> swaps cleanly
  const rebound = rebindControl(DEFAULT_CONTROL_BINDINGS, 'inspect', 'KeyR');
  assert.equal(rebound.inspect, 'KeyR');
  assert.equal(rebound.reload, 'KeyT');
  assert.equal(rebound.scope, 'Digit2');
});

test('sound mix calculates master, sniper, and in-game volumes cleanly', () => {
  const settings = { master: 0.5, sniper: 0.8, game: 0.4 };
  assert.equal(computeCategoryVolume(settings, 'sniper', false), 0.4);
  assert.equal(computeCategoryVolume(settings, 'game', false), 0.2);
  assert.equal(computeCategoryVolume(settings, 'sniper', true), 0);
});

test('always-on bullet magnetism catches near-misses, respects wide misses, and obeys wall occlusion', () => {
  const player = createInitialPlayer(PLAYER_SPAWN);
  player.pos = { x: 0, y: 10, z: 25 };
  const eye = { x: 0, y: 10 + 1.75, z: 25 };

  // 1. Near-miss body shot (~0.72m off torso center, outside 0.56m strict cylinder)
  const nearBodyBot = makeTestBot('mag-body', 0.72, 10 + 1.75 - 0.85, 0);
  const straightDir = getLookDirection(0, 0);
  const nearBodyShot = resolveSniperShot(player, eye, straightDir, [nearBodyBot], []);
  assert.equal(nearBodyShot.fired, true);
  assert.equal(nearBodyShot.hitBotId, 'mag-body');
  assert.equal(nearBodyShot.headshot, false);
  assert.equal(nearBodyShot.damage, SNIPER_BODY_DAMAGE);
  assert.ok(Math.abs(nearBodyShot.endPoint.x - nearBodyBot.pos.x) < 0.05);

  // 2. Near-miss headshot (~0.45m off head center, outside 0.36m strict sphere)
  tickWeaponAndVitals(player, 1.0);
  const nearHeadBot = makeTestBot('mag-head', 0.45, 10 + 1.75 - 1.62, 0);
  const nearHeadShot = resolveSniperShot(player, eye, straightDir, [nearHeadBot], []);
  assert.equal(nearHeadShot.fired, true);
  assert.equal(nearHeadShot.hitBotId, 'mag-head');
  assert.equal(nearHeadShot.headshot, true);
  assert.equal(nearHeadShot.damage, SNIPER_HEAD_DAMAGE);

  // 3. Wide miss (2.5m off target) must still miss
  tickWeaponAndVitals(player, 1.0);
  const farBot = makeTestBot('wide-miss', 2.5, 10 + 1.75 - 0.85, 0);
  const wideMiss = resolveSniperShot(player, eye, straightDir, [farBot], []);
  assert.equal(wideMiss.fired, true);
  assert.equal(wideMiss.hitBotId, null);

  // 4. Solid cover between player and near-miss target blocks magnetism
  tickWeaponAndVitals(player, 1.0);
  const wallBox = {
    id: 'test-cover',
    minX: -2,
    maxX: 2,
    minY: 8,
    maxY: 16,
    minZ: 10,
    maxZ: 12,
    style: 'neutral' as const,
  };
  const occludedBot = makeTestBot('occluded-bot', 0.72, 10 + 1.75 - 0.85, 0);
  const blockedShot = resolveSniperShot(player, eye, straightDir, [occludedBot], [wallBox]);
  assert.equal(blockedShot.fired, true);
  assert.equal(blockedShot.hitBotId, null);
});

test('aim assist tracks unobstructed targets inside cone, ignores off-cone targets, and respects wall occlusion', () => {
  const eye = { x: 0, y: 11.75, z: 25 };

  // 1. Target slightly to the left (-X, -Z), inside the cone -> positive yawDelta (rotating left toward -X)
  const nearLeftBot = makeTestBot('assist-bot', -1.8, 10.4, 0);
  const step = computeAimAssistStep(0, 0, false, eye, [nearLeftBot], [], 0.016);
  assert.equal(step.nearTarget, true);
  assert.ok(step.yawDelta > 0, 'Should pull yaw toward target at -X');

  // 2. Target far off-cone -> no aim assist
  const wideBot = makeTestBot('wide-assist-bot', 12, 10.4, 0);
  const wideStep = computeAimAssistStep(0, 0, false, eye, [wideBot], [], 0.016);
  assert.equal(wideStep.nearTarget, false);
  assert.equal(wideStep.yawDelta, 0);
  assert.equal(wideStep.pitchDelta, 0);

  // 3. Wall between player and target -> no aim assist through cover
  const wallBox = {
    id: 'assist-cover',
    minX: -4,
    maxX: 4,
    minY: 8,
    maxY: 16,
    minZ: 10,
    maxZ: 12,
    style: 'neutral' as const,
  };
  const blockedStep = computeAimAssistStep(0, 0, false, eye, [nearLeftBot], [wallBox], 0.016);
  assert.equal(blockedStep.nearTarget, false);
  assert.equal(blockedStep.yawDelta, 0);
});

test('grapple hook range is set to 60 meters', () => {
  assert.equal(GRAPPLE_MAX_RANGE, 60, 'Grapple range should be 60 meters');
  const eye = { x: 0, y: 5, z: 56 };
  const inRangeAnchor = { id: 'in-range', x: 0, y: 20, z: 4, radius: 2.2 }; // ~54.1m
  const outOfRangeAnchor = { id: 'out-of-range', x: 0, y: 20, z: -15, radius: 2.2 }; // ~72.6m

  const aimClose = getLookDirection(0, Math.atan2(20 - 5, 56 - 4));
  const hitClose = findGrappleTarget(eye, aimClose, [inRangeAnchor], []);
  assert.ok(hitClose !== null, 'Anchor within 60m grapple range should attach');

  const aimFar = getLookDirection(0, Math.atan2(20 - 5, 56 - (-15)));
  const hitFar = findGrappleTarget(eye, aimFar, [outOfRangeAnchor], []);
  assert.equal(hitFar, null, 'Anchor beyond 60m grapple range must not attach');
});

test('shortened bot aim range prevents long-range lock-on while allowing close/mid acquisition', () => {
  assert.ok(BOT_AIM_MAX_RANGE <= 50, 'Bot aim range should be shortened cleanly');
  const botPos = { x: 0, y: 14.5, z: -40 };

  const farPlayerEye = { x: 0, y: 5.15, z: 56 }; // ~96.5m away
  const farCheck = checkBotAimLineOfSight(botPos, farPlayerEye, []);
  assert.equal(farCheck.inRange, false);
  assert.equal(farCheck.hasLineOfSight, false);

  const nearPlayerEye = { x: 0, y: 10.35, z: -8 }; // ~32.3m away
  const nearCheck = checkBotAimLineOfSight(botPos, nearPlayerEye, []);
  assert.equal(nearCheck.inRange, true);
  assert.equal(nearCheck.hasLineOfSight, true);
});

test('respawn protection shield lasts 0.5s and blocks incoming damage until expired', () => {
  assert.equal(RESPAWN_SHIELD_DURATION, 0.5);
  const player = createInitialPlayer(PLAYER_SPAWN);
  assert.equal(getHealth(player), 200);

  const blocked = applyDamageWithShield(player, 50, RESPAWN_SHIELD_DURATION);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.remainingHp, 200);
  assert.equal(getHealth(player), 200);

  const unblocked = applyDamageWithShield(player, 50, 0);
  assert.equal(unblocked.blocked, false);
  assert.equal(unblocked.remainingHp, 150);
  assert.equal(getHealth(player), 150);
});

test('landing SFX skips leading silence so touchdown audio plays immediately', () => {
  assert.ok(LANDING_SFX_START_OFFSET_SEC >= 0.13 && LANDING_SFX_START_OFFSET_SEC <= 0.16);
});

test('catwalk ramps block horizontal pass-through from the side while allowing climbing from the low entrance', () => {
  // 1. Walking into the side of ramp-west-bastion (x: -45..-38, z: 7..24) at y = 0 must block
  const sidePlayer = createInitialPlayer({
    x: -37.1,
    y: 0,
    z: 15,
    yaw: Math.PI / 2, // facing -X toward the ramp wall
    pitch: 0,
  });
  const walkLeft = emptyInput();
  walkLeft.left = false;
  walkLeft.forward = true;
  for (let i = 0; i < 12; i++) {
    stepPlayerPhysics(sidePlayer, walkLeft, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);
  }
  assert.ok(
    sidePlayer.pos.x >= -38 + 0.54,
    `Player should be blocked outside ramp side wall (x=${sidePlayer.pos.x})`
  );

  // 2. Walking up ramp-west-bastion from its south low entrance (z = 24.4 -> 7) climbs smoothly
  const climbPlayer = createInitialPlayer({
    x: -41.5,
    y: 0,
    z: 24.5,
    yaw: 0, // facing -Z up the ramp
    pitch: 0,
  });
  const walkUp = emptyInput();
  walkUp.forward = true;
  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(climbPlayer, walkUp, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);
  }
  assert.ok(climbPlayer.pos.z < 18, 'Player should advance up the ramp');
  assert.ok(climbPlayer.pos.y > 2.5, `Player should climb onto the ramp (y=${climbPlayer.pos.y})`);
  assert.equal(climbPlayer.grounded, true);
});

test('high-speed vertical grapple or fall cannot pass through elevated catwalk lintels', () => {
  // Fast upward velocity underneath gate-west-lintel (x: -25..-22, y: 3.6..6.0, z: -8.5..8.5)
  const underCatwalk = createInitialPlayer({
    x: -23.5,
    y: 1.4,
    z: 0,
    yaw: 0,
    pitch: 0,
  });
  underCatwalk.grounded = false;
  underCatwalk.vel.y = 32; // ~1.6m vertical step in dt=0.05s
  stepPlayerPhysics(underCatwalk, emptyInput(), ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.05);
  assert.ok(
    underCatwalk.pos.y + 1.95 <= 3.61,
    `Player must not pass up through catwalk underside (top=${underCatwalk.pos.y + 1.95})`
  );

  // Fast downward fall onto top of gate-west-lintel (maxY = 6.0)
  const aboveCatwalk = createInitialPlayer({
    x: -23.5,
    y: 6.3,
    z: 0,
    yaw: 0,
    pitch: 0,
  });
  aboveCatwalk.grounded = false;
  aboveCatwalk.vel.y = -34; // ~1.7m drop in dt=0.05s
  stepPlayerPhysics(aboveCatwalk, emptyInput(), ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.05);
  assert.equal(aboveCatwalk.pos.y, 6.0, 'Player must land on top of catwalk instead of tunneling');
  assert.equal(aboveCatwalk.grounded, true);
});
