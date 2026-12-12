import React, { useEffect, useRef, useState } from 'react';
import { Check, Eye, Pause, RotateCcw, Settings, SkipForward, Trophy, Volume2, VolumeX } from 'lucide-react';
import { formatControlCode } from '../game/controls';
import { useLanguage } from '../game/LanguageContext';
import { computeCrosshairGap, HudSnapshot } from '../game/types';
import { LeaderboardTable } from './LeaderboardTable';
import { MobileControlsOverlay } from './MobileControlsOverlay';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onSkipTutorialStep?: () => void;
  onExitTutorial?: () => void;
  onPlaySingleplayerFromTutorial?: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLookDelta: (dx: number, dy: number) => void;
  onTouchFire: () => void;
  onTouchScopeToggle: () => void;
  onTouchJumpGrapple: (pressed: boolean) => void;
  onTouchCrouchSlide: () => void;
  onTouchReload: () => void;
  onTouchInspect: () => void;
  onToggleTouchAutoFire?: () => void;
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function localizeCallout(rawText: string, t: (k: string, p?: Record<string, string | number>) => string): string {
  if (!rawText) return '';
  if (rawText === 'SHIELDED') return t('callout_shielded');
  if (rawText === 'REDEPLOYED') return t('callout_redeployed');
  if (rawText === 'GRAPPLE SNIPE') return t('callout_grapple_snipe');
  if (rawText === 'AIRBORNE HEADSHOT') return t('callout_airborne_headshot');
  const hitMatch = rawText.match(/^HIT -(\d+) HP$/);
  if (hitMatch) return t('callout_hit_damage', { dmg: hitMatch[1] });
  const hsMatch = rawText.match(/^HEADSHOT KILL(\s*\(.*?\))?$/);
  if (hsMatch) return t('callout_headshot_kill', { heal: hsMatch[1] ? ` ${hsMatch[1]}` : '' });
  const streakMatch = rawText.match(/^KILL · STREAK (\d+)(\s*\(.*?\))?$/);
  if (streakMatch) return t('callout_kill_streak', { streak: streakMatch[1], heal: streakMatch[2] ? ` ${streakMatch[2]}` : '' });
  return rawText;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onPause,
  onRestart,
  onToggleMute,
  onSkipTutorialStep,
  onExitTutorial,
  onPlaySingleplayerFromTutorial,
  onTouchMove,
  onTouchLookDelta,
  onTouchFire,
  onTouchScopeToggle,
  onTouchJumpGrapple,
  onTouchCrouchSlide,
  onTouchReload,
  onTouchInspect,
  onToggleTouchAutoFire,
}) => {
  const { t } = useLanguage();
  const [ghostHp, setGhostHp] = useState(hud.hp);
  const [leaderboardPinned, setLeaderboardPinned] = useState(false);
  const ghostTimerRef = useRef<number | null>(null);

  const isMultiplayer = hud.matchMode === 'multiplayer';
  const isLeaderboardMode =
    isMultiplayer && (hud.multiplayerMode === 'tdm' || hud.multiplayerMode === 'ffa');
  const isSpectator = isMultiplayer && hud.multiplayerRole === 'spectator';

  useEffect(() => {
    if (!isLeaderboardMode) {
      setLeaderboardPinned(false);
    }
  }, [isLeaderboardMode]);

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
  const crosshairGap = computeCrosshairGap(
    hud.crosshairSettings,
    hud.speed,
    hud.grappleActive,
    hud.crouching,
    hud.sliding
  );
  const crosshairStyle = hud.crosshairSettings.style;
  const crosshairDotColor = hud.crosshairSettings.dotColor;

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none"
      data-testid="game-hud"
      data-mode={hud.matchMode}
      data-mp-mode={hud.multiplayerMode}
      data-role={hud.multiplayerRole ?? 'solo'}
      data-scoped={hud.scoped ? 'true' : 'false'}
      data-grapple={hud.grappleActive ? 'true' : 'false'}
      data-crouching={hud.crouching ? 'true' : 'false'}
      data-sliding={hud.sliding ? 'true' : 'false'}
      data-inspecting={hud.inspecting ? 'true' : 'false'}
      data-toggle-sniper={hud.toggleSniper ? 'true' : 'false'}
      data-show-hitboxes={hud.showHitboxes ? 'true' : 'false'}
      data-aim-assist={hud.aimAssist ? 'true' : 'false'}
      data-mobile-controls={hud.mobileControlsActive ? 'true' : 'false'}
      data-respawn-shield={hud.respawnShieldTimer > 0 ? 'true' : 'false'}
    >
      {hud.mobileControlsActive && (
        <MobileControlsOverlay
          hud={hud}
          isSpectator={isSpectator}
          onMove={onTouchMove}
          onLookDelta={onTouchLookDelta}
          onFire={onTouchFire}
          onScopeToggle={onTouchScopeToggle}
          onJumpGrapple={onTouchJumpGrapple}
          onCrouchSlide={onTouchCrouchSlide}
          onReload={onTouchReload}
          onOpenSettings={onPause}
        />
      )}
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
            {t('hud_optic_info', {
              status: hud.boltReady
                ? t('hud_status_chambered')
                : hud.reloading
                  ? t('hud_reloading')
                  : t('hud_status_cycling'),
            })}
          </div>
        </div>
      )}

      {/* === HIPFIRE CROSSHAIR & GRAPPLE INDICATOR AT EXACT (0, 0) === */}
      {!hud.scoped && !isSpectator && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          data-testid="hud-crosshair"
          data-crosshair-style={crosshairStyle}
          data-crosshair-gap={crosshairGap}
          aria-hidden="true"
        >
          {/* Center dot */}
          <div
            data-testid="hud-crosshair-dot"
            className={`${crosshairStyle === 'dot' ? 'w-2 h-2' : 'w-1.5 h-1.5'} rounded-full`}
            style={{
              backgroundColor: crosshairDotColor,
              opacity: hud.boltReady ? 1 : 0.65,
              boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.9), 0 0 4px rgba(15, 23, 42, 0.9)',
            }}
          />

          {/* Classic 4-way ticks */}
          {crosshairStyle === 'classic' && (
            <>
              <div
                className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/95"
                style={{ bottom: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.85)' }}
              />
              <div
                className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/95"
                style={{ top: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.85)' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/95"
                style={{ right: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.85)' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/95"
                style={{ left: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.85)' }}
              />
            </>
          )}

          {/* T-Shape (left, right, bottom ticks — clear upper sightline) */}
          {crosshairStyle === 't-shape' && (
            <>
              <div
                className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/95"
                style={{ top: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.85)' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/95"
                style={{ right: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.85)' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/95"
                style={{ left: `${crosshairGap}px`, boxShadow: '0 0 3px rgba(0,0,0,0.85)' }}
              />
            </>
          )}

          {/* Dynamic Circle */}
          {crosshairStyle === 'circle' && (
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.8px] border-white/90"
              style={{
                width: `${Math.round((crosshairGap + 4) * 2)}px`,
                height: `${Math.round((crosshairGap + 4) * 2)}px`,
                boxShadow: '0 0 3px rgba(0,0,0,0.75)',
              }}
            />
          )}

          {/* Diagonal X-Mark */}
          {crosshairStyle === 'x-mark' && (
            <>
              {[-45, 45, 135, -135].map((deg) => (
                <div
                  key={deg}
                  className="absolute left-1/2 top-1/2 w-[2px] h-2.5 bg-white/95 origin-bottom"
                  style={{
                    transform: `translate(-50%, -100%) rotate(${deg}deg) translateY(-${crosshairGap}px)`,
                    boxShadow: '0 0 3px rgba(0,0,0,0.85)',
                  }}
                />
              ))}
            </>
          )}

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
                  ? t('hud_tethered')
                  : hud.mobileControlsActive
                    ? t('hud_hold_hook')
                    : t('hud_key_grapple', {
                        key: formatControlCode(hud.controls.jumpGrapple).toUpperCase(),
                      })}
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

      {/* === TOP-LEFT CLUSTER: SCORE, TIMER, FPS & PING === */}
      <div className="fixed top-3 left-3 sm:top-5 sm:left-6 flex flex-col items-start gap-1.5">
        {isMultiplayer ? (
          <div
            data-testid="duel-scoreboard"
            className="flex items-center gap-2.5 sm:gap-4 bg-slate-950/85 border border-slate-700/80 rounded-md px-3 py-2 sm:px-4 sm:py-2.5 shadow-md"
          >
            {hud.multiplayerMode === 'tdm' ? (
              <>
                <div>
                  <div className="text-[10px] font-bold tracking-widest uppercase text-sky-300">
                    {hud.localTeam === 'blue' ? t('hud_blue_you') : t('mp_blue_squad')}
                  </div>
                  <div className="font-mono-hud text-xl sm:text-2xl font-extrabold leading-none text-white mt-0.5">
                    <span data-testid="hud-eliminations">{hud.blueTeamKills}</span>
                  </div>
                </div>

                <div className="text-center px-1.5 sm:px-2">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-amber-300">
                    TDM · FT{hud.duelKillLimit}
                  </div>
                  <div
                    data-testid="duel-timer"
                    className={`font-mono-hud text-base sm:text-lg font-bold leading-none mt-0.5 ${
                      hud.duelTimeRemaining <= 30 ? 'text-rose-400' : 'text-slate-100'
                    }`}
                  >
                    {formatTime(hud.duelTimeRemaining)}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-rose-300">
                    {hud.localTeam === 'red' ? t('hud_red_you') : t('mp_red_squad')}
                  </div>
                  <div
                    data-testid="hud-opponent-kills"
                    className="font-mono-hud text-xl sm:text-2xl font-extrabold leading-none text-white mt-0.5"
                  >
                    {hud.redTeamKills}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-[10px] font-bold tracking-widest uppercase text-sky-300">
                    {isSpectator ? t('results_leader') : t('results_you')}
                  </div>
                  <div className="font-mono-hud text-xl sm:text-2xl font-extrabold leading-none text-white mt-0.5">
                    <span data-testid="hud-eliminations">{hud.eliminations}</span>
                  </div>
                </div>

                <div className="text-center px-1.5 sm:px-2">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-amber-300">
                    {hud.multiplayerMode === 'ffa' ? 'FFA' : '1v1'} · FT{hud.duelKillLimit}
                  </div>
                  <div
                    data-testid="duel-timer"
                    className={`font-mono-hud text-base sm:text-lg font-bold leading-none mt-0.5 ${
                      hud.duelTimeRemaining <= 30 ? 'text-rose-400' : 'text-slate-100'
                    }`}
                  >
                    {formatTime(hud.duelTimeRemaining)}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-rose-300 max-w-[74px] sm:max-w-[92px] truncate">
                    {hud.duelOpponentName ||
                      (hud.multiplayerMode === 'ffa' ? t('hud_top_rival') : t('results_opponent'))}
                  </div>
                  <div
                    data-testid="hud-opponent-kills"
                    className="font-mono-hud text-xl sm:text-2xl font-extrabold leading-none text-white mt-0.5"
                  >
                    {hud.duelOpponentKills}
                  </div>
                </div>
              </>
            )}

            <div className="hidden sm:block border-l border-slate-700/75 pl-3">
              <div className="text-[10px] font-bold tracking-widest uppercase text-slate-400">
                {t('hud_room')}
              </div>
              <div className="font-mono-hud text-xs font-bold text-amber-400 tracking-wider mt-0.5">
                {hud.duelRoomCode}
              </div>
            </div>
          </div>
        ) : (
          <div
            data-testid="solo-scoreboard"
            className="flex items-baseline gap-3 sm:gap-5 bg-slate-950/80 border border-slate-700/75 rounded-md px-3 py-2 sm:px-4 sm:py-2.5 shadow-md"
          >
            <div>
              <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                {t('hud_kills')}
              </div>
              <div className="font-display text-3xl font-extrabold leading-none text-white font-mono-hud mt-0.5">
                <span data-testid="hud-eliminations">{hud.eliminations}</span>
              </div>
            </div>

            <div className="border-l border-slate-700/75 pl-4">
              <div className="text-[11px] font-bold tracking-widest uppercase text-slate-300">
                {t('hud_time')}
              </div>
              <div className="font-mono-hud text-xl font-bold leading-none text-slate-100 mt-1">
                {formatTime(hud.elapsedSeconds)}
              </div>
            </div>
          </div>
        )}

        {/* FPS & Ping Counters directly under Kill Counter */}
        <div
          data-testid="hud-perf-telemetry"
          className="flex items-center gap-2.5 bg-slate-950/80 border border-slate-700/75 rounded-md px-2.5 py-1 shadow-md font-mono-hud text-[11px] sm:text-xs font-bold tracking-wider uppercase"
        >
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">FPS</span>
            <span
              data-testid="hud-fps"
              className={
                hud.fps >= 50
                  ? 'text-emerald-300'
                  : hud.fps >= 30
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }
            >
              {hud.fps}
            </span>
          </div>

          <span aria-hidden="true" className="h-3 w-px bg-slate-700/80" />

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">PING</span>
            <span
              data-testid="hud-ping"
              className={
                hud.pingMs === null
                  ? 'text-slate-400'
                  : hud.pingMs <= 70
                    ? 'text-emerald-300'
                    : hud.pingMs <= 140
                      ? 'text-amber-300'
                      : 'text-rose-400'
              }
            >
              {hud.pingMs !== null ? `${hud.pingMs} ms` : '--'}
            </span>
          </div>
        </div>

        {/* Live Compact TDM / FFA Leaderboard */}
        {isLeaderboardMode && hud.leaderboard.length > 0 && (
          <LeaderboardTable
            mode={hud.multiplayerMode}
            entries={hud.leaderboard}
            blueTeamKills={hud.blueTeamKills}
            redTeamKills={hud.redTeamKills}
            compact
          />
        )}
      </div>

      {/* === INTERACTIVE TUTORIAL OBJECTIVE BANNER === */}
      {hud.matchMode === 'tutorial' && hud.tutorial.active && !hud.tutorial.completed && (() => {
        const stepId = hud.tutorial.stepId;
        const wKey = formatControlCode(hud.controls.moveForward).toUpperCase();
        const aKey = formatControlCode(hud.controls.moveLeft).toUpperCase();
        const sKey = formatControlCode(hud.controls.moveBackward).toUpperCase();
        const dKey = formatControlCode(hud.controls.moveRight).toUpperCase();
        const actionKeyMap: Record<string, string> = {
          jump: formatControlCode(hud.controls.jumpGrapple).toUpperCase(),
          slide: formatControlCode(hud.controls.crouchSlide).toUpperCase(),
          grapple: formatControlCode(hud.controls.jumpGrapple).toUpperCase(),
          scope: formatControlCode(hud.controls.scope).toUpperCase(),
          shoot: formatControlCode(hud.controls.shoot).toUpperCase(),
          reload: formatControlCode(hud.controls.reload).toUpperCase(),
        };
        const descText = hud.mobileControlsActive
          ? t(`tutorial_${stepId}_touch`)
          : stepId === 'walk'
            ? t('tutorial_walk_desc', { w: wKey, a: aKey, s: sKey, d: dKey })
            : t(`tutorial_${stepId}_desc`, { key: actionKeyMap[stepId] ?? '' });

        return (
          <div
            data-testid="tutorial-objective-banner"
            data-tutorial-step={stepId}
            className="fixed top-3 left-1/2 -translate-x-1/2 z-20 w-[min(460px,calc(100vw-160px))] bg-slate-950/92 border border-amber-400/60 rounded-md px-3.5 py-2.5 shadow-xl pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-mono-hud text-[10px] font-extrabold uppercase tracking-wider">
                  {t('tutorial_badge')}
                </span>
                <span className="font-mono-hud text-[11px] font-bold text-sky-300 uppercase tracking-wider">
                  {t('tutorial_step_counter', {
                    current: hud.tutorial.stepIndex + 1,
                    total: hud.tutorial.totalSteps,
                  })}
                </span>
              </div>
              {onSkipTutorialStep && (
                <button
                  type="button"
                  data-testid="tutorial-skip-button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSkipTutorialStep();
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-mono-hud font-bold uppercase text-slate-200 cursor-pointer"
                >
                  <span>{t('tutorial_skip_step')}</span>
                  <SkipForward className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-white leading-tight">
              {t(`tutorial_${stepId}_title`)}
            </div>
            <p className="text-xs sm:text-sm text-slate-200 mt-0.5 leading-snug">
              {descText}
            </p>

            {/* Live W A S D keycaps during Walk step */}
            {stepId === 'walk' && !hud.mobileControlsActive && (
              <div className="flex items-center gap-1.5 mt-2">
                {(
                  [
                    { label: wKey, done: hud.tutorial.walkKeys.w },
                    { label: aKey, done: hud.tutorial.walkKeys.a },
                    { label: sKey, done: hud.tutorial.walkKeys.s },
                    { label: dKey, done: hud.tutorial.walkKeys.d },
                  ] as Array<{ label: string; done: boolean }>
                ).map((k, idx) => (
                  <span
                    key={idx}
                    className={`px-2 py-0.5 rounded border text-[11px] font-mono-hud font-bold flex items-center gap-1 ${
                      k.done
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {k.done && <Check className="w-3 h-3" />}
                    {k.label}
                  </span>
                ))}
              </div>
            )}

            {/* Step progress bar for walk or reload */}
            {(stepId === 'walk' || (stepId === 'reload' && hud.reloading)) && (
              <div className="h-1.5 w-full bg-slate-900 border border-slate-800 rounded-sm overflow-hidden mt-2">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.round(hud.tutorial.progress * 100)}%` }}
                />
              </div>
            )}
          </div>
        );
      })()}

      {/* === TUTORIAL COMPLETE CARD === */}
      {hud.matchMode === 'tutorial' && hud.tutorial.completed && (
        <div
          data-testid="tutorial-complete-modal"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-md bg-slate-900 border border-emerald-400/60 rounded-lg p-6 shadow-2xl text-center animate-hud-pop">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-mono-hud font-bold uppercase tracking-wider mb-3">
              <Check className="w-4 h-4" />
              {t('tutorial_badge')}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white mb-2">
              {t('tutorial_complete_title')}
            </h2>
            <p className="text-sm text-slate-300 mb-6">{t('tutorial_complete_desc')}</p>
            <div className="flex flex-col gap-2.5">
              {onPlaySingleplayerFromTutorial && (
                <button
                  type="button"
                  data-testid="tutorial-play-singleplayer"
                  onClick={onPlaySingleplayerFromTutorial}
                  className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-colors cursor-pointer"
                >
                  {t('tutorial_play_singleplayer')}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="tutorial-replay-button"
                  onClick={onRestart}
                  className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-base font-bold tracking-wider uppercase rounded-md border border-slate-600 transition-colors cursor-pointer"
                >
                  {t('tutorial_replay')}
                </button>
                {onExitTutorial && (
                  <button
                    type="button"
                    data-testid="tutorial-exit-button"
                    onClick={onExitTutorial}
                    className="py-2.5 px-3 bg-slate-800/70 hover:bg-slate-800 text-slate-300 font-display text-base font-bold tracking-wider uppercase rounded-md border border-slate-700 transition-colors cursor-pointer"
                  >
                    {t('btn_return_title')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === CENTER-TOP CALLOUT (Headshot / Grapple Snipe / Damage) === */}
      {hud.calloutText && hud.matchMode !== 'tutorial' && (
        <div
          key={hud.calloutText}
          data-testid="hud-callout"
          className="fixed top-24 sm:top-16 left-1/2 -translate-x-1/2 font-display text-lg sm:text-2xl font-extrabold tracking-wider uppercase hud-stroke whitespace-nowrap animate-hud-pop"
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
          {localizeCallout(hud.calloutText, t)}
        </div>
      )}

      {/* === TOP-RIGHT UTILITY BUTTONS === */}
      <div className="fixed top-3 right-3 sm:top-5 sm:right-6 flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
        {hud.mobileControlsActive && !isSpectator && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-mobile-inspect-button"
            aria-label="Inspect Sniper"
            onClick={(e) => {
              e.currentTarget.blur();
              onTouchInspect();
            }}
            className={`w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border transition-colors cursor-pointer ${
              hud.inspecting
                ? 'bg-sky-500 border-sky-300 text-slate-950'
                : 'bg-slate-950/75 hover:bg-slate-900 border-slate-700/80 text-slate-100'
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>
        )}

        {isLeaderboardMode && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-leaderboard-toggle"
            aria-label={t('leaderboard_title')}
            aria-pressed={leaderboardPinned}
            onClick={(e) => {
              e.currentTarget.blur();
              setLeaderboardPinned((prev) => !prev);
            }}
            className={`w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border transition-colors cursor-pointer ${
              leaderboardPinned || hud.scoreboardOpen
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-slate-950/75 hover:bg-slate-900 border-slate-700/80 text-amber-300'
            }`}
          >
            <Trophy className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-md bg-slate-950/75 hover:bg-slate-900 border border-slate-700/80 text-slate-100 transition-colors cursor-pointer"
        >
          {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {!isMultiplayer && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart match (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-md bg-slate-950/75 hover:bg-slate-900 border border-slate-700/80 text-slate-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-pause-button"
          aria-label={`Settings & Pause (${formatControlCode(hud.controls.pause)})`}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPause();
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPause();
          }}
          className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-md bg-slate-950/75 hover:bg-slate-900 border border-slate-700/80 text-sky-300 hover:text-white transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* === FULL TAB / PINNED LEADERBOARD OVERLAY === */}
      {isLeaderboardMode &&
        (hud.scoreboardOpen || leaderboardPinned) &&
        hud.leaderboard.length > 0 && (
          <div
            data-testid="mp-full-leaderboard"
            className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/45 p-4 pointer-events-none"
          >
            <div className="w-full max-w-2xl bg-slate-900/95 border border-slate-700 rounded-lg p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display text-2xl font-extrabold tracking-wide uppercase text-white">
                    {t('leaderboard_title')}
                  </h3>
                </div>
                <span className="font-mono-hud text-xs text-slate-400 uppercase tracking-wider">
                  {hud.multiplayerMode === 'tdm' ? 'TDM' : 'FFA'} · {hud.duelRoomCode}
                </span>
              </div>
              <LeaderboardTable
                mode={hud.multiplayerMode}
                entries={hud.leaderboard}
                blueTeamKills={hud.blueTeamKills}
                redTeamKills={hud.redTeamKills}
              />
            </div>
          </div>
        )}

      {/* === TOP-RIGHT KILL FEED === */}
      {hud.killFeed.length > 0 && (
        <div
          className="fixed top-16 right-3 sm:top-18 sm:right-6 flex flex-col items-end gap-1.5 pointer-events-none"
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

      {/* === SPECTATOR OVERLAY BAR === */}
      {isSpectator && (
        <div
          data-testid="spectator-banner"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-950/85 border border-sky-400/50 rounded-md px-5 py-2.5 text-center shadow-lg"
        >
          <div className="text-[10px] font-bold tracking-widest uppercase text-sky-300">
            {t('hud_spectator_queue_banner')}
          </div>
          <div className="font-mono-hud text-sm font-bold text-white mt-0.5">
            {t('hud_spectator_watching', { name: hud.spectatorTargetName || 'Arena' })}
          </div>
        </div>
      )}

      {/* === BOTTOM CLUSTERS: PUBG-STYLE CENTER DOCK ON MOBILE, CORNERS ON DESKTOP === */}
      {!isSpectator && hud.mobileControlsActive ? (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[min(220px,42vw)] pointer-events-none">
          {/* Compact Ammo Only Strip */}
          <div
            key={`ammo-${hud.ammoRefillSeq}`}
            data-testid="hud-ammo-card"
            className={`flex flex-col items-center gap-1 bg-slate-950/75 border border-slate-700/75 rounded-md px-3 py-1.5 shadow-md ${
              hud.ammoRefillSeq > 0 ? 'animate-ammo-pulse' : ''
            }`}
          >
            <div className="flex items-baseline gap-1 font-mono-hud font-extrabold text-white leading-none">
              <span data-testid="hud-ammo" className="text-lg text-amber-300">
                {hud.ammo}
              </span>
              <span className="text-[11px] text-slate-400">/{hud.maxAmmo}</span>
            </div>
            {hud.reloading && (
              <div className="w-14 h-1 bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            )}
          </div>

          {/* Center-Bottom PUBG-style Horizontal Health Bar */}
          <div
            key={`hp-${hud.healSeq}`}
            data-testid="hud-vitality-card"
            className={`w-full bg-slate-950/80 border border-slate-700/80 rounded-md px-2.5 py-1.5 shadow-md ${
              hud.healSeq > 0 ? 'animate-heal-pulse' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-mono-hud font-bold mb-1 leading-none">
              <span className="text-slate-300 uppercase tracking-wider">
                {hud.respawnShieldTimer > 0 ? 'SHIELD' : t('hud_vitality')}
              </span>
              <span className="text-white">
                <span data-testid="hud-hp">{hud.hp}</span>
                <span className="text-slate-400">/{hud.maxHp}</span>
              </span>
            </div>
            <div className="h-2 w-full bg-slate-900 border border-slate-700/80 rounded-sm overflow-hidden relative">
              <div
                className="absolute inset-y-0 left-0 bg-amber-400/75 transition-all duration-300"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 transition-all duration-100"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor: hud.hp <= 70 ? '#ef4444' : '#e2e8f0',
                }}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* === DESKTOP BOTTOM-LEFT CLUSTER: VITALITY BAR WITH GHOST TRAIL === */}
          {!isSpectator && (
          <div
            key={`hp-${hud.healSeq}`}
            data-testid="hud-vitality-card"
            className={`fixed bottom-3 left-3 w-40 sm:bottom-6 sm:left-6 sm:w-60 bg-slate-950/80 border border-slate-700/75 rounded-md px-2.5 py-2 sm:px-4 sm:py-3 shadow-md ${
              hud.healSeq > 0 ? 'animate-heal-pulse' : ''
            }`}
          >
            <div className="flex items-end justify-between mb-1.5 sm:mb-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true">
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
                <span className="text-[9px] sm:text-[11px] font-bold tracking-wider sm:tracking-widest uppercase text-slate-200">
                  {t('hud_vitality')}
                </span>
                {hud.respawnShieldTimer > 0 && (
                  <span
                    data-testid="respawn-shield-badge"
                    className="hidden sm:inline-block px-1.5 py-0.5 rounded-sm bg-sky-500/25 border border-sky-400/70 text-[10px] font-mono-hud font-bold text-sky-200 tracking-wider"
                  >
                    SHIELD
                  </span>
                )}
              </div>
              <div className="font-display text-lg sm:text-3xl font-extrabold leading-none text-white font-mono-hud">
                <span data-testid="hud-hp">{hud.hp}</span>
                <span className="text-xs sm:text-base text-slate-400 font-semibold">/{hud.maxHp}</span>
              </div>
            </div>

            <div className="h-2 sm:h-2.5 w-full bg-slate-900 border border-slate-700/80 rounded-sm overflow-hidden relative">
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
          )}

          {/* === DESKTOP BOTTOM-RIGHT CLUSTER: AMMO ONLY === */}
          {!isSpectator && (
          <div
            data-testid="hud-ammo-card"
            className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 flex flex-col items-end gap-1.5 bg-slate-950/80 border border-slate-700/75 rounded-md px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-md"
          >
            {/* Ammo & Pips */}
            <div
              key={`ammo-${hud.ammoRefillSeq}`}
              className={`flex items-center gap-2 sm:gap-3 ${
                hud.ammoRefillSeq > 0 ? 'animate-ammo-pulse' : ''
              }`}
            >
              <div className="flex items-center gap-1">
                {Array.from({ length: hud.maxAmmo }).map((_, idx) => {
                  const filled = idx < hud.ammo;
                  return (
                    <div
                      key={idx}
                      className="w-1.5 h-4 sm:w-2 sm:h-6 rounded-[2px] border transition-all duration-150"
                      style={{
                        backgroundColor: filled ? '#f59e0b' : 'rgba(15, 23, 42, 0.75)',
                        borderColor: filled ? '#fef08a' : '#475569',
                        transform: filled ? 'scaleY(1)' : 'scaleY(0.75)',
                      }}
                    />
                  );
                })}
              </div>
              <div className="text-right min-w-[2.4rem] sm:min-w-[3.2rem]">
                <div
                  className="font-display text-xl sm:text-3xl font-extrabold leading-none text-white font-mono-hud"
                  data-testid="hud-ammo"
                >
                  {hud.ammo}
                  <span className="text-xs sm:text-base text-slate-300">/{hud.maxAmmo}</span>
                </div>
              </div>
            </div>

            {hud.reloading && (
              <div className="w-28 sm:w-36 h-1.5 bg-slate-900 border border-slate-700/80 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            )}
          </div>
          )}
        </>
      )}
    </div>
  );
};
