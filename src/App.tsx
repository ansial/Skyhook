import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PauseModal, RespawnModal } from './components/GameModals';
import {
  MultiplayerLobbyModal,
  MultiplayerResultsModal,
} from './components/MultiplayerModals';
import { TitleScreen } from './components/TitleScreen';
import { SkyhookEngine } from './game/engine';
import {
  DEFAULT_CONTROL_BINDINGS,
  DEFAULT_SOUND_SETTINGS,
  detectMobileDevice,
} from './game/controls';
import { LanguageProvider } from './game/LanguageContext';
import { getSavedLanguage, t } from './game/i18n';
import { MultiplayerClient } from './game/multiplayerClient';
import {
  DUEL_DURATION_SEC,
  DUEL_KILL_LIMIT,
  extractInviteRoomCode,
  MultiplayerRoomSnapshot,
  PublicRoomSummary,
  RoomVisibility,
} from './game/multiplayerShared';
import {
  DEFAULT_ARENA_MAP_ID,
  DEFAULT_CROSSHAIR_SETTINGS,
  DEFAULT_MAP_COLOR_ID,
  DEFAULT_PLAYER_COLOR_ID,
  DEFAULT_SNIPER_COLOR_ID,
  DEFAULT_TUTORIAL_HUD_STATE,
  HudSnapshot,
  PlayerColorId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  hp: 200,
  maxHp: 200,
  ammo: 10,
  maxAmmo: 10,
  reloading: false,
  reloadProgress: 1,
  boltReady: true,
  scoped: false,
  grappleActive: false,
  grappleCanAttach: false,
  grappleCooldown: 0,
  crouching: false,
  sliding: false,
  speed: 0,
  grounded: true,
  eliminations: 0,
  deaths: 0,
  shotsFired: 0,
  shotsHit: 0,
  headshots: 0,
  airshots: 0,
  streak: 0,
  elapsedSeconds: 0,
  calloutText: '',
  calloutType: null,
  hitmarkerType: 'none',
  pointerLocked: false,
  muted: false,
  soundSettings: { ...DEFAULT_SOUND_SETTINGS },
  sensitivity: 1.0,
  toggleSniper: false,
  showHitboxes: false,
  aimAssist: false,
  crosshairSettings: { ...DEFAULT_CROSSHAIR_SETTINGS },
  mobileUiMode: 'auto',
  mobileControlsActive: false,
  devicePlatform:
    typeof window !== 'undefined' && detectMobileDevice() ? 'mobile' : 'desktop',
  touchAutoFire: false,
  controls: { ...DEFAULT_CONTROL_BINDINGS },
  respawnCooldown: 0,
  respawnShieldTimer: 0,
  spawnAnimActive: false,
  ammoRefillSeq: 0,
  healSeq: 0,
  inspecting: false,
  killFeed: [],
  lastKillerName: null,
  lastKillerHeadshot: false,
  lastKillerAirshot: false,
  lastKillerGrapple: false,
  playerColorId: DEFAULT_PLAYER_COLOR_ID,
  takenPlayerColors: {},
  sniperColorId: DEFAULT_SNIPER_COLOR_ID,
  mapColorId: DEFAULT_MAP_COLOR_ID,
  mapId: DEFAULT_ARENA_MAP_ID,
  matchMode: 'singleplayer',
  tutorial: { ...DEFAULT_TUTORIAL_HUD_STATE },
  multiplayerMode: '1v1',
  multiplayerRole: null,
  localTeam: null,
  blueTeamKills: 0,
  redTeamKills: 0,
  duelRoomCode: '',
  duelOpponentName: '',
  duelOpponentKills: 0,
  duelOpponentHp: 200,
  duelOpponentMaxHp: 200,
  duelKillLimit: DUEL_KILL_LIMIT,
  duelTimeRemaining: DUEL_DURATION_SEC,
  duelWinnerId: null,
  duelWinnerName: '',
  duelWinReason: null,
  duelIsWinner: null,
  spectatorTargetName: '',
  leaderboard: [],
  scoreboardOpen: false,
  fps: 60,
  pingMs: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SkyhookEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [invitedRoomCode, setInvitedRoomCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const isAutostart =
      new URLSearchParams(window.location.search).get('autostart') === '1';
    return isAutostart ? null : extractInviteRoomCode(window.location.search);
  });
  const [mpModalOpen, setMpModalOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isAutostart =
      new URLSearchParams(window.location.search).get('autostart') === '1';
    return !isAutostart && extractInviteRoomCode(window.location.search) !== null;
  });
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomSnapshot | null>(null);
  const [mpLocalPlayerId, setMpLocalPlayerId] = useState<string | null>(null);
  const [mpConnecting, setMpConnecting] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [createVisibility, setCreateVisibility] = useState<RoomVisibility>('public');
  const [mpNickname, setMpNickname] = useState<string>(() => {
    try {
      return localStorage.getItem('skyhook_nickname') || 'SKYHOOKER';
    } catch {
      return 'SKYHOOKER';
    }
  });
  const [titleSettingsOpen, setTitleSettingsOpen] = useState(false);

  const hudRef = useRef(hud);
  hudRef.current = hud;

  const clearInviteFromUrl = useCallback(() => {
    setInvitedRoomCode(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        const nextUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const autostart =
      new URLSearchParams(window.location.search).get('autostart') === '1';

    try {
      const engine = new SkyhookEngine(
        container,
        (snapshot) => setHud(snapshot),
        autostart
      );
      engineRef.current = engine;

      const client = new MultiplayerClient();
      const initialPlatform = detectMobileDevice() ? 'mobile' : 'desktop';
      client.setPreferredPlatform(initialPlatform);
      mpClientRef.current = client;

      fetch(`/api/platform?platform=${encodeURIComponent(initialPlatform)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { platform?: string; uaMobile?: boolean } | null) => {
          if (data && (data.uaMobile || data.platform === 'mobile')) {
            client.setPreferredPlatform('mobile');
            engine.setServerDetectedMobile(true);
          }
        })
        .catch(() => {
          // Ignore platform probe errors when offline
        });

      client.setHandlers({
        onWelcome: (playerId, room) => {
          setMpLocalPlayerId(playerId);
          setMpRoom(room);
          setMpConnecting(false);
          setMpError(null);
          clearInviteFromUrl();
          if (room.status === 'playing') {
            setMpModalOpen(false);
            engine.startMultiplayerMatch(room, playerId, client);
          }
        },
        onRoomState: (room) => {
          setMpRoom(room);
          if (room.status === 'lobby' && hudRef.current.matchMode === 'multiplayer') {
            engine.exitMultiplayerToTitle();
            setMpModalOpen(true);
          } else if (room.status === 'playing') {
            engine.applyMultiplayerRoomState(room);
          }
        },
        onStateSync: (timeRemainingSec, players) => {
          engine.applyMultiplayerStateSync(timeRemainingSec, players);
        },
        onMatchStarted: (room) => {
          setMpRoom(room);
          setMpModalOpen(false);
          const pid = client.getLocalPlayerId();
          if (pid) {
            engine.startMultiplayerMatch(room, pid, client);
          }
        },
        onShotResult: (msg) => {
          engine.handleMultiplayerShotResult(msg);
        },
        onKillEvent: (event, room) => {
          setMpRoom(room);
          engine.handleMultiplayerKillEvent(event, room);
        },
        onPlayerRespawned: (playerId, spawn, room) => {
          setMpRoom(room);
          engine.handleMultiplayerPlayerRespawned(playerId, spawn, room);
        },
        onMatchEnded: (room) => {
          setMpRoom(room);
          engine.handleMultiplayerMatchEnded(room);
        },
        onRoomsList: (rooms, serverPlatform) => {
          if (serverPlatform === 'mobile') {
            engine.setServerDetectedMobile(true);
          }
          setPublicRooms(rooms);
          setRoomsLoading(false);
        },
        onRoomClosed: (_code, _reason, message) => {
          setMpRoom(null);
          setMpLocalPlayerId(null);
          setMpConnecting(false);
          setMpError(message);
          if (hudRef.current.matchMode === 'multiplayer') {
            engine.exitMultiplayerToTitle();
            setMpModalOpen(true);
          }
        },
        onError: (message, code) => {
          setMpConnecting(false);
          setMpError(message);
          if (code === 'ROOM_NOT_FOUND' || code === 'ROOM_FULL') {
            clearInviteFromUrl();
          }
        },
        onConnectionChange: (connected) => {
          if (!connected) {
            setMpConnecting(false);
          }
        },
      });

      const handlePageUnload = () => {
        client.disconnect();
      };
      window.addEventListener('pagehide', handlePageUnload);
      window.addEventListener('beforeunload', handlePageUnload);

      return () => {
        window.removeEventListener('pagehide', handlePageUnload);
        window.removeEventListener('beforeunload', handlePageUnload);
        client.disconnect();
        mpClientRef.current = null;
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D graphics.'
      );
      return undefined;
    }
  }, []);

  const refreshPublicRooms = useCallback(async () => {
    const platform = hudRef.current.devicePlatform;
    mpClientRef.current?.setPreferredPlatform(platform);
    setRoomsLoading(true);
    let resolvedPlatform = platform;
    try {
      const res = await fetch(`/api/rooms?platform=${encodeURIComponent(platform)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          rooms?: PublicRoomSummary[];
          platform?: 'mobile' | 'desktop';
          uaMobile?: boolean;
        };
        if (data.uaMobile || data.platform === 'mobile') {
          resolvedPlatform = 'mobile';
          mpClientRef.current?.setPreferredPlatform('mobile');
          engineRef.current?.setServerDetectedMobile(true);
        }
        if (Array.isArray(data.rooms)) {
          setPublicRooms(data.rooms);
        }
      }
    } catch {
      // Fall back to WebSocket rooms_list stream
    } finally {
      setRoomsLoading(false);
    }
    mpClientRef.current?.subscribeRooms(resolvedPlatform).catch(() => {
      setRoomsLoading(false);
    });
  }, []);

  useEffect(() => {
    if (hud.phase === 'title' && mpModalOpen && !mpRoom && !invitedRoomCode) {
      refreshPublicRooms();
      return () => {
        mpClientRef.current?.unsubscribeRooms();
      };
    }
    mpClientRef.current?.unsubscribeRooms();
    return undefined;
  }, [
    hud.phase,
    hud.devicePlatform,
    mpModalOpen,
    mpRoom,
    invitedRoomCode,
    refreshPublicRooms,
  ]);

  const handleNicknameChange = useCallback((name: string) => {
    setMpNickname(name);
    try {
      localStorage.setItem('skyhook_nickname', name);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleCreateRoom = useCallback(
    async (name: string, visibility: RoomVisibility) => {
      const client = mpClientRef.current;
      if (!client) return;
      setMpError(null);
      setMpConnecting(true);
      try {
        await client.createRoom(
          name,
          hudRef.current.sniperColorId,
          visibility,
          hudRef.current.devicePlatform,
          hudRef.current.playerColorId,
          hudRef.current.mapId
        );
      } catch (err) {
        setMpConnecting(false);
        setMpError(
          err instanceof Error
            ? err.message
            : t(getSavedLanguage(), 'app_server_connect_error')
        );
      }
    },
    []
  );

  const handleJoinRoom = useCallback(async (code: string, name: string) => {
    const client = mpClientRef.current;
    if (!client) return;
    setMpError(null);
    setMpConnecting(true);
    try {
      await client.joinRoom(
        code,
        name,
        hudRef.current.sniperColorId,
        hudRef.current.devicePlatform,
        hudRef.current.playerColorId
      );
    } catch (err) {
      setMpConnecting(false);
      setMpError(
        err instanceof Error
          ? err.message
          : t(getSavedLanguage(), 'app_server_connect_error')
      );
    }
  }, []);

  const handleLeaveRoom = useCallback(() => {
    mpClientRef.current?.leaveRoom();
    setMpRoom(null);
    setMpLocalPlayerId(null);
    setMpError(null);
    setMpModalOpen(false);
    clearInviteFromUrl();
    if (hudRef.current.matchMode === 'multiplayer') {
      engineRef.current?.exitMultiplayerToTitle();
    }
  }, [clearInviteFromUrl]);

  const handleReturnToTitle = useCallback(() => {
    if (hudRef.current.matchMode === 'multiplayer') {
      handleLeaveRoom();
    } else {
      engineRef.current?.returnToTitle();
    }
  }, [handleLeaveRoom]);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchLookDelta = useCallback((dx: number, dy: number) => {
    engineRef.current?.addTouchLookDelta(dx, dy);
  }, []);

  const handleTouchFire = useCallback(() => {
    engineRef.current?.triggerTouchFire();
  }, []);

  const handleTouchScopeToggle = useCallback(() => {
    engineRef.current?.toggleTouchScope();
  }, []);

  const handleTouchJumpGrapple = useCallback((pressed: boolean) => {
    engineRef.current?.setTouchJumpGrapple(pressed);
  }, []);

  const handleTouchCrouchSlide = useCallback(() => {
    engineRef.current?.triggerTouchCrouchSlide();
  }, []);

  const handleTouchReload = useCallback(() => {
    engineRef.current?.triggerTouchReload();
  }, []);

  const handleTouchInspect = useCallback(() => {
    engineRef.current?.triggerTouchInspect();
  }, []);

  return (
    <LanguageProvider>
      <main className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Dedicated isolated WebGL mount container */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="SKYHOOK 3D Arena Viewport"
      />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950 p-6">
          <div className="max-w-md bg-slate-900 border border-slate-700 rounded-lg p-6 text-slate-100">
            <h1 className="font-display text-3xl font-bold mb-2">
              {t(getSavedLanguage(), 'app_webgl_unavailable')}
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && hud.phase === 'title' && (
        <TitleScreen
          selectedMapId={hud.mapId}
          onSelectMap={(id) => engineRef.current?.setMapId(id)}
          onStartSingleplayer={() => engineRef.current?.startMatch()}
          onOpenMultiplayer={() => {
            setMpError(null);
            setMpModalOpen(true);
          }}
          onOpenTutorial={() => engineRef.current?.startTutorial()}
          onOpenSettings={() => setTitleSettingsOpen(true)}
        />
      )}

      {!webglError && hud.phase === 'title' && mpModalOpen && (
        <MultiplayerLobbyModal
          room={mpRoom}
          localPlayerId={mpLocalPlayerId}
          localPlatform={hud.devicePlatform}
          nickname={mpNickname}
          onNicknameChange={handleNicknameChange}
          invitedRoomCode={invitedRoomCode}
          onDismissInvite={clearInviteFromUrl}
          publicRooms={publicRooms}
          roomsLoading={roomsLoading}
          onRefreshRooms={refreshPublicRooms}
          createVisibility={createVisibility}
          onCreateVisibilityChange={setCreateVisibility}
          connecting={mpConnecting}
          errorMessage={mpError}
          onClearError={() => setMpError(null)}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onSetMode={(mode) => mpClientRef.current?.setMode(mode)}
          onSetMap={(mapId) => mpClientRef.current?.setMap(mapId)}
          onSetVisibility={(vis) => mpClientRef.current?.setVisibility(vis)}
          onSwitchTeam={(team) => mpClientRef.current?.switchTeam(team)}
          onToggleReady={() => mpClientRef.current?.toggleReady()}
          onStartMatch={() => mpClientRef.current?.startMatch()}
          onLeaveRoom={handleLeaveRoom}
          onOpenSettings={() => setTitleSettingsOpen(true)}
          onCloseModal={() => {
            setMpError(null);
            clearInviteFromUrl();
            setMpModalOpen(false);
          }}
        />
      )}

      {!webglError && hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          onPause={() => engineRef.current?.pauseMatch()}
          onRestart={() =>
            hud.matchMode === 'tutorial'
              ? engineRef.current?.startTutorial()
              : engineRef.current?.startMatch()
          }
          onToggleMute={() => engineRef.current?.toggleMute()}
          onSkipTutorialStep={() => engineRef.current?.skipTutorialStep()}
          onExitTutorial={() => engineRef.current?.returnToTitle()}
          onPlaySingleplayerFromTutorial={() => engineRef.current?.startMatch()}
          onTouchMove={handleTouchMove}
          onTouchLookDelta={handleTouchLookDelta}
          onTouchFire={handleTouchFire}
          onTouchScopeToggle={handleTouchScopeToggle}
          onTouchJumpGrapple={handleTouchJumpGrapple}
          onTouchCrouchSlide={handleTouchCrouchSlide}
          onTouchReload={handleTouchReload}
          onTouchInspect={handleTouchInspect}
        />
      )}

      {!webglError && (hud.phase === 'paused' || titleSettingsOpen) && (() => {
        const lobbyTakenColors: Partial<Record<PlayerColorId, string>> = {};
        if (mpRoom) {
          for (const p of mpRoom.players) {
            if (p.id !== mpLocalPlayerId) {
              lobbyTakenColors[p.playerColorId] = p.name;
            }
          }
        }
        const localLobbyPlayer = mpRoom?.players.find((p) => p.id === mpLocalPlayerId);
        const effectivePlayerColorId =
          hud.matchMode === 'multiplayer'
            ? hud.playerColorId
            : (localLobbyPlayer?.playerColorId ?? hud.playerColorId);
        const effectiveTakenColors =
          hud.matchMode === 'multiplayer' ? hud.takenPlayerColors : lobbyTakenColors;
        const effectiveMatchMode =
          hud.matchMode === 'multiplayer' || (titleSettingsOpen && mpRoom)
            ? 'multiplayer'
            : hud.matchMode === 'tutorial' && !titleSettingsOpen
              ? 'tutorial'
              : 'singleplayer';

        return (
        <PauseModal
          matchMode={titleSettingsOpen && !mpRoom ? 'singleplayer' : effectiveMatchMode}
          sensitivity={hud.sensitivity}
          onSensitivityChange={(value) => engineRef.current?.setSensitivity(value)}
          playerColorId={effectivePlayerColorId}
          takenPlayerColors={effectiveTakenColors}
          onSelectPlayerColor={(id) => {
            if (hud.matchMode !== 'multiplayer' && mpRoom && mpClientRef.current) {
              mpClientRef.current.setPlayerColor(id);
            }
            engineRef.current?.setPlayerColor(id);
          }}
          sniperColorId={hud.sniperColorId}
          onCycleSniperColor={() => engineRef.current?.cycleSniperColor()}
          onSelectSniperColor={(id) => engineRef.current?.setSniperColor(id)}
          mapColorId={hud.mapColorId}
          onCycleMapColor={() => engineRef.current?.cycleMapColor()}
          onSelectMapColor={(id) => engineRef.current?.setMapColor(id)}
          toggleSniper={hud.toggleSniper}
          onToggleSniperChange={(enabled) =>
            engineRef.current?.setToggleSniper(enabled)
          }
          showHitboxes={hud.showHitboxes}
          onShowHitboxesChange={(enabled) =>
            engineRef.current?.setShowHitboxes(enabled)
          }
          aimAssist={hud.aimAssist}
          onAimAssistChange={(enabled) =>
            engineRef.current?.setAimAssist(enabled)
          }
          crosshairSettings={hud.crosshairSettings}
          onCrosshairSettingsChange={(partial) =>
            engineRef.current?.setCrosshairSettings(partial)
          }
          mobileUiMode={hud.mobileUiMode}
          mobileControlsActive={hud.mobileControlsActive}
          onMobileUiModeChange={(mode) => engineRef.current?.setMobileUiMode(mode)}
          soundSettings={hud.soundSettings}
          muted={hud.muted}
          onSoundSettingsChange={(partial) =>
            engineRef.current?.setSoundSettings(partial)
          }
          onToggleMute={() => engineRef.current?.toggleMute()}
          controls={hud.controls}
          onRebindControl={(action, code) =>
            engineRef.current?.rebindControlAction(action, code)
          }
          onResetControls={() => engineRef.current?.resetControls()}
          onResume={() => {
            if (titleSettingsOpen) {
              setTitleSettingsOpen(false);
            } else {
              engineRef.current?.resumeMatch();
            }
          }}
          onRestart={() => {
            if (titleSettingsOpen) {
              setTitleSettingsOpen(false);
              engineRef.current?.startMatch();
              return;
            }
            if (hud.matchMode === 'tutorial') {
              engineRef.current?.startTutorial();
            } else {
              engineRef.current?.startMatch();
            }
          }}
          onTitle={() => {
            if (titleSettingsOpen) {
              setTitleSettingsOpen(false);
            } else {
              handleReturnToTitle();
            }
          }}
        />
        );
      })()}

      {!webglError && hud.phase === 'respawn' && (
        <RespawnModal
          hud={hud}
          onRespawn={() => engineRef.current?.respawnPlayer()}
          onTitle={handleReturnToTitle}
        />
      )}

      {!webglError && hud.phase === 'ended' && hud.matchMode === 'multiplayer' && (
        <MultiplayerResultsModal
          hud={hud}
          room={mpRoom}
          localPlayerId={mpLocalPlayerId}
          onRematch={() => mpClientRef.current?.rematch()}
          onLeaveRoom={handleLeaveRoom}
        />
      )}
    </main>
  </LanguageProvider>
  );
}
