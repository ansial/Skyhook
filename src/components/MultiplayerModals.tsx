import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Crown,
  Gamepad2,
  Globe,
  Link2,
  Lock,
  RefreshCw,
  Settings,
  Shield,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../game/LanguageContext';
import {
  buildInviteUrl,
  DUEL_DURATION_SEC,
  DUEL_KILL_LIMIT,
  LOBBY_IDLE_TIMEOUT_SEC,
  MAX_ROOM_PLAYERS,
  MultiplayerRoomSnapshot,
  normalizeRoomCode,
  PlayerPlatform,
  PublicRoomSummary,
  ROOM_MODE_INFO,
  ROOM_MODES,
  RoomMode,
  RoomVisibility,
  TeamId,
} from '../game/multiplayerShared';
import { getPlayerColorScheme, HudSnapshot } from '../game/types';
import { LeaderboardTable } from './LeaderboardTable';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface MultiplayerLobbyModalProps {
  room: MultiplayerRoomSnapshot | null;
  localPlayerId: string | null;
  localPlatform: PlayerPlatform;
  nickname: string;
  onNicknameChange: (name: string) => void;
  invitedRoomCode: string | null;
  onDismissInvite: () => void;
  publicRooms: PublicRoomSummary[];
  roomsLoading: boolean;
  onRefreshRooms: () => void;
  createVisibility: RoomVisibility;
  onCreateVisibilityChange: (visibility: RoomVisibility) => void;
  connecting: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onCreateRoom: (nickname: string, visibility: RoomVisibility) => void;
  onJoinRoom: (code: string, nickname: string) => void;
  onSetMode: (mode: RoomMode) => void;
  onSetVisibility: (visibility: RoomVisibility) => void;
  onSwitchTeam: (team?: TeamId) => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onCloseModal: () => void;
  onOpenSettings?: () => void;
}

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyModalProps> = ({
  room,
  localPlayerId,
  localPlatform,
  nickname,
  onNicknameChange,
  invitedRoomCode,
  onDismissInvite,
  publicRooms,
  roomsLoading,
  onRefreshRooms,
  createVisibility,
  onCreateVisibilityChange,
  connecting,
  errorMessage,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  onSetMode,
  onSetVisibility,
  onSwitchTeam,
  onToggleReady,
  onStartMatch,
  onLeaveRoom,
  onCloseModal,
  onOpenSettings,
}) => {
  const { t } = useLanguage();
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [gamemodesOpen, setGamemodesOpen] = useState(false);
  const [browserModeFilter, setBrowserModeFilter] = useState<RoomMode | 'all'>('all');
  const [lobbyCountdownSec, setLobbyCountdownSec] = useState<number>(
    room?.lobbyTimeRemainingSec ?? LOBBY_IDLE_TIMEOUT_SEC
  );

  useEffect(() => {
    if (!room || room.status !== 'lobby') return;
    setLobbyCountdownSec(room.lobbyTimeRemainingSec ?? LOBBY_IDLE_TIMEOUT_SEC);
    const interval = window.setInterval(() => {
      setLobbyCountdownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [room?.code, room?.status, room?.lobbyTimeRemainingSec]);

  useEffect(() => {
    document.body.dataset.modalOpen = 'true';
    return () => {
      delete document.body.dataset.modalOpen;
    };
  }, []);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleCopyInviteLink = async () => {
    if (!room || typeof window === 'undefined') return;
    const inviteUrl = buildInviteUrl(window.location.origin, room.code);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const filteredPublicRooms =
    browserModeFilter === 'all'
      ? publicRooms
      : publicRooms.filter((r) => r.mode === browserModeFilter);

  const localPlayer = room?.players.find((p) => p.id === localPlayerId) ?? null;
  const isHost = Boolean(room && localPlayerId && room.hostId === localPlayerId);
  const activeModeInfo = room ? ROOM_MODE_INFO[room.mode] : ROOM_MODE_INFO['1v1'];
  const duelists = room?.players.filter((p) => p.role === 'duelist') ?? [];
  const spectators = room?.players.filter((p) => p.role === 'spectator') ?? [];
  const bluePlayers = room?.players.filter((p) => p.team === 'blue') ?? [];
  const redPlayers = room?.players.filter((p) => p.team === 'red') ?? [];

  let canHostStart = false;
  let hostStartHint = '';
  if (room && isHost) {
    if (room.mode === '1v1') {
      canHostStart =
        duelists.length === 2 && duelists[0].ready && duelists[1].ready;
      if (duelists.length < 2) {
        hostStartHint = 'Share the room code so a second player can join.';
      } else if (!canHostStart) {
        hostStartHint = 'Both active duelists must toggle Ready before starting.';
      }
    } else if (room.mode === 'tdm') {
      const allReady = room.players.every((p) => p.ready);
      canHostStart =
        room.players.length >= 2 &&
        bluePlayers.length >= 1 &&
        redPlayers.length >= 1 &&
        allReady;
      if (room.players.length < 2) {
        hostStartHint = 'Share the room code so at least 2 players can join.';
      } else if (bluePlayers.length === 0 || redPlayers.length === 0) {
        hostStartHint = 'At least 1 player is needed on both Blue and Red teams.';
      } else if (!allReady) {
        hostStartHint = 'All players must toggle Ready before starting.';
      }
    } else {
      const allReady = room.players.every((p) => p.ready);
      canHostStart = room.players.length >= 2 && allReady;
      if (room.players.length < 2) {
        hostStartHint = 'Share the room code so at least 2 players can join.';
      } else if (!allReady) {
        hostStartHint = 'All players must toggle Ready before starting.';
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 md:p-6"
      data-testid="multiplayer-lobby-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mp-lobby-title"
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-lg p-6 md:p-7 shadow-2xl animate-hud-pop max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="text-xs font-bold tracking-widest uppercase text-sky-300 mb-1">
              {room
                ? `${activeModeInfo.label} · ${room.platform === 'mobile' ? 'Mobile Only' : 'Desktop Only'} · Crossplay Off`
                : invitedRoomCode
                  ? `Invite Link · ${localPlatform === 'mobile' ? 'Mobile Pool' : 'Desktop Pool'} · Crossplay Off`
                  : `${localPlatform === 'mobile' ? 'Mobile Pool' : 'Desktop Pool'} · Crossplay Off`}
            </div>
            <h2
              id="mp-lobby-title"
              className="font-display text-4xl font-extrabold tracking-wide text-white uppercase leading-none"
            >
              {room
                ? `Room ${room.code}`
                : invitedRoomCode
                  ? `Join Room ${invitedRoomCode}`
                  : 'Multiplayer Lobby'}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close multiplayer lobby"
            data-testid="mp-close-modal"
            onClick={room ? onLeaveRoom : onCloseModal}
            className="w-9 h-9 flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="mp-error-banner"
            className="mb-4 px-3.5 py-2.5 rounded-md bg-rose-950/90 border border-rose-500/70 text-sm text-rose-100 flex items-center justify-between gap-3"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onClearError}
              className="text-xs font-bold uppercase tracking-wider text-rose-300 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {!room && invitedRoomCode ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onJoinRoom(invitedRoomCode, nickname);
            }}
            data-testid="mp-invite-prompt"
            className="space-y-4"
          >
            <div className="bg-slate-950/85 border border-sky-500/45 rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold tracking-widest uppercase text-sky-300">
                  Invited Room Code
                </span>
                <span className="font-mono-hud text-lg font-extrabold tracking-[0.22em] text-amber-400">
                  {invitedRoomCode}
                </span>
              </div>

              <div>
                <label
                  htmlFor="mp-nickname-input"
                  className="block text-xs font-bold tracking-widest uppercase text-slate-300 mb-2"
                >
                  Enter Your Callsign
                </label>
                <input
                  id="mp-nickname-input"
                  data-testid="mp-nickname-input"
                  type="text"
                  autoFocus
                  maxLength={16}
                  value={nickname}
                  onChange={(e) => onNicknameChange(e.target.value)}
                  placeholder="SKYHOOKER"
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none rounded-md text-white font-mono-hud text-sm tracking-wide"
                />
              </div>

              <button
                type="submit"
                data-testid="mp-join-invited-button"
                disabled={connecting}
                className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-colors cursor-pointer"
              >
                {connecting ? 'Joining...' : `Join Room ${invitedRoomCode}`}
              </button>
            </div>

            <button
              type="button"
              data-testid="mp-dismiss-invite-button"
              onClick={onDismissInvite}
              className="w-full py-2 px-3 rounded-md bg-slate-950/70 hover:bg-slate-800 border border-slate-800 text-xs font-mono-hud font-bold uppercase tracking-wider text-slate-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
              Browse Public Rooms Instead
            </button>
          </form>
        ) : !room ? (
          <div className="space-y-4">
            {/* Callsign Input */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-md p-4">
              <label
                htmlFor="mp-nickname-input"
                className="block text-xs font-bold tracking-widest uppercase text-sky-300 mb-2"
              >
                Your Callsign
              </label>
              <input
                id="mp-nickname-input"
                data-testid="mp-nickname-input"
                type="text"
                maxLength={16}
                value={nickname}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="SKYHOOKER"
                className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none rounded-md text-white font-mono-hud text-sm tracking-wide"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Host Room with Visibility Switch */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-md p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                      Host Match
                    </h3>
                    <div
                      role="group"
                      aria-label="Room visibility"
                      className="inline-flex rounded bg-slate-900 border border-slate-700 p-0.5"
                    >
                      <button
                        type="button"
                        data-testid="mp-host-visibility-public"
                        onClick={() => onCreateVisibilityChange('public')}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono-hud font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors ${
                          createVisibility === 'public'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        Public
                      </button>
                      <button
                        type="button"
                        data-testid="mp-host-visibility-private"
                        onClick={() => onCreateVisibilityChange('private')}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono-hud font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors ${
                          createVisibility === 'private'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        Private
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {createVisibility === 'public'
                      ? 'Lists your match in Public Rooms and gives you a shareable invite link.'
                      : 'Hidden from Public Rooms. Friends join via invite link or 6-character code.'}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="mp-create-room-button"
                  disabled={connecting}
                  onClick={() => onCreateRoom(nickname, createVisibility)}
                  className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-display text-lg font-bold tracking-wider uppercase rounded-md transition-colors cursor-pointer"
                >
                  {connecting ? 'Connecting...' : 'Create Room'}
                </button>
              </div>

              {/* Join Room by Code */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onJoinRoom(joinCode, nickname);
                }}
                className="bg-slate-950/80 border border-slate-800 rounded-md p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <label
                    htmlFor="mp-join-code-input"
                    className="block font-display text-xl font-bold uppercase tracking-wide text-white mb-2"
                  >
                    Join by Code
                  </label>
                  <input
                    id="mp-join-code-input"
                    data-testid="mp-join-code-input"
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                    placeholder="ABC123"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none rounded-md text-white font-mono-hud text-base font-bold tracking-[0.25em] uppercase text-center"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="mp-join-room-button"
                  disabled={connecting || joinCode.length < 6}
                  className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display text-lg font-bold tracking-wider uppercase rounded-md transition-colors cursor-pointer"
                >
                  Join Room
                </button>
              </form>
            </div>

            {/* Live Public Room Browser */}
            <div
              data-testid="mp-public-room-browser"
              className="bg-slate-950/80 border border-slate-800 rounded-md p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-400" />
                  <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                    Public Rooms ({filteredPublicRooms.length})
                  </h3>
                </div>

                <div className="flex items-center gap-1.5">
                  {(['all', ...ROOM_MODES] as const).map((filterId) => (
                    <button
                      key={filterId}
                      type="button"
                      data-testid={`mp-browser-filter-${filterId}`}
                      onClick={() => setBrowserModeFilter(filterId)}
                      className={`px-2 py-1 rounded text-[10px] font-mono-hud font-bold uppercase cursor-pointer transition-colors ${
                        browserModeFilter === filterId
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-700'
                      }`}
                    >
                      {filterId === 'all' ? 'All' : filterId.toUpperCase()}
                    </button>
                  ))}

                  <button
                    type="button"
                    aria-label="Refresh public rooms"
                    data-testid="mp-refresh-rooms-button"
                    onClick={onRefreshRooms}
                    className="w-7 h-7 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${roomsLoading ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              {filteredPublicRooms.length === 0 ? (
                <div
                  data-testid="mp-public-rooms-empty"
                  className="py-5 px-3 text-center text-xs font-mono-hud text-slate-400 border border-dashed border-slate-800 rounded bg-slate-900/40"
                >
                  No public rooms open right now — create a Public room above to appear here live.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                  {filteredPublicRooms.map((item) => {
                    const isFull = item.playerCount >= item.maxPlayers;
                    const modeLabel = ROOM_MODE_INFO[item.mode].label;
                    return (
                      <div
                        key={item.code}
                        data-testid={`public-room-row-${item.code}`}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 bg-slate-900/90 border border-slate-800 rounded px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-hud text-sm font-bold text-white truncate">
                              {item.hostName}
                            </span>
                            <span className="font-mono-hud text-[11px] font-bold text-amber-400">
                              {item.code}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono-hud text-slate-400 mt-0.5">
                            <span className="text-sky-300 font-bold">{modeLabel}</span>
                            <span>·</span>
                            <span className="text-slate-300 uppercase">
                              {item.platform === 'mobile' ? 'Mobile' : 'Desktop'}
                            </span>
                            <span>·</span>
                            <span
                              className={
                                item.status === 'lobby'
                                  ? 'text-emerald-300'
                                  : 'text-amber-300'
                              }
                            >
                              {item.status === 'lobby' ? 'Lobby' : 'In Match'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-mono-hud text-xs font-bold text-slate-200">
                            {item.playerCount}/{item.maxPlayers}
                          </span>
                          <button
                            type="button"
                            data-testid={`mp-join-public-${item.code}`}
                            disabled={connecting || isFull}
                            onClick={() => onJoinRoom(item.code, nickname)}
                            className="px-3.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display text-sm font-bold tracking-wider uppercase transition-colors cursor-pointer"
                          >
                            {isFull ? 'Full' : 'Join'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Shareable Room Code, Invite Link, Occupancy, Visibility & Gamemodes Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/85 border border-slate-800 rounded-md px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold tracking-widest uppercase text-slate-400">
                  Code
                </span>
                <span
                  data-testid="room-code-display"
                  className="font-mono-hud text-2xl font-extrabold tracking-[0.2em] text-amber-400 mr-1"
                >
                  {room.code}
                </span>
                <button
                  type="button"
                  data-testid="mp-copy-code-button"
                  onClick={handleCopyCode}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono-hud text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Code
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="mp-copy-invite-button"
                  onClick={handleCopyInviteLink}
                  className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-xs font-mono-hud font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Link Copied
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5 text-amber-300" />
                      Copy Invite Link
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  data-testid="room-player-count"
                  className="flex items-center gap-1.5 text-xs font-mono-hud font-bold text-sky-300 mr-1"
                >
                  <Users className="w-4 h-4" />
                  <span>
                    {room.players.length}/{room.maxPlayers}
                  </span>
                </div>

                {isHost ? (
                  <button
                    type="button"
                    data-testid="mp-visibility-toggle"
                    onClick={() =>
                      onSetVisibility(
                        room.visibility === 'public' ? 'private' : 'public'
                      )
                    }
                    className={`px-2.5 py-1.5 rounded border text-xs font-display font-bold tracking-wider uppercase flex items-center gap-1.5 transition-colors cursor-pointer ${
                      room.visibility === 'public'
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/60 text-emerald-200'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                    }`}
                  >
                    {room.visibility === 'public' ? (
                      <>
                        <Globe className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Public</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-300" />
                        <span>Private</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span
                    data-testid="mp-visibility-badge"
                    className="px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-hud font-bold uppercase text-slate-300 flex items-center gap-1.5"
                  >
                    {room.visibility === 'public' ? (
                      <>
                        <Globe className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Public</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-300" />
                        <span>Private</span>
                      </>
                    )}
                  </span>
                )}

                {onOpenSettings && (
                  <button
                    type="button"
                    data-testid="mp-lobby-settings-button"
                    onClick={onOpenSettings}
                    className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-display font-bold tracking-wider uppercase text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                    title={t('title_settings')}
                  >
                    <Settings className="w-3.5 h-3.5 text-amber-300" />
                    <span className="hidden sm:inline">{t('title_settings')}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="mp-gamemodes-button"
                  aria-expanded={gamemodesOpen}
                  onClick={() => setGamemodesOpen((prev) => !prev)}
                  className="px-3 py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-xs font-display font-bold tracking-wider uppercase text-sky-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-sky-300" />
                  <span>Gamemodes</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      gamemodesOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Gamemodes Drawer */}
            {gamemodesOpen && (
              <div
                data-testid="mp-gamemodes-menu"
                className="bg-slate-950/90 border border-sky-500/45 rounded-md p-3.5 space-y-2.5 animate-hud-pop"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                    Select Gamemode
                  </span>
                  {!isHost && (
                    <span className="text-[11px] font-mono-hud text-slate-400">
                      Host selects active gamemode
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ROOM_MODES.map((modeId) => {
                    const info = ROOM_MODE_INFO[modeId];
                    const selected = room.mode === modeId;
                    return (
                      <button
                        key={modeId}
                        type="button"
                        data-testid={`mp-mode-${modeId}`}
                        disabled={!isHost}
                        onClick={() => {
                          if (!isHost) return;
                          onSetMode(modeId);
                          setGamemodesOpen(false);
                        }}
                        className={`text-left rounded-md border p-3 transition-colors ${
                          selected
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : isHost
                              ? 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-200 cursor-pointer'
                              : 'bg-slate-900/60 border-slate-800 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-display text-base font-extrabold tracking-wide uppercase">
                            {info.label}
                          </span>
                          {selected && (
                            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300/90 leading-snug">
                          {info.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mode Summary Strip */}
            <div
              data-testid="mp-active-mode-banner"
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-slate-950/65 border border-slate-800 rounded-md text-xs"
            >
              <div className="flex items-center gap-2">
                <Swords className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-display text-sm font-bold tracking-wider uppercase text-amber-300">
                  {activeModeInfo.label}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-mono-hud text-slate-300">
                  First to {room.killLimit} · {Math.floor(room.durationSec / 60)}:00
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span
                  data-testid="mp-lobby-countdown"
                  className={`inline-flex items-center gap-1.5 font-mono-hud text-[11px] font-bold ${
                    lobbyCountdownSec <= 30 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  {t('mp_lobby_expires', { time: formatCountdown(lobbyCountdownSec) })}
                </span>
                <span
                  data-testid="mp-crossplay-badge"
                  className="hidden sm:inline font-mono-hud text-[11px] text-slate-400"
                >
                  {room.platform === 'mobile' ? 'Mobile Only' : 'Desktop Only'} · Crossplay Off
                </span>
              </div>
            </div>

            {/* === MODE-SPECIFIC PLAYER ROSTER === */}
            {room.mode === '1v1' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[0, 1].map((slot) => {
                    const p = duelists.find((d) => d.slotIndex === slot);
                    const charColor = p ? getPlayerColorScheme(p.playerColorId) : null;
                    return (
                      <div
                        key={slot}
                        data-testid={`duelist-slot-${slot}`}
                        className={`rounded-md border px-3.5 py-3 ${
                          p
                            ? 'bg-slate-950/90 border-slate-700'
                            : 'bg-slate-950/40 border-dashed border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400">
                            {slot === 0 ? 'Fighter 1' : 'Fighter 2'}
                          </span>
                          {p && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono-hud font-bold uppercase ${
                                p.ready
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                                  : 'bg-slate-800 text-slate-400 border border-slate-700'
                              }`}
                            >
                              {p.ready ? 'Ready' : 'Not Ready'}
                            </span>
                          )}
                        </div>
                        {p ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {p.isHost && (
                                <Crown
                                  className="w-3.5 h-3.5 text-amber-400 shrink-0"
                                  aria-label="Room Host"
                                />
                              )}
                              <span className="font-mono-hud text-sm font-bold text-white truncate">
                                {p.name}
                                {p.id === localPlayerId ? ' (You)' : ''}
                              </span>
                            </div>
                            {charColor && (
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-white/60 shrink-0"
                                style={{ backgroundColor: charColor.swatchHex }}
                                title={charColor.name}
                              />
                            )}
                          </div>
                        ) : (
                          <div className="text-xs font-mono-hud text-slate-500 py-0.5">
                            Waiting for challenger...
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {spectators.length > 0 && (
                  <div>
                    <div className="text-xs font-bold tracking-widest uppercase text-slate-400 mb-1.5">
                      Challenger Queue & Spectators ({spectators.length})
                    </div>
                    <div className="bg-slate-950/75 border border-slate-800 rounded-md divide-y divide-slate-800/70 max-h-28 overflow-y-auto">
                      {spectators.map((spec, idx) => (
                        <div
                          key={spec.id}
                          className="px-3 py-1.5 flex items-center justify-between text-xs font-mono-hud"
                        >
                          <span className="text-slate-200">
                            #{idx + 1} · {spec.name}
                            {spec.id === localPlayerId ? ' (You)' : ''}
                          </span>
                          <span className="text-slate-400">Spectating Live</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {room.mode === 'tdm' && (
              <div className="space-y-2.5" data-testid="tdm-team-roster">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['blue', 'red'] as const).map((teamId) => {
                    const list = teamId === 'blue' ? bluePlayers : redPlayers;
                    const isBlue = teamId === 'blue';
                    return (
                      <div
                        key={teamId}
                        data-testid={`tdm-team-${teamId}`}
                        className={`rounded-md border p-3 bg-slate-950/85 ${
                          isBlue ? 'border-sky-500/50' : 'border-rose-500/50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className={`text-xs font-display font-bold tracking-wider uppercase flex items-center gap-1.5 ${
                              isBlue ? 'text-sky-300' : 'text-rose-300'
                            }`}
                          >
                            <Shield className="w-3.5 h-3.5" />
                            {isBlue ? 'Blue Squad' : 'Red Squad'} ({list.length})
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {list.length === 0 ? (
                            <div className="text-xs font-mono-hud text-slate-500 py-1">
                              No players assigned
                            </div>
                          ) : (
                            list.map((p) => {
                              const charColor = getPlayerColorScheme(p.playerColorId);
                              return (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-900/90 border border-slate-800 text-xs font-mono-hud"
                              >
                                <span className="flex items-center gap-1.5 text-white truncate">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm border border-white/60 shrink-0"
                                    style={{ backgroundColor: charColor.swatchHex }}
                                    title={charColor.name}
                                  />
                                  {p.isHost && (
                                    <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                                  )}
                                  {p.name}
                                  {p.id === localPlayerId ? ' (You)' : ''}
                                </span>
                                <span
                                  className={
                                    p.ready ? 'text-emerald-300 font-bold' : 'text-slate-400'
                                  }
                                >
                                  {p.ready ? 'READY' : 'WAIT'}
                                </span>
                              </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="mp-switch-team-button"
                  onClick={() => onSwitchTeam()}
                  className="w-full py-2 px-3 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono-hud font-bold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-sky-300" />
                  Switch Team
                </button>
              </div>
            )}

            {room.mode === 'ffa' && (
              <div
                data-testid="ffa-player-list"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto"
              >
                {room.players.map((p, idx) => {
                  const charColor = getPlayerColorScheme(p.playerColorId);
                  return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-700 bg-slate-950/85 px-3 py-2 text-xs font-mono-hud"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-white/60 shrink-0"
                        style={{ backgroundColor: charColor.swatchHex }}
                        title={charColor.name}
                      />
                      <span className="text-slate-500">#{idx + 1}</span>
                      {p.isHost && (
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                      <span className="text-white font-bold truncate">
                        {p.name}
                        {p.id === localPlayerId ? ' (You)' : ''}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        p.ready
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {p.ready ? 'Ready' : 'Wait'}
                    </span>
                  </div>
                  );
                })}
              </div>
            )}

            {/* Lobby Controls */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-1">
              {localPlayer && (
                <button
                  type="button"
                  data-testid="mp-ready-button"
                  onClick={onToggleReady}
                  className={`flex-1 py-3 px-4 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-colors cursor-pointer ${
                    localPlayer.ready
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-600'
                  }`}
                >
                  {localPlayer.ready ? 'Ready ✓' : 'Toggle Ready'}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  data-testid="mp-start-button"
                  disabled={!canHostStart}
                  onClick={onStartMatch}
                  className={`flex-1 py-3 px-4 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-colors ${
                    canHostStart
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800/80 text-slate-500 border border-slate-700 cursor-not-allowed'
                  }`}
                >
                  Start {activeModeInfo.label}
                </button>
              )}

              <button
                type="button"
                data-testid="mp-leave-button"
                onClick={onLeaveRoom}
                className="py-3 px-4 bg-slate-800/70 hover:bg-slate-800 text-slate-300 font-display text-lg font-bold tracking-wider uppercase rounded-md border border-slate-700 transition-colors cursor-pointer"
              >
                Leave
              </button>
            </div>

            {isHost && !canHostStart && hostStartHint && (
              <div className="text-xs text-slate-400 text-center">
                {hostStartHint}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface MultiplayerResultsModalProps {
  hud: HudSnapshot;
  room: MultiplayerRoomSnapshot | null;
  localPlayerId: string | null;
  onRematch: () => void;
  onLeaveRoom: () => void;
}

export const MultiplayerResultsModal: React.FC<MultiplayerResultsModalProps> = ({
  hud,
  room,
  localPlayerId,
  onRematch,
  onLeaveRoom,
}) => {
  const { t } = useLanguage();
  const isHost = Boolean(room && localPlayerId && room.hostId === localPlayerId);
  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;
  const showLeaderboard =
    (hud.multiplayerMode === 'tdm' || hud.multiplayerMode === 'ffa') &&
    hud.leaderboard.length > 0;

  const reasonLabel =
    hud.duelWinReason === 'kills'
      ? `First to ${hud.duelKillLimit} Kills`
      : hud.duelWinReason === 'timer'
        ? `${Math.floor(DUEL_DURATION_SEC / 60)}:00 Match Timer Expired`
        : hud.duelWinReason === 'forfeit'
          ? 'Opponent Left Match'
          : `First to ${DUEL_KILL_LIMIT} Complete`;

  let headline = 'Match Complete';
  let headlineColor = 'text-sky-300';
  if (hud.multiplayerRole === 'spectator') {
    headline = hud.duelWinnerName ? `${hud.duelWinnerName} Wins` : 'Match Draw';
    headlineColor = 'text-amber-400';
  } else if (hud.duelIsWinner === true) {
    headline = 'Victory';
    headlineColor = 'text-amber-400';
  } else if (hud.duelIsWinner === false) {
    headline = 'Defeat';
    headlineColor = 'text-rose-400';
  } else {
    headline = 'Draw';
    headlineColor = 'text-sky-300';
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 sm:p-6"
      data-testid="mp-results-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mp-results-title"
        className={`w-full ${
          showLeaderboard ? 'max-w-2xl' : 'max-w-lg'
        } bg-slate-900 border border-slate-700 rounded-lg p-6 sm:p-8 shadow-2xl animate-hud-pop max-h-[92vh] overflow-y-auto`}
      >
        <div className="text-xs font-bold tracking-widest uppercase text-slate-400 mb-1">
          {ROOM_MODE_INFO[hud.multiplayerMode].label} · {reasonLabel} · Room {hud.duelRoomCode}
        </div>
        <h2
          id="mp-results-title"
          className={`font-display text-5xl font-extrabold tracking-wide uppercase mb-5 ${headlineColor}`}
        >
          {headline}
        </h2>

        {/* Final Score Banner */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-md px-5 py-4 mb-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-sky-300 font-bold">
              {hud.multiplayerMode === 'tdm'
                ? 'Blue Squad'
                : hud.multiplayerRole === 'spectator'
                  ? 'Leader'
                  : 'You'}
            </div>
            <div className="font-mono-hud text-3xl font-extrabold text-white">
              {hud.multiplayerMode === 'tdm' ? hud.blueTeamKills : hud.eliminations}
            </div>
          </div>
          <div className="font-display text-xl font-bold text-slate-500 uppercase">
            VS
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-rose-300 font-bold">
              {hud.multiplayerMode === 'tdm'
                ? 'Red Squad'
                : hud.duelOpponentName || 'Opponent'}
            </div>
            <div className="font-mono-hud text-3xl font-extrabold text-white">
              {hud.multiplayerMode === 'tdm' ? hud.redTeamKills : hud.duelOpponentKills}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3.5 mb-5">
          <div className="bg-slate-950/80 border border-slate-800 rounded-md p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Deaths
            </div>
            <div className="font-mono-hud text-2xl font-bold text-white mt-0.5">
              {hud.deaths}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-md p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Headshots
            </div>
            <div className="font-mono-hud text-2xl font-bold text-amber-400 mt-0.5">
              {hud.headshots}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-md p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Accuracy
            </div>
            <div className="font-mono-hud text-2xl font-bold text-sky-300 mt-0.5">
              {accuracy}%
            </div>
          </div>
        </div>

        {showLeaderboard && (
          <div className="mb-6" data-testid="mp-results-leaderboard">
            <div className="text-[11px] font-bold tracking-widest uppercase text-amber-300 mb-2">
              {t('leaderboard_title')}
            </div>
            <LeaderboardTable
              mode={hud.multiplayerMode}
              entries={hud.leaderboard}
              blueTeamKills={hud.blueTeamKills}
              redTeamKills={hud.redTeamKills}
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch gap-3">
          {isHost ? (
            <button
              type="button"
              data-testid="mp-rematch-button"
              onClick={onRematch}
              className="flex-1 py-3.5 px-5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-colors cursor-pointer"
            >
              Next Match / Lobby
            </button>
          ) : (
            <div className="flex-1 py-3.5 px-4 bg-slate-950/75 border border-slate-800 rounded-md text-xs font-mono-hud text-slate-300 flex items-center justify-center text-center">
              Waiting for host to queue next match...
            </div>
          )}

          <button
            type="button"
            data-testid="mp-results-leave-button"
            onClick={onLeaveRoom}
            className="py-3.5 px-5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xl font-bold tracking-wider uppercase rounded-md border border-slate-600 transition-colors cursor-pointer"
          >
            Leave Room
          </button>
        </div>
      </div>
    </div>
  );
};
