import { computePingMs } from './types';
import type { SniperColorId, Vec3 } from './types';
import type {
  ClientWsMessage,
  MultiplayerKillEvent,
  MultiplayerRoomSnapshot,
  PublicRoomSummary,
  RoomMode,
  RoomVisibility,
  ServerWsMessage,
  SpawnPoint,
  TeamId,
} from './multiplayerShared';

export interface MultiplayerClientHandlers {
  onWelcome?: (playerId: string, room: MultiplayerRoomSnapshot) => void;
  onRoomState?: (room: MultiplayerRoomSnapshot) => void;
  onMatchStarted?: (room: MultiplayerRoomSnapshot) => void;
  onShotResult?: (msg: Extract<ServerWsMessage, { type: 'shot_result' }>) => void;
  onKillEvent?: (event: MultiplayerKillEvent, room: MultiplayerRoomSnapshot) => void;
  onPlayerRespawned?: (
    playerId: string,
    spawn: SpawnPoint,
    room: MultiplayerRoomSnapshot
  ) => void;
  onMatchEnded?: (room: MultiplayerRoomSnapshot) => void;
  onRoomsList?: (rooms: PublicRoomSummary[]) => void;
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

  public async ensureConnected(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    this.connectPromise = new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;

      ws.onopen = () => {
        settled = true;
        this.connectPromise = null;
        this.startPingLoop();
        if (this.subscribedToRooms) {
          this.send({ type: 'subscribe_rooms' });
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
          case 'match_started':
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
            this.handlers.onRoomsList?.(msg.rooms);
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
    visibility?: RoomVisibility
  ): Promise<void> {
    this.subscribedToRooms = false;
    await this.ensureConnected();
    this.send({ type: 'create_room', name, sniperColorId, visibility });
  }

  public async joinRoom(
    code: string,
    name: string,
    sniperColorId?: SniperColorId
  ): Promise<void> {
    this.subscribedToRooms = false;
    await this.ensureConnected();
    this.send({ type: 'join_room', code, name, sniperColorId });
  }

  public async subscribeRooms(): Promise<void> {
    this.subscribedToRooms = true;
    await this.ensureConnected();
    this.send({ type: 'subscribe_rooms' });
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

  public setVisibility(visibility: RoomVisibility): void {
    this.send({ type: 'set_visibility', visibility });
  }

  public switchTeam(team?: TeamId): void {
    this.send({ type: 'switch_team', team });
  }

  public setColor(sniperColorId: SniperColorId): void {
    this.send({ type: 'set_color', sniperColorId });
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
  }): void {
    this.send({
      type: 'player_state',
      pos: state.pos,
      vel: state.vel,
      yaw: state.yaw,
      pitch: state.pitch,
      scoped: state.scoped,
      grappleActive: state.grappleActive,
      grapplePoint: state.grapplePoint,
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
      this.ws.close();
      this.ws = null;
    }
    this.connectPromise = null;
    this.localPlayerId = null;
    this.lastRoom = null;
  }
}
