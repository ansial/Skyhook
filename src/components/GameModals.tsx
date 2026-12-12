import React, { useEffect, useState } from 'react';
import { Globe, X } from 'lucide-react';
import { useLanguage } from '../game/LanguageContext';
import {
  CONTROL_ACTION_LIST,
  formatControlCode,
  mouseButtonToCode,
} from '../game/controls';
import {
  ControlAction,
  ControlBindings,
  CROSSHAIR_DOT_COLORS,
  CrosshairSettings,
  CrosshairStyle,
  DEFAULT_CROSSHAIR_SETTINGS,
  getMapColorScheme,
  getPlayerColorScheme,
  getSniperColorScheme,
  HudSnapshot,
  MAP_COLOR_SCHEMES,
  MapColorId,
  MobileUiMode,
  PLAYER_COLOR_SCHEMES,
  PlayerColorId,
  SNIPER_COLOR_SCHEMES,
  SniperColorId,
  SoundSettings,
} from '../game/types';

type PauseTab = 'gameplay' | 'sound' | 'controls';

const CROSSHAIR_STYLES: Array<{ id: CrosshairStyle; labelKey: string }> = [
  { id: 'classic', labelKey: 'crosshair_style_classic' },
  { id: 'dot', labelKey: 'crosshair_style_dot' },
  { id: 'circle', labelKey: 'crosshair_style_circle' },
  { id: 't-shape', labelKey: 'crosshair_style_t_shape' },
  { id: 'x-mark', labelKey: 'crosshair_style_x_mark' },
];

