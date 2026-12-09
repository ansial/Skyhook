import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type { RawData } from 'ws';
import {
  MultiplayerRoomStore,
  sanitizeSniperColorId,
} from './src/game/multiplayerShared.ts';
import type {
  ClientWsMessage,
  MultiplayerRoomSnapshot,
  ServerWsMessage,
} from './src/game/multiplayerShared.ts';

const PORT = Number(process.env.PORT) || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';

interface ClientConnection {
  id: string;
  ws: WebSocket;
  isAlive: boolean;
  rateWindowStart: number;
  rateCount: number;
}

const store = new MultiplayerRoomStore();
const clients = new Map<string, ClientConnection>();
const roomBrowserSubscribers = new Set<string>();

function sendToClient(client: ClientConnection, message: ServerWsMessage): void {
  if (client.ws.readyState === WebSocket.OPEN) {
    client.ws.send(JSON.stringify(message));
  }
}

function broadcastPublicRooms(): void {
  if (roomBrowserSubscribers.size === 0) return;
  const serialized = JSON.stringify({
    type: 'rooms_list',
    rooms: store.listPublicRooms(),
  } satisfies ServerWsMessage);
  for (const id of roomBrowserSubscribers) {
    const c = clients.get(id);
    if (c && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(serialized);
    }
  }
}

function broadcastToRoom(roomCode: string, message: ServerWsMessage): void {
  const memberIds = store.getRoomMemberIds(roomCode);
  if (memberIds.length === 0) return;
  const serialized = JSON.stringify(message);
  for (const id of memberIds) {
    const c = clients.get(id);
    if (c && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(serialized);
    }
  }
}

function sendRoomSnapshot(room: MultiplayerRoomSnapshot): void {
  broadcastToRoom(room.code, { type: 'room_state', room });
}

