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
  roamTarget?: Vec3 | null;
  roamTimer?: number;
  stridePhase?: number;
  chasing?: boolean;
  recoilKick?: number;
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

export type PlayerColorId =
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'orange'
  | 'purple'
  | 'pink'
  | 'cyan'
  | 'brown'
  | 'white'
  | 'black'
  | 'gray'
  | 'teal'
  | 'magenta'
  | 'gold'
  | 'navy'
  | 'maroon'
  | 'turquoise';

export interface PlayerColorScheme {
  id: PlayerColorId;
  name: string;
  armor: number;
  underSuit: number;
  trim: number;
  visor: number;
  swatchHex: string;
}

export const PLAYER_COLOR_SCHEMES: PlayerColorScheme[] = [
  { id: 'red', name: 'Red', armor: 0xdc2626, underSuit: 0x7f1d1d, trim: 0xf87171, visor: 0xfecaca, swatchHex: '#ef4444' },
  { id: 'blue', name: 'Blue', armor: 0x2563eb, underSuit: 0x1e3a8a, trim: 0x60a5fa, visor: 0xbfdbfe, swatchHex: '#3b82f6' },
  { id: 'green', name: 'Green', armor: 0x16a34a, underSuit: 0x14532d, trim: 0x4ade80, visor: 0xbbf7d0, swatchHex: '#22c55e' },
  { id: 'yellow', name: 'Yellow', armor: 0xeab308, underSuit: 0x713f12, trim: 0xfde047, visor: 0xfef9c3, swatchHex: '#eab308' },
  { id: 'orange', name: 'Orange', armor: 0xea580c, underSuit: 0x7c2d12, trim: 0xfb923c, visor: 0xffedd5, swatchHex: '#f97316' },
  { id: 'purple', name: 'Purple', armor: 0x9333ea, underSuit: 0x4c1d95, trim: 0xc084fc, visor: 0xf3e8ff, swatchHex: '#a855f7' },
  { id: 'pink', name: 'Pink', armor: 0xec4899, underSuit: 0x831843, trim: 0xf472b6, visor: 0xfce7f3, swatchHex: '#ec4899' },
  { id: 'cyan', name: 'Cyan', armor: 0x06b6d4, underSuit: 0x164e63, trim: 0x22d3ee, visor: 0xcffafe, swatchHex: '#06b6d4' },
  { id: 'brown', name: 'Brown', armor: 0x78350f, underSuit: 0x451a03, trim: 0xb45309, visor: 0xfde68a, swatchHex: '#92400e' },
  { id: 'white', name: 'White', armor: 0xf1f5f9, underSuit: 0x94a3b8, trim: 0xffffff, visor: 0x38bdf8, swatchHex: '#ffffff' },
  { id: 'black', name: 'Black', armor: 0x111113, underSuit: 0x09090b, trim: 0x52525b, visor: 0xe4e4e7, swatchHex: '#18181b' },
  { id: 'gray', name: 'Gray', armor: 0x6b7280, underSuit: 0x374151, trim: 0x9ca3af, visor: 0xf3f4f6, swatchHex: '#6b7280' },
  { id: 'teal', name: 'Teal', armor: 0x0d9488, underSuit: 0x134e4a, trim: 0x2dd4bf, visor: 0xccfbf1, swatchHex: '#0d9488' },
  { id: 'magenta', name: 'Magenta', armor: 0xc026d3, underSuit: 0x701a75, trim: 0xe879f9, visor: 0xfaf5ff, swatchHex: '#d946ef' },
  { id: 'gold', name: 'Gold', armor: 0xd97706, underSuit: 0x78350f, trim: 0xfbbf24, visor: 0xfef3c7, swatchHex: '#f59e0b' },
  { id: 'navy', name: 'Navy', armor: 0x1e3a8a, underSuit: 0x0f172a, trim: 0x3b82f6, visor: 0x93c5fd, swatchHex: '#1e3a8a' },
  { id: 'maroon', name: 'Maroon', armor: 0x881337, underSuit: 0x4c0519, trim: 0xe11d48, visor: 0xfda4af, swatchHex: '#881337' },
  { id: 'turquoise', name: 'Turquoise', armor: 0x14b8a6, underSuit: 0x115e59, trim: 0x5eead4, visor: 0xf0fdfa, swatchHex: '#2dd4bf' },
];

