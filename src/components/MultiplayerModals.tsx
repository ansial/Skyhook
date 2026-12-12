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
  Layers,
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
import {
  ARENA_MAP_PRESETS,
  ArenaMapId,
  getPlayerColorScheme,
  HudSnapshot,
  sanitizeArenaMapId,
} from '../game/types';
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
  onSetMap: (mapId: ArenaMapId) => void;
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
  onSetMap,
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
        hostStartHint = t('mp_hint_need_second_player');
      } else if (!canHostStart) {
        hostStartHint = t('mp_hint_both_duelists_ready');
      }
    } else if (room.mode === 'tdm') {
      const allReady = room.players.every((p) => p.ready);
      canHostStart =
        room.players.length >= 2 &&
        bluePlayers.length >= 1 &&
        redPlayers.length >= 1 &&
        allReady;
      if (room.players.length < 2) {
        hostStartHint = t('mp_hint_need_two_players');
      } else if (bluePlayers.length === 0 || redPlayers.length === 0) {
        hostStartHint = t('mp_hint_balanced_teams');
      } else if (!allReady) {
        hostStartHint = t('mp_hint_all_players_ready');
      }
    } else {
      const allReady = room.players.every((p) => p.ready);
      canHostStart = room.players.length >= 2 && allReady;
      if (room.players.length < 2) {
        hostStartHint = t('mp_hint_need_two_players');
      } else if (!allReady) {
        hostStartHint = t('mp_hint_all_players_ready');
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 md:p-6"
      data-testid="multiplayer-lobby-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mp-lobby-title"
        className="w-full max-w-3xl sm:max-w-4xl bg-slate-950/95 border border-white/10 rounded-xl p-6 sm:p-8 shadow-2xl animate-hud-pop max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 mb-5 pb-4 border-b border-white/10">
          <div>
            <div className="text-xs font-bold tracking-widest uppercase text-sky-400 font-mono-hud mb-1">
              {room
                ? `${activeModeInfo.label} · ${room.platform === 'mobile' ? t('mp_mobile_only') : t('mp_desktop_only')} · ${t('mp_crossplay_off')}`
                : invitedRoomCode
                  ? `${t('mp_invite_prompt_title')} · ${localPlatform === 'mobile' ? t('mp_pool_mobile') : t('mp_pool_desktop')} · ${t('mp_crossplay_off')}`
                  : `${localPlatform === 'mobile' ? t('mp_pool_mobile') : t('mp_pool_desktop')} · ${t('mp_crossplay_off')}`}
            </div>
            <h2
              id="mp-lobby-title"
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white uppercase leading-none"
            >
              {room
                ? t('mp_room_code_title', { code: room.code })
                : invitedRoomCode
                  ? t('mp_join_room_title', { code: invitedRoomCode })
                  : t('mp_lobby_title')}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close multiplayer lobby"
            data-testid="mp-close-modal"
            onClick={room ? onLeaveRoom : onCloseModal}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="mp-error-banner"
            className="mb-4 px-4 py-3 rounded-lg bg-rose-950/80 border border-rose-500/40 text-sm text-rose-200 flex items-center justify-between gap-3 font-mono-hud"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onClearError}
              className="text-xs font-bold uppercase tracking-wider text-rose-300 hover:text-white cursor-pointer"
            >
              {t('status_dismiss')}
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
            <div className="bg-slate-900/60 border border-sky-400/30 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                  {t('mp_invited_code_label')}
                </span>
                <span className="font-mono-hud text-lg font-extrabold tracking-[0.22em] text-amber-400">
                  {invitedRoomCode}
                </span>
              </div>

              <div>
                <label
                  htmlFor="mp-nickname-input"
                  className="block text-xs font-bold tracking-widest uppercase text-slate-300 font-mono-hud mb-2"
                >
                  {t('mp_callsign_enter')}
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
                  className="w-full px-4 py-2.5 bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none rounded-lg text-white font-mono-hud text-sm tracking-wide"
                />
              </div>

              <button
                type="submit"
                data-testid="mp-join-invited-button"
                disabled={connecting}
                className="w-full py-3 px-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-lg transition-colors cursor-pointer shadow-md"
              >
                {connecting ? t('mp_joining') : t('mp_join_invited', { code: invitedRoomCode })}
              </button>
            </div>

            <button
              type="button"
              data-testid="mp-dismiss-invite-button"
              onClick={onDismissInvite}
              className="w-full py-2.5 px-3 rounded-lg bg-slate-900/60 hover:bg-slate-900 border border-white/10 text-xs font-mono-hud font-bold uppercase tracking-wider text-slate-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
              {t('mp_browse_instead')}
            </button>
          </form>
        ) : !room ? (
          <div className="space-y-4">
            {/* Callsign Input */}
            <div className="bg-slate-900/60 border border-white/10 rounded-lg p-4">
              <label
                htmlFor="mp-nickname-input"
                className="block text-xs font-bold tracking-widest uppercase text-sky-400 font-mono-hud mb-2"
              >
                {t('mp_callsign_label')}
              </label>
              <input
                id="mp-nickname-input"
                data-testid="mp-nickname-input"
                type="text"
                maxLength={16}
                value={nickname}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="SKYHOOKER"
                className="w-full px-4 py-2.5 bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none rounded-lg text-white font-mono-hud text-sm tracking-wide"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Host Room with Visibility Switch */}
              <div className="bg-slate-900/60 border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                      {t('mp_host_match')}
                    </h3>
                    <div
                      role="group"
                      aria-label="Room visibility"
                      className="inline-flex rounded-md bg-slate-950 border border-white/10 p-0.5"
                    >
                      <button
                        type="button"
                        data-testid="mp-host-visibility-public"
                        onClick={() => onCreateVisibilityChange('public')}
                        className={`px-2.5 py-1 rounded text-[10px] font-mono-hud font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors ${
                          createVisibility === 'public'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        {t('mp_visibility_public')}
                      </button>
                      <button
                        type="button"
                        data-testid="mp-host-visibility-private"
                        onClick={() => onCreateVisibilityChange('private')}
                        className={`px-2.5 py-1 rounded text-[10px] font-mono-hud font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors ${
                          createVisibility === 'private'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        {t('mp_visibility_private')}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed font-sans">
                    {createVisibility === 'public'
                      ? t('mp_host_desc_public')
                      : t('mp_host_desc_private')}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="mp-create-room-button"
                  disabled={connecting}
                  onClick={() => onCreateRoom(nickname, createVisibility)}
                  className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-display text-lg font-bold tracking-wider uppercase rounded-lg transition-colors cursor-pointer shadow-sm"
                >
                  {connecting ? t('mp_connecting') : t('mp_create_room')}
                </button>
              </div>

              {/* Join Room by Code */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onJoinRoom(joinCode, nickname);
                }}
                className="bg-slate-900/60 border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <label
                    htmlFor="mp-join-code-input"
                    className="block font-display text-xl font-bold uppercase tracking-wide text-white mb-2"
                  >
                    {t('mp_join_code_label')}
                  </label>
                  <input
                    id="mp-join-code-input"
                    data-testid="mp-join-code-input"
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                    placeholder="ABC123"
                    className="w-full px-3 py-2 bg-slate-950 border border-white/15 focus:border-sky-400 focus:outline-none rounded-lg text-white font-mono-hud text-base font-bold tracking-[0.25em] uppercase text-center"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="mp-join-room-button"
                  disabled={connecting || joinCode.length < 6}
                  className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-900 disabled:text-slate-600 text-slate-950 font-display text-lg font-bold tracking-wider uppercase rounded-lg transition-colors cursor-pointer shadow-sm"
                >
                  {t('mp_join_room')}
                </button>
              </form>
            </div>

            {/* Live Public Room Browser */}
            <div
              data-testid="mp-public-room-browser"
              className="bg-slate-900/60 border border-white/10 rounded-lg p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-400" />
                  <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                    {t('mp_public_rooms_counter', { count: filteredPublicRooms.length })}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5">
                  {(['all', ...ROOM_MODES] as const).map((filterId) => (
                    <button
                      key={filterId}
                      type="button"
                      data-testid={`mp-browser-filter-${filterId}`}
                      onClick={() => setBrowserModeFilter(filterId)}
                      className={`px-2.5 py-1 rounded text-[10px] font-mono-hud font-bold uppercase cursor-pointer transition-colors ${
                        browserModeFilter === filterId
                          ? 'bg-sky-500 text-slate-950 font-extrabold'
                          : 'bg-slate-950 text-slate-300 hover:bg-white/5 border border-white/10'
                      }`}
                    >
                      {filterId === 'all' ? t('status_all') : filterId.toUpperCase()}
                    </button>
                  ))}

                  <button
                    type="button"
                    aria-label="Refresh public rooms"
                    data-testid="mp-refresh-rooms-button"
                    onClick={onRefreshRooms}
                    className="w-7 h-7 flex items-center justify-center rounded-md bg-slate-950 hover:bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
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
                  className="py-5 px-3 text-center text-xs font-mono-hud text-slate-400 border border-dashed border-white/10 rounded-lg bg-slate-950/40"
                >
                  {t('mp_no_public_rooms')}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {filteredPublicRooms.map((item) => {
                    const isFull = item.playerCount >= item.maxPlayers;
                    const modeLabel = ROOM_MODE_INFO[item.mode].label;
                    return (
                      <div
                        key={item.code}
                        data-testid={`public-room-row-${item.code}`}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 bg-slate-950/90 border border-white/10 rounded-lg px-3.5 py-2.5"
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
                            <span className="text-amber-300 font-bold">
                              {`MAP ${sanitizeArenaMapId(item.mapId).toUpperCase()}`}
                            </span>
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
                              {item.status === 'lobby' ? t('status_lobby') : t('status_in_match')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-mono-hud text-xs font-bold text-slate-200 tabular-nums">
                            {item.playerCount}/{item.maxPlayers}
                          </span>
                          <button
                            type="button"
                            data-testid={`mp-join-public-${item.code}`}
                            disabled={connecting || isFull}
                            onClick={() => onJoinRoom(item.code, nickname)}
                            className="px-3.5 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 disabled:bg-slate-900 disabled:text-slate-600 text-slate-950 font-display text-sm font-bold tracking-wider uppercase transition-colors cursor-pointer"
                          >
                            {isFull ? t('status_full') : t('status_join')}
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
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 border border-white/10 rounded-lg px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold tracking-widest uppercase text-slate-400 font-mono-hud">
                  {t('mp_code')}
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
                  className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-mono-hud text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      {t('mp_copied')}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      {t('mp_code')}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="mp-copy-invite-button"
                  onClick={handleCopyInviteLink}
                  className="px-2.5 py-1 rounded-md bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-xs font-mono-hud font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      {t('mp_link_copied')}
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5 text-amber-300" />
                      {t('mp_copy_invite')}
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  data-testid="room-player-count"
                  className="flex items-center gap-1.5 text-xs font-mono-hud font-bold text-sky-300 mr-1 tabular-nums"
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
                    className={`px-2.5 py-1.5 rounded-md border text-xs font-display font-bold tracking-wider uppercase flex items-center gap-1.5 transition-colors cursor-pointer ${
                      room.visibility === 'public'
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
                        : 'bg-slate-900 hover:bg-slate-800 border-white/15 text-slate-200'
                    }`}
                  >
                    {room.visibility === 'public' ? (
                      <>
                        <Globe className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{t('mp_visibility_public')}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-300" />
                        <span>{t('mp_visibility_private')}</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span
                    data-testid="mp-visibility-badge"
                    className="px-2.5 py-1.5 rounded-md border border-white/15 bg-slate-950 text-xs font-mono-hud font-bold uppercase text-slate-300 flex items-center gap-1.5"
                  >
                    {room.visibility === 'public' ? (
                      <>
                        <Globe className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{t('mp_visibility_public')}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-300" />
                        <span>{t('mp_visibility_private')}</span>
                      </>
                    )}
                  </span>
                )}

                {onOpenSettings && (
                  <button
                    type="button"
                    data-testid="mp-lobby-settings-button"
                    onClick={onOpenSettings}
                    className="px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-display font-bold tracking-wider uppercase text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                    title={t('pause_settings')}
                  >
                    <Settings className="w-3.5 h-3.5 text-amber-300" />
                    <span className="hidden sm:inline">{t('pause_settings')}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="mp-gamemodes-button"
                  aria-expanded={gamemodesOpen}
                  onClick={() => setGamemodesOpen((prev) => !prev)}
                  className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-display font-bold tracking-wider uppercase text-sky-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-sky-300" />
                  <span>{t('mp_gamemodes')}</span>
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
                className="bg-slate-950 border border-sky-400/30 rounded-lg p-4 space-y-3 animate-hud-pop shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                    {t('mp_select_gamemode')}
                  </span>
                  {!isHost && (
                    <span className="text-[11px] font-mono-hud text-slate-400">
                      {t('mp_host_selects')}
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
                        className={`text-left rounded-lg border p-3.5 transition-all ${
                          selected
                            ? 'bg-amber-400/15 border-amber-400 text-white'
                            : isHost
                              ? 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200 cursor-pointer'
                              : 'bg-slate-900/40 border-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-display text-base font-extrabold tracking-wide uppercase">
                            {info.label}
                          </span>
                          {selected && (
                            <Check className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug font-sans">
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
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900/60 border border-white/10 rounded-lg text-xs"
            >
              <div className="flex items-center gap-2">
                <Swords className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-display text-sm font-bold tracking-wider uppercase text-amber-300">
                  {activeModeInfo.label}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono-hud text-slate-300 tabular-nums">
                  {t('mp_first_to', {
                    kills: room.killLimit,
                    time: `${Math.floor(room.durationSec / 60)}:00`,
                  })}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span
                  data-testid="mp-lobby-countdown"
                  className={`inline-flex items-center gap-1.5 font-mono-hud text-[11px] font-bold tabular-nums ${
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
                  {room.platform === 'mobile' ? t('mp_mobile_only') : t('mp_desktop_only')} · {t('mp_crossplay_off')}
                </span>
              </div>
            </div>

            {/* Pre-Match Arena Map Selector (Lobby only) */}
            <div
              data-testid="mp-map-selector"
              className="bg-slate-900/60 border border-white/10 rounded-lg p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                  <Layers className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  {t('mp_select_map')}
                </span>
                {!isHost && (
                  <span className="text-[11px] font-mono-hud text-slate-400">
                    {t('mp_host_selects_map')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {ARENA_MAP_PRESETS.map((preset) => {
                  const selected = sanitizeArenaMapId(room.mapId) === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`mp-map-${preset.id}`}
                      disabled={!isHost}
                      onClick={() => {
                        if (!isHost) return;
                        onSetMap(preset.id);
                      }}
                      className={`text-left rounded-lg border px-3.5 py-2.5 transition-all ${
                        selected
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : isHost
                            ? 'bg-slate-950 hover:bg-slate-900 border-white/10 text-slate-200 cursor-pointer'
                            : 'bg-slate-950/40 border-white/5 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-hud text-xs font-extrabold uppercase tracking-wider text-amber-300">
                          {`MAP ${preset.letter} · ${t(preset.nameKey)}`}
                        </span>
                        {selected && (
                          <Check className="w-4 h-4 text-sky-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300/85 leading-snug mt-1 font-sans">
                        {t(preset.descKey)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* === MODE-SPECIFIC PLAYER ROSTER === */}
            {room.mode === '1v1' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[0, 1].map((slot) => {
                    const p = duelists.find((d) => d.slotIndex === slot);
                    const charColor = p ? getPlayerColorScheme(p.playerColorId) : null;
                    return (
                      <div
                        key={slot}
                        data-testid={`duelist-slot-${slot}`}
                        className={`rounded-lg border px-4 py-3.5 ${
                          p
                            ? 'bg-slate-900/70 border-white/15'
                            : 'bg-slate-950/40 border-dashed border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400 font-mono-hud">
                            {slot === 0 ? t('mp_fighter_1') : t('mp_fighter_2')}
                          </span>
                          {p && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono-hud font-bold uppercase ${
                                p.ready
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-slate-950 text-slate-400 border border-white/10'
                              }`}
                            >
                              {p.ready ? t('mp_ready') : t('mp_not_ready')}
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
                                {p.id === localPlayerId ? ` ${t('mp_you_tag')}` : ''}
                              </span>
                            </div>
                            {charColor && (
                              <span
                                className="w-4 h-4 rounded-sm border border-white/60 shrink-0 shadow-sm"
                                style={{ backgroundColor: charColor.swatchHex }}
                                title={charColor.name}
                              />
                            )}
                          </div>
                        ) : (
                          <div className="text-xs font-mono-hud text-slate-500 py-0.5">
                            {t('mp_waiting_challenger')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {spectators.length > 0 && (
                  <div>
                    <div className="text-xs font-bold tracking-widest uppercase text-slate-400 font-mono-hud mb-1.5">
                      {t('mp_spectators')} ({spectators.length})
                    </div>
                    <div className="bg-slate-900/60 border border-white/10 rounded-lg divide-y divide-white/5 max-h-32 overflow-y-auto">
                      {spectators.map((spec, idx) => (
                        <div
                          key={spec.id}
                          className="px-3.5 py-2 flex items-center justify-between text-xs font-mono-hud"
                        >
                          <span className="text-slate-200">
                            #{idx + 1} · {spec.name}
                            {spec.id === localPlayerId ? ` ${t('mp_you_tag')}` : ''}
                          </span>
                          <span className="text-slate-400">{t('mp_spectating_live')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {room.mode === 'tdm' && (
              <div className="space-y-3" data-testid="tdm-team-roster">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['blue', 'red'] as const).map((teamId) => {
                    const list = teamId === 'blue' ? bluePlayers : redPlayers;
                    const isBlue = teamId === 'blue';
                    return (
                      <div
                        key={teamId}
                        data-testid={`tdm-team-${teamId}`}
                        className={`rounded-lg border p-3.5 bg-slate-900/70 ${
                          isBlue ? 'border-sky-500/40' : 'border-rose-500/40'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-white/5">
                          <span
                            className={`text-xs font-display font-bold tracking-wider uppercase flex items-center gap-1.5 ${
                              isBlue ? 'text-sky-300' : 'text-rose-300'
                            }`}
                          >
                            <Shield className="w-3.5 h-3.5" />
                            {isBlue ? t('mp_blue_squad') : t('mp_red_squad')} ({list.length})
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {list.length === 0 ? (
                            <div className="text-xs font-mono-hud text-slate-500 py-1">
                              {t('mp_no_players_assigned')}
                            </div>
                          ) : (
                            list.map((p) => {
                              const charColor = getPlayerColorScheme(p.playerColorId);
                              return (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-slate-950/80 border border-white/10 text-xs font-mono-hud"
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
                                    {p.id === localPlayerId ? ` ${t('mp_you_tag')}` : ''}
                                  </span>
                                  <span
                                    className={
                                      p.ready ? 'text-emerald-300 font-bold' : 'text-slate-400'
                                    }
                                  >
                                    {p.ready ? t('status_ready').toUpperCase() : t('status_wait').toUpperCase()}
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
                  className="w-full py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-mono-hud font-bold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-sky-300" />
                  {t('mp_switch_team')}
                </button>
              </div>
            )}

            {room.mode === 'ffa' && (
              <div
                data-testid="ffa-player-list"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto"
              >
                {room.players.map((p, idx) => {
                  const charColor = getPlayerColorScheme(p.playerColorId);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/70 px-3.5 py-2.5 text-xs font-mono-hud"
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
                          {p.id === localPlayerId ? ` ${t('mp_you_tag')}` : ''}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          p.ready
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-950 text-slate-400 border border-white/10'
                        }`}
                      >
                        {p.ready ? t('status_ready') : t('status_wait')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Lobby Controls */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-2 border-t border-white/10">
              {localPlayer && (
                <button
                  type="button"
                  data-testid="mp-ready-button"
                  onClick={onToggleReady}
                  className={`flex-1 py-3 px-4 font-display text-xl font-bold tracking-wider uppercase rounded-lg transition-colors cursor-pointer ${
                    localPlayer.ready
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold shadow-sm'
                      : 'bg-slate-900 hover:bg-slate-800 text-white border border-white/15'
                  }`}
                >
                  {localPlayer.ready ? `${t('mp_ready')} ✓` : t('mp_toggle_ready')}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  data-testid="mp-start-button"
                  disabled={!canHostStart}
                  onClick={onStartMatch}
                  className={`flex-1 py-3 px-4 font-display text-xl font-bold tracking-wider uppercase rounded-lg transition-colors shadow-sm ${
                    canHostStart
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold cursor-pointer'
                      : 'bg-slate-900 text-slate-600 border border-white/5 cursor-not-allowed'
                  }`}
                >
                  {t('mp_start_mode', { mode: activeModeInfo.label })}
                </button>
              )}

              <button
                type="button"
                data-testid="mp-leave-button"
                onClick={onLeaveRoom}
                className="py-3 px-5 bg-slate-900 hover:bg-slate-800 text-slate-300 font-display text-lg font-bold tracking-wider uppercase rounded-lg border border-white/15 transition-colors cursor-pointer"
              >
                {t('mp_leave')}
              </button>
            </div>

            {isHost && !canHostStart && hostStartHint && (
              <div className="text-xs text-slate-400 text-center font-mono-hud">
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
      ? t('results_reason_kills', { limit: hud.duelKillLimit })
      : hud.duelWinReason === 'timer'
        ? t('results_reason_timer', { min: Math.floor(DUEL_DURATION_SEC / 60) })
        : hud.duelWinReason === 'forfeit'
          ? t('results_reason_forfeit')
          : t('results_reason_kills', { limit: DUEL_KILL_LIMIT });

  let headline = t('results_match_complete');
  let headlineColor = 'text-sky-300';
  if (hud.multiplayerRole === 'spectator') {
    headline = hud.duelWinnerName
      ? t('results_winner_name_wins', { name: hud.duelWinnerName })
      : t('results_draw');
    headlineColor = 'text-amber-400';
  } else if (hud.duelIsWinner === true) {
    headline = t('results_victory');
    headlineColor = 'text-amber-400';
  } else if (hud.duelIsWinner === false) {
    headline = t('results_defeat');
    headlineColor = 'text-rose-400';
  } else {
    headline = t('results_draw');
    headlineColor = 'text-sky-300';
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 sm:p-6"
      data-testid="mp-results-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mp-results-title"
        className={`w-full ${
          showLeaderboard ? 'max-w-2xl sm:max-w-3xl' : 'max-w-lg'
        } bg-slate-950/95 border border-white/10 rounded-xl p-6 sm:p-8 shadow-2xl animate-hud-pop max-h-[92vh] overflow-y-auto`}
      >
        <div className="text-xs font-bold tracking-widest uppercase text-slate-400 font-mono-hud mb-1">
          {ROOM_MODE_INFO[hud.multiplayerMode].label} · {reasonLabel} · {t('hud_room')} {hud.duelRoomCode}
        </div>
        <h2
          id="mp-results-title"
          className={`font-display text-4xl sm:text-5xl font-extrabold tracking-wide uppercase mb-5 ${headlineColor}`}
        >
          {headline}
        </h2>

        {/* Final Score Banner */}
        <div className="bg-slate-900/60 border border-white/10 rounded-lg px-5 py-4 mb-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-sky-300 font-bold font-mono-hud">
              {hud.multiplayerMode === 'tdm'
                ? t('mp_blue_squad')
                : hud.multiplayerRole === 'spectator'
                  ? t('results_leader')
                  : t('results_you')}
            </div>
            <div className="font-mono-hud text-3xl font-extrabold text-white tabular-nums">
              {hud.multiplayerMode === 'tdm' ? hud.blueTeamKills : hud.eliminations}
            </div>
          </div>
          <div className="font-display text-xl font-bold text-slate-500 uppercase">
            {t('results_vs')}
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-rose-300 font-bold font-mono-hud">
              {hud.multiplayerMode === 'tdm'
                ? t('mp_red_squad')
                : hud.duelOpponentName || t('results_opponent')}
            </div>
            <div className="font-mono-hud text-3xl font-extrabold text-white tabular-nums">
              {hud.multiplayerMode === 'tdm' ? hud.redTeamKills : hud.duelOpponentKills}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-slate-900/60 border border-white/10 rounded-lg p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono-hud">
              {t('results_deaths')}
            </div>
            <div className="font-mono-hud text-2xl font-bold text-white mt-1 tabular-nums">
              {hud.deaths}
            </div>
          </div>
          <div className="bg-slate-900/60 border border-white/10 rounded-lg p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono-hud">
              {t('results_headshots')}
            </div>
            <div className="font-mono-hud text-2xl font-bold text-amber-400 mt-1 tabular-nums">
              {hud.headshots}
            </div>
          </div>
          <div className="bg-slate-900/60 border border-white/10 rounded-lg p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono-hud">
              {t('results_accuracy')}
            </div>
            <div className="font-mono-hud text-2xl font-bold text-sky-300 mt-1 tabular-nums">
              {accuracy}%
            </div>
          </div>
        </div>

        {showLeaderboard && (
          <div className="mb-6" data-testid="mp-results-leaderboard">
            <div className="text-[11px] font-bold tracking-widest uppercase text-amber-300 font-mono-hud mb-2">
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
              className="flex-1 py-3 px-5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-lg transition-colors cursor-pointer shadow-md"
            >
              {t('results_next_match')}
            </button>
          ) : (
            <div className="flex-1 py-3 px-4 bg-slate-900/60 border border-white/10 rounded-lg text-xs font-mono-hud text-slate-300 flex items-center justify-center text-center">
              {t('results_waiting_host')}
            </div>
          )}

          <button
            type="button"
            data-testid="mp-results-leave-button"
            onClick={onLeaveRoom}
            className="py-3 px-5 bg-slate-900 hover:bg-slate-800 text-slate-100 font-display text-xl font-bold tracking-wider uppercase rounded-lg border border-white/15 transition-colors cursor-pointer"
          >
            {t('btn_leave_room')}
          </button>
        </div>
      </div>
    </div>
  );
};
