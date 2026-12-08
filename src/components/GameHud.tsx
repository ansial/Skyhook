import React, { useEffect, useRef, useState } from 'react';
import { Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { formatControlCode } from '../game/controls';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onPause,
  onRestart,
  onToggleMute,
}) => {
  const [ghostHp, setGhostHp] = useState(hud.hp);
  const ghostTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (hud.hp < ghostHp) {
      if (ghostTimerRef.current) window.clearTimeout(ghostTimerRef.current);
      ghostTimerRef.current = window.setTimeout(() => {
        setGhostHp(hud.hp);
      }, 360);
    } else {
      setGhostHp(hud.hp);
    }
    return () => {
      if (ghostTimerRef.current) window.clearTimeout(ghostTimerRef.current);
    };
  }, [hud.hp, ghostHp]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(0, Math.min(100, (ghostHp / hud.maxHp) * 100));
  const crosshairGap = Math.min(22, 6 + hud.speed * 0.45);

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none"
      data-testid="game-hud"
      data-scoped={hud.scoped ? 'true' : 'false'}
      data-grapple={hud.grappleActive ? 'true' : 'false'}
      data-inspecting={hud.inspecting ? 'true' : 'false'}
      data-toggle-sniper={hud.toggleSniper ? 'true' : 'false'}
      data-show-hitboxes={hud.showHitboxes ? 'true' : 'false'}
      data-aim-assist={hud.aimAssist ? 'true' : 'false'}
      data-respawn-shield={hud.respawnShieldTimer > 0 ? 'true' : 'false'}
    >
      {/* Spawn-In Redeploy Sweep */}
      {hud.spawnAnimActive && (
        <div
          className="fixed inset-0 pointer-events-none animate-spawn-sweep"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(56,189,248,0) 48%, rgba(56,189,248,0.42) 100%)',
          }}
        />
      )}

      {/* 0.5s Respawn Protection Shield Perimeter Glow */}
      {hud.respawnShieldTimer > 0 && (
        <div
          className="fixed inset-0 pointer-events-none border-4 border-sky-400/75"
          data-testid="respawn-shield-overlay"
          style={{
            boxShadow: 'inset 0 0 56px rgba(56, 189, 248, 0.42)',
          }}
        />
      )}

      {/* Low HP Peripheral Vignette */}
      {hud.hp <= 70 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(220,38,38,0) 58%, rgba(220,38,38,0.34) 100%)',
          }}
        />
      )}

      {/* === SNIPER SCOPE OVERLAY (when 2 / RMB is active) === */}
      {hud.scoped && (
        <div
          className="fixed inset-0 pointer-events-none flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(9,14,26,0) 0%, rgba(9,14,26,0) 42%, rgba(7,11,20,0.72) 45.5%, rgba(5,9,17,0.88) 100%)',
          }}
        >
          <svg
            viewBox="0 0 400 400"
            className="w-[min(90vh,90vw)] h-[min(90vh,90vw)] overflow-visible"
            aria-hidden="true"
          >
            {/* Outer lens housing bevel */}
            <circle
              cx="200"
              cy="200"
              r="192"
              fill="none"
              stroke="#0ea5e9"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            {/* Full horizontal & vertical stadia lines */}
            <line x1="0" y1="200" x2="188" y2="200" stroke="#e2e8f0" strokeWidth="1" strokeOpacity="0.85" />
            <line x1="212" y1="200" x2="400" y2="200" stroke="#e2e8f0" strokeWidth="1" strokeOpacity="0.85" />
            <line x1="200" y1="0" x2="200" y2="188" stroke="#e2e8f0" strokeWidth="1" strokeOpacity="0.85" />
            <line x1="200" y1="212" x2="200" y2="400" stroke="#e2e8f0" strokeWidth="1" strokeOpacity="0.85" />

            {/* Mil-dots for ballistic elevation */}
            {[-120, -80, -40, 40, 80, 120].map((offset) => (
              <React.Fragment key={offset}>
                <circle cx={200 + offset} cy="200" r="1.8" fill="#38bdf8" />
                <circle cx="200" cy={200 + offset} r="1.8" fill="#38bdf8" />
              </React.Fragment>
            ))}

            {/* Center aiming dot */}
            <circle
              cx="200"
              cy="200"
              r="2.4"
              fill={hud.boltReady ? '#f59e0b' : '#94a3b8'}
            />
          </svg>
          <div className="fixed bottom-[8%] left-1/2 -translate-x-1/2 text-xs font-mono-hud text-sky-300 tracking-widest hud-text-shadow">
            2.0x OPTIC · {hud.boltReady ? 'CHAMBERED' : hud.reloading ? 'RELOADING' : 'CYCLING'}
          </div>
        </div>
      )}

      {/* === HIPFIRE CROSSHAIR & GRAPPLE INDICATOR AT EXACT (0, 0) === */}
      {!hud.scoped && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          {/* Center dot */}
          <div
            className="w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor: hud.boltReady ? '#f8fafc' : '#94a3b8',
              boxShadow: '0 0 4px rgba(15, 23, 42, 0.9)',
            }}
          />
          {/* 4 dynamic ticks */}
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/90"
            style={{ bottom: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.8)' }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/90"
            style={{ top: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.8)' }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/90"
            style={{ right: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.8)' }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/90"
            style={{ left: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.8)' }}
          />

          {/* Grapple Prompt / Active Lock Diamond below reticle */}
          {(hud.grappleActive || hud.grappleCanAttach) && (
            <div className="absolute left-1/2 -translate-x-1/2 top-7 flex flex-col items-center gap-0.5 whitespace-nowrap">
              <svg viewBox="0 0 20 20" className="w-4 h-4">
                <polygon
                  points="10,1 19,10 10,19 1,10"
                  fill={hud.grappleActive ? '#f59e0b' : 'none'}
                  stroke={hud.grappleActive ? '#fef08a' : '#38bdf8'}
                  strokeWidth="2"
                />
              </svg>
              <span className="font-mono-hud text-[10px] font-bold tracking-wider text-sky-300 hud-text-shadow">
                {hud.grappleActive
                  ? 'TETHERED'
                  : `${formatControlCode(hud.controls.jumpGrapple).toUpperCase()} GRAPPLE`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* === HITMARKER X AT CENTER === */}
      {hud.hitmarkerType !== 'none' && (
        <svg
          viewBox="0 0 36 36"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 pointer-events-none"
          aria-hidden="true"
        >
          <g
            stroke={hud.hitmarkerType === 'head' ? '#fbbf24' : '#f8fafc'}
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <line x1="6" y1="6" x2="13" y2="13" />
            <line x1="30" y1="6" x2="23" y2="13" />
            <line x1="6" y1="30" x2="13" y2="23" />
            <line x1="30" y1="30" x2="23" y2="23" />
          </g>
        </svg>
      )}

      {/* === TOP-LEFT CLUSTER: SCORE & TIMER === */}
      <div className="fixed top-5 left-6 flex items-baseline gap-5 bg-slate-950/80 border border-slate-700/75 rounded-md px-4 py-2.5 shadow-md">
        <div>
          <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
            Kills
          </div>
          <div className="font-display text-3xl font-extrabold leading-none text-white font-mono-hud mt-0.5">
            <span data-testid="hud-eliminations">{hud.eliminations}</span>
          </div>
        </div>

        <div className="border-l border-slate-700/75 pl-4">
          <div className="text-[11px] font-bold tracking-widest uppercase text-slate-300">
            Time
          </div>
          <div className="font-mono-hud text-xl font-bold leading-none text-slate-100 mt-1">
            {formatTime(hud.elapsedSeconds)}
          </div>
        </div>
      </div>

      {/* === CENTER-TOP CALLOUT (Headshot / Grapple Snipe / Damage) === */}
      {hud.calloutText && (
        <div
          key={hud.calloutText}
          className="fixed top-16 left-1/2 -translate-x-1/2 font-display text-2xl font-extrabold tracking-wider uppercase hud-stroke whitespace-nowrap animate-hud-pop"
          style={{
            color:
              hud.calloutType === 'airshot'
                ? '#38bdf8'
                : hud.calloutType === 'headshot'
                  ? '#fbbf24'
                  : hud.calloutType === 'heal'
                    ? '#34d399'
                    : hud.calloutType === 'damage'
                      ? '#f87171'
                      : '#f8fafc',
          }}
        >
          {hud.calloutText}
        </div>
      )}

      {/* === TOP-RIGHT UTILITY BUTTONS === */}
      <div className="fixed top-5 right-6 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-10 h-10 flex items-center justify-center rounded-md bg-slate-950/75 hover:bg-slate-900 border border-slate-700/80 text-slate-100 transition-colors cursor-pointer"
        >
          {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Restart match (R)"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className="w-10 h-10 flex items-center justify-center rounded-md bg-slate-950/75 hover:bg-slate-900 border border-slate-700/80 text-slate-100 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={`Pause match (${formatControlCode(hud.controls.pause)})`}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="w-10 h-10 flex items-center justify-center rounded-md bg-slate-950/75 hover:bg-slate-900 border border-slate-700/80 text-slate-100 transition-colors cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* === TOP-RIGHT KILL FEED === */}
      {hud.killFeed.length > 0 && (
        <div
          className="fixed top-18 right-6 flex flex-col items-end gap-1.5 pointer-events-none"
          data-testid="kill-feed"
        >
          {hud.killFeed.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-2 bg-slate-950/85 border border-slate-700/80 rounded-md px-3 py-1.5 text-xs font-mono-hud shadow-md animate-hud-pop"
              style={{ opacity: Math.max(0, Math.min(1, entry.ttl / 0.7)) }}
            >
              <span
                className={
                  entry.killerIsPlayer
                    ? 'text-sky-300 font-bold'
                    : 'text-rose-400 font-bold'
                }
              >
                {entry.killer}
              </span>

              <span className="flex items-center gap-1 text-slate-400">
                <svg
                  viewBox="0 0 24 12"
                  className="w-5 h-3"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M1 6 H17 M12 3 H15 M17 4.5 L23 6 L17 7.5 Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {entry.headshot && (
                  <span className="text-[10px] font-bold tracking-wider text-amber-400">
                    HS
                  </span>
                )}
                {(entry.grappleShot || entry.airshot) && (
                  <span className="text-[10px] font-bold tracking-wider text-sky-400">
                    {entry.grappleShot ? 'HOOK' : 'AIR'}
                  </span>
                )}
              </span>

              <span
                className={
                  entry.killerIsPlayer
                    ? 'text-slate-100 font-semibold'
                    : 'text-rose-300 font-bold'
                }
              >
                {entry.victim}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* === BOTTOM-LEFT CLUSTER: VITALITY BAR WITH GHOST TRAIL === */}
      <div
        key={`hp-${hud.healSeq}`}
        className={`fixed bottom-6 left-6 w-60 bg-slate-950/80 border border-slate-700/75 rounded-md px-4 py-3 shadow-md ${
          hud.healSeq > 0 ? 'animate-heal-pulse' : ''
        }`}
      >
        <div className="flex items-end justify-between mb-2">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
              <path
                d="M12 2 L20 6 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V6 Z"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <path
                d="M12 7 V16 M7.5 11.5 H16.5"
                stroke={hud.hp <= 70 ? '#f87171' : '#38bdf8'}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-[11px] font-bold tracking-widest uppercase text-slate-200">
              Vitality
            </span>
            {hud.respawnShieldTimer > 0 && (
              <span
                data-testid="respawn-shield-badge"
                className="px-1.5 py-0.5 rounded-sm bg-sky-500/25 border border-sky-400/70 text-[10px] font-mono-hud font-bold text-sky-200 tracking-wider"
              >
                SHIELD
              </span>
            )}
          </div>
          <div className="font-display text-3xl font-extrabold leading-none text-white font-mono-hud">
            <span data-testid="hud-hp">{hud.hp}</span>
            <span className="text-base text-slate-400 font-semibold">/{hud.maxHp}</span>
          </div>
        </div>

        <div className="h-2.5 w-full bg-slate-900 border border-slate-700/80 rounded-sm overflow-hidden relative">
          <div
            className="absolute inset-y-0 left-0 bg-amber-400/75 transition-all duration-300"
            style={{ width: `${ghostPct}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 transition-all duration-100"
            style={{
              width: `${hpPct}%`,
              backgroundColor: hud.hp <= 70 ? '#ef4444' : '#38bdf8',
            }}
          />
        </div>
      </div>

      {/* === BOTTOM-RIGHT CLUSTER: SNIPER AMMO, GRAPPLE & AIRSPEED === */}
      <div className="fixed bottom-6 right-6 flex flex-col items-end gap-2 bg-slate-950/80 border border-slate-700/75 rounded-md px-4 py-3 shadow-md">
        {/* Airspeed & Grapple status line */}
        <div className="flex items-center gap-3 text-xs font-mono-hud text-slate-200">
          <span>{hud.speed} m/s</span>
          <span aria-hidden="true" className="text-slate-500">/</span>
          <span
            className={
              hud.grappleActive
                ? 'text-amber-300 font-bold'
                : hud.grounded
                  ? 'text-slate-300'
                  : 'text-sky-300 font-bold'
            }
          >
            {hud.grappleActive
              ? 'Grappling'
              : hud.grounded
                ? `${formatControlCode(hud.controls.jumpGrapple)}: Jump`
                : `${formatControlCode(hud.controls.jumpGrapple)}: Grapple`}
          </span>
        </div>

        {/* Ammo & Pips */}
        <div
          key={`ammo-${hud.ammoRefillSeq}`}
          className={`flex items-center gap-3 ${
            hud.ammoRefillSeq > 0 ? 'animate-ammo-pulse' : ''
          }`}
        >
          <div className="flex items-center gap-1">
            {Array.from({ length: hud.maxAmmo }).map((_, idx) => {
              const filled = idx < hud.ammo;
              return (
                <div
                  key={idx}
                  className="w-2 h-6 rounded-[2px] border transition-all duration-150"
                  style={{
                    backgroundColor: filled ? '#f59e0b' : 'rgba(15, 23, 42, 0.75)',
                    borderColor: filled ? '#fef08a' : '#475569',
                    transform: filled ? 'scaleY(1)' : 'scaleY(0.75)',
                  }}
                />
              );
            })}
          </div>
          <div className="text-right min-w-[3.2rem]">
            <div
              className="font-display text-3xl font-extrabold leading-none text-white font-mono-hud"
              data-testid="hud-ammo"
            >
              {hud.ammo}
              <span className="text-base text-slate-300">/{hud.maxAmmo}</span>
            </div>
          </div>
        </div>

        {hud.reloading && (
          <div className="w-36 h-1.5 bg-slate-900 border border-slate-700/80 rounded-sm overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-75"
              style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
            />
          </div>
        )}

        <div className="text-[11px] text-slate-300">
          {hud.toggleSniper ? 'Toggle' : 'Hold'} {formatControlCode(hud.controls.scope)} / RMB Scope · {formatControlCode(hud.controls.shoot)} Shoot · {formatControlCode(hud.controls.reload)} Reload · {formatControlCode(hud.controls.inspect)} Inspect
        </div>
      </div>
    </div>
  );
};