export const DEFAULT_PLAYER_COLOR_ID: PlayerColorId = 'red';

export function getPlayerColorScheme(id: PlayerColorId): PlayerColorScheme {
  return (
    PLAYER_COLOR_SCHEMES.find((scheme) => scheme.id === id) ??
    PLAYER_COLOR_SCHEMES[0]
  );
}

export type SniperColorId =
  | 'cobalt-sky'
  | 'solar-amber'
  | 'crimson-carbon'
  | 'jade-strike'
  | 'arctic-ivory'
  | 'royal-violet'
  | 'obsidian-gold'
  | 'cyber-teal'
  | 'sunset-blaze'
  | 'titanium-rose';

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
    metal: 0x57534e,
    accent: 0xf59e0b,
    emissive: 0xd97706,
    lens: 0xfde047,
    tracer: 0xfbbf24,
    swatches: ['#27201a', '#57534e', '#f59e0b'],
  },
  {
    id: 'crimson-carbon',
    name: 'Crimson Carbon',
    body: 0x18181b,
    metal: 0x52525b,
    accent: 0xf43f5e,
    emissive: 0xe11d48,
    lens: 0xfda4af,
    tracer: 0xfb7185,
    swatches: ['#18181b', '#52525b', '#f43f5e'],
  },
  {
    id: 'jade-strike',
    name: 'Jade Strike',
    body: 0x064e3b,
    metal: 0x0f766e,
    accent: 0x34d399,
    emissive: 0x10b981,
    lens: 0xa7f3d0,
    tracer: 0x34d399,
    swatches: ['#064e3b', '#0f766e', '#34d399'],
  },
  {
    id: 'arctic-ivory',
    name: 'Arctic Ivory',
    body: 0xe2e8f0,
    metal: 0x94a3b8,
    accent: 0x2563eb,
    emissive: 0x1d4ed8,
    lens: 0x60a5fa,
    tracer: 0x60a5fa,
    swatches: ['#e2e8f0', '#94a3b8', '#2563eb'],
  },
  {
    id: 'royal-violet',
    name: 'Royal Violet',
    body: 0x3b0764,
    metal: 0x581c87,
    accent: 0xc084fc,
    emissive: 0xa855f7,
    lens: 0xf3e8ff,
    tracer: 0xc084fc,
    swatches: ['#3b0764', '#581c87', '#c084fc'],
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    body: 0x09090b,
    metal: 0x27272a,
    accent: 0xfacc15,
    emissive: 0xeab308,
    lens: 0xfef08a,
    tracer: 0xfacc15,
    swatches: ['#09090b', '#27272a', '#facc15'],
  },
  {
    id: 'cyber-teal',
    name: 'Cyber Teal',
    body: 0x134e4a,
    metal: 0x115e59,
    accent: 0x2dd4bf,
    emissive: 0x14b8a6,
    lens: 0x99f6e4,
    tracer: 0x2dd4bf,
    swatches: ['#134e4a', '#115e59', '#2dd4bf'],
  },
  {
    id: 'sunset-blaze',
    name: 'Sunset Blaze',
    body: 0x7c2d12,
    metal: 0x9a3412,
    accent: 0xfb923c,
    emissive: 0xf97316,
    lens: 0xffedd5,
    tracer: 0xfb923c,
    swatches: ['#7c2d12', '#9a3412', '#fb923c'],
  },
  {
    id: 'titanium-rose',
    name: 'Titanium Rose',
    body: 0xcbd5e1,
    metal: 0x64748b,
    accent: 0xec4899,
    emissive: 0xdb2777,
    lens: 0xfbcfe8,
    tracer: 0xf472b6,
    swatches: ['#cbd5e1', '#64748b', '#ec4899'],
  },
];

