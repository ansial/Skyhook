import {
  ARENA_HALF_SIZE,
  getArenaMap,
  getPostureEyeHeight,
} from './arenaData.ts';
import {
  MAX_HEALTH,
  RESPAWN_SHIELD_DURATION,
  resolveTargetRayHit,
  SNIPER_BODY_DAMAGE,
  SNIPER_BOLT_TIME,
  SNIPER_HEAD_DAMAGE,
  SNIPER_RELOAD_TIME,
} from './combat.ts';
import { createInitialPlayer, stepPlayerPhysics } from './physics.ts';
import {
  DEFAULT_ARENA_MAP_ID,
  PLAYER_COLOR_SCHEMES,
  sanitizeArenaMapId,
  SNIPER_COLOR_SCHEMES,
} from './types.ts';
import type {
  ArenaMapId,
  InputState,
  PlayerColorId,
  PlayerPlatform,
  PlayerState,
  SniperColorId,
  Vec3,
} from './types.ts';
export type { PlayerPlatform };

export const MAX_ROOM_PLAYERS = 8;
export const DUEL_KILL_LIMIT = 15;
export const TDM_KILL_LIMIT = 25;
export const FFA_KILL_LIMIT = 15;
export const DUEL_DURATION_SEC = 300;
export const LOBBY_IDLE_TIMEOUT_SEC = 180;
export const DUEL_RESPAWN_DELAY_SEC = 3.0;
export const DUEL_ROUND_REDEPLOY_DELAY_SEC = 3.0;
export const DUEL_RESPAWN_SHIELD_SEC = RESPAWN_SHIELD_DURATION;
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export const DUEL_SPAWNS: readonly [SpawnPoint, SpawnPoint] = [
  { x: 0, y: 3.4, z: 56, yaw: 0, pitch: 0.04 },
  { x: 0, y: 3.4, z: -56, yaw: Math.PI, pitch: 0.04 },
];

/** Symmetric, unobstructed opposite-side arena spawn pairs for 1v1 random round redeploys */
export const OPPOSITE_SPAWN_PAIRS: readonly [SpawnPoint, SpawnPoint][] = [
  // 0: South Terrace Center vs North Terrace Center
  [
    { x: 0, y: 3.4, z: 56, yaw: 0, pitch: 0.04 },
    { x: 0, y: 3.4, z: -56, yaw: Math.PI, pitch: 0.04 },
  ],
  // 1: South Terrace West vs North Terrace East
  [
    { x: -14, y: 3.4, z: 57, yaw: -0.18, pitch: 0.04 },
    { x: 14, y: 3.4, z: -57, yaw: Math.PI - 0.18, pitch: 0.04 },
  ],
  // 2: South Terrace East vs North Terrace West
  [
    { x: 14, y: 3.4, z: 57, yaw: 0.18, pitch: 0.04 },
    { x: -14, y: 3.4, z: -57, yaw: Math.PI + 0.18, pitch: 0.04 },
  ],
  // 3: West Bastion Highground vs East Bastion Highground
  [
    { x: -41.5, y: 8.4, z: 0, yaw: -Math.PI / 2, pitch: 0.02 },
    { x: 41.5, y: 8.4, z: 0, yaw: Math.PI / 2, pitch: 0.02 },
  ],
  // 4: SW Courtyard Wing vs NE Courtyard Wing
  [
    { x: -46, y: 0, z: 50, yaw: Math.atan2(-36, 40), pitch: 0.04 },
    { x: 46, y: 0, z: -50, yaw: Math.atan2(36, -40), pitch: 0.04 },
  ],
  // 5: SE Courtyard Wing vs NW Courtyard Wing
  [
    { x: 46, y: 0, z: 50, yaw: Math.atan2(36, 40), pitch: 0.04 },
    { x: -46, y: 0, z: -50, yaw: Math.atan2(-36, -40), pitch: 0.04 },
  ],
];

export const TDM_BLUE_SPAWNS: readonly SpawnPoint[] = [
  { x: 0, y: 3.4, z: 56, yaw: 0, pitch: 0.04 },
  { x: -14, y: 3.4, z: 57, yaw: -0.15, pitch: 0.04 },
  { x: 14, y: 3.4, z: 57, yaw: 0.15, pitch: 0.04 },
  { x: -46, y: 0, z: 50, yaw: Math.atan2(-36, 40), pitch: 0.04 },
  { x: 46, y: 0, z: 50, yaw: Math.atan2(36, 40), pitch: 0.04 },
];

export const TDM_RED_SPAWNS: readonly SpawnPoint[] = [
  { x: 0, y: 3.4, z: -56, yaw: Math.PI, pitch: 0.04 },
  { x: 14, y: 3.4, z: -57, yaw: Math.PI - 0.15, pitch: 0.04 },
  { x: -14, y: 3.4, z: -57, yaw: Math.PI + 0.15, pitch: 0.04 },
  { x: 46, y: 0, z: -50, yaw: Math.atan2(36, -40), pitch: 0.04 },
  { x: -46, y: 0, z: -50, yaw: Math.atan2(-36, -40), pitch: 0.04 },
];

export const FFA_SPAWNS: readonly SpawnPoint[] = [
  ...TDM_BLUE_SPAWNS.slice(0, 3),
  ...TDM_RED_SPAWNS.slice(0, 3),
  { x: -41.5, y: 8.4, z: 0, yaw: -Math.PI / 2, pitch: 0.02 },
  { x: 41.5, y: 8.4, z: 0, yaw: Math.PI / 2, pitch: 0.02 },
  { x: -46, y: 0, z: 50, yaw: Math.atan2(-36, 40), pitch: 0.04 },
  { x: 46, y: 0, z: -50, yaw: Math.atan2(36, -40), pitch: 0.04 },
];

export type RoomMode = '1v1' | 'tdm' | 'ffa';
export type RoomStatus = 'lobby' | 'playing' | 'ended';
export type RoomRole = 'duelist' | 'spectator';
export type TeamId = 'blue' | 'red';
export type RoomVisibility = 'public' | 'private';

export const ROOM_MODES: readonly RoomMode[] = ['1v1', 'tdm', 'ffa'];

export const ROOM_MODE_INFO: Record<
  RoomMode,
  {
    id: RoomMode;
    label: string;
    killLimit: number;
    durationSec: number;
    description: string;
  }
> = {
  '1v1': {
    id: '1v1',
    label: '1v1 DUELS',
    killLimit: DUEL_KILL_LIMIT,
    durationSec: DUEL_DURATION_SEC,
    description:
      'Head-to-head rounds. Score +1 on elimination and both players redeploy randomly on opposite sides.',
  },
  tdm: {
    id: 'tdm',
    label: 'TEAM DEATHMATCH',
    killLimit: TDM_KILL_LIMIT,
    durationSec: DUEL_DURATION_SEC,
    description:
      'Blue vs Red squad combat for up to 8 human players. First team to 25 kills wins.',
  },
  ffa: {
    id: 'ffa',
    label: 'FFA BATTLEGROUND',
    killLimit: FFA_KILL_LIMIT,
    durationSec: DUEL_DURATION_SEC,
    description:
      'Every player for themselves with up to 8 humans in the arena. First to 15 kills wins.',
  },
};

export function pickRandomOppositeSpawnPair(
  lastPairIndex?: number,
  rng: () => number = Math.random,
  pairs: readonly [SpawnPoint, SpawnPoint][] = OPPOSITE_SPAWN_PAIRS
): { pairIndex: number; spawns: [SpawnPoint, SpawnPoint] } {
  const count = pairs.length;
  let pairIndex = Math.floor(rng() * count) % count;
  if (
    count > 1 &&
    typeof lastPairIndex === 'number' &&
    pairIndex === lastPairIndex
  ) {
    pairIndex = (pairIndex + 1 + Math.floor(rng() * (count - 1))) % count;
  }
  const pair = pairs[pairIndex];
  const flip = rng() < 0.5;
  return {
    pairIndex,
    spawns: flip ? [pair[1], pair[0]] : [pair[0], pair[1]],
  };
}

export interface MultiplayerPlayerSummary {
  id: string;
  name: string;
  ready: boolean;
  isHost: boolean;
  role: RoomRole;
  team: TeamId | null;
  slotIndex: number;
  kills: number;
  deaths: number;
  headshots: number;
  airshots: number;
  shotsFired: number;
  shotsHit: number;
  streak: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  respawnShieldTimer: number;
  playerColorId: PlayerColorId;
  sniperColorId: SniperColorId;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  scoped: boolean;
  grappleActive: boolean;
  grapplePoint: Vec3 | null;
  crouching: boolean;
  sliding: boolean;
}

export interface MultiplayerKillEvent {
  id: number;
  killerId: string;
  killerName: string;
  victimId: string;
  victimName: string;
  headshot: boolean;
  airshot: boolean;
  grappleShot: boolean;
  timestamp: number;
}

export interface PublicRoomSummary {
  code: string;
  mode: RoomMode;
  mapId: ArenaMapId;
  status: RoomStatus;
  visibility: RoomVisibility;
  platform: PlayerPlatform;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  killLimit: number;
}

