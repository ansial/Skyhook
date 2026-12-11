export type GamePhase = 'title' | 'playing' | 'paused' | 'respawn' | 'ended';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type ZoneStyle = 'floor' | 'neutral' | 'south' | 'north' | 'accent' | 'catwalk' | 'tower';

export interface ArenaBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  style: ZoneStyle;
  grappleable?: boolean;
  /** Decorative plinth/trim thickness, does not alter AABB */
  trimmed?: boolean;
}

export interface ArenaRamp {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Elevation along the ramp axis */
  lowY: number;
  highY: number;
  /** Which side has highY */
  highSide: 'north' | 'south' | 'east' | 'west';
  style: ZoneStyle;
}

export interface GrapplePoint {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface BotSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
  archetype: BotArchetype;
  patrolTargets: Vec3[];
}

export type BotArchetype = 'marksman' | 'rusher' | 'overwatch';

export interface PlayerState {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  grapple: {
    active: boolean;
    point: Vec3 | null;
    cooldown: number;
    maxLength: number;
    wasAirborneDetachTimer: number;
  };
  /** 8-bit unsigned health storage (0..200) */
  hpBits: Uint8Array;
  maxHp: number;
  scoped: boolean;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadTimer: number;
  boltTimer: number;
  recoilPitch: number;
  crouching: boolean;
  sliding: boolean;
  slideTimer: number;
  slideCooldown: number;
  slideDir: Vec3;
  eyeHeight: number;
}

export type MobileUiMode = 'auto' | 'on' | 'off';
export type PlayerPlatform = 'mobile' | 'desktop';

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  analogX?: number;
  analogY?: number;
  grappleMinDot?: number;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  crouchHeld: boolean;
  crouchJustPressed: boolean;
}

export interface RayHit {
  distance: number;
  point: Vec3;
  normal: Vec3;
  boxId: string;
}

export interface BotEntity {
  id: string;
  archetype: BotArchetype;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  /** 8-bit unsigned health storage (0..200) */
  hpBits: Uint8Array;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  koTimer: number;
  hitFlashTimer: number;
  telegraphTimer: number;
  attackCooldown: number;
  patrolIndex: number;
  patrolTargets: Vec3[];
  strafeDir: number;
  strafeTimer: number;
  hasLineOfSight: boolean;
  spawnAnimTimer: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  headshot: boolean;
  airshot: boolean;
  grappleShot: boolean;
  killerIsPlayer: boolean;
  ttl: number;
}

export type SniperColorId =
  | 'cobalt-sky'
  | 'solar-amber'
  | 'crimson-carbon'
  | 'jade-strike'
  | 'arctic-ivory';

export interface SniperColorScheme {
  id: SniperColorId;
  name: string;
  body: number;
  metal: number;
  accent: number;
  emissive: number;
  lens: number;
  tracer: number;
  swatches: [string, string, string];
}

export const SNIPER_COLOR_SCHEMES: SniperColorScheme[] = [
  {
    id: 'cobalt-sky',
    name: 'Cobalt Sky',
    body: 0x1e293b,
    metal: 0x334155,
    accent: 0x0ea5e9,
    emissive: 0x0284c7,
    lens: 0x38bdf8,
    tracer: 0x38bdf8,
    swatches: ['#1e293b', '#334155', '#38bdf8'],
  },
  {
    id: 'solar-amber',
    name: 'Solar Amber',
    body: 0x27201a,
    metal: 0x44403c,
    accent: 0xf59e0b,
    emissive: 0xd97706,
    lens: 0xfde047,
    tracer: 0xfbbf24,
    swatches: ['#27201a', '#44403c', '#f59e0b'],
  },
  {
    id: 'crimson-carbon',
    name: 'Crimson Carbon',
    body: 0x18181b,
    metal: 0x3f3f46,
    accent: 0xf43f5e,
    emissive: 0xe11d48,
    lens: 0xfda4af,
    tracer: 0xfb7185,
    swatches: ['#18181b', '#3f3f46', '#f43f5e'],
  },
  {
    id: 'jade-strike',
    name: 'Jade Strike',
    body: 0x0f241f,
    metal: 0x1e3a34,
    accent: 0x10b981,
    emissive: 0x059669,
    lens: 0x6ee7b7,
    tracer: 0x34d399,
    swatches: ['#0f241f', '#1e3a34', '#10b981'],
  },
  {
    id: 'arctic-ivory',
    name: 'Arctic Ivory',
    body: 0xe2e8f0,
    metal: 0x64748b,
    accent: 0x2563eb,
    emissive: 0x1d4ed8,
    lens: 0x60a5fa,
    tracer: 0x60a5fa,
    swatches: ['#e2e8f0', '#64748b', '#2563eb'],
  },
];