export const DEFAULT_SNIPER_COLOR_ID: SniperColorId = 'cobalt-sky';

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
  | 'orange'
  | 'crimson'
  | 'violet'
  | 'cyan'
  | 'sandstone'
  | 'teal'
  | 'gold';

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
  skylineAccent: number;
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
    skylineAccent: 0x0284c7,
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
    skylineAccent: 0x38bdf8,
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
    skylineAccent: 0xf59e0b,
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
    skylineAccent: 0x60a5fa,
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
    skylineAccent: 0x4ade80,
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
    skylineAccent: 0xfbbf24,
    sky: 0xecd5bc,
    fog: 0xecd5bc,
    swatchHex: '#CC7711',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    hexLabel: '#991B1B',
    tileBaseCss: '#7f1d1d',
    tileGridCss: 'rgba(254, 202, 202, 0.26)',
    tileHighlightCss: 'rgba(254, 226, 226, 0.16)',
    tileCrosshairCss: 'rgba(252, 165, 165, 0.48)',
    styleMainColors: {
      floor: 0xfff5f5,
      neutral: 0xfef2f2,
      south: 0xfff7ed,
      north: 0xf5f3ff,
      catwalk: 0xfee2e2,
      tower: 0xfecaca,
      accent: 0xfde8e8,
    },
    outerGround: 0x3b0a0a,
    canopyPad: 0xf5c2c2,
    southInlay: 0xf7dfd0,
    northInlay: 0xeadbf5,
    plinth: 0x450a0a,
    skylineMonolith: 0x5c1414,
    skylineRidge: 0x6e1d1d,
    skylineAccent: 0xfb7185,
    sky: 0x2e0b12,
    fog: 0x2e0b12,
    swatchHex: '#991B1B',
  },
  {
    id: 'violet',
    name: 'Violet',
    hexLabel: '#5B21B6',
    tileBaseCss: '#4c1d95',
    tileGridCss: 'rgba(221, 214, 254, 0.28)',
    tileHighlightCss: 'rgba(237, 233, 254, 0.18)',
    tileCrosshairCss: 'rgba(196, 181, 253, 0.5)',
    styleMainColors: {
      floor: 0xf8f6ff,
      neutral: 0xf3efff,
      south: 0xfdf4ff,
      north: 0xeef2ff,
      catwalk: 0xede9fe,
      tower: 0xddd6fe,
      accent: 0xe9e4ff,
    },
    outerGround: 0x210d47,
    canopyPad: 0xd1c4f5,
    southInlay: 0xf0dcf7,
    northInlay: 0xdbe4ff,
    plinth: 0x2e1065,
    skylineMonolith: 0x3b1878,
    skylineRidge: 0x4c238f,
    skylineAccent: 0xe879f9,
    sky: 0x1c1038,
    fog: 0x1c1038,
    swatchHex: '#5B21B6',
  },
  {
    id: 'cyan',
    name: 'Cyan',
    hexLabel: '#0E7490',
    tileBaseCss: '#0e7490',
    tileGridCss: 'rgba(207, 250, 254, 0.3)',
    tileHighlightCss: 'rgba(236, 254, 255, 0.22)',
    tileCrosshairCss: 'rgba(165, 243, 252, 0.54)',
    styleMainColors: {
      floor: 0xf0fcff,
      neutral: 0xe8f9fc,
      south: 0xf4f9fc,
      north: 0xe0f2fe,
      catwalk: 0xcffafe,
      tower: 0xb6e8f2,
      accent: 0xd8f3f9,
    },
    outerGround: 0x083d4d,
    canopyPad: 0xb6e1ec,
    southInlay: 0xdcebf2,
    northInlay: 0xc8e7f9,
    plinth: 0x164e63,
    skylineMonolith: 0x155e75,
    skylineRidge: 0x1f718a,
    skylineAccent: 0x22d3ee,
    sky: 0xa5dce8,
    fog: 0xa5dce8,
    swatchHex: '#0E7490',
  },
  {
    id: 'sandstone',
    name: 'Sandstone',
    hexLabel: '#C29B61',
    tileBaseCss: '#c29b61',
    tileGridCss: 'rgba(69, 44, 14, 0.28)',
    tileHighlightCss: 'rgba(254, 243, 199, 0.26)',
    tileCrosshairCss: 'rgba(92, 58, 18, 0.46)',
    styleMainColors: {
      floor: 0xfdf9f0,
      neutral: 0xf8f0e0,
      south: 0xfff3db,
      north: 0xf2ede4,
      catwalk: 0xf3e7cf,
      tower: 0xe6d5b8,
      accent: 0xefe2ca,
    },
    outerGround: 0x876738,
    canopyPad: 0xdecbb0,
    southInlay: 0xf2dfc0,
    northInlay: 0xe4ddd0,
    plinth: 0x664922,
    skylineMonolith: 0x9c7946,
    skylineRidge: 0xb08d58,
    skylineAccent: 0xf59e0b,
    sky: 0xf3dfc1,
    fog: 0xf3dfc1,
    swatchHex: '#C29B61',
  },
  {
    id: 'teal',
    name: 'Teal',
    hexLabel: '#115E59',
    tileBaseCss: '#115e59',
    tileGridCss: 'rgba(153, 246, 228, 0.28)',
    tileHighlightCss: 'rgba(204, 251, 241, 0.18)',
    tileCrosshairCss: 'rgba(94, 234, 212, 0.5)',
    styleMainColors: {
      floor: 0xf0fdfa,
      neutral: 0xe6faf6,
      south: 0xf0f9f4,
      north: 0xe6f6fa,
      catwalk: 0xccfbf1,
      tower: 0xb5e8de,
      accent: 0xd4f5ee,
    },
    outerGround: 0x073330,
    canopyPad: 0xb2dfd6,
    southInlay: 0xd5ece2,
    northInlay: 0xcbe8f0,
    plinth: 0x134e4a,
    skylineMonolith: 0x194f4b,
    skylineRidge: 0x22635e,
    skylineAccent: 0x2dd4bf,
    sky: 0x14383b,
    fog: 0x14383b,
    swatchHex: '#115E59',
  },
  {
    id: 'gold',
    name: 'Gold',
    hexLabel: '#B45309',
    tileBaseCss: '#3b2809',
    tileGridCss: 'rgba(251, 191, 36, 0.34)',
    tileHighlightCss: 'rgba(254, 240, 138, 0.2)',
    tileCrosshairCss: 'rgba(253, 224, 71, 0.52)',
    styleMainColors: {
      floor: 0xfffbeb,
      neutral: 0xfef5d4,
      south: 0xfff3d6,
      north: 0xf5f3ea,
      catwalk: 0xfde68a,
      tower: 0xf3d478,
      accent: 0xfce9a4,
    },
    outerGround: 0x1c1304,
    canopyPad: 0xebd79c,
    southInlay: 0xf7e1ad,
    northInlay: 0xe5e1d4,
    plinth: 0x451a03,
    skylineMonolith: 0x4a3410,
    skylineRidge: 0x5e4317,
    skylineAccent: 0xfacc15,
    sky: 0x241a0b,
    fog: 0x241a0b,
    swatchHex: '#B45309',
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

export type CrosshairStyle = 'classic' | 'dot' | 'circle' | 't-shape' | 'x-mark';

export interface CrosshairColorPreset {
  id: string;
  nameKey: string;
  hex: string;
}

export const CROSSHAIR_DOT_COLORS: CrosshairColorPreset[] = [
  { id: 'white', nameKey: 'color_white', hex: '#f8fafc' },
  { id: 'cyan', nameKey: 'color_cyan', hex: '#38bdf8' },
  { id: 'green', nameKey: 'color_green', hex: '#4ade80' },
  { id: 'amber', nameKey: 'color_amber', hex: '#f59e0b' },
  { id: 'red', nameKey: 'color_red', hex: '#f43f5e' },
  { id: 'pink', nameKey: 'color_pink', hex: '#f472b6' },
  { id: 'yellow', nameKey: 'color_yellow', hex: '#facc15' },
  { id: 'lime', nameKey: 'color_lime', hex: '#a3e635' },
];

export interface CrosshairSettings {
  style: CrosshairStyle;
  dotColor: string;
  moveSpreadScale: number;
  grappleSpreadScale: number;
}

export const DEFAULT_CROSSHAIR_SETTINGS: CrosshairSettings = {
  style: 'classic',
  dotColor: '#f8fafc',
  moveSpreadScale: 1.0,
  grappleSpreadScale: 1.0,
};

const VALID_CROSSHAIR_STYLES = new Set<CrosshairStyle>([
  'classic',
  'dot',
  'circle',
  't-shape',
  'x-mark',
]);

export function sanitizeCrosshairSettings(raw: unknown): CrosshairSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CROSSHAIR_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const style: CrosshairStyle =
    typeof obj.style === 'string' && VALID_CROSSHAIR_STYLES.has(obj.style as CrosshairStyle)
      ? (obj.style as CrosshairStyle)
      : DEFAULT_CROSSHAIR_SETTINGS.style;
  const dotColor =
    typeof obj.dotColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.dotColor)
      ? obj.dotColor.toLowerCase()
      : DEFAULT_CROSSHAIR_SETTINGS.dotColor;
  const rawMove = Number(obj.moveSpreadScale);
  const moveSpreadScale = Number.isFinite(rawMove)
    ? Math.round(Math.max(0, Math.min(2, rawMove)) * 10) / 10
    : DEFAULT_CROSSHAIR_SETTINGS.moveSpreadScale;
  const rawGrapple = Number(obj.grappleSpreadScale);
  const grappleSpreadScale = Number.isFinite(rawGrapple)
    ? Math.round(Math.max(0, Math.min(2, rawGrapple)) * 10) / 10
    : DEFAULT_CROSSHAIR_SETTINGS.grappleSpreadScale;
  return {
    style,
    dotColor,
    moveSpreadScale,
    grappleSpreadScale,
  };
}

