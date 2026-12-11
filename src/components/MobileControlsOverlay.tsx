import React, { useEffect, useRef, useState } from 'react';
import { HudSnapshot } from '../game/types';

interface MobileControlsOverlayProps {
  hud: HudSnapshot;
  isSpectator: boolean;
  onMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFire: () => void;
  onScopeToggle: () => void;
  onJumpGrapple: (pressed: boolean) => void;
  onCrouchSlide: () => void;
  onReload: () => void;
  onToggleAutoFire?: () => void;
}

const JOYSTICK_MAX_RADIUS = 44;

export const MobileControlsOverlay: React.FC<MobileControlsOverlayProps> = ({
  hud,
  isSpectator,
  onMove,
  onLookDelta,
  onFire,
  onScopeToggle,
  onJumpGrapple,
  onCrouchSlide,
  onReload,
  onToggleAutoFire,
}) => {
  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 88, y: 88 });

  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const rightFirePointerIdRef = useRef<number | null>(null);
  const rightFireLastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const jumpPointerIdRef = useRef<number | null>(null);
  const jumpLastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const onLookDeltaRef = useRef(onLookDelta);
  onLookDeltaRef.current = onLookDelta;
  const onJumpGrappleRef = useRef(onJumpGrapple);
  onJumpGrappleRef.current = onJumpGrapple;

  const [joyActive, setJoyActive] = useState(false);
  const [joyCenter, setJoyCenter] = useState<{ x: number; y: number }>({ x: 88, y: 88 });
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);
  const [firePressed, setFirePressed] = useState<'left' | 'right' | null>(null);
  const [jumpPressed, setJumpPressed] = useState(false);

  useEffect(() => {
    const handleWindowPointerEnd = (e: PointerEvent) => {
      if (e.pointerId === joyPointerIdRef.current) {
        joyPointerIdRef.current = null;
        setJoyActive(false);
        setJoyKnob({ x: 0, y: 0 });
        setSprintLocked(false);
        onMoveRef.current(0, 0);
      }
      if (e.pointerId === lookPointerIdRef.current) {
        lookPointerIdRef.current = null;
      }
      if (e.pointerId === rightFirePointerIdRef.current) {
        rightFirePointerIdRef.current = null;
        setFirePressed(null);
      }
      if (e.pointerId === jumpPointerIdRef.current) {
        jumpPointerIdRef.current = null;
        setJumpPressed(false);
        onJumpGrappleRef.current(false);
      }
    };

    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);
    return () => {
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
      onMoveRef.current(0, 0);
      onJumpGrappleRef.current(false);
    };
  }, []);

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    const dx = localX - joyOriginRef.current.x;
    const dy = localY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(JOYSTICK_MAX_RADIUS, dist);
    const scale = dist > 0.001 ? clampedDist / dist : 0;
    const kx = dx * scale;
    const ky = dy * scale;

    setJoyKnob({ x: kx, y: ky });
    const normX = kx / JOYSTICK_MAX_RADIUS;
    const normY = -ky / JOYSTICK_MAX_RADIUS;
    const mag = Math.hypot(normX, normY);
    setSprintLocked(mag >= 0.72 && normY > 0.25);

    if (mag < 0.1) {
      onMove(0, 0);
    } else {
      onMove(normX, normY);
    }
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setJoyActive(false);
    setJoyKnob({ x: 0, y: 0 });
    setSprintLocked(false);
    onMove(0, 0);
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (joyPointerIdRef.current !== null) return;
    const pad = joyPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;
    const margin = 48;
    const cx = Math.max(margin, Math.min(rect.width - margin, rawX));
    const cy = Math.max(margin, Math.min(rect.height - margin, rawY));
    joyOriginRef.current = { x: cx, y: cy };
    setJoyCenter({ x: cx, y: cy });
    setJoyActive(true);
    joyPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic/unsupported pointers
    }
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerIdRef.current) return;
    e.preventDefault();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerIdRef.current) return;
    e.preventDefault();
    resetJoystick();
  };

  const handleLookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSpectator) {
      onFire();
      return;
    }
    if (lookPointerIdRef.current !== null) return;
    e.preventDefault();
    lookPointerIdRef.current = e.pointerId;
    lookLastPosRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  };

  const handleLookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerIdRef.current) return;
    e.preventDefault();
    const dx = e.clientX - lookLastPosRef.current.x;
    const dy = e.clientY - lookLastPosRef.current.y;
    lookLastPosRef.current = { x: e.clientX, y: e.clientY };
    onLookDeltaRef.current(dx, dy);
  };

  const handleLookPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerIdRef.current) return;
    lookPointerIdRef.current = null;
  };

  const handleRightFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    rightFirePointerIdRef.current = e.pointerId;
    rightFireLastPosRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    setFirePressed('right');
    onFire();
  };

  const handleRightFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== rightFirePointerIdRef.current) return;
    e.preventDefault();
    const dx = e.clientX - rightFireLastPosRef.current.x;
    const dy = e.clientY - rightFireLastPosRef.current.y;
    rightFireLastPosRef.current = { x: e.clientX, y: e.clientY };
    onLookDeltaRef.current(dx, dy);
  };

  const handleRightFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== rightFirePointerIdRef.current) return;
    rightFirePointerIdRef.current = null;
    setFirePressed(null);
  };

  const handleLeftFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setFirePressed('left');
    onFire();
  };

  const handleLeftFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setFirePressed(null);
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (jumpPointerIdRef.current !== null) return;
    jumpPointerIdRef.current = e.pointerId;
    jumpLastPosRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    setJumpPressed(true);
    onJumpGrappleRef.current(true);
  };

  const handleJumpMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== jumpPointerIdRef.current) return;
    e.preventDefault();
    const dx = e.clientX - jumpLastPosRef.current.x;
    const dy = e.clientY - jumpLastPosRef.current.y;
    jumpLastPosRef.current = { x: e.clientX, y: e.clientY };
    if (dx !== 0 || dy !== 0) {
      onLookDeltaRef.current(dx, dy);
    }
  };

  const handleJumpEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== jumpPointerIdRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    jumpPointerIdRef.current = null;
    setJumpPressed(false);
    onJumpGrappleRef.current(false);
  };

  if (isSpectator) {
    return (
      <div
        data-testid="mobile-controls-overlay"
        onPointerDown={handleLookPointerDown}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed inset-0 z-10 pointer-events-auto touch-none"
      />
    );
  }

  const showGrappleMode = !hud.grounded || hud.grappleActive || hud.grappleCanAttach;
  const reloadCircumference = 2 * Math.PI * 19;
  const reloadOffset = reloadCircumference * (1 - Math.max(0, Math.min(1, hud.reloadProgress)));

  return (
    <div
      data-testid="mobile-controls-overlay"
      onContextMenu={(e) => e.preventDefault()}
      style={{ WebkitTouchCallout: 'none' }}
      className="fixed inset-0 z-10 pointer-events-none select-none touch-none"
    >
      {/* Full-viewport touch-look pad behind action controls */}
      <div
        data-testid="mobile-look-pad"
        onPointerDown={handleLookPointerDown}
        onPointerMove={handleLookPointerMove}
        onPointerUp={handleLookPointerEnd}
        onPointerCancel={handleLookPointerEnd}
        className="fixed inset-0 pointer-events-auto touch-none"
      />

      {/* === LEFT ZONE: PUBG-STYLE SECONDARY LEFT FIRE + FLOATING VIRTUAL JOYSTICK === */}
      <button
        type="button"
        data-testid="mobile-fire-left"
        aria-label="Fire Sniper Left"
        onPointerDown={handleLeftFireDown}
        onPointerUp={handleLeftFireEnd}
        onPointerCancel={handleLeftFireEnd}
        className={`fixed left-6 bottom-[198px] sm:left-8 sm:bottom-[216px] w-16 h-16 rounded-full pointer-events-auto touch-none flex items-center justify-center border-2 transition-transform duration-75 backdrop-blur-sm ${
          firePressed === 'left'
            ? 'scale-90 bg-amber-500/80 border-amber-200 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.65)]'
            : hud.boltReady
              ? 'bg-slate-950/50 border-amber-400/75 text-amber-300 shadow-lg'
              : 'bg-slate-950/45 border-slate-400/45 text-slate-400'
        }`}
      >
        <svg viewBox="0 0 36 36" className="w-8 h-8" fill="none" aria-hidden="true">
          <g transform="rotate(-35 18 18)">
            <path d="M11 23 L11 14 C11 11 13.5 8 15 7 C16.5 8 19 11 19 14 L19 23 Z" fill="currentColor" opacity="0.92" />
            <rect x="10.5" y="24.5" width="9" height="3" rx="1" fill="currentColor" />
            <path d="M22 25 L22 17 C22 14.5 24 12 25 11 C26 12 28 14.5 28 17 L28 25 Z" fill="currentColor" opacity="0.6" />
          </g>
        </svg>
      </button>

      {/* Left Virtual Movement Thumbstick */}
      <div
        ref={joyPadRef}
        data-testid="mobile-joystick-pad"
        onPointerDown={handleJoyPointerDown}
        onPointerMove={handleJoyPointerMove}
        onPointerUp={handleJoyPointerEnd}
        onPointerCancel={handleJoyPointerEnd}
        className="fixed left-3 bottom-3 sm:left-5 sm:bottom-5 w-44 h-44 pointer-events-auto touch-none"
      >
        {/* Outer ring positioned at floating touch origin (or idle default center) */}
        <div
          className={`absolute w-28 h-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-opacity duration-100 flex items-center justify-center ${
            joyActive
              ? sprintLocked
                ? 'border-amber-400/80 bg-slate-950/45 shadow-[0_0_22px_rgba(245,158,11,0.25)]'
                : 'border-white/55 bg-slate-950/40'
              : 'border-white/30 bg-slate-950/28 opacity-80'
          }`}
          style={{
            left: `${joyActive ? joyCenter.x : 88}px`,
            top: `${joyActive ? joyCenter.y : 88}px`,
          }}
        >
          {/* PUBG-style cardinal cross ticks & sprint chevron */}
          <div className="absolute top-1.5 left-1/2 -translate-x-1/2 flex flex-col items-center">
            <svg
              viewBox="0 0 16 10"
              className={`w-3.5 h-2 ${sprintLocked ? 'text-amber-300' : 'text-white/50'}`}
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 8 L8 2 L14 8"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/35" />
          <span className="absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/35" />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/35" />

          {/* Movable thumbstick nub */}
          <div
            className={`w-12 h-12 rounded-full border-2 shadow-lg transition-colors ${
              joyActive
                ? sprintLocked
                  ? 'bg-amber-400/85 border-amber-100'
                  : 'bg-white/80 border-white'
                : 'bg-white/45 border-white/65'
            }`}
            style={{
              transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)`,
            }}
          />
        </div>
      </div>

      {/* === RIGHT ZONE: PUBG MOBILE CURVED ACTION ARC === */}
      {/* 1. Scope (2x ADS) */}
      <button
        type="button"
        data-testid="mobile-scope-button"
        aria-label="Toggle Scope"
        aria-pressed={hud.scoped}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onScopeToggle();
        }}
        className={`fixed right-5 bottom-[206px] sm:right-7 sm:bottom-[224px] w-14 h-14 rounded-full pointer-events-auto touch-none flex flex-col items-center justify-center border-2 backdrop-blur-sm transition-transform duration-75 active:scale-90 ${
          hud.scoped
            ? 'bg-sky-500/85 border-sky-200 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.65)]'
            : 'bg-slate-950/50 border-white/45 text-white'
        }`}
      >
        <svg viewBox="0 0 28 28" className="w-6 h-6" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="9" stroke="currentColor" strokeWidth="2" />
          <line x1="14" y1="2" x2="14" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="14" y1="20" x2="14" y2="26" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="14" x2="8" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="20" y1="14" x2="26" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="14" cy="14" r="1.8" fill="currentColor" />
        </svg>
        <span className="font-mono-hud text-[9px] font-extrabold leading-none mt-0.5">2X</span>
      </button>

      {/* 2. Jump / Air Grapple Hook (Arc Upper-Inner) */}
      <button
        type="button"
        data-testid="mobile-jump-grapple-button"
        aria-label={showGrappleMode ? 'Grapple Hook' : 'Jump'}
        onPointerDown={handleJumpDown}
        onPointerMove={handleJumpMove}
        onPointerUp={handleJumpEnd}
        onPointerCancel={handleJumpEnd}
        onContextMenu={(e) => e.preventDefault()}
        className={`fixed right-[104px] bottom-[154px] sm:right-[122px] sm:bottom-[170px] w-14 h-14 rounded-full pointer-events-auto touch-none flex flex-col items-center justify-center border-2 backdrop-blur-sm transition-transform duration-75 ${
          jumpPressed ? 'scale-90' : ''
        } ${
          hud.grappleActive
            ? 'bg-amber-500/85 border-amber-200 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.65)]'
            : showGrappleMode
              ? 'bg-sky-500/65 border-sky-300 text-white shadow-[0_0_16px_rgba(56,189,248,0.45)]'
              : 'bg-slate-950/50 border-white/45 text-white'
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          {showGrappleMode ? (
            <polygon
              points="12,3 20,12 12,21 4,12"
              stroke="currentColor"
              strokeWidth="2.2"
              fill={hud.grappleActive ? 'currentColor' : 'none'}
            />
          ) : (
            <path
              d="M12 19V6M12 6L6.5 11.5M12 6L17.5 11.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
        <span
          className={`font-mono-hud text-[9px] font-extrabold leading-none mt-0.5 ${
            showGrappleMode ? 'block' : 'hidden'
          }`}
        >
          {hud.grappleActive ? 'HOLD' : 'HOOK'}
        </span>
      </button>

      {/* 3. Primary Right Fire Button (Drag-to-Aim + Shoot) */}
      <button
        type="button"
        data-testid="mobile-fire-right"
        aria-label="Fire Sniper Right"
        onPointerDown={handleRightFireDown}
        onPointerMove={handleRightFireMove}
        onPointerUp={handleRightFireEnd}
        onPointerCancel={handleRightFireEnd}
        onContextMenu={(e) => e.preventDefault()}
        className={`fixed right-5 bottom-[100px] sm:right-7 sm:bottom-[110px] w-20 h-20 rounded-full pointer-events-auto touch-none flex items-center justify-center border-2 backdrop-blur-sm transition-transform duration-75 ${
          firePressed === 'right'
            ? 'scale-90 bg-amber-500/85 border-amber-200 text-slate-950 shadow-[0_0_26px_rgba(245,158,11,0.75)]'
            : hud.boltReady
              ? 'bg-slate-950/55 border-amber-400/85 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
              : 'bg-slate-950/45 border-slate-400/45 text-slate-400'
        }`}
      >
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none" aria-hidden="true">
          <g transform="rotate(-35 20 20)">
            <path d="M12 26 L12 15 C12 11.5 15 8 16.8 6.5 C18.6 8 21.5 11.5 21.5 15 L21.5 26 Z" fill="currentColor" />
            <rect x="11.5" y="27.5" width="10.5" height="3.2" rx="1" fill="currentColor" />
            <path d="M24.5 27.5 L24.5 18.5 C24.5 15.5 26.8 12.8 28 11.5 C29.2 12.8 31.5 15.5 31.5 18.5 L31.5 27.5 Z" fill="currentColor" opacity="0.62" />
          </g>
        </svg>
      </button>

      {/* 4. Crouch / Slide Button (Arc Lower-Inner) */}
      <button
        type="button"
        data-testid="mobile-crouch-slide-button"
        aria-label="Crouch or Slide"
        aria-pressed={hud.crouching || hud.sliding}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onCrouchSlide();
        }}
        className={`fixed right-[108px] bottom-[72px] sm:right-[126px] sm:bottom-[80px] w-14 h-14 rounded-full pointer-events-auto touch-none flex flex-col items-center justify-center border-2 backdrop-blur-sm transition-transform duration-75 active:scale-90 ${
          hud.sliding
            ? 'bg-amber-500/85 border-amber-200 text-slate-950 shadow-[0_0_18px_rgba(245,158,11,0.65)]'
            : hud.crouching
              ? 'bg-sky-500/75 border-sky-200 text-slate-950'
              : 'bg-slate-950/50 border-white/45 text-white'
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
          <circle cx="13" cy="6" r="2.2" fill="currentColor" />
          <path
            d="M11 10 L14 13 L18 13 M11 10 L8 15 L12 18 L10 21 M14 13 L16 19"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="font-mono-hud text-[8px] font-bold leading-none mt-0.5 uppercase">
          {hud.sliding ? 'SLIDE' : hud.crouching ? 'LOW' : 'SLIDE'}
        </span>
      </button>

      {/* 5. Reload Button with Circular Progress Ring */}
      <button
        type="button"
        data-testid="mobile-reload-button"
        aria-label="Reload Magazine"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onReload();
        }}
        className={`fixed right-5 bottom-6 sm:right-7 sm:bottom-7 w-13 h-13 rounded-full pointer-events-auto touch-none flex items-center justify-center border-2 backdrop-blur-sm transition-transform duration-75 active:scale-90 ${
          hud.reloading
            ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
            : hud.ammo <= 2
              ? 'bg-rose-950/70 border-rose-400 text-rose-200'
              : 'bg-slate-950/55 border-white/45 text-white'
        }`}
      >
        {hud.reloading && (
          <svg
            viewBox="0 0 44 44"
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            aria-hidden="true"
          >
            <circle
              cx="22"
              cy="22"
              r="19"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="3"
              strokeDasharray={reloadCircumference}
              strokeDashoffset={reloadOffset}
              strokeLinecap="round"
            />
          </svg>
        )}
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <path
            d="M20 12a8 8 0 1 1-2.35-5.65M20 4v5h-5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* 6. Singleplayer Auto-Fire Quick Toggle */}
      {hud.matchMode === 'singleplayer' && onToggleAutoFire && (
        <button
          type="button"
          data-testid="mobile-autofire-toggle"
          aria-label="Toggle Auto-Fire"
          aria-pressed={hud.touchAutoFire}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleAutoFire();
          }}
          className={`fixed right-[86px] bottom-6 sm:right-[96px] sm:bottom-7 w-12 h-12 rounded-full pointer-events-auto touch-none flex flex-col items-center justify-center border-2 backdrop-blur-sm transition-transform duration-75 active:scale-90 ${
            hud.touchAutoFire
              ? 'bg-emerald-500/80 border-emerald-200 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.5)]'
              : 'bg-slate-950/55 border-white/35 text-slate-300'
          }`}
        >
          <span className="font-mono-hud text-[9px] font-extrabold leading-none tracking-tight">
            AUTO
          </span>
          <span className="font-mono-hud text-[8px] font-bold leading-none mt-0.5">
            {hud.touchAutoFire ? 'ON' : 'OFF'}
          </span>
        </button>
      )}
    </div>
  );
};