export interface MultiplayerRoomSnapshot {
  code: string;
  mode: RoomMode;
  mapId: ArenaMapId;
  status: RoomStatus;
  visibility: RoomVisibility;
  platform: PlayerPlatform;
  hostId: string;
  maxPlayers: number;
  killLimit: number;
  durationSec: number;
  timeRemainingSec: number;
  lobbyTimeRemainingSec: number;
  blueScore: number;
  redScore: number;
  roundRedeploying: boolean;
  winnerId: string | null;
  winnerTeam: TeamId | null;
  winReason: 'kills' | 'timer' | 'forfeit' | null;
  players: MultiplayerPlayerSummary[];
  duelistIds: [string | null, string | null];
  spectatorQueueIds: string[];
}

export type ClientWsMessage =
  | {
      type: 'create_room';
      name: string;
      sniperColorId?: SniperColorId;
      playerColorId?: PlayerColorId;
      visibility?: RoomVisibility;
      platform?: PlayerPlatform;
      mapId?: ArenaMapId;
      clientToken?: string;
    }
  | {
      type: 'join_room';
      code: string;
      name: string;
      sniperColorId?: SniperColorId;
      playerColorId?: PlayerColorId;
      platform?: PlayerPlatform;
      clientToken?: string;
    }
  | { type: 'set_mode'; mode: RoomMode }
  | { type: 'set_map'; mapId: ArenaMapId }
  | { type: 'set_visibility'; visibility: RoomVisibility }
  | { type: 'subscribe_rooms'; platform?: PlayerPlatform }
  | { type: 'unsubscribe_rooms' }
  | { type: 'switch_team'; team?: TeamId }
  | { type: 'toggle_ready'; ready?: boolean }
  | { type: 'start_match' }
  | { type: 'rematch' }
  | { type: 'leave_room' }
  | { type: 'set_color'; sniperColorId: SniperColorId }
  | { type: 'set_player_color'; playerColorId: PlayerColorId }
  | {
      type: 'player_state';
      pos: Vec3;
      vel: Vec3;
      yaw: number;
      pitch: number;
      scoped: boolean;
      grappleActive: boolean;
      grapplePoint: Vec3 | null;
      crouching?: boolean;
      sliding?: boolean;
      paused?: boolean;
    }
  | {
      type: 'fire_shot';
      origin: Vec3;
      dir: Vec3;
      airshot: boolean;
      grappleShot: boolean;
    }
  | { type: 'reload_start' }
  | { type: 'ping'; clientTime: number };

export interface CompactPlayerMotion {
  id: string;
  pos: [number, number, number];
  vel: [number, number, number];
  yaw: number;
  pitch: number;
  flags: number; // bit 0 = scoped, bit 1 = grappleActive, bit 2 = crouching, bit 3 = sliding
  grapplePoint?: [number, number, number];
}

export function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

export type ServerWsMessage =
  | { type: 'welcome'; playerId: string; room: MultiplayerRoomSnapshot }
  | { type: 'room_state'; room: MultiplayerRoomSnapshot }
  | { type: 'state_sync'; t: number; players: CompactPlayerMotion[] }
  | { type: 'match_started'; room: MultiplayerRoomSnapshot }
  | {
      type: 'shot_result';
      shooterId: string;
      fired: boolean;
      ammo: number;
      reloading: boolean;
      reloadTimer: number;
      boltTimer: number;
      tracerStart: Vec3;
      tracerEnd: Vec3;
      hitPlayerId: string | null;
      headshot: boolean;
      killed: boolean;
      healed: number;
      shieldBlocked: boolean;
      damage: number;
    }
  | {
      type: 'kill_event';
      event: MultiplayerKillEvent;
      room: MultiplayerRoomSnapshot;
    }
  | {
      type: 'player_respawned';
      playerId: string;
      spawn: SpawnPoint;
      room: MultiplayerRoomSnapshot;
    }
  | { type: 'match_ended'; room: MultiplayerRoomSnapshot }
  | { type: 'rooms_list'; rooms: PublicRoomSummary[]; platform?: PlayerPlatform }
  | { type: 'room_closed'; code: string; reason: 'timeout'; message: string }
  | { type: 'pong'; clientTime: number }
  | { type: 'error'; message: string; code?: string };

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'SKYHOOKER';
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'SKYHOOKER';
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

export function sanitizeSniperColorId(raw: unknown): SniperColorId {
  if (
    typeof raw === 'string' &&
    SNIPER_COLOR_SCHEMES.some((s) => s.id === raw)
  ) {
    return raw as SniperColorId;
  }
  return 'cobalt-sky';
}

export function sanitizePlayerColorId(raw: unknown): PlayerColorId {
  if (
    typeof raw === 'string' &&
    PLAYER_COLOR_SCHEMES.some((s) => s.id === raw)
  ) {
    return raw as PlayerColorId;
  }
  return 'red';
}

export function sanitizeRoomMode(raw: unknown): RoomMode | null {
  if (raw === '1v1' || raw === 'tdm' || raw === 'ffa') {
    return raw;
  }
  return null;
}

export function sanitizeRoomVisibility(raw: unknown): RoomVisibility {
  return raw === 'private' ? 'private' : 'public';
}

export function sanitizePlayerPlatform(raw: unknown): PlayerPlatform {
  return raw === 'mobile' ? 'mobile' : 'desktop';
}

export function sanitizeClientToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned.length >= 8 ? cleaned : null;
}

export function buildInviteUrl(origin: string, rawCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const code = normalizeRoomCode(rawCode);
  return `${cleanOrigin}/?room=${code}`;
}

export function extractInviteRoomCode(search: string): string | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = params.get('room');
  if (!raw) return null;
  const code = normalizeRoomCode(raw);
  return code.length === ROOM_CODE_LENGTH ? code : null;
}

export function generateRoomCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 64; attempt++) {
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  return `SK${Date.now().toString(36).toUpperCase().slice(-4)}`.slice(0, ROOM_CODE_LENGTH);
}