export function getSniperColorScheme(id: SniperColorId): SniperColorScheme {
  return (
    SNIPER_COLOR_SCHEMES.find((scheme) => scheme.id === id) ??
    SNIPER_COLOR_SCHEMES[0]
  );
}

export type MapColorId =
  | 'white'
  | 'black'
  | 'grey'
  | 'dark-blue'
  | 'green'
  | 'orange';

export const DEFAULT_MAP_COLOR_ID: MapColorId = 'black';

export interface LeaderboardEntry {
  id: string;
  name: string;
  team: 'blue' | 'red' | null;
  kills: number;
  deaths: number;
  headshots: number;
  airshots: number;
  streak: number;
  alive: boolean;
  isLocal: boolean;
}

export interface MapColorScheme {
  id: MapColorId;
  name: string;
  hexLabel: string;
  tileBaseCss: string;
  tileGridCss: string;
  tileHighlightCss: string;
  tileCrosshairCss: string;
  styleMainColors: Record<ZoneStyle, number>;
  outerGround: number;
  canopyPad: number;
  southInlay: number;
  northInlay: number;
  plinth: number;
  skylineMonolith: number;
  skylineRidge: number;
  sky: number;
  fog: number;
  swatchHex: string;
}

export const MAP_COLOR_SCHEMES: MapColorScheme[] = [
  {
    id: 'white',
    name: 'White',
    hexLabel: '#FFFFFF',
    tileBaseCss: '#f2f5f9',
    tileGridCss: 'rgba(100, 116, 139, 0.26)',
    tileHighlightCss: 'rgba(255, 255, 255, 0.6)',
    tileCrosshairCss: 'rgba(71, 85, 105, 0.45)',
    styleMainColors: {
      floor: 0xedf1f6,
      neutral: 0xe6ebf2,
      south: 0xe8e4df,
      north: 0xdfe7f2,
      catwalk: 0xe6ebf2,
      tower: 0xcbd5e1,
      accent: 0xdbe2ec,
    },
    outerGround: 0xc5cedb,
    canopyPad: 0xbac4d3,
    southInlay: 0xe2dbd2,
    northInlay: 0xd5dfec,
    plinth: 0x64748b,
    skylineMonolith: 0x9aa8bc,
    skylineRidge: 0xb0bccd,
    sky: 0xc8dcf0,
    fog: 0xc8dcf0,
    swatchHex: '#f8fafc',
  },
  {
    id: 'black',
    name: 'Black',
    hexLabel: '#111318',
    tileBaseCss: '#151820',
    tileGridCss: 'rgba(148, 163, 184, 0.28)',
    tileHighlightCss: 'rgba(255, 255, 255, 0.14)',
    tileCrosshairCss: 'rgba(203, 213, 225, 0.44)',
    styleMainColors: {
      floor: 0xf4f6f8,
      neutral: 0xebeff5,
      south: 0xf7eee6,
      north: 0xe8f0fa,
      catwalk: 0xebeff5,
      tower: 0xd8dee9,
      accent: 0xe2e8f0,
    },
    outerGround: 0x0b0e14,
    canopyPad: 0xcbd5e1,
    southInlay: 0xe6ddd5,
    northInlay: 0xd5e1f0,
    plinth: 0x334155,
    skylineMonolith: 0x202734,
    skylineRidge: 0x2a3342,
    sky: 0x1d2534,
    fog: 0x1d2534,
    swatchHex: '#151820',
  },
  {
    id: 'grey',
    name: 'Grey',
    hexLabel: '#8A94A3',
    tileBaseCss: '#8a94a3',
    tileGridCss: 'rgba(15, 23, 42, 0.3)',
    tileHighlightCss: 'rgba(255, 255, 255, 0.26)',
    tileCrosshairCss: 'rgba(15, 23, 42, 0.46)',
    styleMainColors: {
      floor: 0xf2f4f7,
      neutral: 0xe8ecf2,
      south: 0xf0e8e0,
      north: 0xe0e8f4,
      catwalk: 0xe8ecf2,
      tower: 0xd0d7e2,
      accent: 0xdbe2ec,
    },
    outerGround: 0x5c6675,
    canopyPad: 0xc2cad6,
    southInlay: 0xe5dcd3,
    northInlay: 0xd3deec,
    plinth: 0x475569,
    skylineMonolith: 0x6b7585,
    skylineRidge: 0x7b8595,
    sky: 0x9aa6b8,
    fog: 0x9aa6b8,
    swatchHex: '#8a94a3',
  },
  {
    id: 'dark-blue',
    name: 'Dark Blue',
    hexLabel: '#00072D',
    tileBaseCss: '#00072D',
    tileGridCss: 'rgba(96, 165, 250, 0.34)',
    tileHighlightCss: 'rgba(147, 197, 253, 0.16)',
    tileCrosshairCss: 'rgba(125, 211, 252, 0.48)',
    styleMainColors: {
      floor: 0xf6f8ff,
      neutral: 0xedf2ff,
      south: 0xfff4ea,
      north: 0xe6efff,
      catwalk: 0xedf2ff,
      tower: 0xdce6ff,
      accent: 0xe2ecff,
    },
    outerGround: 0x00041c,
    canopyPad: 0xcbd8f6,
    southInlay: 0xe8e0d8,
    northInlay: 0xd5e3ff,
    plinth: 0x1e3a8a,
    skylineMonolith: 0x0b1647,
    skylineRidge: 0x11205e,
    sky: 0x0e1d4a,
    fog: 0x0e1d4a,
    swatchHex: '#00072D',
  },
  {
    id: 'green',
    name: 'Green',
    hexLabel: '#228B22',
    tileBaseCss: '#228B22',
    tileGridCss: 'rgba(6, 46, 18, 0.34)',
    tileHighlightCss: 'rgba(220, 252, 231, 0.24)',
    tileCrosshairCss: 'rgba(236, 253, 245, 0.48)',
    styleMainColors: {
      floor: 0xf4faf4,
      neutral: 0xebf5eb,
      south: 0xf7f2e8,
      north: 0xe8f3f8,
      catwalk: 0xebf5eb,
      tower: 0xd6e6d6,
      accent: 0xe0efe0,
    },
    outerGround: 0x175e17,
    canopyPad: 0xc2d8c2,
    southInlay: 0xe5e0d5,
    northInlay: 0xd4e8dc,
    plinth: 0x14532d,
    skylineMonolith: 0x2d6a3e,
    skylineRidge: 0x3b7d4e,
    sky: 0xaed4b8,
    fog: 0xaed4b8,
    swatchHex: '#228B22',
  },
  {
    id: 'orange',
    name: 'Orange',
    hexLabel: '#CC7711',
    tileBaseCss: '#CC7711',
    tileGridCss: 'rgba(92, 42, 4, 0.32)',
    tileHighlightCss: 'rgba(255, 247, 237, 0.28)',
    tileCrosshairCss: 'rgba(255, 237, 213, 0.5)',
    styleMainColors: {
      floor: 0xfaf6f0,
      neutral: 0xf3ede4,
      south: 0xfff5e8,
      north: 0xebeef2,
      catwalk: 0xf3ede4,
      tower: 0xe2d8cc,
      accent: 0xede5da,
    },
    outerGround: 0x99560a,
    canopyPad: 0xd8c8b6,
    southInlay: 0xebe0d0,
    northInlay: 0xdcdde2,
    plinth: 0x7c2d12,
    skylineMonolith: 0xb57236,
    skylineRidge: 0xc7884d,
    sky: 0xecd5bc,
    fog: 0xecd5bc,
    swatchHex: '#CC7711',
  },
];