export function computeCrosshairGap(
  settings: CrosshairSettings,
  speed: number,
  grappleActive: boolean,
  crouching: boolean,
  sliding: boolean
): number {
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  const postureOffset = sliding ? 3.5 : crouching ? -2.0 : 0;
  const moveDelta = Math.max(-2.0, safeSpeed * 0.48 + postureOffset) * settings.moveSpreadScale;
  const grappleBoost = grappleActive ? 8.5 * settings.grappleSpreadScale : 0;
  return Math.round(Math.max(3.5, Math.min(34, 5.5 + moveDelta + grappleBoost)) * 10) / 10;
}

export type TutorialStepId =
  | 'walk'
  | 'jump'
  | 'slide'
  | 'grapple'
  | 'scope'
  | 'shoot'
  | 'reload';

export const TUTORIAL_STEP_ORDER: TutorialStepId[] = [
  'walk',
  'jump',
  'slide',
  'grapple',
  'scope',
  'shoot',
  'reload',
];

export interface TutorialHudState {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  stepId: TutorialStepId;
  completed: boolean;
  walkKeys: { w: boolean; a: boolean; s: boolean; d: boolean };
  progress: number;
}

export const DEFAULT_TUTORIAL_HUD_STATE: TutorialHudState = {
  active: false,
  stepIndex: 0,
  totalSteps: TUTORIAL_STEP_ORDER.length,
  stepId: 'walk',
  completed: false,
  walkKeys: { w: false, a: false, s: false, d: false },
  progress: 0,
};