interface PauseModalProps {
  matchMode?: 'singleplayer' | 'multiplayer' | 'tutorial';
  sensitivity: number;
  onSensitivityChange: (value: number) => void;
  playerColorId: PlayerColorId;
  takenPlayerColors?: Partial<Record<PlayerColorId, string>>;
  onSelectPlayerColor: (id: PlayerColorId) => void;
  sniperColorId: SniperColorId;
  onCycleSniperColor: () => void;
  onSelectSniperColor: (id: SniperColorId) => void;
  mapColorId: MapColorId;
  onCycleMapColor: () => void;
  onSelectMapColor: (id: MapColorId) => void;
  toggleSniper: boolean;
  onToggleSniperChange: (enabled: boolean) => void;
  showHitboxes: boolean;
  onShowHitboxesChange: (enabled: boolean) => void;
  aimAssist: boolean;
  onAimAssistChange: (enabled: boolean) => void;
  crosshairSettings: CrosshairSettings;
  onCrosshairSettingsChange: (partial: Partial<CrosshairSettings>) => void;
  mobileUiMode: MobileUiMode;
  mobileControlsActive: boolean;
  onMobileUiModeChange: (mode: MobileUiMode) => void;
  touchAutoFire?: boolean;
  onTouchAutoFireChange?: (enabled: boolean) => void;
  soundSettings: SoundSettings;
  muted: boolean;
  onSoundSettingsChange: (partial: Partial<SoundSettings>) => void;
  onToggleMute: () => void;
  controls: ControlBindings;
  onRebindControl: (action: ControlAction, code: string) => void;
  onResetControls: () => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  matchMode = 'singleplayer',
  sensitivity,
  onSensitivityChange,
  playerColorId,
  takenPlayerColors = {},
  onSelectPlayerColor,
  sniperColorId,
  onCycleSniperColor,
  onSelectSniperColor,
  mapColorId,
  onCycleMapColor,
  onSelectMapColor,
  toggleSniper,
  onToggleSniperChange,
  showHitboxes,
  onShowHitboxesChange,
  aimAssist,
  onAimAssistChange,
  crosshairSettings,
  onCrosshairSettingsChange,
  mobileUiMode,
  mobileControlsActive,
  onMobileUiModeChange,
  touchAutoFire,
  onTouchAutoFireChange,
  soundSettings,
  muted,
  onSoundSettingsChange,
  onToggleMute,
  controls,
  onRebindControl,
  onResetControls,
  onResume,
  onRestart,
  onTitle,
}) => {
  const { lang, setLang, t, languages } = useLanguage();
  const [activeTab, setActiveTab] = useState<PauseTab>('gameplay');
  const [listeningAction, setListeningAction] = useState<ControlAction | null>(null);
  const playerColorScheme = getPlayerColorScheme(playerColorId);
  const colorScheme = getSniperColorScheme(sniperColorId);
  const mapScheme = getMapColorScheme(mapColorId);

  useEffect(() => {
    if (!listeningAction) {
      delete document.body.dataset.rebinding;
      return undefined;
    }

    document.body.dataset.rebinding = 'true';

    let armed = false;
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 0);

    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      if (e.code) {
        onRebindControl(listeningAction, e.code);
        setListeningAction(null);
      }
    };

    const handleMouse = (e: MouseEvent) => {
      if (!armed) return;
      const target = e.target as HTMLElement | null;
      if (
        e.button === 0 &&
        target?.closest('[role="tab"], [data-testid="reset-controls-button"]')
      ) {
        setListeningAction(null);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      onRebindControl(listeningAction, mouseButtonToCode(e.button));
      setListeningAction(null);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('mousedown', handleMouse, true);
    window.addEventListener('contextmenu', handleContextMenu, true);

    return () => {
      window.clearTimeout(armTimer);
      delete document.body.dataset.rebinding;
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('mousedown', handleMouse, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
    };
  }, [listeningAction, onRebindControl]);

  return (
    <div
      data-testid="pause-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 md:p-6"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-2xl sm:max-w-3xl bg-slate-950/95 border border-white/10 rounded-xl p-5 sm:p-7 shadow-2xl animate-hud-pop max-h-[92vh] overflow-y-auto touch-pan-y"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div className="flex items-center justify-between gap-4 mb-5 pb-4 border-b border-white/10">
          <div>
            <h2
              id="pause-title"
              className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white uppercase"
            >
              {matchMode === 'multiplayer' ? t('pause_settings') : t('pause_title')}
            </h2>
            <span className="text-xs font-mono-hud text-slate-400">
              {matchMode === 'multiplayer'
                ? t('pause_live_match_hint')
                : t('pause_esc_hint', { key: formatControlCode(controls.pause) })}
            </span>
          </div>
          <button
            type="button"
            data-testid="pause-close-modal"
            aria-label="Close settings"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onResume();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onResume();
            }}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 active:scale-95 border border-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs: Gameplay · Sound · Controls */}
        <div
          role="tablist"
          aria-label="Pause settings sections"
          className="grid grid-cols-3 gap-1.5 p-1 bg-slate-900/90 border border-white/10 rounded-lg mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gameplay'}
            data-testid="pause-tab-gameplay"
            onPointerDown={(e) => {
              e.preventDefault();
              setListeningAction(null);
              setActiveTab('gameplay');
            }}
            onClick={() => {
              setListeningAction(null);
              setActiveTab('gameplay');
            }}
            className={`py-2 px-3 font-display text-sm sm:text-base font-bold tracking-wider uppercase rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'gameplay'
                ? 'bg-amber-400 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            {t('tab_gameplay')}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sound'}
            data-testid="pause-tab-sound"
            onPointerDown={(e) => {
              e.preventDefault();
              setListeningAction(null);
              setActiveTab('sound');
            }}
            onClick={() => {
              setListeningAction(null);
              setActiveTab('sound');
            }}
            className={`py-2 px-3 font-display text-sm sm:text-base font-bold tracking-wider uppercase rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'sound'
                ? 'bg-amber-400 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            {t('tab_sound')}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'controls'}
            data-testid="pause-tab-controls"
            onPointerDown={(e) => {
              e.preventDefault();
              setActiveTab('controls');
            }}
            onClick={() => setActiveTab('controls')}
            className={`py-2 px-3 font-display text-sm sm:text-base font-bold tracking-wider uppercase rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'controls'
                ? 'bg-amber-400 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            {t('tab_controls')}
          </button>
        </div>

        {/* === GAMEPLAY TAB === */}
        {activeTab === 'gameplay' && (
          <div className="space-y-3 mb-6" data-testid="pause-panel-gameplay">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Mouse Sensitivity */}
              <div className="bg-slate-900/60 border border-white/10 rounded-lg px-4 py-3">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sensitivity-slider"
                    className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud"
                  >
                    {t('pause_sensitivity')}
                  </label>
                  <span
                    className="font-mono-hud text-sm font-bold text-white tabular-nums"
                    data-testid="sensitivity-value"
                  >
                    {sensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="sensitivity-slider"
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={sensitivity}
                  onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono-hud text-slate-400 mt-1 tabular-nums">
                  <span>0.20x</span>
                  <span>1.00x</span>
                  <span>2.50x</span>
                </div>
              </div>

              {/* Mobile Touch UI Mode Selector */}
              <div
                className={`flex flex-col justify-between border rounded-lg px-4 py-3 ${
                  matchMode === 'multiplayer'
                    ? 'bg-slate-900/30 border-white/5 opacity-65'
                    : 'bg-slate-900/60 border-white/10'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                    {t('pause_mobile_ui')}
                  </div>
                  <span className="text-[11px] font-mono-hud text-slate-400">
                    {matchMode === 'multiplayer'
                      ? t('pause_crossplay_locked')
                      : mobileControlsActive
                        ? t('pause_touch_hud_active')
                        : t('pause_desktop_hud_active')}
                  </span>
                </div>
                <div
                  className="grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-white/10 rounded-md"
                  role="group"
                  aria-label={t('pause_mobile_ui')}
                >
                  {(['auto', 'on', 'off'] as MobileUiMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={matchMode === 'multiplayer'}
                      data-testid={`mobile-ui-${mode}`}
                      onClick={() => {
                        if (matchMode === 'multiplayer') return;
                        onMobileUiModeChange(mode);
                      }}
                      className={`py-1.5 text-xs font-mono-hud font-bold uppercase rounded transition-colors whitespace-nowrap text-center ${
                        matchMode === 'multiplayer'
                          ? mobileUiMode === mode
                            ? 'bg-slate-800 text-slate-200 cursor-not-allowed'
                            : 'text-slate-500 cursor-not-allowed'
                          : mobileUiMode === mode
                            ? 'bg-amber-400 text-slate-950 font-extrabold cursor-pointer'
                            : 'text-slate-300 hover:text-white hover:bg-white/5 cursor-pointer'
                      }`}
                    >
                      {t(`pause_mobile_ui_${mode}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Toggles: Sniper / Hitbox / Aim Assist */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Toggle Sniper Option */}
              <button
                type="button"
                role="switch"
                aria-checked={toggleSniper}
                data-testid="toggle-sniper-button"
                onClick={() => onToggleSniperChange(!toggleSniper)}
                className="flex flex-col justify-between bg-slate-900/60 hover:bg-slate-900 border border-white/10 rounded-lg p-3.5 transition-colors cursor-pointer text-left"
              >
                <div>
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud mb-1">
                    {t('pause_toggle_sniper')}
                  </div>
                  <div className="text-xs text-slate-300">
                    {toggleSniper
                      ? t('pause_toggle_sniper_toggle')
                      : t('pause_toggle_sniper_hold')}
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between">
                  <span className="text-[11px] font-mono-hud text-slate-400 uppercase">State</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-mono-hud font-bold uppercase tracking-wider ${
                      toggleSniper
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 border border-white/10'
                    }`}
                  >
                    {toggleSniper ? t('status_on') : t('status_off')}
                  </span>
                </div>
              </button>

              {/* Toggle Hitbox Option */}
              <button
                type="button"
                role="switch"
                aria-checked={showHitboxes}
                data-testid="toggle-hitbox-button"
                onClick={() => onShowHitboxesChange(!showHitboxes)}
                className="flex flex-col justify-between bg-slate-900/60 hover:bg-slate-900 border border-white/10 rounded-lg p-3.5 transition-colors cursor-pointer text-left"
              >
                <div>
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud mb-1">
                    {t('pause_toggle_hitbox')}
                  </div>
                  <div className="text-xs text-slate-300">
                    {showHitboxes
                      ? t('pause_toggle_hitbox_visible')
                      : t('pause_toggle_hitbox_hidden')}
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between">
                  <span className="text-[11px] font-mono-hud text-slate-400 uppercase">State</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-mono-hud font-bold uppercase tracking-wider ${
                      showHitboxes
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 border border-white/10'
                    }`}
                  >
                    {showHitboxes ? t('status_on') : t('status_off')}
                  </span>
                </div>
              </button>

              {/* Toggle Aim Assist Option */}
              {(() => {
                const disabled = matchMode === 'multiplayer' && !mobileControlsActive;
                const effectiveAimAssist = disabled ? false : aimAssist;
                return (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={effectiveAimAssist}
                    disabled={disabled}
                    data-testid="toggle-aim-assist-button"
                    onClick={() => {
                      if (disabled) return;
                      onAimAssistChange(!aimAssist);
                    }}
                    className={`flex flex-col justify-between border rounded-lg p-3.5 transition-colors text-left ${
                      disabled
                        ? 'bg-slate-900/30 border-white/5 opacity-60 cursor-not-allowed'
                        : 'bg-slate-900/60 hover:bg-slate-900 border-white/10 cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud mb-1">
                        {t('pause_toggle_aimassist')}
                      </div>
                      <div className="text-xs text-slate-300">
                        {disabled
                          ? t('pause_aimassist_pc_blocked')
                          : effectiveAimAssist
                            ? t('pause_toggle_aimassist_on')
                            : t('pause_toggle_aimassist_off')}
                      </div>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between">
                      <span className="text-[11px] font-mono-hud text-slate-400 uppercase">State</span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-mono-hud font-bold uppercase tracking-wider ${
                          disabled
                            ? 'bg-slate-800 text-rose-300 border border-rose-500/30'
                            : effectiveAimAssist
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 border border-white/10'
                        }`}
                      >
                        {disabled
                          ? t('status_disabled')
                          : effectiveAimAssist
                            ? t('status_on')
                            : t('status_off')}
                      </span>
                    </div>
                  </button>
                );
              })()}
            </div>

            {/* Crosshair Customization Section */}
            <div
              data-testid="crosshair-settings-card"
              className="w-full flex flex-col gap-3 bg-slate-900/60 border border-white/10 rounded-lg p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-left">
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                    {t('crosshair_title')}
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {t(`crosshair_style_${crosshairSettings.style.replace('-', '_')}`)}
                  </div>
                </div>

                {/* Live Reticle Preview */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <div
                    data-testid="crosshair-preview"
                    className="relative w-11 h-11 rounded-lg bg-slate-950 border border-white/15 flex items-center justify-center overflow-hidden"
                    aria-hidden="true"
                  >
                    <div
                      className="w-1.5 h-1.5 rounded-full z-10"
                      style={{
                        backgroundColor: crosshairSettings.dotColor,
                        boxShadow: '0 0 3px rgba(0, 0, 0, 0.9)',
                      }}
                    />
                    {crosshairSettings.style === 'classic' && (
                      <>
                        <div className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2 bg-white/90" style={{ bottom: '26px' }} />
                        <div className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2 bg-white/90" style={{ top: '26px' }} />
                        <div className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2 bg-white/90" style={{ right: '26px' }} />
                        <div className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2 bg-white/90" style={{ left: '26px' }} />
                      </>
                    )}
                    {crosshairSettings.style === 't-shape' && (
                      <>
                        <div className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2 bg-white/90" style={{ top: '26px' }} />
                        <div className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2 bg-white/90" style={{ right: '26px' }} />
                        <div className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2 bg-white/90" style={{ left: '26px' }} />
                      </>
                    )}
                    {crosshairSettings.style === 'circle' && (
                      <div className="absolute w-5 h-5 rounded-full border-[1.5px] border-white/85" />
                    )}
                    {crosshairSettings.style === 'x-mark' && (
                      <svg viewBox="0 0 32 32" className="absolute inset-0 w-full h-full">
                        <g stroke="rgba(255,255,255,0.9)" strokeWidth="1.8" strokeLinecap="round">
                          <line x1="7" y1="7" x2="11" y2="11" />
                          <line x1="25" y1="7" x2="21" y2="11" />
                          <line x1="7" y1="25" x2="11" y2="21" />
                          <line x1="25" y1="25" x2="21" y2="21" />
                        </g>
                      </svg>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="crosshair-reset-button"
                    onClick={() => onCrosshairSettingsChange(DEFAULT_CROSSHAIR_SETTINGS)}
                    className="px-2.5 py-1 text-[11px] font-mono-hud font-bold uppercase rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 transition-colors cursor-pointer"
                  >
                    {t('crosshair_reset')}
                  </button>
                </div>
              </div>

              {/* Style Buttons */}
              <div>
                <div className="text-[10px] font-bold tracking-widest uppercase text-slate-400 font-mono-hud mb-1.5">
                  {t('crosshair_style_label')}
                </div>
                <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t('crosshair_style_label')}>
                  {CROSSHAIR_STYLES.map((st) => {
                    const active = crosshairSettings.style === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        data-testid={`crosshair-style-${st.id}`}
                        aria-pressed={active}
                        onClick={() => onCrosshairSettingsChange({ style: st.id })}
                        className={`py-1.5 px-1 text-xs font-mono-hud font-bold uppercase rounded border transition-colors cursor-pointer text-center truncate ${
                          active
                            ? 'bg-amber-400 border-amber-300 text-slate-950 font-extrabold'
                            : 'bg-slate-950 border-white/10 text-slate-300 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {t(st.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dot Color Swatches + Custom Color */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400 font-mono-hud">
                    {t('crosshair_dot_color')}
                  </span>
                  <span className="font-mono-hud text-[11px] text-slate-300 uppercase tabular-nums">
                    {crosshairSettings.dotColor}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label={t('crosshair_dot_color')}>
                  {CROSSHAIR_DOT_COLORS.map((preset) => {
                    const active =
                      crosshairSettings.dotColor.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`crosshair-color-${preset.id}`}
                        aria-label={`Set dot color ${preset.id}`}
                        aria-pressed={active}
                        onClick={() => onCrosshairSettingsChange({ dotColor: preset.hex })}
                        className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
                          active
                            ? 'border-amber-400 ring-2 ring-amber-400/75 scale-110 z-10'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    );
                  })}
                  <label
                    className="w-6 h-6 rounded-md border border-white/20 bg-slate-950 flex items-center justify-center cursor-pointer overflow-hidden hover:border-white/40"
                    title="Custom dot color"
                  >
                    <input
                      type="color"
                      data-testid="crosshair-color-custom"
                      value={crosshairSettings.dotColor}
                      onChange={(e) => onCrosshairSettingsChange({ dotColor: e.target.value })}
                      className="w-8 h-8 border-0 p-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Movement & Grapple Dynamic Spread Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-white/5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="crosshair-move-spread"
                      className="text-[10px] font-bold tracking-widest uppercase text-slate-300 font-mono-hud"
                    >
                      {t('crosshair_move_spread')}
                    </label>
                    <span className="font-mono-hud text-xs font-bold text-amber-300 tabular-nums">
                      {crosshairSettings.moveSpreadScale.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="crosshair-move-spread"
                    data-testid="crosshair-move-spread-slider"
                    type="range"
                    min={0}
                    max={2}
                    step={0.1}
                    value={crosshairSettings.moveSpreadScale}
                    onChange={(e) =>
                      onCrosshairSettingsChange({ moveSpreadScale: parseFloat(e.target.value) })
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="crosshair-grapple-spread"
                      className="text-[10px] font-bold tracking-widest uppercase text-slate-300 font-mono-hud"
                    >
                      {t('crosshair_grapple_spread')}
                    </label>
                    <span className="font-mono-hud text-xs font-bold text-sky-300 tabular-nums">
                      {crosshairSettings.grappleSpreadScale.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="crosshair-grapple-spread"
                    data-testid="crosshair-grapple-spread-slider"
                    type="range"
                    min={0}
                    max={2}
                    step={0.1}
                    value={crosshairSettings.grappleSpreadScale}
                    onChange={(e) =>
                      onCrosshairSettingsChange({
                        grappleSpreadScale: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Colors Grid: Character Color & Sniper & Map */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Character Color */}
              <div className="flex flex-col justify-between bg-slate-900/60 border border-white/10 rounded-lg p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                    {t('pause_player_color')}
                  </div>
                  <span
                    className="w-5 h-5 rounded border border-white/40 shadow-sm shrink-0"
                    style={{ backgroundColor: playerColorScheme.swatchHex }}
                    aria-hidden="true"
                  />
                </div>
                <div
                  className="font-display text-sm font-bold tracking-wide text-white uppercase mb-2 truncate"
                  data-testid="player-color-name"
                >
                  {playerColorScheme.name}
                </div>
                <div
                  className="grid grid-cols-6 gap-1"
                  role="group"
                  aria-label={t('pause_player_color')}
                >
                  {PLAYER_COLOR_SCHEMES.map((preset) => {
                    const takenBy = takenPlayerColors[preset.id];
                    const isTaken = Boolean(takenBy);
                    const isSelected = preset.id === playerColorId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isTaken}
                        data-testid={`player-color-${preset.id}`}
                        title={
                          isTaken
                            ? `${preset.name} (${t('pause_player_color_taken', { name: takenBy ?? '' })})`
                            : preset.name
                        }
                        aria-label={
                          isTaken
                            ? `${preset.name} - ${t('pause_player_color_taken', { name: takenBy ?? '' })}`
                            : preset.name
                        }
                        aria-pressed={isSelected}
                        onClick={() => {
                          if (isTaken) return;
                          onSelectPlayerColor(preset.id);
                        }}
                        className={`relative h-5 rounded-sm border flex items-center justify-center transition-transform ${
                          isTaken
                            ? 'border-slate-800 opacity-25 cursor-not-allowed'
                            : isSelected
                              ? 'border-amber-400 ring-2 ring-amber-400/80 scale-110 cursor-pointer z-10'
                              : 'border-white/20 hover:scale-105 cursor-pointer'
                        }`}
                        style={{ backgroundColor: preset.swatchHex }}
                      >
                        {isTaken && (
                          <X className="w-3 h-3 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sniper Color */}
              <div className="flex flex-col justify-between bg-slate-900/60 border border-white/10 rounded-lg p-3">
                <button
                  type="button"
                  data-testid="sniper-color-button"
                  onClick={onCycleSniperColor}
                  className="w-full flex items-center justify-between cursor-pointer group text-left mb-2"
                >
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 group-hover:text-amber-300 font-mono-hud transition-colors">
                    {t('pause_sniper_color')}
                  </div>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {colorScheme.swatches.map((hex, idx) => (
                      <span
                        key={idx}
                        className="w-3.5 h-3.5 rounded-sm border border-white/30"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
                <div
                  className="font-display text-sm font-bold tracking-wide text-white uppercase mb-2 truncate"
                  data-testid="sniper-color-name"
                >
                  {colorScheme.name}
                </div>
                <div
                  className="grid grid-cols-5 gap-1"
                  role="group"
                  aria-label={t('pause_sniper_color')}
                >
                  {SNIPER_COLOR_SCHEMES.map((preset) => {
                    const selected = preset.id === sniperColorId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`sniper-color-${preset.id}`}
                        title={preset.name}
                        aria-label={`Set sniper color to ${preset.name}`}
                        aria-pressed={selected}
                        onClick={() => onSelectSniperColor(preset.id)}
                        className={`h-5 rounded-sm border flex overflow-hidden transition-transform cursor-pointer ${
                          selected
                            ? 'border-amber-400 ring-2 ring-amber-400/80 scale-110 z-10'
                            : 'border-white/20 hover:scale-105'
                        }`}
                      >
                        <span className="flex-1 h-full" style={{ backgroundColor: preset.swatches[0] }} />
                        <span className="flex-1 h-full" style={{ backgroundColor: preset.swatches[1] }} />
                        <span className="flex-1 h-full" style={{ backgroundColor: preset.swatches[2] }} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Map Color */}
              <div className="flex flex-col justify-between bg-slate-900/60 border border-white/10 rounded-lg p-3">
                <button
                  type="button"
                  data-testid="change-map-color-button"
                  onClick={onCycleMapColor}
                  className="w-full flex items-center justify-between text-left cursor-pointer group mb-2"
                >
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-400 group-hover:text-amber-300 font-mono-hud transition-colors">
                    {t('pause_map_color')}
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                    style={{ backgroundColor: mapScheme.swatchHex }}
                  />
                </button>
                <div
                  className="font-display text-sm font-bold tracking-wide text-white uppercase mb-2 truncate"
                  data-testid="map-color-name"
                >
                  {mapScheme.name}{' '}
                  <span className="font-mono-hud text-xs text-slate-400 font-normal">
                    {mapScheme.hexLabel}
                  </span>
                </div>
                <div
                  className="grid grid-cols-6 gap-1"
                  role="group"
                  aria-label="Map color presets"
                >
                  {MAP_COLOR_SCHEMES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`map-color-${preset.id}`}
                      title={`${preset.name} (${preset.hexLabel})`}
                      aria-label={`Set map color to ${preset.name}`}
                      aria-pressed={preset.id === mapColorId}
                      onClick={() => onSelectMapColor(preset.id)}
                      className={`h-5 rounded-sm border transition-transform cursor-pointer ${
                        preset.id === mapColorId
                          ? 'border-amber-400 ring-2 ring-amber-400/80 scale-110 z-10'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset.swatchHex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Language Selector */}
            <div className="w-full bg-slate-900/60 border border-white/10 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                  <Globe className="w-3.5 h-3.5 text-sky-400" />
                  <span>{t('pause_language')}</span>
                </div>
                <span className="font-mono-hud text-xs font-bold text-amber-400">
                  {languages.find((l) => l.id === lang)?.name}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t('select_language')}>
                {languages.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    data-testid={`pause-lang-${l.id}`}
                    onClick={() => setLang(l.id)}
                    className={`py-1.5 text-xs font-mono-hud font-bold uppercase rounded border transition-colors cursor-pointer text-center ${
                      lang === l.id
                        ? 'bg-amber-400 border-amber-300 text-slate-950 font-extrabold shadow-sm'
                        : 'bg-slate-950 border-white/10 text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                    title={l.name}
                  >
                    {l.flag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* === SOUND TAB === */}
        {activeTab === 'sound' && (
          <div className="space-y-4 mb-6" data-testid="pause-panel-sound">
            <div className="bg-slate-900/60 border border-white/10 rounded-lg p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sound-master-slider"
                    className="text-xs font-bold tracking-widest uppercase text-sky-400 font-mono-hud"
                  >
                    {t('sound_master')}
                  </label>
                  <span
                    className="font-mono-hud text-sm font-bold text-white tabular-nums"
                    data-testid="sound-master-value"
                  >
                    {Math.round(soundSettings.master * 100)}%
                  </span>
                </div>
                <input
                  id="sound-master-slider"
                  data-testid="sound-master-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={soundSettings.master}
                  onChange={(e) =>
                    onSoundSettingsChange({ master: parseFloat(e.target.value) })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="border-t border-white/10 pt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sound-sniper-slider"
                    className="text-xs font-bold tracking-widest uppercase text-sky-400 font-mono-hud"
                  >
                    {t('sound_sniper')}
                  </label>
                  <span
                    className="font-mono-hud text-sm font-bold text-white tabular-nums"
                    data-testid="sound-sniper-value"
                  >
                    {Math.round(soundSettings.sniper * 100)}%
                  </span>
                </div>
                <input
                  id="sound-sniper-slider"
                  data-testid="sound-sniper-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={soundSettings.sniper}
                  onChange={(e) =>
                    onSoundSettingsChange({ sniper: parseFloat(e.target.value) })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="border-t border-white/10 pt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sound-game-slider"
                    className="text-xs font-bold tracking-widest uppercase text-sky-400 font-mono-hud"
                  >
                    {t('sound_game')}
                  </label>
                  <span
                    className="font-mono-hud text-sm font-bold text-white tabular-nums"
                    data-testid="sound-game-value"
                  >
                    {Math.round(soundSettings.game * 100)}%
                  </span>
                </div>
                <input
                  id="sound-game-slider"
                  data-testid="sound-game-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={soundSettings.game}
                  onChange={(e) =>
                    onSoundSettingsChange({ game: parseFloat(e.target.value) })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            <button
              type="button"
              data-testid="sound-mute-button"
              onClick={onToggleMute}
              className="w-full flex items-center justify-between bg-slate-900/60 hover:bg-slate-900 border border-white/10 rounded-lg px-4 py-3 transition-colors cursor-pointer"
            >
              <span className="text-xs font-bold tracking-widest uppercase text-slate-300 font-mono-hud">
                {muted ? t('sound_unmute') : t('sound_mute')}
              </span>
              <span
                className={`px-3 py-1 rounded text-xs font-mono-hud font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                  muted
                    ? 'bg-rose-500/90 text-white'
                    : 'bg-slate-800 text-sky-300 border border-white/10'
                }`}
              >
                {muted ? t('status_muted') : t('status_active')}
              </span>
            </button>
          </div>
        )}

        {/* === CONTROLS TAB === */}
        {activeTab === 'controls' && (
          <div className="mb-6 space-y-3" data-testid="pause-panel-controls">
            <div className="max-h-72 overflow-y-auto border border-white/10 rounded-lg bg-slate-950/90">
              <table className="w-full text-left border-collapse" data-testid="controls-table">
                <thead className="sticky top-0 bg-slate-900 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-4 text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                      {t('controls_header_action')}
                    </th>
                    <th className="py-2.5 px-4 text-[11px] font-bold tracking-widest uppercase text-slate-400 font-mono-hud">
                      {t('controls_header_category')}
                    </th>
                    <th className="py-2.5 px-4 text-right text-[11px] font-bold tracking-widest uppercase text-sky-400 font-mono-hud">
                      {t('controls_header_key')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono-hud">
                  {CONTROL_ACTION_LIST.map((item) => {
                    const isListening = listeningAction === item.action;
                    return (
                      <tr key={item.action} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-2.5 px-4 text-sm font-sans font-medium text-slate-100">
                          {t(`action_${item.action}`) !== `action_${item.action}`
                            ? t(`action_${item.action}`)
                            : item.label}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-400">
                          {t(`controls_group_${item.group.toLowerCase()}`) !==
                          `controls_group_${item.group.toLowerCase()}`
                            ? t(`controls_group_${item.group.toLowerCase()}`)
                            : item.group}
                        </td>
                        <td className="py-2 px-4 text-right">
                          <button
                            type="button"
                            data-testid={`bind-${item.action}`}
                            onClick={() =>
                              setListeningAction(isListening ? null : item.action)
                            }
                            className={`min-w-[96px] py-1 px-3 rounded text-xs font-mono-hud font-bold uppercase tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isListening
                                ? 'bg-amber-400 text-slate-950 shadow-sm'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/15'
                            }`}
                          >
                            {isListening
                              ? t('controls_press_key')
                              : formatControlCode(controls[item.action])}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs text-slate-400 font-mono-hud">
              <span>
                {listeningAction
                  ? t('controls_listening_hint')
                  : t('controls_rebind_click_hint')}
              </span>
              <button
                type="button"
                data-testid="reset-controls-button"
                onClick={() => {
                  setListeningAction(null);
                  onResetControls();
                }}
                className="py-1.5 px-3 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold rounded-md border border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('btn_reset_controls')}
              </button>
            </div>
          </div>
        )}

        {/* Modal Action Footer */}
        <div className="flex flex-col gap-2.5 pt-3 border-t border-white/10">
          <button
            type="button"
            data-testid="pause-resume-button"
            onPointerDown={(e) => {
              e.preventDefault();
              onResume();
            }}
            onClick={onResume}
            className="w-full py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-lg transition-colors cursor-pointer shadow-md"
          >
            {t('btn_resume')}
          </button>
          {matchMode === 'multiplayer' ? (
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-rose-300 font-display text-lg font-bold tracking-wider uppercase rounded-lg border border-white/10 transition-colors cursor-pointer"
            >
              {t('btn_leave_room')}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="pause-restart-button"
                onClick={onRestart}
                className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-slate-100 font-display text-lg font-bold tracking-wider uppercase rounded-lg border border-white/15 transition-colors cursor-pointer"
              >
                {t('btn_restart')}
              </button>
              <button
                type="button"
                data-testid="pause-return-title-button"
                onClick={onTitle}
                className="py-2.5 px-4 bg-slate-900/60 hover:bg-slate-800 text-slate-300 font-display text-lg font-bold tracking-wider uppercase rounded-lg border border-white/10 transition-colors cursor-pointer"
              >
                {t('btn_return_title')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface RespawnModalProps {
  hud: HudSnapshot;
  onRespawn: () => void;
  onTitle: () => void;
}

export const RespawnModal: React.FC<RespawnModalProps> = ({
  hud,
  onRespawn,
  onTitle,
}) => {
  const { t } = useLanguage();
  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;
  const isMultiplayer = hud.matchMode === 'multiplayer';
  const totalDelay = 3.0;
  const respawnReady = hud.respawnCooldown <= 0;
  const progressPct = Math.max(
    0,
    Math.min(100, ((totalDelay - hud.respawnCooldown) / totalDelay) * 100)
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="respawn-title"
        className="w-full max-w-lg bg-slate-950/95 border border-white/10 rounded-xl p-7 sm:p-8 shadow-2xl animate-hud-pop"
      >
        <div className="text-xs font-bold tracking-widest uppercase mb-1 text-rose-400 font-mono-hud">
          {t('respawn_eliminated')}
        </div>
        <h2
          id="respawn-title"
          className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide text-white uppercase mb-4"
        >
          {respawnReady ? t('respawn_ready_title') : t('respawn_recharging_title')}
        </h2>

        {hud.lastKillerName && (
          <div
            data-testid="respawn-killer"
            className="mb-5 flex items-center justify-between gap-3 bg-rose-950/40 border border-rose-500/30 rounded-lg px-4 py-3"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-widest text-rose-300 font-mono-hud">
                {t('respawn_killed_by')}
              </div>
              <div
                data-testid="respawn-killer-name"
                className="font-display text-2xl font-extrabold tracking-wide text-white truncate"
              >
                {hud.lastKillerName}
              </div>
            </div>
            {(hud.lastKillerHeadshot || hud.lastKillerGrapple || hud.lastKillerAirshot) && (
              <div className="flex items-center gap-1.5 shrink-0 font-mono-hud text-xs font-bold tracking-wider">
                {hud.lastKillerHeadshot && (
                  <span className="px-2 py-1 rounded-sm bg-amber-400/20 border border-amber-400/40 text-amber-300">
                    HS
                  </span>
                )}
                {(hud.lastKillerGrapple || hud.lastKillerAirshot) && (
                  <span className="px-2 py-1 rounded-sm bg-sky-400/20 border border-sky-400/40 text-sky-300">
                    {hud.lastKillerGrapple ? 'HOOK' : 'AIR'}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Respawn Time Bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs font-mono-hud mb-1.5">
            <span className="uppercase tracking-wider text-slate-400">
              {t('respawn_timer_label')}
            </span>
            <span
              className={`font-bold tabular-nums ${respawnReady ? 'text-sky-300' : 'text-amber-300'}`}
              data-testid="respawn-timer"
            >
              {respawnReady ? t('respawn_timer_ready') : `${hud.respawnCooldown.toFixed(1)}s`}
            </span>
          </div>
          <div className="h-2 w-full bg-slate-900 border border-white/10 rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${progressPct}%`,
                backgroundColor: respawnReady ? '#38bdf8' : '#f59e0b',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-slate-900/60 border border-white/10 rounded-lg p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono-hud">
              {t('hud_kills')}
            </div>
            <div className="font-mono-hud text-2xl font-bold text-white mt-1 tabular-nums">
              {hud.eliminations}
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

        <div className="flex items-center gap-3">
          {isMultiplayer ? (
            <div className="flex-1 py-3 px-5 bg-slate-900 text-sky-300 border border-white/10 font-display text-lg font-bold tracking-wider uppercase rounded-lg text-center">
              {respawnReady
                ? t('respawn_redeploying')
                : t('respawn_auto_redeploy', { s: hud.respawnCooldown.toFixed(1) })}
            </div>
          ) : (
            <button
              type="button"
              data-start="true"
              data-respawn="true"
              disabled={!respawnReady}
              onClick={onRespawn}
              className={`flex-1 py-3 px-5 font-display text-lg font-bold tracking-wider uppercase rounded-lg transition-all ${
                respawnReady
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-md'
                  : 'bg-slate-900 text-slate-500 border border-white/5 cursor-not-allowed'
              }`}
            >
              {respawnReady ? t('btn_respawn') : t('respawn_in', { s: hud.respawnCooldown.toFixed(1) })}
            </button>
          )}
          <button
            type="button"
            onClick={onTitle}
            className="py-3 px-5 bg-slate-900 hover:bg-slate-800 text-slate-100 font-display text-lg font-bold tracking-wider uppercase rounded-lg border border-white/15 transition-colors cursor-pointer"
          >
            {isMultiplayer ? t('btn_leave_room') : t('btn_title')}
          </button>
        </div>
      </div>
    </div>
  );
};
