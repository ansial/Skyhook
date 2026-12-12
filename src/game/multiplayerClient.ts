import { computePingMs } from './types';
import type { ArenaMapId, PlayerColorId, SniperColorId, Vec3 } from './types';
import {
  round3,
  round4,
  type ClientWsMessage,
  type CompactPlayerMotion,
  type MultiplayerKillEvent,
  type MultiplayerRoomSnapshot,
  type PlayerPlatform,
  type PublicRoomSummary,
  type RoomMode,
  type RoomVisibility,
  type ServerWsMessage,
  type SpawnPoint,
  type TeamId,
} from './multiplayerShared';

function getOrCreateTabToken(): string {
  const key = 'skyhook_tab_token';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing && existing.length >= 8) {
      return existing;
    }
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    window.sessionStorage.setItem(key, token);
    return token;
  } catch {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export interface MultiplayerClientHandlers {
  onWelcome?: (playerId: string, room: MultiplayerRoomSnapshot) => void;
  onRoomState?: (room: MultiplayerRoomSnapshot) => void;
  onStateSync?: (timeRemainingSec: number, players: CompactPlayerMotion[]) => void;
  onMatchStarted?: (room: MultiplayerRoomSnapshot) => void;
  onShotResult?: (msg: Extract<ServerWsMessage, { type: 'shot_result' }>) => void;
  onKillEvent?: (event: MultiplayerKillEvent, room: MultiplayerRoomSnapshot) => void;
  onPlayerRespawned?: (
    playerId: string,
    spawn: SpawnPoint,
    room: MultiplayerRoomSnapshot
  ) => void;
  onMatchEnded?: (room: MultiplayerRoomSnapshot) => void;
  onRoomsList?: (rooms: PublicRoomSummary[], platform?: PlayerPlatform) => void;
  onRoomClosed?: (code: string, reason: 'timeout', message: string) => void;
  onError?: (message: string, code?: string) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private connectPromise: Promise<void> | null = null;
  private handlers: MultiplayerClientHandlers = {};
  private localPlayerId: string | null = null;
  private lastRoom: MultiplayerRoomSnapshot | null = null;
  private pingMs: number | null = null;
  private pingIntervalId: number | null = null;
  private subscribedToRooms = false;
  private preferredPlatform: PlayerPlatform = 'desktop';
  private lastSentMotionSig = '';
  private lastSentMotionAt = 0;
  private readonly clientToken = getOrCreateTabToken();

  public setHandlers(handlers: MultiplayerClientHandlers): void {
    this.handlers = handlers;
  }

  public getLocalPlayerId(): string | null {
    return this.localPlayerId;
  }

  public getLastRoom(): MultiplayerRoomSnapshot | null {
    return this.lastRoom;
  }

  public getPingMs(): number | null {
    return this.pingMs;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public setPreferredPlatform(platform: PlayerPlatform): void {
    this.preferredPlatform = platform;
  }

  public async ensureConnected(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws?platform=${encodeURIComponent(this.preferredPlatform)}`;

    this.connectPromise = new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;

      ws.onopen = () => {
        settled = true;
        this.connectPromise = null;
        this.startPingLoop();
        if (this.subscribedToRooms) {
          this.send({ type: 'subscribe_rooms', platform: this.preferredPlatform });
        }
        this.handlers.onConnectionChange?.(true);
        resolve();
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          this.ws = null;
          this.stopPingLoop();
          reject(new Error('Unable to connect to the multiplayer server.'));
        }
      };

      ws.onclose = () => {
        this.connectPromise = null;
        if (this.ws === ws) {
          this.ws = null;
        }
        this.stopPingLoop();
        this.handlers.onConnectionChange?.(false);
        if (!settled) {
          settled = true;
          reject(new Error('Multiplayer connection closed before opening.'));
        }
      };

      ws.onmessage = (event) => {
        let msg: ServerWsMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerWsMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'welcome':
            this.localPlayerId = msg.playerId;
            this.lastRoom = msg.room;
            this.handlers.onWelcome?.(msg.playerId, msg.room);
            break;
          case 'room_state':
            this.lastRoom = msg.room;
            this.handlers.onRoomState?.(msg.room);
            break;
          case 'state_sync':
            if (this.lastRoom) {
              this.lastRoom.timeRemainingSec = msg.t;
              for (let i = 0; i < msg.players.length; i++) {
                const mp = msg.players[i];
                const summary = this.lastRoom.players.find((p) => p.id === mp.id);
                if (!summary) continue;
                summary.pos.x = mp.pos[0];
                summary.pos.y = mp.pos[1];
                summary.pos.z = mp.pos[2];
                summary.vel.x = mp.vel[0];
                summary.vel.y = mp.vel[1];
                summary.vel.z = mp.vel[2];
                summary.yaw = mp.yaw;
                summary.pitch = mp.pitch;
                summary.scoped = (mp.flags & 1) !== 0;
                summary.grappleActive = (mp.flags & 2) !== 0;
                summary.crouching = (mp.flags & 4) !== 0;
                summary.sliding = (mp.flags & 8) !== 0;
                summary.grapplePoint = mp.grapplePoint
                  ? { x: mp.grapplePoint[0], y: mp.grapplePoint[1], z: mp.grapplePoint[2] }
                  : null;
              }
            }
            this.handlers.onStateSync?.(msg.t, msg.players);
            break;
          case 'match_started':
            this.lastSentMotionSig = '';
            this.lastSentMotionAt = 0;
            this.lastRoom = msg.room;
            this.handlers.onMatchStarted?.(msg.room);
            break;
          case 'shot_result':
            this.handlers.onShotResult?.(msg);
            break;
          case 'kill_event':
            this.lastRoom = msg.room;
            this.handlers.onKillEvent?.(msg.event, msg.room);
            break;
          case 'player_respawned':
            this.lastRoom = msg.room;
            this.handlers.onPlayerRespawned?.(msg.playerId, msg.spawn, msg.room);
            break;
          case 'match_ended':
            this.lastRoom = msg.room;
            this.handlers.onMatchEnded?.(msg.room);
            break;
          case 'rooms_list':
            this.handlers.onRoomsList?.(msg.rooms, msg.platform);
            break;
          case 'room_closed':
            this.lastRoom = null;
            this.handlers.onRoomClosed?.(msg.code, msg.reason, msg.message);
            break;
          case 'pong':
            this.pingMs = computePingMs(
              msg.clientTime,
              performance.now(),
              this.pingMs
            );
            break;
          case 'error':
            this.handlers.onError?.(msg.message, msg.code);
            break;
        }
      };
    });

    return this.connectPromise;
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    const sendPing = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping', clientTime: performance.now() });
      }
    };
    sendPing();
    this.pingIntervalId = window.setInterval(sendPing, 2000);
  }

  private stopPingLoop(): void {
    if (this.pingIntervalId !== null) {
      window.clearInterval(this.pingIntervalId);
      this.pingIntervalId = null;
    }
    this.pingMs = null;
  }

  private send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public async createRoom(
    name: string,
    sniperColorId?: SniperColorId,
    visibility?: RoomVisibility,
    platform: PlayerPlatform = 'desktop',
    playerColorId?: PlayerColorId,
    mapId?: ArenaMapId
  ): Promise<void> {
    this.subscribedToRooms = false;
    this.preferredPlatform = platform;
    await this.ensureConnected();
    this.send({
      type: 'create_room',
      name,
      sniperColorId,
      playerColorId,
      visibility,
      platform,
      mapId,
      clientToken: this.clientToken,
    });
  }

  public async joinRoom(
    code: string,
    name: string,
    sniperColorId?: SniperColorId,
    platform: PlayerPlatform = 'desktop',
    playerColorId?: PlayerColorId
  ): Promise<void> {
    this.subscribedToRooms = false;
    this.preferredPlatform = platform;
    await this.ensureConnected();
    this.send({
      type: 'join_room',
      code,
      name,
      sniperColorId,
      playerColorId,
      platform,
      clientToken: this.clientToken,
    });
  }

  public async subscribeRooms(platform: PlayerPlatform = 'desktop'): Promise<void> {
    this.subscribedToRooms = true;
    this.preferredPlatform = platform;
    await this.ensureConnected();
    this.send({ type: 'subscribe_rooms', platform });
  }

  public unsubscribeRooms(): void {
    this.subscribedToRooms = false;
    this.send({ type: 'unsubscribe_rooms' });
  }

  public toggleReady(ready?: boolean): void {
    this.send({ type: 'toggle_ready', ready });
  }

  public setMode(mode: RoomMode): void {
    this.send({ type: 'set_mode', mode });
  }

  public setMap(mapId: ArenaMapId): void {
    this.send({ type: 'set_map', mapId });
  }

  public setVisibility(visibility: RoomVisibility): void {
    this.send({ type: 'set_visibility', visibility });
  }

  public switchTeam(team?: TeamId): void {
    this.send({ type: 'switch_team', team });
  }

  public setColor(sniperColorId: SniperColorId): void {
    this.send({ type: 'set_color', sniperColorId });
  }

  public setPlayerColor(playerColorId: PlayerColorId): void {
    this.send({ type: 'set_player_color', playerColorId });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public rematch(): void {
    this.send({ type: 'rematch' });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
    this.lastRoom = null;
  }

  public sendPlayerState(state: {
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
  }): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (this.ws.bufferedAmount > 32768) return;

    const px = round3(state.pos.x);
    const py = round3(state.pos.y);
    const pz = round3(state.pos.z);
    const vx = round3(state.vel.x);
    const vy = round3(state.vel.y);
    const vz = round3(state.vel.z);
    const yaw = round4(state.yaw);
    const pitch = round4(state.pitch);
    const crouching = Boolean(state.crouching);
    const sliding = Boolean(state.sliding);
    const paused = Boolean(state.paused);
    const gp =
      state.grappleActive && state.grapplePoint
        ? {
            x: round3(state.grapplePoint.x),
            y: round3(state.grapplePoint.y),
            z: round3(state.grapplePoint.z),
          }
        : null;

    const sig = `${px},${py},${pz},${vx},${vy},${vz},${yaw},${pitch},${state.scoped ? 1 : 0},${state.grappleActive ? 1 : 0},${crouching ? 1 : 0},${sliding ? 1 : 0},${paused ? 1 : 0}`;
    const now = performance.now();
    if (sig === this.lastSentMotionSig && now - this.lastSentMotionAt < 400) {
      return;
    }
    this.lastSentMotionSig = sig;
    this.lastSentMotionAt = now;

    this.send({
      type: 'player_state',
      pos: { x: px, y: py, z: pz },
      vel: { x: vx, y: vy, z: vz },
      yaw,
      pitch,
      scoped: state.scoped,
      grappleActive: state.grappleActive,
      grapplePoint: gp,
      crouching,
      sliding,
      paused,
    });
  }

  public sendFireShot(
    origin: Vec3,
    dir: Vec3,
    airshot: boolean,
    grappleShot: boolean
  ): void {
    this.send({ type: 'fire_shot', origin, dir, airshot, grappleShot });
  }

  public sendReloadStart(): void {
    this.send({ type: 'reload_start' });
  }

  public disconnect(): void {
    this.subscribedToRooms = false;
    this.stopPingLoop();
    if (this.ws) {
      if (this.lastRoom && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'leave_room' } satisfies ClientWsMessage));
        } catch {
          // Ignore send errors during unload
        }
      }
      try {
        this.ws.close(1000, 'client_disconnect');
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.connectPromise = null;
    this.localPlayerId = null;
    this.lastRoom = null;
  }
}