export type ArenaMapId = 'a' | 'b' | 'c';

export const DEFAULT_ARENA_MAP_ID: ArenaMapId = 'a';

export interface ArenaZoneInlay {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  variant: 'canopy' | 'south' | 'north';
}

export interface ArenaMapPresetInfo {
  id: ArenaMapId;
  letter: 'A' | 'B' | 'C';
  nameKey: string;
  descKey: string;
}

export const ARENA_MAP_PRESETS: ArenaMapPresetInfo[] = [
  {
    id: 'a',
    letter: 'A',
    nameKey: 'map_a_name',
    descKey: 'map_a_desc',
  },
  {
    id: 'b',
    letter: 'B',
    nameKey: 'map_b_name',
    descKey: 'map_b_desc',
  },
  {
    id: 'c',
    letter: 'C',
    nameKey: 'map_c_name',
    descKey: 'map_c_desc',
  },
];

export function sanitizeArenaMapId(raw: unknown): ArenaMapId {
  if (raw === 'b' || raw === 'B') return 'b';
  if (raw === 'c' || raw === 'C') return 'c';
  return 'a';
}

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
  crosshairSettings: CrosshairSettings;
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
  playerColorId: PlayerColorId;
  takenPlayerColors: Partial<Record<PlayerColorId, string>>;
  sniperColorId: SniperColorId;
  mapColorId: MapColorId;
  mapId: ArenaMapId;
  matchMode: 'singleplayer' | 'multiplayer' | 'tutorial';
  tutorial: TutorialHudState;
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