export function getMapColorScheme(id: MapColorId): MapColorScheme {
  return (
    MAP_COLOR_SCHEMES.find((scheme) => scheme.id === id) ??
    MAP_COLOR_SCHEMES.find((scheme) => scheme.id === DEFAULT_MAP_COLOR_ID) ??
    MAP_COLOR_SCHEMES[1]
  );
}

export interface SoundSettings {
  master: number;
  sniper: number;
  game: number;
}

export type ControlAction =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'jumpGrapple'
  | 'crouchSlide'
  | 'scope'
  | 'shoot'
  | 'reload'
  | 'inspect'
  | 'pause';

export type ControlBindings = Record<ControlAction, string>;

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  boltReady: boolean;
  scoped: boolean;
  grappleActive: boolean;
  grappleCanAttach: boolean;
  grappleCooldown: number;
  crouching: boolean;
  sliding: boolean;
  speed: number;
  grounded: boolean;
  eliminations: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  airshots: number;
  streak: number;
  elapsedSeconds: number;
  calloutText: string;
  calloutType: 'normal' | 'headshot' | 'airshot' | 'damage' | 'heal' | null;
  hitmarkerType: 'none' | 'body' | 'head';
  pointerLocked: boolean;
  muted: boolean;
  soundSettings: SoundSettings;
  sensitivity: number;
  toggleSniper: boolean;
  showHitboxes: boolean;
  aimAssist: boolean;
  mobileUiMode: MobileUiMode;
  mobileControlsActive: boolean;
  devicePlatform: PlayerPlatform;
  touchAutoFire: boolean;
  controls: ControlBindings;
  respawnCooldown: number;
  respawnShieldTimer: number;
  spawnAnimActive: boolean;
  ammoRefillSeq: number;
  healSeq: number;
  inspecting: boolean;
  killFeed: KillFeedEntry[];
  lastKillerName: string | null;
  lastKillerHeadshot: boolean;
  lastKillerAirshot: boolean;
  lastKillerGrapple: boolean;
  sniperColorId: SniperColorId;
  mapColorId: MapColorId;
  matchMode: 'singleplayer' | 'multiplayer';
  multiplayerMode: '1v1' | 'tdm' | 'ffa';
  multiplayerRole: 'duelist' | 'spectator' | null;
  localTeam: 'blue' | 'red' | null;
  blueTeamKills: number;
  redTeamKills: number;
  duelRoomCode: string;
  duelOpponentName: string;
  duelOpponentKills: number;
  duelOpponentHp: number;
  duelOpponentMaxHp: number;
  duelKillLimit: number;
  duelTimeRemaining: number;
  duelWinnerId: string | null;
  duelWinnerName: string;
  duelWinReason: 'kills' | 'timer' | 'forfeit' | null;
  duelIsWinner: boolean | null;
  spectatorTargetName: string;
  leaderboard: LeaderboardEntry[];
  scoreboardOpen: boolean;
  fps: number;
  pingMs: number | null;
}

export function computeFpsValue(frameCount: number, elapsedSec: number): number {
  if (
    !Number.isFinite(frameCount) ||
    !Number.isFinite(elapsedSec) ||
    frameCount <= 0 ||
    elapsedSec <= 0
  ) {
    return 0;
  }
  return Math.max(1, Math.round(frameCount / elapsedSec));
}

export function computePingMs(
  sentMs: number,
  receivedMs: number,
  previousPingMs: number | null = null
): number | null {
  if (!Number.isFinite(sentMs) || !Number.isFinite(receivedMs)) {
    return previousPingMs;
  }
  const rawRtt = receivedMs - sentMs;
  if (rawRtt < 0) {
    return previousPingMs;
  }
  const clamped = Math.max(1, Math.round(rawRtt));
  if (previousPingMs === null || !Number.isFinite(previousPingMs)) {
    return clamped;
  }
  return Math.max(1, Math.round(previousPingMs * 0.4 + clamped * 0.6));
}