function isFiniteVec3(v: unknown): v is Vec3 {
  if (!v || typeof v !== 'object') return false;
  const obj = v as Record<string, unknown>;
  return (
    typeof obj.x === 'number' &&
    Number.isFinite(obj.x) &&
    typeof obj.y === 'number' &&
    Number.isFinite(obj.y) &&
    typeof obj.z === 'number' &&
    Number.isFinite(obj.z)
  );
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface InternalPlayer {
  id: string;
  name: string;
  ready: boolean;
  role: RoomRole;
  team: TeamId | null;
  slotIndex: number;
  kills: number;
  deaths: number;
  headshots: number;
  airshots: number;
  shotsFired: number;
  shotsHit: number;
  streak: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  respawnShieldTimer: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadTimer: number;
  boltTimer: number;
  playerColorId: PlayerColorId;
  sniperColorId: SniperColorId;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  scoped: boolean;
  grappleActive: boolean;
  grapplePoint: Vec3 | null;
  crouching: boolean;
  sliding: boolean;
  paused: boolean;
  lastMotionAtMs: number;
}

const EMPTY_PAUSED_INPUT: InputState = {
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

interface InternalRoom {
  code: string;
  mode: RoomMode;
  mapId: ArenaMapId;
  status: RoomStatus;
  visibility: RoomVisibility;
  platform: PlayerPlatform;
  hostId: string;
  timeRemainingSec: number;
  lobbyTimeRemainingSec: number;
  blueScore: number;
  redScore: number;
  roundResetTimer: number;
  lastSpawnPairIndex: number;
  winnerId: string | null;
  winnerTeam: TeamId | null;
  winReason: 'kills' | 'timer' | 'forfeit' | null;
  duelistIds: [string | null, string | null];
  spectatorQueueIds: string[];
  players: Map<string, InternalPlayer>;
  killFeedSeq: number;
  motionDirty: boolean;
  fullSyncDirty: boolean;
}

export interface RoomActionError {
  ok: false;
  errorCode: string;
  message: string;
}

export interface RoomJoinedResult {
  ok: true;
  room: MultiplayerRoomSnapshot;
  playerId: string;
}

export interface LeaveRoomResult {
  roomCode: string;
  roomDeleted: boolean;
  room: MultiplayerRoomSnapshot | null;
  matchEnded: boolean;
  respawnedPlayer: { playerId: string; spawn: SpawnPoint } | null;
}

export interface ShotHandleResult {
  ok: boolean;
  roomCode: string;
  fired: boolean;
  ammo: number;
  reloading: boolean;
  reloadTimer: number;
  boltTimer: number;
  tracerStart: Vec3;
  tracerEnd: Vec3;
  hitPlayerId: string | null;
  headshot: boolean;
  killed: boolean;
  healed: number;
  shieldBlocked: boolean;
  damage: number;
  killEvent: MultiplayerKillEvent | null;
  matchEnded: boolean;
  room: MultiplayerRoomSnapshot | null;
}

export interface TickRoomUpdates {
  roomCode: string;
  respawned: Array<{ playerId: string; spawn: SpawnPoint }>;
  matchEnded: boolean;
  room: MultiplayerRoomSnapshot;
}

export interface AuthoritativeTickUpdate {
  roomCode: string;
  respawned: Array<{ playerId: string; spawn: SpawnPoint }>;
  matchEnded: boolean;
  room: MultiplayerRoomSnapshot | null;
  stateSync: { t: number; players: CompactPlayerMotion[] } | null;
}

export interface ClosedLobbyNotice {
  roomCode: string;
  memberIds: string[];
  reason: 'timeout';
  message: string;
}

export class MultiplayerRoomStore {
  private rooms = new Map<string, InternalRoom>();
  private playerToRoom = new Map<string, string>();
  private rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getRoomCodeForPlayer(playerId: string): string | null {
    return this.playerToRoom.get(playerId) ?? null;
  }

  public getRoomSnapshot(code: string): MultiplayerRoomSnapshot | null {
    const room = this.rooms.get(normalizeRoomCode(code));
    return room ? this.toSnapshot(room) : null;
  }

  public getRoomMemberIds(code: string): string[] {
    const room = this.rooms.get(normalizeRoomCode(code));
    if (!room) return [];
    return Array.from(room.players.keys());
  }

  private pickRandomAvailablePlayerColor(
    takenColors: Set<PlayerColorId>
  ): PlayerColorId {
    const available = PLAYER_COLOR_SCHEMES.filter((c) => !takenColors.has(c.id));
    if (available.length > 0) {
      const idx = Math.floor(this.rng() * available.length) % available.length;
      return available[idx].id;
    }
    return PLAYER_COLOR_SCHEMES[0].id;
  }

  public createRoom(
    playerId: string,
    rawName: string,
    sniperColorId?: SniperColorId,
    rawVisibility?: RoomVisibility,
    rawPlatform?: PlayerPlatform,
    _playerColorId?: PlayerColorId,
    rawMapId?: ArenaMapId
  ): RoomJoinedResult {
    if (this.playerToRoom.has(playerId)) {
      this.leaveRoom(playerId);
    }

    const code = generateRoomCode(new Set(this.rooms.keys()));
    const mapId = sanitizeArenaMapId(rawMapId ?? DEFAULT_ARENA_MAP_ID);
    const mapDef = getArenaMap(mapId);
    const spawn = mapDef.duelSpawns[0];
    const assignedColor = this.pickRandomAvailablePlayerColor(new Set());
    const player = this.makePlayer(
      playerId,
      sanitizePlayerName(rawName),
      'duelist',
      null,
      0,
      spawn,
      sanitizeSniperColorId(sniperColorId),
      assignedColor
    );

    const room: InternalRoom = {
      code,
      mode: '1v1',
      mapId,
      status: 'lobby',
      visibility: sanitizeRoomVisibility(rawVisibility),
      platform: sanitizePlayerPlatform(rawPlatform),
      hostId: playerId,
      timeRemainingSec: DUEL_DURATION_SEC,
      lobbyTimeRemainingSec: LOBBY_IDLE_TIMEOUT_SEC,
      blueScore: 0,
      redScore: 0,
      roundResetTimer: 0,
      lastSpawnPairIndex: 0,
      winnerId: null,
      winnerTeam: null,
      winReason: null,
      duelistIds: [playerId, null],
      spectatorQueueIds: [],
      players: new Map([[playerId, player]]),
      killFeedSeq: 0,
      motionDirty: false,
      fullSyncDirty: false,
    };

    this.rooms.set(code, room);
    this.playerToRoom.set(playerId, code);

    return {
      ok: true,
      room: this.toSnapshot(room),
      playerId,
    };
  }

  public setVisibility(
    playerId: string,
    rawVisibility: unknown
  ): { ok: true; room: MultiplayerRoomSnapshot } | RoomActionError {
    const room = this.getRoomByPlayer(playerId);
    if (!room) {
      return { ok: false, errorCode: 'NOT_IN_ROOM', message: 'You are not in a room.' };
    }
    if (room.hostId !== playerId) {
      return {
        ok: false,
        errorCode: 'HOST_ONLY',
        message: 'Only the room host can change room visibility.',
      };
    }
    if (room.status === 'ended') {
      return {
        ok: false,
        errorCode: 'MATCH_ENDED',
        message: 'Return to lobby before changing visibility.',
      };
    }
    room.visibility = sanitizeRoomVisibility(rawVisibility);
    return { ok: true, room: this.toSnapshot(room) };
  }

  public listPublicRooms(platformFilter?: PlayerPlatform): PublicRoomSummary[] {
    const list: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.visibility !== 'public' || room.status === 'ended') {
        continue;
      }
      if (platformFilter && room.platform !== platformFilter) {
        continue;
      }
      const host = room.players.get(room.hostId);
      const modeInfo = ROOM_MODE_INFO[room.mode];
      list.push({
        code: room.code,
        mode: room.mode,
        mapId: room.mapId,
        status: room.status,
        visibility: room.visibility,
        platform: room.platform,
        hostName: host?.name ?? 'HOST',
        playerCount: room.players.size,
        maxPlayers: MAX_ROOM_PLAYERS,
        killLimit: modeInfo.killLimit,
      });
    }
    list.sort((a, b) => {
      const aFull = a.playerCount >= a.maxPlayers ? 1 : 0;
      const bFull = b.playerCount >= b.maxPlayers ? 1 : 0;
      if (aFull !== bFull) return aFull - bFull;
      if (a.status !== b.status) return a.status === 'lobby' ? -1 : 1;
      if (b.playerCount !== a.playerCount) return b.playerCount - a.playerCount;
      return a.code.localeCompare(b.code);
    });
    return list;
  }

  public joinRoom(
    rawCode: string,
    playerId: string,
    rawName: string,
    sniperColorId?: SniperColorId,
    rawPlatform?: PlayerPlatform,
    playerColorId?: PlayerColorId
  ): RoomJoinedResult | RoomActionError {
    const code = normalizeRoomCode(rawCode);
    if (code.length !== ROOM_CODE_LENGTH) {
      return {
        ok: false,
        errorCode: 'INVALID_CODE',
        message: 'Enter a valid 6-character room code.',
      };
    }

    const room = this.rooms.get(code);
    if (!room) {
      return {
        ok: false,
        errorCode: 'ROOM_NOT_FOUND',
        message: `Room ${code} was not found.`,
      };
    }

    const joiningPlatform = sanitizePlayerPlatform(rawPlatform);
    if (joiningPlatform !== room.platform) {
      return {
        ok: false,
        errorCode: 'CROSSPLAY_BLOCKED',
        message:
          room.platform === 'mobile'
            ? 'Crossplay is disabled. This room is for Mobile players only.'
            : 'Crossplay is disabled. This room is for Desktop players only.',
      };
    }

    if (room.players.has(playerId)) {
      return {
        ok: true,
        room: this.toSnapshot(room),
        playerId,
      };
    }

    if (room.players.size >= MAX_ROOM_PLAYERS) {
      return {
        ok: false,
        errorCode: 'ROOM_FULL',
        message: `Room ${code} is full (${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS} players).`,
      };
    }

    if (this.playerToRoom.has(playerId)) {
      this.leaveRoom(playerId);
    }

    const mapDef = getArenaMap(room.mapId);
    let role: RoomRole = 'duelist';
    let team: TeamId | null = null;
    let slotIndex = room.players.size;
    let spawn: SpawnPoint = mapDef.duelSpawns[1];

    if (room.mode === '1v1') {
      if (!room.duelistIds[0]) {
        role = 'duelist';
        slotIndex = 0;
        room.duelistIds[0] = playerId;
        spawn = mapDef.duelSpawns[0];
      } else if (!room.duelistIds[1]) {
        role = 'duelist';
        slotIndex = 1;
        room.duelistIds[1] = playerId;
        spawn = mapDef.duelSpawns[1];
      } else {
        role = 'spectator';
        slotIndex = room.spectatorQueueIds.length;
        room.spectatorQueueIds.push(playerId);
      }
    } else if (room.mode === 'tdm') {
      role = 'duelist';
      team = this.pickBalancedTeam(room);
      spawn = this.pickSpawnForPlayer(room, team, slotIndex);
    } else {
      role = 'duelist';
      team = null;
      spawn = mapDef.ffaSpawns[slotIndex % mapDef.ffaSpawns.length];
    }

    const takenColors = new Set<PlayerColorId>();
    for (const existingPlayer of room.players.values()) {
      takenColors.add(existingPlayer.playerColorId);
    }
    const assignedColor = this.pickRandomAvailablePlayerColor(takenColors);

    const player = this.makePlayer(
      playerId,
      sanitizePlayerName(rawName),
      role,
      team,
      slotIndex,
      spawn,
      sanitizeSniperColorId(sniperColorId),
      assignedColor
    );

    room.players.set(playerId, player);
    this.playerToRoom.set(playerId, code);
    this.recomputeSlotIndices(room);

    return {
      ok: true,
      room: this.toSnapshot(room),
      playerId,
    };
  }

  public setMode(
    playerId: string,
    rawMode: unknown
  ): { ok: true; room: MultiplayerRoomSnapshot } | RoomActionError {
    const room = this.getRoomByPlayer(playerId);
    if (!room) {
      return { ok: false, errorCode: 'NOT_IN_ROOM', message: 'You are not in a room.' };
    }
    if (room.hostId !== playerId) {
      return {
        ok: false,
        errorCode: 'HOST_ONLY',
        message: 'Only the room host can change the gamemode.',
      };
    }
    if (room.status !== 'lobby') {
      return {
        ok: false,
        errorCode: 'MATCH_IN_PROGRESS',
        message: 'Gamemode can only be changed in the lobby.',
      };
    }
    const mode = sanitizeRoomMode(rawMode);
    if (!mode) {
      return {
        ok: false,
        errorCode: 'INVALID_MODE',
        message: 'Invalid gamemode selected.',
      };
    }

    room.mode = mode;
    room.timeRemainingSec = ROOM_MODE_INFO[mode].durationSec;
    room.blueScore = 0;
    room.redScore = 0;
    room.roundResetTimer = 0;
    room.winnerId = null;
    room.winnerTeam = null;
    room.winReason = null;

    this.reorganizePlayersForMode(room, true);

    return { ok: true, room: this.toSnapshot(room) };
  }

  public setMap(
    playerId: string,
    rawMapId: unknown
  ): { ok: true; room: MultiplayerRoomSnapshot } | RoomActionError {
    const room = this.getRoomByPlayer(playerId);
    if (!room) {
      return { ok: false, errorCode: 'NOT_IN_ROOM', message: 'You are not in a room.' };
    }
    if (room.hostId !== playerId) {
      return {
        ok: false,
        errorCode: 'HOST_ONLY',
        message: 'Only the room host can change the arena map.',
      };
    }
    if (room.status !== 'lobby') {
      return {
        ok: false,
        errorCode: 'MATCH_IN_PROGRESS',
        message: 'Arena map can only be changed in the lobby.',
      };
    }
    if (rawMapId !== 'a' && rawMapId !== 'b' && rawMapId !== 'c') {
      return {
        ok: false,
        errorCode: 'INVALID_MAP',
        message: 'Invalid arena map selected.',
      };
    }

    room.mapId = rawMapId;
    this.reorganizePlayersForMode(room, false);
    return { ok: true, room: this.toSnapshot(room) };
  }

  public switchTeam(
    playerId: string,
    explicitTeam?: TeamId
  ): { ok: true; room: MultiplayerRoomSnapshot } | RoomActionError {
    const room = this.getRoomByPlayer(playerId);
    if (!room) {
      return { ok: false, errorCode: 'NOT_IN_ROOM', message: 'You are not in a room.' };
    }
    if (room.mode !== 'tdm') {
      return {
        ok: false,
        errorCode: 'INVALID_MODE',
        message: 'Teams are only used in Team Deathmatch.',
      };
    }
    if (room.status !== 'lobby') {
      return {
        ok: false,
        errorCode: 'MATCH_IN_PROGRESS',
        message: 'Teams can only be switched in the lobby.',
      };
    }
    const player = room.players.get(playerId)!;
    const nextTeam: TeamId =
      explicitTeam === 'blue' || explicitTeam === 'red'
        ? explicitTeam
        : player.team === 'blue'
          ? 'red'
          : 'blue';
    player.team = nextTeam;
    player.ready = false;
    this.recomputeSlotIndices(room);
    return { ok: true, room: this.toSnapshot(room) };
  }

  public leaveRoom(playerId: string): LeaveRoomResult | null {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;

    const room = this.rooms.get(code);
    this.playerToRoom.delete(playerId);
    if (!room) return null;

    const leaving = room.players.get(playerId);
    room.players.delete(playerId);

    if (room.players.size === 0) {
      this.rooms.delete(code);
      return {
        roomCode: code,
        roomDeleted: true,
        room: null,
        matchEnded: false,
        respawnedPlayer: null,
      };
    }

    if (room.hostId === playerId) {
      const nextHostId =
        room.duelistIds.find((id) => id && id !== playerId && room.players.has(id)) ??
        room.spectatorQueueIds.find((id) => id !== playerId && room.players.has(id)) ??
        Array.from(room.players.keys())[0];
      room.hostId = nextHostId;
    }

    let matchEnded = false;
    let respawnedPlayer: { playerId: string; spawn: SpawnPoint } | null = null;

    room.spectatorQueueIds = room.spectatorQueueIds.filter((id) => id !== playerId);

    if (room.mode === '1v1') {
      const slotLeft =
        room.duelistIds[0] === playerId
          ? 0
          : room.duelistIds[1] === playerId
            ? 1
            : -1;

      if (slotLeft !== -1) {
        room.duelistIds[slotLeft] = null;

        if (room.status === 'playing') {
          if (room.spectatorQueueIds.length > 0) {
            const promotedId = room.spectatorQueueIds.shift()!;
            const promoted = room.players.get(promotedId);
            if (promoted) {
              const mapDef = getArenaMap(room.mapId);
              room.duelistIds[slotLeft] = promotedId;
              promoted.role = 'duelist';
              promoted.team = null;
              promoted.slotIndex = slotLeft;
              this.resetPlayerForMatch(promoted, mapDef.duelSpawns[slotLeft], true);
              respawnedPlayer = { playerId: promotedId, spawn: mapDef.duelSpawns[slotLeft] };
            }
          } else {
            const remainingId = room.duelistIds[slotLeft === 0 ? 1 : 0];
            room.status = 'ended';
            room.roundResetTimer = 0;
            room.winnerId = remainingId ?? null;
            room.winReason = 'forfeit';
            matchEnded = true;
          }
        } else {
          if (room.spectatorQueueIds.length > 0) {
            const promotedId = room.spectatorQueueIds.shift()!;
            const promoted = room.players.get(promotedId);
            if (promoted) {
              room.duelistIds[slotLeft] = promotedId;
              promoted.role = 'duelist';
              promoted.team = null;
              promoted.slotIndex = slotLeft;
              promoted.ready = false;
            }
          }
        }
      }
    } else if (room.mode === 'tdm' && room.status === 'playing') {
      let blueAlive = 0;
      let redAlive = 0;
      for (const p of room.players.values()) {
        if (p.team === 'blue') blueAlive += 1;
        else if (p.team === 'red') redAlive += 1;
      }
      if (blueAlive === 0 || redAlive === 0) {
        room.status = 'ended';
        room.winnerTeam = blueAlive > 0 ? 'blue' : redAlive > 0 ? 'red' : null;
        room.winReason = 'forfeit';
        matchEnded = true;
      }
    } else if (room.mode === 'ffa' && room.status === 'playing') {
      if (room.players.size < 2) {
        const remaining = Array.from(room.players.values())[0];
        room.status = 'ended';
        room.winnerId = remaining?.id ?? null;
        room.winReason = 'forfeit';
        matchEnded = true;
      }
    }

    if (leaving) {
      this.recomputeSlotIndices(room);
    }

    return {
      roomCode: code,
      roomDeleted: false,
      room: this.toSnapshot(room),
      matchEnded,
      respawnedPlayer,
    };
  }

  public setReady(
    playerId: string,
    explicitReady?: boolean
  ): { ok: true; room: MultiplayerRoomSnapshot } | RoomActionError {
    const room = this.getRoomByPlayer(playerId);
    if (!room) {
      return { ok: false, errorCode: 'NOT_IN_ROOM', message: 'You are not in a room.' };
    }
    const player = room.players.get(playerId)!;
    if (room.status !== 'lobby') {
      return {
        ok: false,
        errorCode: 'MATCH_IN_PROGRESS',
        message: 'Ready status can only be changed in the lobby.',
      };
    }
    player.ready =
      typeof explicitReady === 'boolean' ? explicitReady : !player.ready;
    return { ok: true, room: this.toSnapshot(room) };
  }

  public setPlayerColor(
    playerId: string,
    sniperColorId: SniperColorId
  ): MultiplayerRoomSnapshot | null {
    const room = this.getRoomByPlayer(playerId);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;
    player.sniperColorId = sanitizeSniperColorId(sniperColorId);
    return this.toSnapshot(room);
  }

  public setPlayerCharacterColor(
    playerId: string,
    rawColorId: PlayerColorId
  ): { ok: true; room: MultiplayerRoomSnapshot } | { ok: false; message: string } {
    const room = this.getRoomByPlayer(playerId);
    if (!room) return { ok: false, message: 'Not in room' };
    const sanitizedColor = sanitizePlayerColorId(rawColorId);

    for (const [otherId, p] of room.players.entries()) {
      if (otherId !== playerId && p.playerColorId === sanitizedColor) {
        return {
          ok: false,
          message: `Color ${sanitizedColor} is already taken by ${p.name}.`,
        };
      }
    }

    const player = room.players.get(playerId);
    if (!player) return { ok: false, message: 'Player not found' };
    player.playerColorId = sanitizedColor;
    return { ok: true, room: this.toSnapshot(room) };
  }

  public startMatch(
    playerId: string
  ): { ok: true; room: MultiplayerRoomSnapshot } | RoomActionError {
    const room = this.getRoomByPlayer(playerId);
    if (!room) {
      return { ok: false, errorCode: 'NOT_IN_ROOM', message: 'You are not in a room.' };
    }
    if (room.hostId !== playerId) {
      return {
        ok: false,
        errorCode: 'HOST_ONLY',
        message: 'Only the room host can start the match.',
      };
    }
    if (room.status === 'playing') {
      return {
        ok: false,
        errorCode: 'ALREADY_PLAYING',
        message: 'The match is already running.',
      };
    }

    if (room.mode === '1v1') {
      const d0 = room.duelistIds[0] ? room.players.get(room.duelistIds[0]) : undefined;
      const d1 = room.duelistIds[1] ? room.players.get(room.duelistIds[1]) : undefined;
      if (!d0 || !d1) {
        return {
          ok: false,
          errorCode: 'NEED_TWO_PLAYERS',
          message: 'At least 2 human players are required to start 1v1 DUELS.',
        };
      }
      if (!d0.ready || !d1.ready) {
        return {
          ok: false,
          errorCode: 'PLAYERS_NOT_READY',
          message: 'Both active duelists must toggle Ready before starting.',
        };
      }

      room.status = 'playing';
      room.timeRemainingSec = ROOM_MODE_INFO['1v1'].durationSec;
      room.blueScore = 0;
      room.redScore = 0;
      room.roundResetTimer = 0;
      room.winnerId = null;
      room.winnerTeam = null;
      room.winReason = null;

      const mapDef = getArenaMap(room.mapId);
      const pick = pickRandomOppositeSpawnPair(undefined, this.rng, mapDef.oppositeSpawnPairs);
      room.lastSpawnPairIndex = pick.pairIndex;
      this.resetPlayerForMatch(d0, pick.spawns[0], false);
      this.resetPlayerForMatch(d1, pick.spawns[1], false);

      for (const specId of room.spectatorQueueIds) {
        const spec = room.players.get(specId);
        if (spec) {
          spec.role = 'spectator';
          spec.team = null;
          spec.alive = false;
          spec.kills = 0;
          spec.deaths = 0;
          spec.headshots = 0;
          spec.airshots = 0;
          spec.shotsFired = 0;
          spec.shotsHit = 0;
          spec.streak = 0;
        }
      }
      this.recomputeSlotIndices(room);
      return { ok: true, room: this.toSnapshot(room) };
    }

    if (room.players.size < 2) {
      return {
        ok: false,
        errorCode: 'NEED_TWO_PLAYERS',
        message: 'At least 2 human players are required to start.',
      };
    }

    for (const p of room.players.values()) {
      if (!p.ready) {
        return {
          ok: false,
          errorCode: 'PLAYERS_NOT_READY',
          message: 'All players in the room must toggle Ready before starting.',
        };
      }
    }

    if (room.mode === 'tdm') {
      let blueCount = 0;
      let redCount = 0;
      for (const p of room.players.values()) {
        if (p.team === 'blue') blueCount += 1;
        else if (p.team === 'red') redCount += 1;
      }
      if (blueCount === 0 || redCount === 0) {
        return {
          ok: false,
          errorCode: 'UNBALANCED_TEAMS',
          message: 'Team Deathmatch requires at least 1 player on both Blue and Red teams.',
        };
      }
    }

    room.status = 'playing';
    room.timeRemainingSec = ROOM_MODE_INFO[room.mode].durationSec;
    room.blueScore = 0;
    room.redScore = 0;
    room.roundResetTimer = 0;
    room.winnerId = null;
    room.winnerTeam = null;
    room.winReason = null;

    const mapDef = getArenaMap(room.mapId);
    let blueIdx = 0;
    let redIdx = 0;
    let ffaIdx = 0;
    for (const p of room.players.values()) {
      p.role = 'duelist';
      let spawn: SpawnPoint;
      if (room.mode === 'tdm') {
        if (p.team === 'red') {
          spawn = mapDef.tdmRedSpawns[redIdx % mapDef.tdmRedSpawns.length];
          redIdx += 1;
        } else {
          p.team = 'blue';
          spawn = mapDef.tdmBlueSpawns[blueIdx % mapDef.tdmBlueSpawns.length];
          blueIdx += 1;
        }
      } else {
        p.team = null;
        spawn = mapDef.ffaSpawns[ffaIdx % mapDef.ffaSpawns.length];
        ffaIdx += 1;
      }
      this.resetPlayerForMatch(p, spawn, false);
    }

    this.recomputeSlotIndices(room);
    return { ok: true, room: this.toSnapshot(room) };
  }

  public rematch(
    playerId: string
  ): { ok: true; room: MultiplayerRoomSnapshot } | RoomActionError {
    const room = this.getRoomByPlayer(playerId);
    if (!room) {
      return { ok: false, errorCode: 'NOT_IN_ROOM', message: 'You are not in a room.' };
    }
    if (room.hostId !== playerId) {
      return {
        ok: false,
        errorCode: 'HOST_ONLY',
        message: 'Only the room host can queue the next match.',
      };
    }
    if (room.status === 'playing') {
      return {
        ok: false,
        errorCode: 'MATCH_IN_PROGRESS',
        message: 'Match is currently in progress.',
      };
    }

    if (
      room.mode === '1v1' &&
      room.spectatorQueueIds.length > 0 &&
      room.duelistIds[0] &&
      room.duelistIds[1]
    ) {
      const winnerSlot =
        room.winnerId && room.duelistIds[1] === room.winnerId ? 1 : 0;
      const keepId = room.duelistIds[winnerSlot]!;
      const rotateOutId = room.duelistIds[winnerSlot === 0 ? 1 : 0]!;
      const nextChallengerId = room.spectatorQueueIds.shift()!;
      room.spectatorQueueIds.push(rotateOutId);
      room.duelistIds = [keepId, nextChallengerId];
    }

    room.status = 'lobby';
    room.timeRemainingSec = ROOM_MODE_INFO[room.mode].durationSec;
    room.lobbyTimeRemainingSec = LOBBY_IDLE_TIMEOUT_SEC;
    room.blueScore = 0;
    room.redScore = 0;
    room.roundResetTimer = 0;
    room.winnerId = null;
    room.winnerTeam = null;
    room.winReason = null;

    this.reorganizePlayersForMode(room, true);
    return { ok: true, room: this.toSnapshot(room) };
  }

  public updatePlayerState(
    playerId: string,
    payload: {
      pos: Vec3;
      vel: Vec3;
      yaw: number;
      pitch: number;
      scoped: boolean;
      grappleActive: boolean;
      grapplePoint: Vec3 | null;
      crouching?: boolean;
      sliding?: boolean;
      paused?: boolean;
    },
    nowMs = Date.now()
  ): void {
    const room = this.getRoomByPlayer(playerId);
    if (!room || room.status !== 'playing') return;
    if (room.mode === '1v1' && room.roundResetTimer > 0) return;
    const player = room.players.get(playerId);
    if (!player || player.role !== 'duelist' || !player.alive) return;

    if (!isFiniteVec3(payload.pos) || !isFiniteVec3(payload.vel)) return;
    if (!Number.isFinite(payload.yaw) || !Number.isFinite(payload.pitch)) return;

    const mapDef = getArenaMap(room.mapId);
    const bound = ARENA_HALF_SIZE - 0.5;
    const nx = clamp(payload.pos.x, -bound, bound);
    const ny = clamp(payload.pos.y, mapDef.minFloorY - 1, mapDef.maxSkyY);
    const nz = clamp(payload.pos.z, -bound, bound);
    const nvx = clamp(payload.vel.x, -60, 60);
    const nvy = clamp(payload.vel.y, -60, 60);
    const nvz = clamp(payload.vel.z, -60, 60);
    const npitch = clamp(payload.pitch, -Math.PI / 2, Math.PI / 2);
    const nscoped = Boolean(payload.scoped);
    const ngrapple = Boolean(payload.grappleActive);
    const nsliding = Boolean(payload.sliding);
    const ncrouching = Boolean(payload.crouching) || nsliding;
    const npaused = Boolean(payload.paused);

    const changed =
      Math.abs(player.pos.x - nx) > 1e-3 ||
      Math.abs(player.pos.y - ny) > 1e-3 ||
      Math.abs(player.pos.z - nz) > 1e-3 ||
      Math.abs(player.yaw - payload.yaw) > 5e-4 ||
      Math.abs(player.pitch - npitch) > 5e-4 ||
      player.scoped !== nscoped ||
      player.grappleActive !== ngrapple ||
      player.crouching !== ncrouching ||
      player.sliding !== nsliding ||
      player.paused !== npaused;

    player.pos.x = nx;
    player.pos.y = ny;
    player.pos.z = nz;
    player.vel.x = nvx;
    player.vel.y = nvy;
    player.vel.z = nvz;
    player.yaw = payload.yaw;
    player.pitch = npitch;
    player.scoped = nscoped;
    player.grappleActive = ngrapple;
    player.crouching = ncrouching;
    player.sliding = nsliding;
    player.paused = npaused;
    player.lastMotionAtMs = nowMs;
    if (ngrapple && isFiniteVec3(payload.grapplePoint)) {
      const gx = clamp(payload.grapplePoint.x, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
      const gy = clamp(payload.grapplePoint.y, mapDef.minFloorY - 1, mapDef.maxSkyY);
      const gz = clamp(payload.grapplePoint.z, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
      if (!player.grapplePoint) {
        player.grapplePoint = { x: gx, y: gy, z: gz };
      } else {
        player.grapplePoint.x = gx;
        player.grapplePoint.y = gy;
        player.grapplePoint.z = gz;
      }
    } else {
      player.grapplePoint = null;
    }

    if (changed) {
      room.motionDirty = true;
    }
  }

  public handleReloadStart(playerId: string): boolean {
    const room = this.getRoomByPlayer(playerId);
    if (!room || room.status !== 'playing') return false;
    const player = room.players.get(playerId);
    if (!player || player.role !== 'duelist' || !player.alive) return false;
    if (player.reloading || player.reloadTimer > 0 || player.ammo >= player.maxAmmo) {
      return false;
    }
    player.reloading = true;
    player.reloadTimer = SNIPER_RELOAD_TIME;
    player.scoped = false;
    room.fullSyncDirty = true;
    room.motionDirty = true;
    return true;
  }

  public handleShot(
    playerId: string,
    rawOrigin: Vec3,
    rawDir: Vec3,
    airshotHint: boolean,
    grappleShotHint: boolean,
    nowMs = Date.now()
  ): ShotHandleResult | null {
    const room = this.getRoomByPlayer(playerId);
    if (!room) return null;
    const shooter = room.players.get(playerId);
    if (!shooter) return null;

    if (
      room.status !== 'playing' ||
      (room.mode === '1v1' && room.roundResetTimer > 0) ||
      shooter.role !== 'duelist' ||
      !shooter.alive ||
      shooter.reloading ||
      shooter.reloadTimer > 0 ||
      shooter.boltTimer > 0 ||
      shooter.ammo <= 0 ||
      !isFiniteVec3(rawOrigin) ||
      !isFiniteVec3(rawDir)
    ) {
      const fallbackEye: Vec3 = {
        x: shooter.pos.x,
        y: shooter.pos.y + getPostureEyeHeight(shooter.crouching, shooter.sliding),
        z: shooter.pos.z,
      };
      return {
        ok: false,
        roomCode: room.code,
        fired: false,
        ammo: shooter.ammo,
        reloading: shooter.reloading,
        reloadTimer: shooter.reloadTimer,
        boltTimer: shooter.boltTimer,
        tracerStart: fallbackEye,
        tracerEnd: fallbackEye,
        hitPlayerId: null,
        headshot: false,
        killed: false,
        healed: 0,
        shieldBlocked: false,
        damage: 0,
        killEvent: null,
        matchEnded: false,
        room: null,
      };
    }

    const dirLen = Math.hypot(rawDir.x, rawDir.y, rawDir.z);
    if (dirLen < 1e-4) return null;
    const aimDir: Vec3 = {
      x: rawDir.x / dirLen,
      y: rawDir.y / dirLen,
      z: rawDir.z / dirLen,
    };

    const serverEye: Vec3 = {
      x: shooter.pos.x,
      y: shooter.pos.y + getPostureEyeHeight(shooter.crouching, shooter.sliding),
      z: shooter.pos.z,
    };
    const offX = rawOrigin.x - serverEye.x;
    const offY = rawOrigin.y - serverEye.y;
    const offZ = rawOrigin.z - serverEye.z;
    const offDist = Math.hypot(offX, offY, offZ);
    const eyeOrigin: Vec3 =
      offDist <= 2.4
        ? rawOrigin
        : {
            x: serverEye.x + (offX / offDist) * 2.4,
            y: serverEye.y + (offY / offDist) * 2.4,
            z: serverEye.z + (offZ / offDist) * 2.4,
          };

    shooter.ammo -= 1;
    shooter.boltTimer = SNIPER_BOLT_TIME;
    shooter.shotsFired += 1;
    if (shooter.ammo === 0) {
      shooter.reloading = true;
      shooter.reloadTimer = SNIPER_RELOAD_TIME;
    }

    const candidates: Array<{
      id: string;
      pos: Vec3;
      alive: boolean;
      crouching: boolean;
      sliding: boolean;
    }> = [];
    for (const p of room.players.values()) {
      if (p.id === shooter.id || p.role !== 'duelist' || !p.alive) continue;
      if (room.mode === 'tdm' && p.team && shooter.team && p.team === shooter.team) {
        continue; // No friendly fire in TDM
      }
      candidates.push({
        id: p.id,
        pos: p.pos,
        alive: true,
        crouching: p.crouching,
        sliding: p.sliding,
      });
    }

    const mapDef = getArenaMap(room.mapId);
    const hit = resolveTargetRayHit(eyeOrigin, aimDir, candidates, mapDef.boxes);
    const target = hit.targetId ? room.players.get(hit.targetId) : undefined;

    if (!hit.targetId || !target) {
      return {
        ok: true,
        roomCode: room.code,
        fired: true,
        ammo: shooter.ammo,
        reloading: shooter.reloading,
        reloadTimer: shooter.reloadTimer,
        boltTimer: shooter.boltTimer,
        tracerStart: eyeOrigin,
        tracerEnd: hit.endPoint,
        hitPlayerId: null,
        headshot: false,
        killed: false,
        healed: 0,
        shieldBlocked: false,
        damage: 0,
        killEvent: null,
        matchEnded: false,
        room: null,
      };
    }

    if (target.respawnShieldTimer > 0) {
      return {
        ok: true,
        roomCode: room.code,
        fired: true,
        ammo: shooter.ammo,
        reloading: shooter.reloading,
        reloadTimer: shooter.reloadTimer,
        boltTimer: shooter.boltTimer,
        tracerStart: eyeOrigin,
        tracerEnd: hit.endPoint,
        hitPlayerId: target.id,
        headshot: false,
        killed: false,
        healed: 0,
        shieldBlocked: true,
        damage: 0,
        killEvent: null,
        matchEnded: false,
        room: null,
      };
    }

    const damage = hit.headshot ? SNIPER_HEAD_DAMAGE : SNIPER_BODY_DAMAGE;
    target.hp = Math.max(0, target.hp - damage);
    shooter.shotsHit += 1;
    if (hit.headshot) {
      shooter.headshots += 1;
    }

    let killed = false;
    let healed = 0;
    let killEvent: MultiplayerKillEvent | null = null;
    let matchEnded = false;
    const modeInfo = ROOM_MODE_INFO[room.mode];

    if (target.hp <= 0) {
      killed = true;
      target.alive = false;
      target.respawnTimer =
        room.mode === '1v1' ? DUEL_ROUND_REDEPLOY_DELAY_SEC : DUEL_RESPAWN_DELAY_SEC;
      target.deaths += 1;
      target.streak = 0;
      target.scoped = false;
      target.grappleActive = false;
      target.grapplePoint = null;
      target.crouching = false;
      target.sliding = false;

      const missing = Math.max(0, shooter.maxHp - shooter.hp);
      healed = missing >> 1;
      shooter.hp += healed;
      shooter.ammo = shooter.maxAmmo;
      shooter.reloading = false;
      shooter.reloadTimer = 0;
      shooter.scoped = false;
      shooter.kills += 1;
      shooter.streak += 1;
      const isAirshot = Boolean(airshotHint || shooter.pos.y > 0.25);
      const isGrappleShot = Boolean(grappleShotHint || shooter.grappleActive);
      if (isAirshot || isGrappleShot) {
        shooter.airshots += 1;
      }

      if (room.mode === 'tdm') {
        if (shooter.team === 'blue') room.blueScore += 1;
        else if (shooter.team === 'red') room.redScore += 1;
      }

      room.killFeedSeq += 1;
      killEvent = {
        id: room.killFeedSeq,
        killerId: shooter.id,
        killerName: shooter.name,
        victimId: target.id,
        victimName: target.name,
        headshot: hit.headshot,
        airshot: isAirshot,
        grappleShot: isGrappleShot,
        timestamp: nowMs,
      };

      if (room.mode === 'tdm') {
        if (room.blueScore >= modeInfo.killLimit || room.redScore >= modeInfo.killLimit) {
          room.status = 'ended';
          room.winnerTeam = room.blueScore >= modeInfo.killLimit ? 'blue' : 'red';
          room.winReason = 'kills';
          matchEnded = true;
        }
      } else if (shooter.kills >= modeInfo.killLimit) {
        room.status = 'ended';
        room.winnerId = shooter.id;
        room.winReason = 'kills';
        matchEnded = true;
      } else if (room.mode === '1v1') {
        // Schedule simultaneous random opposite-side round redeploy for BOTH duelists
        room.roundResetTimer = DUEL_ROUND_REDEPLOY_DELAY_SEC;
        shooter.scoped = false;
        shooter.grappleActive = false;
        shooter.grapplePoint = null;
      }
    }

    return {
      ok: true,
      roomCode: room.code,
      fired: true,
      ammo: shooter.ammo,
      reloading: shooter.reloading,
      reloadTimer: shooter.reloadTimer,
      boltTimer: shooter.boltTimer,
      tracerStart: eyeOrigin,
      tracerEnd: hit.endPoint,
      hitPlayerId: target.id,
      headshot: hit.headshot,
      killed,
      healed,
      shieldBlocked: false,
      damage,
      killEvent,
      matchEnded,
      room: this.toSnapshot(room),
    };
  }

  private stepPausedPlayerGravity(
    room: InternalRoom,
    player: InternalPlayer,
    dt: number
  ): boolean {
    const mapDef = getArenaMap(room.mapId);
    player.grappleActive = false;
    player.grapplePoint = null;
    player.scoped = false;
    if (
      player.pos.y <= mapDef.minFloorY &&
      Math.abs(player.vel.x) < 0.01 &&
      Math.abs(player.vel.y) < 0.01 &&
      Math.abs(player.vel.z) < 0.01
    ) {
      return false;
    }

    const temp: PlayerState = createInitialPlayer({
      x: player.pos.x,
      y: player.pos.y,
      z: player.pos.z,
      yaw: player.yaw,
      pitch: player.pitch,
    });
    temp.vel.x = player.vel.x;
    temp.vel.y = Math.min(0, player.vel.y);
    temp.vel.z = player.vel.z;
    temp.grounded = false;

    const steps = Math.max(1, Math.ceil(dt / 0.025));
    const subDt = dt / steps;
    for (let s = 0; s < steps; s++) {
      stepPlayerPhysics(
        temp,
        EMPTY_PAUSED_INPUT,
        mapDef.boxes,
        mapDef.ramps,
        mapDef.grapplePoints,
        subDt,
        mapDef.minFloorY
      );
    }

    const moved =
      Math.abs(player.pos.x - temp.pos.x) > 1e-3 ||
      Math.abs(player.pos.y - temp.pos.y) > 1e-3 ||
      Math.abs(player.pos.z - temp.pos.z) > 1e-3;
    player.pos.x = temp.pos.x;
    player.pos.y = temp.pos.y;
    player.pos.z = temp.pos.z;
    player.vel.x = temp.vel.x;
    player.vel.y = temp.vel.y;
    player.vel.z = temp.vel.z;
    return moved;
  }

  private stepPlayingRoom(
    room: InternalRoom,
    dt: number,
    nowMs = Date.now()
  ): {
    respawned: Array<{ playerId: string; spawn: SpawnPoint }>;
    matchEnded: boolean;
    needsFullSnapshot: boolean;
  } {
    const respawned: Array<{ playerId: string; spawn: SpawnPoint }> = [];
    const prevCeilSec = Math.ceil(room.timeRemainingSec);
    let stateChanged = false;

    room.timeRemainingSec = Math.max(0, room.timeRemainingSec - dt);

    if (room.mode === '1v1' && room.roundResetTimer > 0) {
      room.roundResetTimer -= dt;
      if (room.roundResetTimer <= 0) {
        room.roundResetTimer = 0;
        const mapDef = getArenaMap(room.mapId);
        const pick = pickRandomOppositeSpawnPair(
          room.lastSpawnPairIndex,
          this.rng,
          mapDef.oppositeSpawnPairs
        );
        room.lastSpawnPairIndex = pick.pairIndex;

        const d0 = room.duelistIds[0] ? room.players.get(room.duelistIds[0]) : undefined;
        const d1 = room.duelistIds[1] ? room.players.get(room.duelistIds[1]) : undefined;
        if (d0) {
          this.resetPlayerForMatch(d0, pick.spawns[0], true);
          respawned.push({ playerId: d0.id, spawn: pick.spawns[0] });
        }
        if (d1) {
          this.resetPlayerForMatch(d1, pick.spawns[1], true);
          respawned.push({ playerId: d1.id, spawn: pick.spawns[1] });
        }
        stateChanged = true;
      }
    } else {
      for (const p of room.players.values()) {
        if (p.role !== 'duelist') continue;

        if (p.boltTimer > 0) {
          p.boltTimer = Math.max(0, p.boltTimer - dt);
        }
        if (p.reloading) {
          p.reloadTimer -= dt;
          if (p.reloadTimer <= 0) {
            p.reloading = false;
            p.reloadTimer = 0;
            p.ammo = p.maxAmmo;
            stateChanged = true;
          }
        }
        if (p.respawnShieldTimer > 0) {
          p.respawnShieldTimer = Math.max(0, p.respawnShieldTimer - dt);
          if (p.respawnShieldTimer === 0) {
            stateChanged = true;
          }
        }

        if (p.alive && p.paused && (p.lastMotionAtMs === 0 || nowMs - p.lastMotionAtMs >= 90)) {
          if (this.stepPausedPlayerGravity(room, p, dt)) {
            room.motionDirty = true;
          }
        }

        if (!p.alive) {
          const prevTenth = Math.round(p.respawnTimer * 10);
          p.respawnTimer -= dt;
          if (Math.round(p.respawnTimer * 10) !== prevTenth) {
            stateChanged = true;
          }
          if (p.respawnTimer <= 0) {
            const spawn = this.pickRespawnPoint(room, p);
            this.resetPlayerForMatch(p, spawn, true);
            respawned.push({ playerId: p.id, spawn });
            stateChanged = true;
          }
        }
      }
    }

    let matchEnded = false;
    if (room.timeRemainingSec <= 0) {
      room.status = 'ended';
      room.roundResetTimer = 0;
      room.winReason = 'timer';
      if (room.mode === 'tdm') {
        if (room.blueScore > room.redScore) room.winnerTeam = 'blue';
        else if (room.redScore > room.blueScore) room.winnerTeam = 'red';
        else room.winnerTeam = null;
      } else {
        const sorted = Array.from(room.players.values())
          .filter((p) => p.role === 'duelist')
          .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
        if (sorted.length >= 2 && sorted[0].kills === sorted[1].kills) {
          room.winnerId = null; // Tie
        } else {
          room.winnerId = sorted[0]?.id ?? null;
        }
      }
      matchEnded = true;
      stateChanged = true;
    }

    const nextCeilSec = Math.ceil(room.timeRemainingSec);
    const needsFullSnapshot =
      respawned.length > 0 ||
      matchEnded ||
      stateChanged ||
      room.fullSyncDirty ||
      nextCeilSec !== prevCeilSec;

    return { respawned, matchEnded, needsFullSnapshot };
  }

  private buildMotionSync(room: InternalRoom): { t: number; players: CompactPlayerMotion[] } {
    const players: CompactPlayerMotion[] = [];
    for (const p of room.players.values()) {
      if (p.role !== 'duelist' || !p.alive) continue;
      const flags =
        (p.scoped ? 1 : 0) |
        (p.grappleActive ? 2 : 0) |
        (p.crouching ? 4 : 0) |
        (p.sliding ? 8 : 0);
      const entry: CompactPlayerMotion = {
        id: p.id,
        pos: [round3(p.pos.x), round3(p.pos.y), round3(p.pos.z)],
        vel: [round3(p.vel.x), round3(p.vel.y), round3(p.vel.z)],
        yaw: round4(p.yaw),
        pitch: round4(p.pitch),
        flags,
      };
      if (p.grappleActive && p.grapplePoint) {
        entry.grapplePoint = [
          round3(p.grapplePoint.x),
          round3(p.grapplePoint.y),
          round3(p.grapplePoint.z),
        ];
      }
      players.push(entry);
    }
    return { t: Math.ceil(room.timeRemainingSec), players };
  }

  public tick(dt: number): TickRoomUpdates[] {
    const updates: TickRoomUpdates[] = [];

    for (const room of this.rooms.values()) {
      if (room.status !== 'playing') continue;
      const { respawned, matchEnded } = this.stepPlayingRoom(room, dt);
      room.fullSyncDirty = false;
      room.motionDirty = false;
      updates.push({
        roomCode: room.code,
        respawned,
        matchEnded,
        room: this.toSnapshot(room),
      });
    }

    return updates;
  }

  public tickAuthoritative(dt: number): AuthoritativeTickUpdate[] {
    const updates: AuthoritativeTickUpdate[] = [];

    for (const room of this.rooms.values()) {
      if (room.status !== 'playing') continue;
      const { respawned, matchEnded, needsFullSnapshot } = this.stepPlayingRoom(room, dt);

      if (needsFullSnapshot) {
        room.fullSyncDirty = false;
        room.motionDirty = false;
        updates.push({
          roomCode: room.code,
          respawned,
          matchEnded,
          room: this.toSnapshot(room),
          stateSync: null,
        });
      } else if (room.motionDirty) {
        room.motionDirty = false;
        updates.push({
          roomCode: room.code,
          respawned,
          matchEnded,
          room: null,
          stateSync: this.buildMotionSync(room),
        });
      }
    }

    return updates;
  }

  public tickIdleLobbies(dt: number): ClosedLobbyNotice[] {
    const closed: ClosedLobbyNotice[] = [];
    for (const room of Array.from(this.rooms.values())) {
      if (room.status !== 'lobby') continue;
      room.lobbyTimeRemainingSec = Math.max(0, room.lobbyTimeRemainingSec - dt);
      if (room.lobbyTimeRemainingSec <= 0) {
        const memberIds = Array.from(room.players.keys());
        for (const id of memberIds) {
          this.playerToRoom.delete(id);
        }
        this.rooms.delete(room.code);
        closed.push({
          roomCode: room.code,
          memberIds,
          reason: 'timeout',
          message: 'Lobby closed because the match did not start within 3 minutes.',
        });
      }
    }
    return closed;
  }

  private getRoomByPlayer(playerId: string): InternalRoom | null {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  private pickBalancedTeam(room: InternalRoom): TeamId {
    let blue = 0;
    let red = 0;
    for (const p of room.players.values()) {
      if (p.team === 'blue') blue += 1;
      else if (p.team === 'red') red += 1;
    }
    return blue <= red ? 'blue' : 'red';
  }

  private pickSpawnForPlayer(
    room: InternalRoom,
    team: TeamId | null,
    index: number
  ): SpawnPoint {
    const mapDef = getArenaMap(room.mapId);
    if (team === 'blue') {
      return mapDef.tdmBlueSpawns[index % mapDef.tdmBlueSpawns.length];
    }
    if (team === 'red') {
      return mapDef.tdmRedSpawns[index % mapDef.tdmRedSpawns.length];
    }
    return mapDef.ffaSpawns[index % mapDef.ffaSpawns.length];
  }

  private pickRespawnPoint(room: InternalRoom, player: InternalPlayer): SpawnPoint {
    const mapDef = getArenaMap(room.mapId);
    if (room.mode === '1v1') {
      const slot = room.duelistIds[0] === player.id ? 0 : 1;
      return mapDef.duelSpawns[slot];
    }

    const pool =
      room.mode === 'tdm'
        ? player.team === 'red'
          ? mapDef.tdmRedSpawns
          : mapDef.tdmBlueSpawns
        : mapDef.ffaSpawns;

    // Pick spawn with greatest minimum distance to alive opponents
    let bestSpawn = pool[Math.floor(this.rng() * pool.length) % pool.length];
    let bestScore = -1;
    for (const candidate of pool) {
      let minEnemyDist = Infinity;
      for (const other of room.players.values()) {
        if (other.id === player.id || !other.alive || other.role !== 'duelist') continue;
        if (room.mode === 'tdm' && other.team === player.team) continue;
        const d = Math.hypot(candidate.x - other.pos.x, candidate.z - other.pos.z);
        if (d < minEnemyDist) minEnemyDist = d;
      }
      const jitter = this.rng() * 8;
      const score = (minEnemyDist === Infinity ? 100 : minEnemyDist) + jitter;
      if (score > bestScore) {
        bestScore = score;
        bestSpawn = candidate;
      }
    }
    return bestSpawn;
  }

  private reorganizePlayersForMode(room: InternalRoom, resetReadyAndStats: boolean): void {
    const mapDef = getArenaMap(room.mapId);
    const allPlayers = Array.from(room.players.values());
    if (room.mode === '1v1') {
      const preservedDuelists = room.duelistIds
        .map((id) => (id ? room.players.get(id) : undefined))
        .filter((p): p is InternalPlayer => Boolean(p));
      const remaining = allPlayers.filter(
        (p) => !preservedDuelists.some((d) => d.id === p.id)
      );
      const ordered = [...preservedDuelists, ...remaining];
      room.duelistIds = [ordered[0]?.id ?? null, ordered[1]?.id ?? null];
      room.spectatorQueueIds = ordered.slice(2).map((p) => p.id);

      for (const p of allPlayers) {
        p.team = null;
        if (resetReadyAndStats) p.ready = false;
        if (room.duelistIds[0] === p.id) {
          this.resetPlayerForMatch(p, mapDef.duelSpawns[0], !resetReadyAndStats);
          p.respawnShieldTimer = 0;
        } else if (room.duelistIds[1] === p.id) {
          this.resetPlayerForMatch(p, mapDef.duelSpawns[1], !resetReadyAndStats);
          p.respawnShieldTimer = 0;
        } else {
          p.role = 'spectator';
          p.alive = false;
        }
      }
    } else if (room.mode === 'tdm') {
      room.duelistIds = [allPlayers[0]?.id ?? null, allPlayers[1]?.id ?? null];
      room.spectatorQueueIds = [];
      allPlayers.forEach((p, idx) => {
        if (!p.team) {
          p.team = idx % 2 === 0 ? 'blue' : 'red';
        }
        if (resetReadyAndStats) p.ready = false;
        const spawn = this.pickSpawnForPlayer(room, p.team, idx);
        this.resetPlayerForMatch(p, spawn, !resetReadyAndStats);
        p.respawnShieldTimer = 0;
      });
    } else {
      room.duelistIds = [allPlayers[0]?.id ?? null, allPlayers[1]?.id ?? null];
      room.spectatorQueueIds = [];
      allPlayers.forEach((p, idx) => {
        p.team = null;
        if (resetReadyAndStats) p.ready = false;
        const spawn = mapDef.ffaSpawns[idx % mapDef.ffaSpawns.length];
        this.resetPlayerForMatch(p, spawn, !resetReadyAndStats);
        p.respawnShieldTimer = 0;
      });
    }
    this.recomputeSlotIndices(room);
  }

  private makePlayer(
    id: string,
    name: string,
    role: RoomRole,
    team: TeamId | null,
    slotIndex: number,
    spawn: SpawnPoint,
    sniperColorId: SniperColorId,
    playerColorId: PlayerColorId = 'red'
  ): InternalPlayer {
    return {
      id,
      name,
      ready: false,
      role,
      team,
      slotIndex,
      kills: 0,
      deaths: 0,
      headshots: 0,
      airshots: 0,
      shotsFired: 0,
      shotsHit: 0,
      streak: 0,
      hp: MAX_HEALTH,
      maxHp: MAX_HEALTH,
      alive: true,
      respawnTimer: 0,
      respawnShieldTimer: 0,
      ammo: 10,
      maxAmmo: 10,
      reloading: false,
      reloadTimer: 0,
      boltTimer: 0,
      playerColorId,
      sniperColorId,
      pos: { x: spawn.x, y: spawn.y, z: spawn.z },
      vel: { x: 0, y: 0, z: 0 },
      yaw: spawn.yaw,
      pitch: spawn.pitch,
      scoped: false,
      grappleActive: false,
      grapplePoint: null,
      crouching: false,
      sliding: false,
      paused: false,
      lastMotionAtMs: 0,
    };
  }

  private resetPlayerForMatch(
    player: InternalPlayer,
    spawn: SpawnPoint,
    keepScoreStats: boolean
  ): void {
    player.role = 'duelist';
    player.hp = MAX_HEALTH;
    player.maxHp = MAX_HEALTH;
    player.alive = true;
    player.respawnTimer = 0;
    player.respawnShieldTimer = DUEL_RESPAWN_SHIELD_SEC;
    player.ammo = 10;
    player.reloading = false;
    player.reloadTimer = 0;
    player.boltTimer = 0;
    player.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
    player.vel = { x: 0, y: 0, z: 0 };
    player.yaw = spawn.yaw;
    player.pitch = spawn.pitch;
    player.scoped = false;
    player.grappleActive = false;
    player.grapplePoint = null;
    player.crouching = false;
    player.sliding = false;
    player.paused = false;
    player.lastMotionAtMs = 0;
    if (!keepScoreStats) {
      player.kills = 0;
      player.deaths = 0;
      player.headshots = 0;
      player.airshots = 0;
      player.shotsFired = 0;
      player.shotsHit = 0;
      player.streak = 0;
    }
  }

  private recomputeSlotIndices(room: InternalRoom): void {
    if (room.mode === '1v1') {
      for (const [id, p] of room.players) {
        if (room.duelistIds[0] === id) {
          p.role = 'duelist';
          p.slotIndex = 0;
        } else if (room.duelistIds[1] === id) {
          p.role = 'duelist';
          p.slotIndex = 1;
        } else {
          p.role = 'spectator';
          const qIdx = room.spectatorQueueIds.indexOf(id);
          p.slotIndex = qIdx >= 0 ? qIdx : room.spectatorQueueIds.length;
        }
      }
      return;
    }

    let idx = 0;
    for (const p of room.players.values()) {
      p.role = 'duelist';
      p.slotIndex = idx;
      idx += 1;
    }
  }

  private toSnapshot(room: InternalRoom): MultiplayerRoomSnapshot {
    const players: MultiplayerPlayerSummary[] = [];

    const orderedIds =
      room.mode === '1v1'
        ? [
            ...room.duelistIds.filter((id): id is string => Boolean(id)),
            ...room.spectatorQueueIds,
          ]
        : Array.from(room.players.keys());

    for (const id of room.players.keys()) {
      if (!orderedIds.includes(id)) orderedIds.push(id);
    }

    for (const id of orderedIds) {
      const p = room.players.get(id);
      if (!p) continue;
      players.push({
        id: p.id,
        name: p.name,
        ready: p.ready,
        isHost: room.hostId === p.id,
        role: p.role,
        team: p.team,
        slotIndex: p.slotIndex,
        kills: p.kills,
        deaths: p.deaths,
        headshots: p.headshots,
        airshots: p.airshots,
        shotsFired: p.shotsFired,
        shotsHit: p.shotsHit,
        streak: p.streak,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        respawnTimer: Math.round(p.respawnTimer * 10) / 10,
        respawnShieldTimer: Math.round(p.respawnShieldTimer * 100) / 100,
        playerColorId: p.playerColorId,
        sniperColorId: p.sniperColorId,
        pos: { ...p.pos },
        vel: { ...p.vel },
        yaw: p.yaw,
        pitch: p.pitch,
        scoped: p.scoped,
        grappleActive: p.grappleActive,
        grapplePoint: p.grapplePoint ? { ...p.grapplePoint } : null,
        crouching: p.crouching,
        sliding: p.sliding,
      });
    }

    const modeInfo = ROOM_MODE_INFO[room.mode];

    return {
      code: room.code,
      mode: room.mode,
      mapId: room.mapId,
      status: room.status,
      visibility: room.visibility,
      platform: room.platform,
      hostId: room.hostId,
      maxPlayers: MAX_ROOM_PLAYERS,
      killLimit: modeInfo.killLimit,
      durationSec: modeInfo.durationSec,
      timeRemainingSec: Math.ceil(room.timeRemainingSec),
      lobbyTimeRemainingSec: Math.ceil(room.lobbyTimeRemainingSec),
      blueScore: room.blueScore,
      redScore: room.redScore,
      roundRedeploying: room.mode === '1v1' && room.roundResetTimer > 0,
      winnerId: room.winnerId,
      winnerTeam: room.winnerTeam,
      winReason: room.winReason,
      players,
      duelistIds: [room.duelistIds[0], room.duelistIds[1]],
      spectatorQueueIds: [...room.spectatorQueueIds],
    };
  }
}