function handleWsMessage(client: ClientConnection, raw: RawData): void {
  const now = Date.now();
  if (now - client.rateWindowStart > 1000) {
    client.rateWindowStart = now;
    client.rateCount = 0;
  }
  client.rateCount += 1;
  if (client.rateCount > 110) {
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.toString('utf8'));
  } catch {
    sendToClient(client, { type: 'error', message: 'Malformed JSON payload.' });
    return;
  }

  if (!parsed || typeof parsed !== 'object' || typeof (parsed as { type?: unknown }).type !== 'string') {
    sendToClient(client, { type: 'error', message: 'Invalid message shape.' });
    return;
  }

  const msg = parsed as ClientWsMessage;

  switch (msg.type) {
    case 'create_room': {
      const res = store.createRoom(
        client.id,
        msg.name,
        msg.sniperColorId,
        msg.visibility
      );
      roomBrowserSubscribers.delete(client.id);
      sendToClient(client, { type: 'welcome', playerId: res.playerId, room: res.room });
      broadcastPublicRooms();
      break;
    }

    case 'join_room': {
      const res = store.joinRoom(msg.code, client.id, msg.name, msg.sniperColorId);
      if (!res.ok) {
        sendToClient(client, {
          type: 'error',
          code: res.errorCode,
          message: res.message,
        });
        return;
      }
      roomBrowserSubscribers.delete(client.id);
      sendToClient(client, { type: 'welcome', playerId: res.playerId, room: res.room });
      sendRoomSnapshot(res.room);
      broadcastPublicRooms();
      break;
    }

    case 'set_mode': {
      const res = store.setMode(client.id, msg.mode);
      if (!res.ok) {
        sendToClient(client, {
          type: 'error',
          code: res.errorCode,
          message: res.message,
        });
        return;
      }
      sendRoomSnapshot(res.room);
      broadcastPublicRooms();
      break;
    }

    case 'set_visibility': {
      const res = store.setVisibility(client.id, msg.visibility);
      if (!res.ok) {
        sendToClient(client, {
          type: 'error',
          code: res.errorCode,
          message: res.message,
        });
        return;
      }
      sendRoomSnapshot(res.room);
      broadcastPublicRooms();
      break;
    }

    case 'subscribe_rooms': {
      roomBrowserSubscribers.add(client.id);
      sendToClient(client, { type: 'rooms_list', rooms: store.listPublicRooms() });
      break;
    }

    case 'unsubscribe_rooms': {
      roomBrowserSubscribers.delete(client.id);
      break;
    }

    case 'switch_team': {
      const res = store.switchTeam(client.id, msg.team);
      if (!res.ok) {
        sendToClient(client, {
          type: 'error',
          code: res.errorCode,
          message: res.message,
        });
        return;
      }
      sendRoomSnapshot(res.room);
      break;
    }

    case 'toggle_ready': {
      const res = store.setReady(client.id, msg.ready);
      if (!res.ok) {
        sendToClient(client, {
          type: 'error',
          code: res.errorCode,
          message: res.message,
        });
        return;
      }
      sendRoomSnapshot(res.room);
      break;
    }

    case 'set_color': {
      const room = store.setPlayerColor(
        client.id,
        sanitizeSniperColorId(msg.sniperColorId)
      );
      if (room) sendRoomSnapshot(room);
      break;
    }

    case 'start_match': {
      const res = store.startMatch(client.id);
      if (!res.ok) {
        sendToClient(client, {
          type: 'error',
          code: res.errorCode,
          message: res.message,
        });
        return;
      }
      broadcastToRoom(res.room.code, {
        type: 'match_started',
        room: res.room,
      });
      broadcastPublicRooms();
      break;
    }

    case 'rematch': {
      const res = store.rematch(client.id);
      if (!res.ok) {
        sendToClient(client, {
          type: 'error',
          code: res.errorCode,
          message: res.message,
        });
        return;
      }
      sendRoomSnapshot(res.room);
      broadcastPublicRooms();
      break;
    }

    case 'leave_room': {
      const res = store.leaveRoom(client.id);
      if (res) {
        if (!res.roomDeleted && res.room) {
          sendRoomSnapshot(res.room);
          if (res.respawnedPlayer) {
            broadcastToRoom(res.roomCode, {
              type: 'player_respawned',
              playerId: res.respawnedPlayer.playerId,
              spawn: res.respawnedPlayer.spawn,
              room: res.room,
            });
          }
          if (res.matchEnded) {
            broadcastToRoom(res.roomCode, {
              type: 'match_ended',
              room: res.room,
            });
          }
        }
        broadcastPublicRooms();
      }
      break;
    }

    case 'player_state': {
      store.updatePlayerState(client.id, {
        pos: msg.pos,
        vel: msg.vel,
        yaw: msg.yaw,
        pitch: msg.pitch,
        scoped: msg.scoped,
        grappleActive: msg.grappleActive,
        grapplePoint: msg.grapplePoint,
      });
      break;
    }

    case 'reload_start': {
      store.handleReloadStart(client.id);
      break;
    }

    case 'ping': {
      if (typeof msg.clientTime === 'number' && Number.isFinite(msg.clientTime)) {
        sendToClient(client, { type: 'pong', clientTime: msg.clientTime });
      }
      break;
    }

    case 'fire_shot': {
      const shot = store.handleShot(
        client.id,
        msg.origin,
        msg.dir,
        Boolean(msg.airshot),
        Boolean(msg.grappleShot),
        now
      );
      if (!shot) return;

      if (!shot.fired) {
        sendToClient(client, {
          type: 'shot_result',
          shooterId: client.id,
          fired: false,
          ammo: shot.ammo,
          reloading: shot.reloading,
          reloadTimer: shot.reloadTimer,
          boltTimer: shot.boltTimer,
          tracerStart: shot.tracerStart,
          tracerEnd: shot.tracerEnd,
          hitPlayerId: null,
          headshot: false,
          killed: false,
          healed: 0,
          shieldBlocked: false,
          damage: 0,
        });
        return;
      }

      broadcastToRoom(shot.roomCode, {
        type: 'shot_result',
        shooterId: client.id,
        fired: true,
        ammo: shot.ammo,
        reloading: shot.reloading,
        reloadTimer: shot.reloadTimer,
        boltTimer: shot.boltTimer,
        tracerStart: shot.tracerStart,
        tracerEnd: shot.tracerEnd,
        hitPlayerId: shot.hitPlayerId,
        headshot: shot.headshot,
        killed: shot.killed,
        healed: shot.healed,
        shieldBlocked: shot.shieldBlocked,
        damage: shot.damage,
      });

      if (shot.killEvent && shot.room) {
        broadcastToRoom(shot.roomCode, {
          type: 'kill_event',
          event: shot.killEvent,
          room: shot.room,
        });
      }

      if (shot.matchEnded && shot.room) {
        broadcastToRoom(shot.roomCode, {
          type: 'match_ended',
          room: shot.room,
        });
        broadcastPublicRooms();
      }
      break;
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: store.getRoomCount() });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: store.listPublicRooms() });
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 4096,
  });

  server.on('upgrade', (req, socket, head) => {
    const urlPath = (req.url ?? '').split('?')[0];
    if (urlPath !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    const id = `p_${crypto.randomBytes(6).toString('hex')}`;
    const client: ClientConnection = {
      id,
      ws,
      isAlive: true,
      rateWindowStart: Date.now(),
      rateCount: 0,
    };
    clients.set(id, client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      handleWsMessage(client, data);
    });

    const cleanup = () => {
      clients.delete(id);
      roomBrowserSubscribers.delete(id);
      const res = store.leaveRoom(id);
      if (res) {
        if (!res.roomDeleted && res.room) {
          sendRoomSnapshot(res.room);
          if (res.respawnedPlayer) {
            broadcastToRoom(res.roomCode, {
              type: 'player_respawned',
              playerId: res.respawnedPlayer.playerId,
              spawn: res.respawnedPlayer.spawn,
              room: res.room,
            });
          }
          if (res.matchEnded) {
            broadcastToRoom(res.roomCode, {
              type: 'match_ended',
              room: res.room,
            });
          }
        }
        broadcastPublicRooms();
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  // 20Hz authoritative room state, timer & respawn tick
  let lastTickMs = Date.now();
  const tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - lastTickMs) / 1000));
    lastTickMs = now;

    const updates = store.tick(dt);
    let anyMatchEnded = false;
    for (const u of updates) {
      for (const r of u.respawned) {
        broadcastToRoom(u.roomCode, {
          type: 'player_respawned',
          playerId: r.playerId,
          spawn: r.spawn,
          room: u.room,
        });
      }
      sendRoomSnapshot(u.room);
      if (u.matchEnded) {
        anyMatchEnded = true;
        broadcastToRoom(u.roomCode, {
          type: 'match_ended',
          room: u.room,
        });
      }
    }
    if (anyMatchEnded) {
      broadcastPublicRooms();
    }
  }, 50);

  // Heartbeat every 15s to drop dead sockets
  const heartbeatTimer = setInterval(() => {
    for (const client of clients.values()) {
      if (!client.isAlive) {
        client.ws.terminate();
        continue;
      }
      client.isAlive = false;
      client.ws.ping();
    }
  }, 15000);

  server.on('close', () => {
    clearInterval(tickTimer);
    clearInterval(heartbeatTimer);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SKYHOOK server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SKYHOOK server:', err);
  process.exit(1);
});
