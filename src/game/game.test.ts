import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_BOXES,
  ARENA_MAPS,
  ARENA_RAMPS,
  BOT_SPAWNS,
  CHARACTER_SCALE,
  getArenaMap,
  GRAPPLE_POINTS,
  MAP_A,
  MAP_B,
  MAP_C,
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_SLIDE_EYE_HEIGHT,
  PLAYER_SPAWN,
} from './arenaData';
import {
  createInitialPlayer,
  CROUCH_MAX_SPEED,
  findGrappleTarget,
  getLookDirection,
  GRAPPLE_MAX_RANGE,
  GRAPPLE_PULL_ACCEL,
  GRAPPLE_REEL_RATE,
  GRAPPLE_RELEASE_LIFT,
  GRAPPLE_UP_ASSIST,
  SLIDE_BOOST_SPEED,
  stepPlayerPhysics,
} from './physics';
import {
  applyDamageWithShield,
  BOT_AIM_MAX_RANGE,
  BOT_AREA_FOLLOW_RANGE,
  BOT_BODY_HEIGHT,
  BOT_BODY_RADIUS,
  BOT_FIRE_COOLDOWN_RANGE,
  BOT_HEAD_CENTER_Y,
  BOT_HEAD_RADIUS,
  BOT_MAX_CONCURRENT_ATTACKERS,
  BOT_SHOT_DAMAGE,
  BOT_TELEGRAPH_DURATION,
  checkBotAimLineOfSight,
  computeAimAssistStep,
  damageEntity,
  getBotSupportY,
  getHealth,
  getTargetHitboxDimensions,
  hasBotGroundSupportAt,
  hasClearCrosshairTarget,
  isBotPositionBlocked,
  MAX_HEALTH,
  pickRandomBotRoamTarget,
  pickRandomBotSpawn,
  regenHalfMissingHealth,
  RESPAWN_SHIELD_DURATION,
  resolveSniperShot,
  resolveTargetRayHit,
  setHealth,
  SNIPER_BODY_DAMAGE,
  SNIPER_HEAD_DAMAGE,
  SNIPER_RELOAD_TIME,
  startSniperReload,
  tickWeaponAndVitals,
} from './combat';
import {
  BotEntity,
  computeCrosshairGap,
  computeFpsValue,
  computePingMs,
  CROSSHAIR_DOT_COLORS,
  DEFAULT_CROSSHAIR_SETTINGS,
  DEFAULT_MAP_COLOR_ID,
  DEFAULT_PLAYER_COLOR_ID,
  DEFAULT_SNIPER_COLOR_ID,
  DEFAULT_TUTORIAL_HUD_STATE,
  getMapColorScheme,
  getPlayerColorScheme,
  getSniperColorScheme,
  InputState,
  MAP_COLOR_SCHEMES,
  PLAYER_COLOR_SCHEMES,
  sanitizeCrosshairSettings,
  SNIPER_COLOR_SCHEMES,
  TUTORIAL_STEP_ORDER,
} from './types';
import {
  computeCategoryVolume,
  DEFAULT_CONTROL_BINDINGS,
  detectMobileFromSignals,
  formatControlCode,
  isMobileRequestHeaders,
  isMobileUserAgent,
  rebindControl,
  resolveMobileControlsActive,
  sanitizeMobileUiMode,
} from './controls';
import {
  computeInspectPlayDuration,
  INSPECT_SFX_TRIM_END_SEC,
  LANDING_SFX_START_OFFSET_SEC,
  SoundEngine,
} from './audio';
import {
  buildInviteUrl,
  DUEL_DURATION_SEC,
  DUEL_KILL_LIMIT,
  DUEL_RESPAWN_DELAY_SEC,
  DUEL_RESPAWN_SHIELD_SEC,
  DUEL_ROUND_REDEPLOY_DELAY_SEC,
  DUEL_SPAWNS,
  extractInviteRoomCode,
  FFA_KILL_LIMIT,
  FFA_SPAWNS,
  LOBBY_IDLE_TIMEOUT_SEC,
  MAX_ROOM_PLAYERS,
  MultiplayerRoomStore,
  OPPOSITE_SPAWN_PAIRS,
  ROOM_CODE_LENGTH,
  ROOM_MODE_INFO,
  sanitizeClientToken,
  TDM_BLUE_SPAWNS,
  TDM_KILL_LIMIT,
  TDM_RED_SPAWNS,
} from './multiplayerShared';

function emptyInput(): InputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    jumpJustReleased: false,
    crouchHeld: false,
    crouchJustPressed: false,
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
  player.pitch = Math.atan2(20 - (player.pos.y + PLAYER_EYE_HEIGHT), 56 - 26);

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
  const headBot = makeTestBot(
    'test-head-bot',
    0,
    10 + PLAYER_EYE_HEIGHT - BOT_HEAD_CENTER_Y,
    0
  );
  const eye = { x: player.pos.x, y: player.pos.y + PLAYER_EYE_HEIGHT, z: player.pos.z };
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
  const bodyBot = makeTestBot(
    'body-bot',
    0,
    10 + PLAYER_EYE_HEIGHT - BOT_BODY_HEIGHT * 0.5,
    -15
  );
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

test('10-round mag reload completes in 3.5s, blocks shooting while reloading, and bit-health regen handles odd missing amounts cleanly', () => {
  assert.equal(SNIPER_RELOAD_TIME, 3.5);
  const player = createInitialPlayer(PLAYER_SPAWN);
  assert.equal(player.maxAmmo, 10);
  assert.equal(player.ammo, 10);
  player.ammo = 2;
  assert.equal(startSniperReload(player), true);
  assert.equal(player.reloading, true);

  tickWeaponAndVitals(player, 2.0);
  assert.equal(player.reloading, true, 'Reload should still be in progress at 2.0s');

  // Cannot shoot while reloading
  const blockedEye = { x: player.pos.x, y: player.pos.y + PLAYER_EYE_HEIGHT, z: player.pos.z };
  const blockedDir = getLookDirection(player.yaw, player.pitch);
  const blockedShot = resolveSniperShot(player, blockedEye, blockedDir, [], []);
  assert.equal(blockedShot.fired, false, 'Player cannot shoot while reloading');
  assert.equal(player.ammo, 2, 'Ammo should not be consumed during reload');

  tickWeaponAndVitals(player, 1.55);
  assert.equal(player.reloading, false, 'Reload should complete by 3.55s (3.5s duration)');
  assert.equal(player.ammo, 10);

  // Multiplayer server also uses 3.5s reload and blocks shooting during reload
  const store = new MultiplayerRoomStore();
  const created = store.createRoom('p1', 'Host');
  store.joinRoom(created.room.code, 'p2', 'Guest');
  store.setReady('p1', true);
  store.setReady('p2', true);
  store.startMatch('p1');
  store.tick(DUEL_RESPAWN_SHIELD_SEC + 0.1);
  store.handleShot('p1', blockedEye, blockedDir, false, false);
  store.tick(0.8);
  assert.equal(store.handleReloadStart('p1'), true);
  store.tick(2.2);
  const mpBlocked = store.handleShot('p1', blockedEye, blockedDir, false, false);
  assert.ok(mpBlocked !== null);
  assert.equal(mpBlocked!.fired, false, 'Multiplayer player cannot shoot at 2.2s into 3.5s reload');
  store.tick(1.4);
  const mpReady = store.handleShot('p1', blockedEye, blockedDir, false, false);
  assert.ok(mpReady !== null);
  assert.equal(mpReady!.fired, true, 'Multiplayer player can shoot once 3.5s reload finishes');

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
  assert.equal(DEFAULT_CONTROL_BINDINGS.crouchSlide, 'ShiftLeft');
  assert.equal(DEFAULT_CONTROL_BINDINGS.scope, 'Mouse2');

  // Rebind inspect from KeyT to KeyR (currently bound to reload) -> swaps cleanly
  const rebound = rebindControl(DEFAULT_CONTROL_BINDINGS, 'inspect', 'KeyR');
  assert.equal(rebound.inspect, 'KeyR');
  assert.equal(rebound.reload, 'KeyT');
  assert.equal(rebound.scope, 'Mouse2');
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
  const eye = { x: 0, y: 10 + PLAYER_EYE_HEIGHT, z: 25 };

  // 1. Near-miss body shot (just outside strict BOT_BODY_RADIUS cylinder)
  const nearBodyOffset = BOT_BODY_RADIUS + 0.16;
  const nearBodyBot = makeTestBot(
    'mag-body',
    nearBodyOffset,
    10 + PLAYER_EYE_HEIGHT - BOT_BODY_HEIGHT * 0.55,
    0
  );
  const straightDir = getLookDirection(0, 0);
  const nearBodyShot = resolveSniperShot(player, eye, straightDir, [nearBodyBot], []);
  assert.equal(nearBodyShot.fired, true);
  assert.equal(nearBodyShot.hitBotId, 'mag-body');
  assert.equal(nearBodyShot.headshot, false);
  assert.equal(nearBodyShot.damage, SNIPER_BODY_DAMAGE);
  assert.ok(Math.abs(nearBodyShot.endPoint.x - nearBodyBot.pos.x) < 0.05);

  // 2. Near-miss headshot (just outside strict BOT_HEAD_RADIUS sphere)
  tickWeaponAndVitals(player, 1.0);
  const nearHeadBot = makeTestBot(
    'mag-head',
    BOT_HEAD_RADIUS + 0.09,
    10 + PLAYER_EYE_HEIGHT - BOT_HEAD_CENTER_Y,
    0
  );
  const nearHeadShot = resolveSniperShot(player, eye, straightDir, [nearHeadBot], []);
  assert.equal(nearHeadShot.fired, true);
  assert.equal(nearHeadShot.hitBotId, 'mag-head');
  assert.equal(nearHeadShot.headshot, true);
  assert.equal(nearHeadShot.damage, SNIPER_HEAD_DAMAGE);

  // 3. Wide miss (3.0m off target) must still miss
  tickWeaponAndVitals(player, 1.0);
  const farBot = makeTestBot(
    'wide-miss',
    3.0,
    10 + PLAYER_EYE_HEIGHT - BOT_BODY_HEIGHT * 0.55,
    0
  );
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
  const occludedBot = makeTestBot(
    'occluded-bot',
    nearBodyOffset,
    10 + PLAYER_EYE_HEIGHT - BOT_BODY_HEIGHT * 0.55,
    0
  );
  const blockedShot = resolveSniperShot(player, eye, straightDir, [occludedBot], [wallBox]);
  assert.equal(blockedShot.fired, true);
  assert.equal(blockedShot.hitBotId, null);
});

