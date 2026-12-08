export type GamePhase = 'title' | 'playing' | 'paused' | 'respawn';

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
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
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
  controls: ControlBindings;
  respawnCooldown: number;
  respawnShieldTimer: number;
  spawnAnimActive: boolean;
  ammoRefillSeq: number;
  healSeq: number;
  inspecting: boolean;
  killFeed: KillFeedEntry[];
  sniperColorId: SniperColorId;
}
