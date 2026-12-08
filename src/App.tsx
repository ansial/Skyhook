import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PauseModal, RespawnModal } from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { SkyhookEngine } from './game/engine';
import { DEFAULT_CONTROL_BINDINGS, DEFAULT_SOUND_SETTINGS } from './game/controls';
import { HudSnapshot } from './game/types';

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
  controls: { ...DEFAULT_CONTROL_BINDINGS },
  respawnCooldown: 0,
  respawnShieldTimer: 0,
  spawnAnimActive: false,
  ammoRefillSeq: 0,
  healSeq: 0,
  inspecting: false,
  killFeed: [],
  sniperColorId: 'cobalt-sky',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SkyhookEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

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
      return () => {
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

  return (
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
              Graphics Context Unavailable
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && hud.phase === 'title' && (
        <TitleScreen
          onStartSingleplayer={() => engineRef.current?.startMatch()}
        />
      )}

      {!webglError && hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          onPause={() => engineRef.current?.pauseMatch()}
          onRestart={() => engineRef.current?.startMatch()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {!webglError && hud.phase === 'paused' && (
        <PauseModal
          sensitivity={hud.sensitivity}
          onSensitivityChange={(value) => engineRef.current?.setSensitivity(value)}
          sniperColorId={hud.sniperColorId}
          onCycleSniperColor={() => engineRef.current?.cycleSniperColor()}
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
          onResume={() => engineRef.current?.resumeMatch()}
          onRestart={() => engineRef.current?.startMatch()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {!webglError && hud.phase === 'respawn' && (
        <RespawnModal
          hud={hud}
          onRespawn={() => engineRef.current?.respawnPlayer()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