test('aim assist is completely removed and returns zero deltas', () => {
  const eye = { x: 0, y: 10 + PLAYER_EYE_HEIGHT, z: 25 };
  const insideScopeBot = makeTestBot('scope-in-bot', -4.5, 10.4, 0);
  const scopedStep = computeAimAssistStep(0, 0, true, eye, [insideScopeBot], [], 0.016);
  assert.equal(scopedStep.nearTarget, false);
  assert.equal(scopedStep.yawDelta, 0);
  assert.equal(scopedStep.pitchDelta, 0);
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
    sidePlayer.pos.x >= -38 + PLAYER_RADIUS - 0.02,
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
    y: 0.6,
    z: 0,
    yaw: 0,
    pitch: 0,
  });
  underCatwalk.grounded = false;
  underCatwalk.vel.y = 32; // ~1.6m vertical step in dt=0.05s
  stepPlayerPhysics(underCatwalk, emptyInput(), ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.05);
  assert.ok(
    underCatwalk.pos.y + PLAYER_HEIGHT <= 3.61,
    `Player must not pass up through catwalk underside (top=${underCatwalk.pos.y + PLAYER_HEIGHT})`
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

test('multiplayer rooms use 6-char codes, cap at 8 human players with zero bots, and rotate queued challengers', () => {
  const store = new MultiplayerRoomStore();
  const created = store.createRoom('p1', 'HostOne');
  assert.equal(created.ok, true);
  assert.equal(created.room.code.length, ROOM_CODE_LENGTH);
  assert.equal(created.room.maxPlayers, MAX_ROOM_PLAYERS);
  assert.equal(created.room.players.length, 1);
  assert.equal(created.room.players[0].role, 'duelist');

  // Invalid or unknown code rejected
  const badCode = store.joinRoom('ZZ', 'p2', 'Bad');
  assert.equal(badCode.ok, false);
  const missingRoom = store.joinRoom('AAAAAA', 'p2', 'Missing');
  if (!missingRoom.ok) {
    assert.equal(missingRoom.errorCode, 'ROOM_NOT_FOUND');
  } else {
    assert.fail('Missing room should fail');
  }

  // Players 2..8 join cleanly: slot 1 is duelist, 3..8 are spectators
  for (let i = 2; i <= MAX_ROOM_PLAYERS; i++) {
    const joined = store.joinRoom(created.room.code, `p${i}`, `Player${i}`);
    assert.equal(joined.ok, true);
    if (joined.ok) {
      const p = joined.room.players.find((pl) => pl.id === `p${i}`)!;
      assert.equal(p.role, i === 2 ? 'duelist' : 'spectator');
    }
  }

  // 9th player rejected cleanly
  const overflow = store.joinRoom(created.room.code, 'p9', 'Overflow');
  assert.equal(overflow.ok, false);
  if (!overflow.ok) {
    assert.equal(overflow.errorCode, 'ROOM_FULL');
  }

  // Start requires both duelists ready
  assert.equal(store.startMatch('p1').ok, false);
  store.setReady('p1', true);
  assert.equal(store.startMatch('p1').ok, false);
  store.setReady('p2', true);
  const started = store.startMatch('p1');
  assert.equal(started.ok, true);
  if (started.ok) {
    assert.equal(started.room.status, 'playing');
    assert.equal(started.room.duelistIds[0], 'p1');
    assert.equal(started.room.duelistIds[1], 'p2');
    assert.equal(started.room.spectatorQueueIds.length, 6);
  }

  // Rematch rotates p3 from challenger queue into active duelist slot
  store.leaveRoom('p2'); // p3 promotes immediately during active match
  const snapAfterLeave = store.getRoomSnapshot(created.room.code)!;
  assert.equal(snapAfterLeave.duelistIds[1], 'p3');
});

test('multiplayer 1v1 duel enforces 0.5s respawn shield, both-player random opposite redeploy on kill, 15-kill win, and 5-minute timer', () => {
  const store = new MultiplayerRoomStore();
  const c = store.createRoom('p1', 'Alpha');
  store.joinRoom(c.room.code, 'p2', 'Bravo');
  store.setReady('p1', true);
  store.setReady('p2', true);
  const startRes = store.startMatch('p1');
  assert.equal(startRes.ok, true);
  store.tick(DUEL_RESPAWN_SHIELD_SEC + 0.1);

  // Move duelists into unobstructed mid-arena line of sight on top of flat terrace/open lane
  store.updatePlayerState('p1', {
    pos: { x: 0, y: 10, z: 20 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    scoped: true,
    grappleActive: false,
    grapplePoint: null,
  });
  store.updatePlayerState('p2', {
    pos: { x: 0, y: 10, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: Math.PI,
    pitch: 0,
    scoped: false,
    grappleActive: false,
    grapplePoint: null,
  });

  // First shot hits p2 for 200 headshot -> p2 eliminated (p1 kills = 1)
  const origin = { x: 0, y: 10 + PLAYER_EYE_HEIGHT, z: 20 };
  const aimDir = getLookDirection(0, Math.atan2(BOT_HEAD_CENTER_Y - PLAYER_EYE_HEIGHT, 20));
  const killShot = store.handleShot('p1', origin, aimDir, false, false);
  assert.ok(killShot !== null && killShot.fired);
  assert.equal(killShot.hitPlayerId, 'p2');
  assert.equal(killShot.headshot, true);
  assert.equal(killShot.killed, true);
  assert.equal(killShot.room?.players.find((p) => p.id === 'p1')?.kills, 1);
  assert.equal(killShot.room?.roundRedeploying, true);

  // Advance DUEL_ROUND_REDEPLOY_DELAY_SEC so BOTH duelists redeploy randomly on opposite sides!
  const updates = store.tick(DUEL_ROUND_REDEPLOY_DELAY_SEC + 0.05);
  assert.equal(updates[0].respawned.length, 2);
  const s0 = updates[0].respawned[0].spawn;
  const s1 = updates[0].respawned[1].spawn;
  const sepDist = Math.hypot(s0.x - s1.x, s0.z - s1.z);
  assert.ok(sepDist >= 80, `Opposite spawns must be well-separated (got ${sepDist}m)`);
  const oppositeSides =
    (s0.x !== 0 && Math.sign(s0.x) === -Math.sign(s1.x)) ||
    (s0.z !== 0 && Math.sign(s0.z) === -Math.sign(s1.z));
  assert.equal(oppositeSides, true, 'Duelists must redeploy on opposite sides of the arena');
  assert.equal(OPPOSITE_SPAWN_PAIRS.length >= 4, true);

  // Put both back into mid-arena LOS right after redeploy -> 0.5s shield blocks immediate shot
  store.updatePlayerState('p1', {
    pos: { x: 0, y: 10, z: 20 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    scoped: true,
    grappleActive: false,
    grapplePoint: null,
  });
  store.updatePlayerState('p2', {
    pos: { x: 0, y: 10, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: Math.PI,
    pitch: 0,
    scoped: false,
    grappleActive: false,
    grapplePoint: null,
  });
  store.tick(0.05);
  const shieldedShot = store.handleShot('p1', origin, aimDir, false, false);
  assert.ok(shieldedShot !== null && shieldedShot.shieldBlocked === true);
  assert.equal(shieldedShot.damage, 0);

  // Expire bolt + shield and chain remaining 14 kills -> match ends at 15 kills!
  store.tick(DUEL_RESPAWN_SHIELD_SEC + 0.8);
  let lastShot = killShot;
  for (let k = 2; k <= DUEL_KILL_LIMIT; k++) {
    store.updatePlayerState('p1', {
      pos: { x: 0, y: 10, z: 20 },
      vel: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      scoped: true,
      grappleActive: false,
      grapplePoint: null,
    });
    store.updatePlayerState('p2', {
      pos: { x: 0, y: 10, z: 0 },
      vel: { x: 0, y: 0, z: 0 },
      yaw: Math.PI,
      pitch: 0,
      scoped: false,
      grappleActive: false,
      grapplePoint: null,
    });
    lastShot = store.handleShot('p1', origin, aimDir, false, false)!;
    assert.equal(lastShot.killed, true);
    if (k < DUEL_KILL_LIMIT) {
      store.tick(DUEL_ROUND_REDEPLOY_DELAY_SEC + 0.05); // dual opposite redeploy
      store.tick(DUEL_RESPAWN_SHIELD_SEC + 0.15); // expire 0.5s shield (resetPlayerForMatch cleared boltTimer)
    }
  }
  assert.equal(lastShot.matchEnded, true);
  assert.equal(lastShot.room?.status, 'ended');
  assert.equal(lastShot.room?.winnerId, 'p1');
  assert.equal(lastShot.room?.winReason, 'kills');

  // Test 5-minute timer expiration on a fresh rematch
  store.rematch('p1');
  store.setReady('p1', true);
  store.setReady('p2', true);
  store.startMatch('p1');
  const timerUpdates = store.tick(DUEL_DURATION_SEC + 0.1);
  assert.equal(timerUpdates[0].matchEnded, true);
  assert.equal(timerUpdates[0].room.status, 'ended');
  assert.equal(timerUpdates[0].room.winReason, 'timer');
  assert.equal(timerUpdates[0].room.winnerId, null); // 0-0 draw
  assert.equal(DUEL_SPAWNS.length, 2);
});

test('lobby gamemodes support 1v1 DUELS, TEAM DEATHMATCH (no friendly fire, FT25), and FFA BATTLEGROUND (8-player FT15)', () => {
  assert.equal(ROOM_MODE_INFO['1v1'].label, '1v1 DUELS');
  assert.equal(ROOM_MODE_INFO.tdm.label, 'TEAM DEATHMATCH');
  assert.equal(ROOM_MODE_INFO.ffa.label, 'FFA BATTLEGROUND');

  const store = new MultiplayerRoomStore();
  const created = store.createRoom('p1', 'HostOne');
  store.joinRoom(created.room.code, 'p2', 'Two');
  store.joinRoom(created.room.code, 'p3', 'Three');
  store.joinRoom(created.room.code, 'p4', 'Four');

  // Only host can change gamemode
  const nonHostSwitch = store.setMode('p2', 'tdm');
  assert.equal(nonHostSwitch.ok, false);

  // Switch to TEAM DEATHMATCH
  const tdmSwitch = store.setMode('p1', 'tdm');
  assert.equal(tdmSwitch.ok, true);
  if (tdmSwitch.ok) {
    assert.equal(tdmSwitch.room.mode, 'tdm');
    assert.equal(tdmSwitch.room.killLimit, TDM_KILL_LIMIT);
    assert.equal(tdmSwitch.room.players.every((p) => p.role === 'duelist'), true);
    assert.equal(
      tdmSwitch.room.players.filter((p) => p.team === 'blue').length,
      2
    );
    assert.equal(
      tdmSwitch.room.players.filter((p) => p.team === 'red').length,
      2
    );
  }

  // Test Switch Team works in TDM lobby and balances teams
  store.switchTeam('p2', 'blue');
  let snap = store.getRoomSnapshot(created.room.code)!;
  assert.equal(snap.players.find((p) => p.id === 'p2')?.team, 'blue');
  store.switchTeam('p2', 'red');
  snap = store.getRoomSnapshot(created.room.code)!;
  const p1Team = snap.players.find((p) => p.id === 'p1')?.team;
  const p2Team = snap.players.find((p) => p.id === 'p2')?.team;
  const p3Team = snap.players.find((p) => p.id === 'p3')?.team;
  assert.equal(p1Team, 'blue');
  assert.equal(p2Team, 'red');
  assert.equal(p3Team, 'blue');

  for (const id of ['p1', 'p2', 'p3', 'p4']) store.setReady(id, true);
  assert.equal(store.startMatch('p1').ok, true);
  store.tick(DUEL_RESPAWN_SHIELD_SEC + 0.1);

  // Friendly fire check: p1 (blue) shoots right through p3 (blue teammate) -> does NOT hit teammate
  store.updatePlayerState('p1', {
    pos: { x: 0, y: 10, z: 20 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    scoped: true,
    grappleActive: false,
    grapplePoint: null,
  });
  store.updatePlayerState('p3', {
    pos: { x: 0, y: 10, z: 10 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    scoped: false,
    grappleActive: false,
    grapplePoint: null,
  });
  store.updatePlayerState('p2', {
    pos: { x: 0, y: 10, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: Math.PI,
    pitch: 0,
    scoped: false,
    grappleActive: false,
    grapplePoint: null,
  });

  const origin = { x: 0, y: 10 + PLAYER_EYE_HEIGHT, z: 20 };
  const aimDir = getLookDirection(0, Math.atan2(BOT_HEAD_CENTER_Y - PLAYER_EYE_HEIGHT, 20));
  const tdmShot = store.handleShot('p1', origin, aimDir, false, false)!;
  assert.equal(tdmShot.fired, true);
  assert.equal(tdmShot.hitPlayerId, 'p2', 'TDM shot ignores blue teammate and hits red enemy');
  assert.equal(tdmShot.killed, true);
  assert.equal(tdmShot.room?.blueScore, 1);
  assert.equal(tdmShot.room?.redScore, 0);

  // End TDM match via timer -> Blue wins 1-0, then rematch back to lobby and switch to FFA BATTLEGROUND
  const tdmEnd = store.tick(DUEL_DURATION_SEC + 0.1);
  assert.equal(tdmEnd[0].matchEnded, true);
  assert.equal(tdmEnd[0].room.winnerTeam, 'blue');
  assert.equal(tdmEnd[0].room.winReason, 'timer');
  const rematchRes = store.rematch('p1');
  assert.equal(rematchRes.ok, true);
  const ffaSwitch = store.setMode('p1', 'ffa');
  assert.equal(ffaSwitch.ok, true);
  if (ffaSwitch.ok) {
    assert.equal(ffaSwitch.room.mode, 'ffa');
    assert.equal(ffaSwitch.room.killLimit, FFA_KILL_LIMIT);
    assert.equal(ffaSwitch.room.players.every((p) => p.team === null && p.role === 'duelist'), true);
  }
  for (const id of ['p1', 'p2', 'p3', 'p4']) store.setReady(id, true);
  assert.equal(store.startMatch('p1').ok, true);
  store.tick(DUEL_RESPAWN_SHIELD_SEC + 0.1);

  // In FFA, p1 can eliminate p3 (everyone is an enemy!)
  store.updatePlayerState('p1', {
    pos: { x: 0, y: 10, z: 20 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    scoped: true,
    grappleActive: false,
    grapplePoint: null,
  });
  store.updatePlayerState('p3', {
    pos: { x: 0, y: 10, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: Math.PI,
    pitch: 0,
    scoped: false,
    grappleActive: false,
    grapplePoint: null,
  });
  const ffaShot = store.handleShot('p1', origin, aimDir, false, false)!;
  assert.equal(ffaShot.hitPlayerId, 'p3');
  assert.equal(ffaShot.killed, true);
  assert.equal(ffaShot.room?.players.find((p) => p.id === 'p1')?.kills, 1);

  // Respawn in FFA uses DUEL_RESPAWN_DELAY_SEC (3s across all modes)
  assert.equal(DUEL_RESPAWN_DELAY_SEC, 3);
  assert.equal(DUEL_ROUND_REDEPLOY_DELAY_SEC, 3);
  const ffaRespawn = store.tick(DUEL_RESPAWN_DELAY_SEC + 0.1);
  assert.equal(ffaRespawn[0].respawned.length, 1);
  assert.equal(ffaRespawn[0].respawned[0].playerId, 'p3');
});

test('added pillar and tower rectangular prisms do not block any spawns and 6 map color presets are defined', () => {
  const newStructures = ARENA_BOXES.filter(
    (b) =>
      b.id.startsWith('pillar-') ||
      b.id.startsWith('tower-outer-') ||
      b.id.startsWith('tower-flank-')
  );
  assert.equal(newStructures.length, 20);
  for (const box of newStructures) {
    assert.ok(box.maxX > box.minX && box.maxY > box.minY && box.maxZ > box.minZ);
    assert.equal(box.grappleable, true);
  }

  const allSpawns = [
    PLAYER_SPAWN,
    ...DUEL_SPAWNS,
    ...OPPOSITE_SPAWN_PAIRS.flat(),
    ...TDM_BLUE_SPAWNS,
    ...TDM_RED_SPAWNS,
    ...FFA_SPAWNS,
    ...BOT_SPAWNS.map((b) => ({ x: b.x, y: b.y, z: b.z })),
  ];
  for (const sp of allSpawns) {
    for (const box of newStructures) {
      const overlaps =
        sp.x > box.minX - 0.8 &&
        sp.x < box.maxX + 0.8 &&
        sp.z > box.minZ - 0.8 &&
        sp.z < box.maxZ + 0.8 &&
        sp.y < box.maxY;
      assert.equal(
        overlaps,
        false,
        `Spawn (${sp.x}, ${sp.y}, ${sp.z}) should not intersect prism ${box.id}`
      );
    }
  }

  assert.equal(MAP_COLOR_SCHEMES.length, 12);
  assert.deepEqual(
    MAP_COLOR_SCHEMES.map((m) => m.id),
    [
      'white',
      'black',
      'grey',
      'dark-blue',
      'green',
      'orange',
      'crimson',
      'violet',
      'cyan',
      'sandstone',
      'teal',
      'gold',
    ]
  );
  assert.equal(getMapColorScheme('dark-blue').hexLabel, '#00072D');
  assert.equal(getMapColorScheme('green').hexLabel, '#228B22');
  assert.equal(getMapColorScheme('orange').hexLabel, '#CC7711');
  assert.equal(getMapColorScheme('crimson').hexLabel, '#991B1B');
  assert.equal(getMapColorScheme('violet').hexLabel, '#5B21B6');
});

test('inspect SFX trims the last 0.3s of buffer duration cleanly', () => {
  assert.equal(INSPECT_SFX_TRIM_END_SEC, 0.3);
  assert.ok(Math.abs(computeInspectPlayDuration(2.4) - 2.1) < 1e-9);
  assert.ok(Math.abs(computeInspectPlayDuration(4.2) - 3.9) < 1e-9);
  assert.equal(computeInspectPlayDuration(0.25), 0);
  assert.equal(computeInspectPlayDuration(0), 0);
  assert.equal(computeInspectPlayDuration(-1), 0);
});

test('FPS and Ping helpers compute accurate values and handle edge inputs', () => {
  assert.equal(computeFpsValue(60, 1.0), 60);
  assert.equal(computeFpsValue(24, 0.4), 60);
  assert.equal(computeFpsValue(144, 1.0), 144);
  assert.equal(computeFpsValue(0, 1.0), 0);
  assert.equal(computeFpsValue(10, 0), 0);

  assert.equal(computePingMs(100, 142, null), 42);
  assert.equal(computePingMs(100, 100.2, null), 1);
  assert.equal(computePingMs(200, 260, 40), 52); // 40 * 0.4 + 60 * 0.6
  assert.equal(computePingMs(200, 150, 40), 40); // negative delta ignored
});

test('public room browser, host visibility toggle, and invite link helpers work cleanly', () => {
  const url = buildInviteUrl('https://skyhook.example.com/', 'ab23cd');
  assert.equal(url, 'https://skyhook.example.com/?room=AB23CD');
  assert.equal(extractInviteRoomCode('?room=ab23cd'), 'AB23CD');
  assert.equal(extractInviteRoomCode('?foo=1&room=XY99'), null);
  assert.equal(extractInviteRoomCode(''), null);

  const store = new MultiplayerRoomStore();
  const pubRoom = store.createRoom('h1', 'HostPub', 'cobalt-sky', 'public');
  const privRoom = store.createRoom('h2', 'HostPriv', 'solar-amber', 'private');
  assert.equal(pubRoom.room.visibility, 'public');
  assert.equal(privRoom.room.visibility, 'private');

  // Public browser lists only public rooms
  let list = store.listPublicRooms();
  assert.equal(list.length, 1);
  assert.equal(list[0].code, pubRoom.room.code);
  assert.equal(list[0].hostName, 'HostPub');

  // Non-host cannot toggle visibility
  store.joinRoom(pubRoom.room.code, 'guest1', 'Guest');
  const nonHostToggle = store.setVisibility('guest1', 'private');
  assert.equal(nonHostToggle.ok, false);

  // Host toggles room to private -> vanishes from public browser; toggles back to public -> reappears
  const hideRes = store.setVisibility('h1', 'private');
  assert.equal(hideRes.ok, true);
  assert.equal(store.listPublicRooms().length, 0);

  const showRes = store.setVisibility('h1', 'public');
  assert.equal(showRes.ok, true);
  assert.equal(store.listPublicRooms().length, 1);

  // Flip private room to public with 1 player -> 2-player room sorts ahead of 1-player room
  store.setVisibility('h2', 'public');
  list = store.listPublicRooms();
  assert.equal(list.length, 2);
  assert.equal(list[0].code, pubRoom.room.code);
  assert.equal(list[0].playerCount, 2);
  assert.equal(list[1].code, privRoom.room.code);
  assert.equal(list[1].playerCount, 1);
});

test('default map color is black and fallback resolves to black', () => {
  assert.equal(DEFAULT_MAP_COLOR_ID, 'black');
  assert.equal(getMapColorScheme(DEFAULT_MAP_COLOR_ID).id, 'black');
  assert.equal(getMapColorScheme(undefined as unknown as 'black').id, 'black');
  assert.equal(getMapColorScheme('nonexistent' as unknown as 'black').id, 'black');
});

test('idle multiplayer lobby auto-closes after 3 minutes while active matches stay open', () => {
  assert.equal(LOBBY_IDLE_TIMEOUT_SEC, 180);
  const store = new MultiplayerRoomStore();
  const { room: idleRoom } = store.createRoom('h1', 'HostIdle', 'cobalt-sky', 'public');
  store.joinRoom(idleRoom.code, 'g1', 'GuestIdle');
  assert.equal(idleRoom.lobbyTimeRemainingSec, 180);

  const { room: activeRoom } = store.createRoom('h2', 'HostPlay', 'cobalt-sky', 'public');
  store.joinRoom(activeRoom.code, 'g2', 'GuestPlay');
  store.setReady('h2', true);
  store.setReady('g2', true);
  store.startMatch('h2');

  // Tick 179s: neither room closes
  const early = store.tickIdleLobbies(179);
  assert.equal(early.length, 0);
  assert.ok(store.getRoomSnapshot(idleRoom.code));
  assert.equal(Math.round(store.getRoomSnapshot(idleRoom.code)!.lobbyTimeRemainingSec), 1);

  // Tick 2s more: idleRoom closes and notifies both members; playing room stays alive
  const closed = store.tickIdleLobbies(2);
  assert.equal(closed.length, 1);
  assert.equal(closed[0].roomCode, idleRoom.code);
  assert.deepEqual(closed[0].memberIds.sort(), ['g1', 'h1']);
  assert.equal(store.getRoomSnapshot(idleRoom.code), null);
  assert.equal(store.getRoomCodeForPlayer('h1'), null);
  assert.equal(store.getRoomCodeForPlayer('g1'), null);

  // Active match room was not closed
  assert.ok(store.getRoomSnapshot(activeRoom.code));
  assert.equal(store.listPublicRooms().some((r) => r.code === idleRoom.code), false);

  // Rematch resets lobby timeout back to 180s
  store.leaveRoom('g2');
  const rematchRes = store.rematch('h2');
  assert.equal(rematchRes.ok, true);
  if (rematchRes.ok) {
    assert.equal(rematchRes.room.lobbyTimeRemainingSec, LOBBY_IDLE_TIMEOUT_SEC);
  }
});

test('airborne player with cleared inputs falls to the ground under gravity rather than floating', () => {
  const player = createInitialPlayer({ ...PLAYER_SPAWN, y: 12 });
  player.grounded = false;
  const input = emptyInput();

  for (let i = 0; i < 180; i++) {
    stepPlayerPhysics(player, input, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 1 / 60);
  }

  assert.equal(player.grounded, true);
  assert.ok(player.pos.y <= PLAYER_SPAWN.y + 0.01);
});

test('tickAuthoritative emits compact delta stateSync on movement and full snapshots only on events or second boundaries', () => {
  const store = new MultiplayerRoomStore();
  const c = store.createRoom('p1', 'Host');
  store.joinRoom(c.room.code, 'p2', 'Guest');
  store.setReady('p1', true);
  store.setReady('p2', true);
  store.startMatch('p1');

  // Tick 0.05s from whole second (300 -> 299.95, ceil stays 300) with no movement -> 0 updates
  const idleUpdates = store.tickAuthoritative(0.05);
  assert.equal(idleUpdates.length, 0);

  // Move p1 slightly without crossing second boundary -> compact stateSync only
  store.updatePlayerState('p1', {
    pos: { x: 2.34567, y: 1.5, z: -4.12345 },
    vel: { x: 3.1, y: 0, z: -2.2 },
    yaw: 0.45678,
    pitch: -0.12345,
    scoped: true,
    grappleActive: false,
    grapplePoint: null,
  });

  const motionUpdates = store.tickAuthoritative(0.05);
  assert.equal(motionUpdates.length, 1);
  assert.equal(motionUpdates[0].room, null);
  assert.ok(motionUpdates[0].stateSync !== null);
  const p1Sync = motionUpdates[0].stateSync!.players.find((p) => p.id === 'p1');
  assert.ok(p1Sync);
  assert.deepEqual(p1Sync!.pos, [2.346, 1.5, -4.123]);
  assert.equal(p1Sync!.flags, 1); // scoped bit

  // Crossing integer second boundary (299.9 -> 298.9) -> emits full snapshot
  const secUpdates = store.tickAuthoritative(1.0);
  assert.equal(secUpdates.length, 1);
  assert.ok(secUpdates[0].room !== null);
  assert.equal(secUpdates[0].stateSync, null);
});

test('sanitizeClientToken accepts valid tab tokens and rejects short or non-string values', () => {
  assert.equal(sanitizeClientToken('tab_abc12345-xyz'), 'tab_abc12345-xyz');
  assert.equal(sanitizeClientToken('short'), null);
  assert.equal(sanitizeClientToken('bad!@#token123'), 'badtoken123');
  assert.equal(sanitizeClientToken(null), null);
  assert.equal(sanitizeClientToken(12345678), null);
});

test('server-side gravity drops paused airborne multiplayer player to ground when client updates stop', () => {
  const store = new MultiplayerRoomStore();
  const c = store.createRoom('p1', 'Host');
  store.joinRoom(c.room.code, 'p2', 'Guest');
  store.setReady('p1', true);
  store.setReady('p2', true);
  store.startMatch('p1');

  const staleTimestamp = Date.now() - 500;
  store.updatePlayerState(
    'p1',
    {
      pos: { x: 0, y: 14, z: 20 },
      vel: { x: 0, y: 8, z: 0 },
      yaw: 0,
      pitch: 0,
      scoped: false,
      grappleActive: true,
      grapplePoint: { x: 0, y: 24, z: 0 },
      paused: true,
    },
    staleTimestamp
  );

  for (let i = 0; i < 60; i++) {
    store.tickAuthoritative(0.05);
  }

  const snap = store.getRoomSnapshot(c.room.code)!;
  const p1 = snap.players.find((p) => p.id === 'p1')!;
  assert.equal(p1.grappleActive, false);
  assert.equal(p1.grapplePoint, null);
  assert.ok(p1.pos.y <= 0.05, `Paused player should land on the floor (y=${p1.pos.y})`);
});

test('crouch lowers speed/eye height, respects overhead ceiling clearance, and sprint-crouch triggers slide + slide-jump', () => {
  // 1. Crouching caps speed to CROUCH_MAX_SPEED and prevents standing under a 1.9m lintel (above 1.56m crouch, below 2.44m stand)
  const lowRoofBoxes = [
    {
      id: 'low-ceiling',
      minX: -4,
      maxX: 4,
      minY: 1.9,
      maxY: 3.5,
      minZ: -3,
      maxZ: 3,
      style: 'neutral' as const,
    },
  ];
  const crouchPlayer = createInitialPlayer({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
  const crouchWalk = emptyInput();
  crouchWalk.forward = true;
  crouchWalk.crouchHeld = true;
  crouchWalk.crouchJustPressed = true;
  stepPlayerPhysics(crouchPlayer, crouchWalk, lowRoofBoxes, [], [], 1 / 60);
  crouchWalk.crouchJustPressed = false;
  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(crouchPlayer, crouchWalk, lowRoofBoxes, [], [], 1 / 60);
  }
  assert.equal(crouchPlayer.crouching, true);
  assert.equal(crouchPlayer.sliding, false);
  assert.ok(
    Math.hypot(crouchPlayer.vel.x, crouchPlayer.vel.z) <= CROUCH_MAX_SPEED + 0.05,
    'Crouch walk speed should cap cleanly'
  );
  assert.ok(
    crouchPlayer.eyeHeight < PLAYER_EYE_HEIGHT - 0.4,
    `Crouched eye height should drop toward ${PLAYER_CROUCH_EYE_HEIGHT} (got ${crouchPlayer.eyeHeight})`
  );

  // Release crouch while still directly under the 1.5m roof -> stays crouched until walking clear
  crouchPlayer.pos = { x: 0, y: 0, z: 0 };
  const releaseUnderRoof = emptyInput();
  stepPlayerPhysics(crouchPlayer, releaseUnderRoof, lowRoofBoxes, [], [], 1 / 60);
  assert.equal(
    crouchPlayer.crouching,
    true,
    'Player must stay crouched when ceiling prevents standing'
  );

  // Move out from under the low ceiling -> stands back up
  crouchPlayer.pos = { x: 0, y: 0, z: -8 };
  for (let i = 0; i < 20; i++) {
    stepPlayerPhysics(crouchPlayer, releaseUnderRoof, lowRoofBoxes, [], [], 1 / 60);
  }
  assert.equal(crouchPlayer.crouching, false);
  assert.ok(crouchPlayer.eyeHeight > PLAYER_EYE_HEIGHT - 0.1);

  // 2. Sprint + Crouch/Slide button triggers slide boost and slide-jump preserves momentum
  const slidePlayer = createInitialPlayer({ x: 0, y: 0, z: 20, yaw: 0, pitch: 0 });
  const sprintInput = emptyInput();
  sprintInput.forward = true;
  for (let i = 0; i < 30; i++) {
    stepPlayerPhysics(slidePlayer, sprintInput, [], [], [], 1 / 60);
  }
  const triggerSlideInput = emptyInput();
  triggerSlideInput.forward = true;
  triggerSlideInput.crouchHeld = true;
  triggerSlideInput.crouchJustPressed = true;
  const slideRes = stepPlayerPhysics(slidePlayer, triggerSlideInput, [], [], [], 1 / 60);
  assert.equal(slideRes.slid, true);
  assert.equal(slidePlayer.sliding, true);
  const slideSpeed = Math.hypot(slidePlayer.vel.x, slidePlayer.vel.z);
  assert.ok(
    slideSpeed >= SLIDE_BOOST_SPEED * 0.95,
    `Slide should boost speed close to ${SLIDE_BOOST_SPEED} after one friction tick (got ${slideSpeed})`
  );

  triggerSlideInput.crouchJustPressed = false;
  for (let i = 0; i < 10; i++) {
    stepPlayerPhysics(slidePlayer, triggerSlideInput, [], [], [], 1 / 60);
  }
  assert.ok(
    slidePlayer.eyeHeight < PLAYER_CROUCH_EYE_HEIGHT,
    `Slide eye height should dip toward ${PLAYER_SLIDE_EYE_HEIGHT} (got ${slidePlayer.eyeHeight})`
  );

  // Jump out of slide -> jump bonus & slide ends
  const speedBeforeJump = Math.hypot(slidePlayer.vel.x, slidePlayer.vel.z);
  const slideJumpInput = emptyInput();
  slideJumpInput.forward = true;
  slideJumpInput.crouchHeld = true;
  slideJumpInput.jumpHeld = true;
  slideJumpInput.jumpJustPressed = true;
  const jumpRes = stepPlayerPhysics(slidePlayer, slideJumpInput, [], [], [], 1 / 60);
  assert.equal(jumpRes.jumped, true);
  assert.equal(slidePlayer.sliding, false);
  assert.ok(Math.hypot(slidePlayer.vel.x, slidePlayer.vel.z) > speedBeforeJump);

  // 3. Holding crouch mid-air triggers slide upon landing with speed
  const airSlidePlayer = createInitialPlayer({ x: 0, y: 4, z: 0, yaw: 0, pitch: 0 });
  airSlidePlayer.grounded = false;
  airSlidePlayer.vel = { x: 0, y: -6, z: -13 };
  const holdCrouchAir = emptyInput();
  holdCrouchAir.forward = true;
  holdCrouchAir.crouchHeld = true;
  let landedWithSlide = false;
  for (let i = 0; i < 40; i++) {
    const r = stepPlayerPhysics(airSlidePlayer, holdCrouchAir, [], [], [], 1 / 60);
    if (r.slid) {
      landedWithSlide = true;
      break;
    }
  }
  assert.equal(landedWithSlide, true, 'Holding crouch in air should initiate slide on landing');
});

test('multiplayer syncs crouch/slide flags and lowers head & body hitboxes accurately at 1.25x character scale', () => {
  assert.equal(CHARACTER_SCALE, 1.25);
  assert.equal(PLAYER_HEIGHT, 1.95 * 1.25);
  assert.equal(PLAYER_EYE_HEIGHT, 1.75 * 1.25);
  assert.equal(BOT_HEAD_CENTER_Y, 1.62 * 1.25);
  assert.equal(BOT_BODY_HEIGHT, 1.55 * 1.25);
  assert.equal(BOT_BODY_RADIUS, 0.56 * 1.25);

  const crouchDims = getTargetHitboxDimensions(true, false);
  const slideDims = getTargetHitboxDimensions(true, true);

  // Hitbox scaling test: horizontal ray near standing head center
  const shooterEye = { x: 0, y: BOT_HEAD_CENTER_Y + 0.28, z: 12 };
  const straightDir = getLookDirection(0, 0);

  // Standing enemy at z=0 gets headshot; crouching or sliding enemy ducks underneath
  const standingHit = resolveTargetRayHit(
    shooterEye,
    straightDir,
    [{ id: 't1', pos: { x: 0, y: 0, z: 0 }, alive: true, crouching: false, sliding: false }],
    []
  );
  assert.equal(standingHit.targetId, 't1');
  assert.equal(standingHit.headshot, true);

  const duckedUnder = resolveTargetRayHit(
    shooterEye,
    straightDir,
    [{ id: 't1', pos: { x: 0, y: 0, z: 0 }, alive: true, crouching: true, sliding: false }],
    []
  );
  assert.equal(duckedUnder.targetId, null, 'Standing-head-height ray should pass over crouched target');

  const crouchHeadAim = getLookDirection(0, Math.atan2(crouchDims.headCenterY - shooterEye.y, 12));
  const crouchedHeadHit = resolveTargetRayHit(
    shooterEye,
    crouchHeadAim,
    [{ id: 't1', pos: { x: 0, y: 0, z: 0 }, alive: true, crouching: true, sliding: false }],
    []
  );
  assert.equal(crouchedHeadHit.targetId, 't1');
  assert.equal(crouchedHeadHit.headshot, true);

  const slideHeadAim = getLookDirection(0, Math.atan2(slideDims.headCenterY - shooterEye.y, 12));
  const slideHeadHit = resolveTargetRayHit(
    shooterEye,
    slideHeadAim,
    [{ id: 't1', pos: { x: 0, y: 0, z: 0 }, alive: true, crouching: true, sliding: true }],
    []
  );
  assert.equal(slideHeadHit.targetId, 't1');
  assert.equal(slideHeadHit.headshot, true);

  // Compact stateSync flag encoding (bit 2 = crouching, bit 3 = sliding)
  const store = new MultiplayerRoomStore();
  const c = store.createRoom('p1', 'Host');
  store.joinRoom(c.room.code, 'p2', 'Guest');
  store.setReady('p1', true);
  store.setReady('p2', true);
  store.startMatch('p1');

  store.updatePlayerState('p1', {
    pos: { x: 1, y: 0, z: -2 },
    vel: { x: 0, y: 0, z: -18 },
    yaw: 0,
    pitch: 0,
    scoped: false,
    crouching: true,
    sliding: true,
    grappleActive: false,
    grapplePoint: null,
  });

  const syncUpdates = store.tickAuthoritative(0.05);
  const p1Motion = syncUpdates[0]?.stateSync?.players.find((p) => p.id === 'p1');
  assert.ok(p1Motion);
  assert.equal((p1Motion!.flags & 4) !== 0, true, 'Crouching flag bit must be set');
  assert.equal((p1Motion!.flags & 8) !== 0, true, 'Sliding flag bit must be set');
});

test('mobile detection, mode resolution, analog thumbstick physics, wide grapple cone, and auto-fire check work cleanly', () => {
  // 1. Mobile detection signals & mode resolution
  assert.equal(isMobileUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isMobileUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), false);

  assert.equal(
    isMobileRequestHeaders({
      'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
      'sec-ch-ua-mobile': '?1',
    }),
    true
  );
  assert.equal(
    isMobileRequestHeaders({
      'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
      'sec-ch-ua-platform': '"Android"',
    }),
    true
  );
  assert.equal(
    isMobileRequestHeaders({
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"',
    }),
    false
  );

  assert.equal(
    detectMobileFromSignals({
      coarsePointer: true,
      anyCoarseNoHover: true,
      maxTouchPoints: 5,
      innerWidth: 844,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
    }),
    true
  );
  assert.equal(
    detectMobileFromSignals({
      coarsePointer: false,
      anyCoarseNoHover: false,
      maxTouchPoints: 5,
      innerWidth: 1366,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    }),
    true
  );
  assert.equal(
    detectMobileFromSignals({
      coarsePointer: false,
      anyCoarseNoHover: false,
      maxTouchPoints: 0,
      innerWidth: 1440,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    }),
    false
  );

  assert.equal(sanitizeMobileUiMode('on'), 'on');
  assert.equal(sanitizeMobileUiMode('off'), 'off');
  assert.equal(sanitizeMobileUiMode('invalid'), 'auto');

  assert.equal(resolveMobileControlsActive('auto', true, false), true);
  assert.equal(resolveMobileControlsActive('auto', false, true), true);
  assert.equal(resolveMobileControlsActive('auto', false, false), false);
  assert.equal(resolveMobileControlsActive('on', false, false), true);
  assert.equal(resolveMobileControlsActive('off', true, true), false);

  // 2. Analog thumbstick proportional walk vs >=0.72 full sprint
  const halfTiltPlayer = createInitialPlayer({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
  const halfInput = emptyInput();
  halfInput.analogX = 0;
  halfInput.analogY = 0.2;
  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(halfTiltPlayer, halfInput, [], [], [], 1 / 60);
  }

  const fullTiltPlayer = createInitialPlayer({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
  const fullInput = emptyInput();
  fullInput.analogX = 0;
  fullInput.analogY = 0.8; // >= 0.72 maps to 1.0 full sprint
  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(fullTiltPlayer, fullInput, [], [], [], 1 / 60);
  }
  assert.ok(fullTiltPlayer.pos.z < halfTiltPlayer.pos.z, 'Full stick tilt should outrun light tilt');

  // 3. Mobile wider grapple cone (0.9) attaches when slightly off-center where desktop (0.965) misses
  const eye = { x: 0, y: 5, z: 40 };
  const ring = { id: 'ring-wide', x: 0, y: 20, z: 10, radius: 2.2 };
  const exactPitch = Math.atan2(20 - 5, 40 - 10);
  const offAngleDir = getLookDirection(0.42, exactPitch); // ~0.93 dot: misses desktop 0.965, hits mobile 0.90
  assert.equal(findGrappleTarget(eye, offAngleDir, [ring], [], undefined, 0.965), null);
  assert.ok(findGrappleTarget(eye, offAngleDir, [ring], [], undefined, 0.9) !== null);

  // 4. Touch Auto-Fire helper checks unobstructed target alignment and wall occlusion
  const alignedBot = makeTestBot('autofire-bot', 0, 10, 0);
  const shooterEye = { x: 0, y: 10 + PLAYER_EYE_HEIGHT - 0.3, z: 20 };
  const straightAim = getLookDirection(0, 0);
  assert.equal(hasClearCrosshairTarget(shooterEye, straightAim, [alignedBot], []), true);

  const wallBox = {
    id: 'autofire-wall',
    minX: -3,
    maxX: 3,
    minY: 8,
    maxY: 16,
    minZ: 9,
    maxZ: 11,
    style: 'neutral' as const,
  };
  assert.equal(hasClearCrosshairTarget(shooterEye, straightAim, [alignedBot], [wallBox]), false);
  assert.equal(
    hasClearCrosshairTarget(shooterEye, getLookDirection(0.6, 0), [alignedBot], []),
    false
  );
});

test('multiplayer blocks crossplay and isolates mobile and desktop room pools', () => {
  const store = new MultiplayerRoomStore();

  const desktopCreated = store.createRoom('d1', 'DeskHost', 'cobalt-sky', 'public', 'desktop');
  const mobileCreated = store.createRoom('m1', 'MobHost', 'solar-amber', 'public', 'mobile');

  assert.equal(desktopCreated.room.platform, 'desktop');
  assert.equal(mobileCreated.room.platform, 'mobile');

  // Public room browser strictly filters by platform
  const desktopRooms = store.listPublicRooms('desktop');
  assert.equal(desktopRooms.length, 1);
  assert.equal(desktopRooms[0].code, desktopCreated.room.code);
  assert.equal(desktopRooms[0].platform, 'desktop');

  const mobileRooms = store.listPublicRooms('mobile');
  assert.equal(mobileRooms.length, 1);
  assert.equal(mobileRooms[0].code, mobileCreated.room.code);
  assert.equal(mobileRooms[0].platform, 'mobile');

  // Crossplay join attempts are rejected with CROSSPLAY_BLOCKED
  const mobIntoDesk = store.joinRoom(
    desktopCreated.room.code,
    'm2',
    'MobPlayer',
    'cobalt-sky',
    'mobile'
  );
  assert.equal(mobIntoDesk.ok, false);
  if (!mobIntoDesk.ok) {
    assert.equal(mobIntoDesk.errorCode, 'CROSSPLAY_BLOCKED');
  }

  const deskIntoMob = store.joinRoom(
    mobileCreated.room.code,
    'd2',
    'DeskPlayer',
    'cobalt-sky',
    'desktop'
  );
  assert.equal(deskIntoMob.ok, false);
  if (!deskIntoMob.ok) {
    assert.equal(deskIntoMob.errorCode, 'CROSSPLAY_BLOCKED');
  }

  // Matching-platform players join successfully
  const deskMatch = store.joinRoom(
    desktopCreated.room.code,
    'd2',
    'DeskGuest',
    'cobalt-sky',
    'desktop'
  );
  assert.equal(deskMatch.ok, true);

  const mobMatch = store.joinRoom(
    mobileCreated.room.code,
    'm2',
    'MobGuest',
    'solar-amber',
    'mobile'
  );
  assert.equal(mobMatch.ok, true);
});

test('character colors provide all 18 colors, sniper schemes are varied, and multiplayer enforces unique character colors per room', () => {
  const expectedNames = [
    'Red', 'Blue', 'Green', 'Yellow', 'Orange', 'Purple',
    'Pink', 'Cyan', 'Brown', 'White', 'Black', 'Gray',
    'Teal', 'Magenta', 'Gold', 'Navy', 'Maroon', 'Turquoise',
  ];
  assert.equal(PLAYER_COLOR_SCHEMES.length, 18);
  assert.deepEqual(
    PLAYER_COLOR_SCHEMES.map((s) => s.name),
    expectedNames
  );
  assert.equal(new Set(PLAYER_COLOR_SCHEMES.map((s) => s.id)).size, 18);
  assert.equal(getPlayerColorScheme(DEFAULT_PLAYER_COLOR_ID).id, 'red');

  assert.ok(SNIPER_COLOR_SCHEMES.length >= 10);
  assert.equal(getSniperColorScheme(DEFAULT_SNIPER_COLOR_ID).id, 'cobalt-sky');
  const uniqueSniperBodies = new Set(SNIPER_COLOR_SCHEMES.map((s) => s.body));
  const uniqueSniperAccents = new Set(SNIPER_COLOR_SCHEMES.map((s) => s.accent));
  assert.ok(uniqueSniperBodies.size >= 8, 'Sniper schemes should have varied body colors');
  assert.ok(uniqueSniperAccents.size >= 8, 'Sniper schemes should have varied accent colors');

  const store = new MultiplayerRoomStore();
  const created = store.createRoom('p1', 'Host', 'cobalt-sky', 'public', 'desktop');
  const host = created.room.players.find((p) => p.id === 'p1')!;
  assert.ok(PLAYER_COLOR_SCHEMES.some((s) => s.id === host.playerColorId));

  // Up to 8 players joining automatically receive 8 completely distinct colors from the start
  for (let i = 2; i <= 8; i++) {
    const joined = store.joinRoom(created.room.code, `p${i}`, `Player${i}`, 'solar-amber', 'desktop');
    assert.equal(joined.ok, true);
  }
  const fullSnap = store.getRoomSnapshot(created.room.code)!;
  assert.equal(fullSnap.players.length, 8);
  const startColors = fullSnap.players.map((p) => p.playerColorId);
  assert.equal(new Set(startColors).size, 8, 'Every player should start with a distinct color');

  // Attempting to take p1's color from settings fails
  const hostColor = fullSnap.players.find((p) => p.id === 'p1')!.playerColorId;
  const stealAttempt = store.setPlayerCharacterColor('p2', hostColor);
  assert.equal(stealAttempt.ok, false);

  // Switching p2 to an untaken color from settings succeeds and releases p2's old color
  const p2OldColor = fullSnap.players.find((p) => p.id === 'p2')!.playerColorId;
  const unusedColor = PLAYER_COLOR_SCHEMES.find((s) => !startColors.includes(s.id))!.id;
  const switchOk = store.setPlayerCharacterColor('p2', unusedColor);
  assert.equal(switchOk.ok, true);
  if (switchOk.ok) {
    assert.equal(switchOk.room.players.find((p) => p.id === 'p2')?.playerColorId, unusedColor);
  }

  // Host can now switch to p2's released color
  const takeReleased = store.setPlayerCharacterColor('p1', p2OldColor);
  assert.equal(takeReleased.ok, true);
  if (takeReleased.ok) {
    assert.equal(takeReleased.room.players.find((p) => p.id === 'p1')?.playerColorId, p2OldColor);
  }
});

test('crosshair customization sanitization, dot color presets, and dynamic spread scaling work accurately', () => {
  assert.equal(CROSSHAIR_DOT_COLORS.length, 8);
  assert.deepEqual(sanitizeCrosshairSettings(null), DEFAULT_CROSSHAIR_SETTINGS);

  const sanitized = sanitizeCrosshairSettings({
    style: 'circle',
    dotColor: '#38BDF8',
    moveSpreadScale: 2.8,
    grappleSpreadScale: -0.5,
  });
  assert.equal(sanitized.style, 'circle');
  assert.equal(sanitized.dotColor, '#38bdf8');
  assert.equal(sanitized.moveSpreadScale, 2);
  assert.equal(sanitized.grappleSpreadScale, 0);

  const invalid = sanitizeCrosshairSettings({
    style: 'invalid-style',
    dotColor: 'red',
    moveSpreadScale: Number.NaN,
    grappleSpreadScale: 1.34,
  });
  assert.equal(invalid.style, 'classic');
  assert.equal(invalid.dotColor, DEFAULT_CROSSHAIR_SETTINGS.dotColor);
  assert.equal(invalid.moveSpreadScale, DEFAULT_CROSSHAIR_SETTINGS.moveSpreadScale);
  assert.equal(invalid.grappleSpreadScale, 1.3);

  // Standing still baseline
  const idleGap = computeCrosshairGap(DEFAULT_CROSSHAIR_SETTINGS, 0, false, false, false);
  assert.equal(idleGap, 5.5);

  // Moving scales up with speed * moveSpreadScale
  const runGapDefault = computeCrosshairGap(DEFAULT_CROSSHAIR_SETTINGS, 14, false, false, false);
  const runGapLocked = computeCrosshairGap(
    { ...DEFAULT_CROSSHAIR_SETTINGS, moveSpreadScale: 0 },
    14,
    false,
    false,
    false
  );
  assert.ok(runGapDefault > idleGap);
  assert.equal(runGapLocked, 5.5);

  // Grapple adds extra spread scaled by grappleSpreadScale and clamped cleanly
  const grappleGap = computeCrosshairGap(
    { ...DEFAULT_CROSSHAIR_SETTINGS, grappleSpreadScale: 1.5 },
    18,
    true,
    false,
    false
  );
  const grappleZeroScale = computeCrosshairGap(
    { ...DEFAULT_CROSSHAIR_SETTINGS, grappleSpreadScale: 0 },
    18,
    true,
    false,
    false
  );
  assert.ok(grappleGap > grappleZeroScale);
  assert.ok(grappleGap <= 34);
});

test('interactive tutorial defines ordered 7-step progression without inspect and clean default HUD state', () => {
  assert.deepEqual(TUTORIAL_STEP_ORDER, [
    'walk',
    'jump',
    'slide',
    'grapple',
    'scope',
    'shoot',
    'reload',
  ]);
  assert.equal(DEFAULT_TUTORIAL_HUD_STATE.active, false);
  assert.equal(DEFAULT_TUTORIAL_HUD_STATE.stepIndex, 0);
  assert.equal(DEFAULT_TUTORIAL_HUD_STATE.totalSteps, 7);
  assert.equal(DEFAULT_TUTORIAL_HUD_STATE.stepId, 'walk');
  assert.equal(DEFAULT_TUTORIAL_HUD_STATE.completed, false);
  assert.deepEqual(DEFAULT_TUTORIAL_HUD_STATE.walkKeys, {
    w: false,
    a: false,
    s: false,
    d: false,
  });
});

test('reworked bots spawn randomly away from player/obstacles, pick roam targets, track elevations, and hit harder/faster', () => {
  const makeRng = (seedStart: number) => {
    let s = seedStart;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  // Random spawns stay clear of ARENA_BOXES, away from player, and differ across seeds
  const spawnA = pickRandomBotSpawn(BOT_SPAWNS, PLAYER_SPAWN, [], 'bot-a', ARENA_BOXES, 68, makeRng(11));
  const spawnB = pickRandomBotSpawn(BOT_SPAWNS, PLAYER_SPAWN, [], 'bot-b', ARENA_BOXES, 68, makeRng(99));
  assert.equal(isBotPositionBlocked(spawnA.x, spawnA.y, spawnA.z, ARENA_BOXES, 0.55), false);
  assert.equal(isBotPositionBlocked(spawnB.x, spawnB.y, spawnB.z, ARENA_BOXES, 0.55), false);
  assert.ok(Math.hypot(spawnA.x - PLAYER_SPAWN.x, spawnA.z - PLAYER_SPAWN.z) >= 18);
  assert.ok(Math.hypot(spawnA.x - spawnB.x, spawnA.z - spawnB.z) > 1);

  // Random roam target stays unblocked and at least 10m away
  const roam = pickRandomBotRoamTarget({ x: 0, y: 0, z: 0 }, ARENA_BOXES, 68, makeRng(42));
  assert.equal(isBotPositionBlocked(roam.x, roam.y, roam.z, ARENA_BOXES, 0.7), false);
  assert.ok(Math.hypot(roam.x, roam.z) >= 10);

  // Vertical support resolves floor (0), ramp height, and elevated box tops cleanly
  assert.equal(getBotSupportY(0, 56, 0, ARENA_BOXES, ARENA_RAMPS), 0);
  const midRampY = getBotSupportY(-41.5, 15.5, 4.2, ARENA_BOXES, ARENA_RAMPS);
  assert.ok(midRampY > 3.5 && midRampY < 5.0, `Expected ramp height near 4.2m, got ${midRampY}`);
  const bridgeTopY = getBotSupportY(0, 0, 9.4, ARENA_BOXES, ARENA_RAMPS);
  assert.ok(bridgeTopY >= 6.0, `Expected elevated bridge/platform support, got ${bridgeTopY}`);

  // Combat tuning: fast active bots with reduced fire rate and concurrent attackers
  assert.ok(BOT_AREA_FOLLOW_RANGE >= 40);
  assert.ok(BOT_MAX_CONCURRENT_ATTACKERS <= 2);
  assert.equal(BOT_SHOT_DAMAGE.rusher, 20);
  assert.equal(BOT_SHOT_DAMAGE.marksman, 24);
  assert.equal(BOT_SHOT_DAMAGE.overwatch, 32);
  assert.ok(BOT_SHOT_DAMAGE.overwatch < 35);
  assert.ok(BOT_FIRE_COOLDOWN_RANGE.rusher[0] >= 2.5);
  assert.ok(BOT_FIRE_COOLDOWN_RANGE.rusher[1] >= 3.5);
  assert.ok(BOT_TELEGRAPH_DURATION.overwatch < 1.2);
});

test('realistic grapple pendulum tether physics redirects outward radial velocity tangentially', () => {
  const player = createInitialPlayer({ x: 0, y: 15, z: 0, yaw: 0, pitch: 0 });
  player.grounded = false;
  player.grapple.active = true;
  // Anchor directly above at y=25
  player.grapple.point = { x: 0, y: 25, z: 0 };
  player.grapple.maxLength = 10.0; // Current distance is 10.0 (anchor y=25, player y+1=16 -> dy=9)

  // Moving downwards and forward (-Z): downward velocity is outward from anchor!
  player.vel = { x: 0, y: -15, z: -10 };

  const holdInput = emptyInput();
  holdInput.jumpHeld = true;
  stepPlayerPhysics(player, holdInput, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);

  // Taut cable tether constraint should preserve or redirect forward tangential velocity
  assert.ok(player.vel.z < -8, 'Forward tangential swing velocity should be conserved');
  assert.ok(player.grapple.active, 'Grapple should remain active during swing');
});

test('Map C upper deck slabs are grappleable and shaft rim targets allow escaping underground tier', () => {
  const mapC = getArenaMap('c');
  const upperDeckSlabs = mapC.boxes.filter((b) => b.id.startsWith('deck-'));
  assert.ok(upperDeckSlabs.length >= 10);
  assert.ok(upperDeckSlabs.every((b) => b.grappleable === true), 'All upper deck slabs on Map C must be grappleable');

  // Underground floor at -10 is not grappleable
  const undergroundFloor = mapC.boxes.find((b) => b.id === 'underground-floor');
  assert.ok(undergroundFloor);
  assert.equal(undergroundFloor.grappleable, false);

  // Shaft rim points allow quick escape
  assert.ok(mapC.grapplePoints.some((gp) => gp.id.startsWith('gp-c-shaft-')));
});

test('Maps A, B, and C have distinct layouts, tall structures on Map B, and underground -10m tier on Map C with clear spawns', () => {
  assert.equal(getArenaMap('a').id, 'a');
  assert.equal(getArenaMap('b').id, 'b');
  assert.equal(getArenaMap('c').id, 'c');

  // Map A retains classic floor and height
  assert.equal(MAP_A.minFloorY, 0);

  // Map B features towering skyscrapers (>= 28m tall) and elevated bridges
  assert.equal(MAP_B.minFloorY, 0);
  const maxHeightB = Math.max(...MAP_B.boxes.map((b) => b.maxY));
  assert.ok(maxHeightB >= 30, `Expected Map B tall skyscrapers >= 30m, got ${maxHeightB}`);
  assert.ok(
    MAP_B.grapplePoints.some((g) => g.y >= 32),
    'Expected high-altitude grapple points for Map B spires'
  );

  // Map C features an underground vault at -10m with open drop shafts and descending ramps
  assert.equal(MAP_C.minFloorY, -10);
  assert.equal(MAP_C.hasUndergroundLights, true);
  assert.ok(
    MAP_C.ramps.some((r) => r.lowY < 0 || r.highY < 0),
    'Expected Map C ramps descending into underground floor'
  );
  // Central skylight shaft (0, 0) must be open at y = 0 so players fall down to -10m
  assert.equal(
    getBotSupportY(0, 0, 0, MAP_C.boxes, MAP_C.ramps, MAP_C.minFloorY),
    -10
  );

  // Verify every map has distinct boxes and every spawn point is unblocked with solid ground support
  for (const mapDef of Object.values(ARENA_MAPS)) {
    assert.ok(mapDef.botSpawns.length >= 6);
    const allSpawns = [
      mapDef.playerSpawn,
      ...mapDef.duelSpawns,
      ...mapDef.oppositeSpawnPairs.flat(),
      ...mapDef.tdmBlueSpawns,
      ...mapDef.tdmRedSpawns,
      ...mapDef.ffaSpawns,
      ...mapDef.botSpawns,
    ];
    for (const sp of allSpawns) {
      assert.equal(
        isBotPositionBlocked(sp.x, sp.y, sp.z, mapDef.boxes, 0.55),
        false,
        `Spawn (${sp.x}, ${sp.y}, ${sp.z}) blocked on Map ${mapDef.id}`
      );
      assert.equal(
        hasBotGroundSupportAt(sp.x, sp.z, sp.y, mapDef.boxes, mapDef.minFloorY),
        true,
        `Spawn (${sp.x}, ${sp.y}, ${sp.z}) lacks ground support on Map ${mapDef.id}`
      );
      const supportY = getBotSupportY(
        sp.x,
        sp.z,
        sp.y,
        mapDef.boxes,
        mapDef.ramps,
        mapDef.minFloorY
      );
      assert.ok(
        Math.abs(supportY - sp.y) <= 0.15,
        `Spawn y=${sp.y} mismatches support=${supportY} on Map ${mapDef.id}`
      );
    }
  }
});

test('Map C physics clamps player down to -10m underground floor through open skylight drop', () => {
  const player = createInitialPlayer({ x: 0, y: 1, z: 0, yaw: 0, pitch: 0 });
  const idleInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    jumpJustReleased: false,
    crouchHeld: false,
    crouchJustPressed: false,
  };

  for (let i = 0; i < 120; i++) {
    stepPlayerPhysics(
      player,
      idleInput,
      MAP_C.boxes,
      MAP_C.ramps,
      MAP_C.grapplePoints,
      1 / 60,
      MAP_C.minFloorY
    );
  }

  assert.equal(player.grounded, true);
  assert.equal(player.pos.y, -10);
});

test('MultiplayerRoomStore supports pre-match Map A/B/C selection, lobby sync, and Map C underground coordinates', () => {
  const store = new MultiplayerRoomStore(() => 0.25);
  const hostJoin = store.createRoom('host', 'Alpha', 'cobalt-sky', 'public', 'desktop', undefined, 'b');
  assert.equal(hostJoin.room.mapId, 'b');
  assert.equal(store.listPublicRooms('desktop')[0]?.mapId, 'b');

  const guestJoin = store.joinRoom(hostJoin.room.code, 'guest', 'Bravo', 'solar-amber', 'desktop');
  assert.equal(guestJoin.ok, true);
  if (!guestJoin.ok) return;

  // Non-host cannot switch map
  const nonHostSwitch = store.setMap('guest', 'c');
  assert.equal(nonHostSwitch.ok, false);

  // Host switches map to C before match starts
  const hostSwitch = store.setMap('host', 'c');
  assert.equal(hostSwitch.ok, true);
  if (!hostSwitch.ok) return;
  assert.equal(hostSwitch.room.mapId, 'c');

  // Ready up and start on Map C
  store.setReady('host', true);
  store.setReady('guest', true);
  const started = store.startMatch('host');
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.room.mapId, 'c');

  // Map cannot be changed once match is playing
  const midGameSwitch = store.setMap('host', 'a');
  assert.equal(midGameSwitch.ok, false);

  // Underground positions (-10m) are accepted and preserved on Map C
  store.updatePlayerState('host', {
    pos: { x: -20, y: -10, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    scoped: false,
    grappleActive: false,
    grapplePoint: null,
  });
  store.updatePlayerState('guest', {
    pos: { x: -20, y: -10, z: 20 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: Math.PI,
    pitch: 0,
    scoped: false,
    grappleActive: false,
    grapplePoint: null,
  });

  const snap = store.getRoomSnapshot(hostJoin.room.code);
  assert.ok(snap);
  const hostSnap = snap.players.find((p) => p.id === 'host');
  assert.equal(hostSnap?.pos.y, -10);

  // Underground direct LOS shot connects cleanly at y = -10
  const shot = store.handleShot(
    'host',
    { x: -20, y: -10 + 1.75 * CHARACTER_SCALE, z: 0 },
    { x: 0, y: 0, z: 1 },
    false,
    false
  );
  assert.ok(shot && shot.fired);
  assert.equal(shot.hitPlayerId, 'guest');
});

test('in-between grapple physics balances pendulum arc redirection with steady motorized winch pull and upward lift', () => {
  assert.equal(GRAPPLE_PULL_ACCEL, 44.0);
  assert.equal(GRAPPLE_UP_ASSIST, 10.5);
  assert.equal(GRAPPLE_REEL_RATE, 16.0);
  assert.equal(GRAPPLE_RELEASE_LIFT, 3.2);

  const player = createInitialPlayer({ x: 0, y: 12, z: 20, yaw: 0, pitch: 0 });
  player.grounded = false;
  player.grapple.active = true;
  player.grapple.point = { x: 0, y: 30, z: 0 };
  const initialDist = Math.hypot(
    player.grapple.point.x - player.pos.x,
    player.grapple.point.y - (player.pos.y + 1.0),
    player.grapple.point.z - player.pos.z
  );
  player.grapple.maxLength = initialDist;
  player.vel = { x: 0, y: 0, z: 0 };

  const holdInput = emptyInput();
  holdInput.jumpHeld = true;

  // Step several frames: player should experience inward motorized acceleration toward anchor + upward lift
  for (let i = 0; i < 5; i++) {
    stepPlayerPhysics(player, holdInput, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);
  }

  assert.ok(player.vel.z < -2.0, 'In-between grapple should pull forward (-Z) toward anchor');
  assert.ok(player.vel.y > 0.5, 'In-between grapple should provide upward assist against gravity');
  assert.ok(player.grapple.maxLength < initialDist, 'Grapple winch should continuously reel in rope');

  // Slingshot test: when falling downward with taut rope, outward velocity is redirected into forward swing
  player.pos = { x: 0, y: 15, z: 0 };
  player.grapple.point = { x: 0, y: 25, z: 0 };
  player.grapple.maxLength = 10.0;
  player.vel = { x: 0, y: -16, z: -8 };
  stepPlayerPhysics(player, holdInput, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);

  assert.ok(player.vel.z < -8.0, 'Outward drop should be slingshot converted into forward tangential momentum');
  assert.ok(player.grapple.active, 'Grapple remains active during swing');

  // Detach test: releasing jump pops player upward with release lift
  const releaseInput = emptyInput();
  releaseInput.jumpJustReleased = true;
  const vyBefore = player.vel.y;
  const detRes = stepPlayerPhysics(player, releaseInput, ARENA_BOXES, ARENA_RAMPS, GRAPPLE_POINTS, 0.016);

  assert.equal(detRes.grappleDetached, true);
  assert.equal(player.grapple.active, false);
  assert.ok(player.vel.y >= vyBefore + GRAPPLE_RELEASE_LIFT - 0.5, 'Release lift should boost player upward');
});

test('redesigned procedural weapon inspection SFX engine initializes, plays, and cancels cleanly', () => {
  const sound = new SoundEngine();
  assert.ok(sound);

  // Calling playInspect and stopInspect in headless test environment must be safe and idempotent
  sound.playInspect();
  sound.stopInspect();
  sound.stopInspect();

  // Inspect duration helper trims 0.3s ending margin
  assert.ok(Math.abs(computeInspectPlayDuration(4.2) - 3.9) < 1e-9);
  assert.equal(computeInspectPlayDuration(0.3), 0);
  assert.equal(computeInspectPlayDuration(0.1), 0);
});






