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

interface PauseModalProps {
  matchMode?: 'singleplayer' | 'multiplayer';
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 md:p-6"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-lg p-5 sm:p-7 shadow-2xl animate-hud-pop max-h-[92vh] overflow-y-auto touch-pan-y"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2
              id="pause-title"
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white uppercase"
            >
              {matchMode === 'multiplayer' ? t('pause_settings') : t('pause_title')}
            </h2>
            <span className="text-xs font-mono-hud text-slate-400">
              {matchMode === 'multiplayer'
                ? 'Live match · Tap X or Resume to play'
                : `Tap X or Esc / ${formatControlCode(controls.pause)} to resume`}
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
            className="w-10 h-10 flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-600 text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Buttons: Gameplay · Sound · Controls */}
        <div
          role="tablist"
          aria-label="Pause settings sections"
          className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950/90 border border-slate-800 rounded-md mb-5"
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
            className={`py-2 px-3 font-display text-base font-bold tracking-wider uppercase rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'gameplay'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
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
            className={`py-2 px-3 font-display text-base font-bold tracking-wider uppercase rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'sound'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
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
            className={`py-2 px-3 font-display text-base font-bold tracking-wider uppercase rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'controls'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            {t('tab_controls')}
          </button>
        </div>

        {/* === GAMEPLAY TAB === */}
        {activeTab === 'gameplay' && (
          <div className="space-y-2.5 mb-4" data-testid="pause-panel-gameplay">
            {/* Mouse Sensitivity */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-md px-3.5 py-3">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="sensitivity-slider"
                  className="text-xs font-bold tracking-widest uppercase text-sky-300"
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
              <div className="flex justify-between text-[11px] font-mono-hud text-slate-400 mt-0.5 tabular-nums">
                <span>0.20x</span>
                <span>1.00x</span>
                <span>2.50x</span>
              </div>
            </div>

            {/* Toggle Sniper Option */}
            <button
              type="button"
              role="switch"
              aria-checked={toggleSniper}
              data-testid="toggle-sniper-button"
              onClick={() => onToggleSniperChange(!toggleSniper)}
              className="w-full flex items-center justify-between bg-slate-950/80 hover:bg-slate-800/90 border border-slate-700 rounded-md px-3.5 py-2 transition-colors cursor-pointer"
            >
              <div className="text-left">
                <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                  {t('pause_toggle_sniper')}
                </div>
                <div className="text-xs font-semibold text-white">
                  {toggleSniper
                    ? t('pause_toggle_sniper_toggle')
                    : t('pause_toggle_sniper_hold')}
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-mono-hud font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                  toggleSniper
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 border border-slate-600'
                }`}
              >
                {toggleSniper ? 'On' : 'Off'}
              </span>
            </button>

            {/* Toggle Hitbox Option */}
            <button
              type="button"
              role="switch"
              aria-checked={showHitboxes}
              data-testid="toggle-hitbox-button"
              onClick={() => onShowHitboxesChange(!showHitboxes)}
              className="w-full flex items-center justify-between bg-slate-950/80 hover:bg-slate-800/90 border border-slate-700 rounded-md px-3.5 py-2 transition-colors cursor-pointer"
            >
              <div className="text-left">
                <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                  {t('pause_toggle_hitbox')}
                </div>
                <div className="text-xs font-semibold text-white">
                  {showHitboxes
                    ? t('pause_toggle_hitbox_visible')
                    : t('pause_toggle_hitbox_hidden')}
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-mono-hud font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                  showHitboxes
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 border border-slate-600'
                }`}
              >
                {showHitboxes ? 'On' : 'Off'}
              </span>
            </button>

            {/* Toggle Aim Assist Option */}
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
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (disabled) return;
                    onAimAssistChange(!aimAssist);
                  }}
                  onClick={() => {
                    if (disabled) return;
                    onAimAssistChange(!aimAssist);
                  }}
                  className={`w-full flex items-center justify-between border rounded-md px-3.5 py-2 transition-colors ${
                    disabled
                      ? 'bg-slate-950/45 border-slate-800 opacity-55 cursor-not-allowed'
                      : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-700 cursor-pointer'
                  }`}
                >
                  <div className="text-left">
                    <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                      {t('pause_toggle_aimassist')}
                    </div>
                    <div className="text-xs font-semibold text-white">
                      {disabled
                        ? 'Deactivated on PC Multiplayer · Raw mouse aim enforced'
                        : effectiveAimAssist
                          ? t('pause_toggle_aimassist_on')
                          : t('pause_toggle_aimassist_off')}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded text-xs font-mono-hud font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                      disabled
                        ? 'bg-slate-900 text-rose-300 border border-rose-500/40'
                        : effectiveAimAssist
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 border border-slate-600'
                    }`}
                  >
                    {disabled ? 'Disabled' : effectiveAimAssist ? 'On' : 'Off'}
                  </span>
                </button>
              );
            })()}

            {/* Mobile Touch UI Mode Selector */}
            <div
              className={`w-full flex items-center justify-between gap-3 border rounded-md px-3.5 py-2 ${
                matchMode === 'multiplayer'
                  ? 'bg-slate-950/45 border-slate-800 opacity-65'
                  : 'bg-slate-950/80 border-slate-700'
              }`}
            >
              <div className="text-left min-w-0">
                <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                  {t('pause_mobile_ui')}
                </div>
                <div className="text-xs font-semibold text-slate-200 truncate">
                  {matchMode === 'multiplayer'
                    ? 'Locked in Multiplayer · Crossplay disabled'
                    : mobileControlsActive
                      ? 'Touch HUD Active'
                      : 'Desktop HUD Active'}
                </div>
              </div>
              <div
                className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-700 rounded shrink-0"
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
                    className={`px-2.5 py-1 text-xs font-mono-hud font-bold uppercase rounded transition-colors whitespace-nowrap shrink-0 ${
                      matchMode === 'multiplayer'
                        ? mobileUiMode === mode
                          ? 'bg-slate-700 text-slate-200 cursor-not-allowed'
                          : 'text-slate-500 cursor-not-allowed'
                        : mobileUiMode === mode
                          ? 'bg-amber-500 text-slate-950 cursor-pointer'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer'
                    }`}
                  >
                    {t(`pause_mobile_ui_${mode}`)}
                  </button>
                ))}
              </div>
            </div>



            {/* Character Color Option (18 colors, unique per multiplayer room) */}
            <div className="w-full flex flex-col gap-2.5 bg-slate-950/80 border border-slate-700 rounded-md px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-left">
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                    {t('pause_player_color')}
                  </div>
                  <div
                    className="font-display text-lg font-bold tracking-wide text-white uppercase leading-tight flex items-center gap-2"
                    data-testid="player-color-name"
                  >
                    <span>{playerColorScheme.name}</span>
                  </div>
                </div>
                <span
                  className="w-6 h-6 rounded border-2 border-white/80 shadow-sm shrink-0"
                  style={{ backgroundColor: playerColorScheme.swatchHex }}
                  aria-hidden="true"
                />
              </div>

              <div
                className="grid grid-cols-9 gap-1.5"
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
                          ? `${preset.name} (${t('pause_player_color_taken', { player: takenBy ?? '' })})`
                          : preset.name
                      }
                      aria-label={
                        isTaken
                          ? `${preset.name} - ${t('pause_player_color_taken', { player: takenBy ?? '' })}`
                          : preset.name
                      }
                      aria-pressed={isSelected}
                      onClick={() => {
                        if (isTaken) return;
                        onSelectPlayerColor(preset.id);
                      }}
                      className={`relative h-6 rounded-sm border flex items-center justify-center transition-transform ${
                        isTaken
                          ? 'border-slate-700 opacity-35 cursor-not-allowed'
                          : isSelected
                            ? 'border-amber-400 ring-2 ring-amber-400/75 scale-110 cursor-pointer z-10'
                            : 'border-slate-500/80 hover:scale-105 cursor-pointer'
                      }`}
                      style={{ backgroundColor: preset.swatchHex }}
                    >
                      {isTaken && (
                        <X className="w-3.5 h-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sniper Color Option */}
            <div className="w-full flex flex-col gap-2 bg-slate-950/80 border border-slate-700 rounded-md px-3.5 py-2.5">
              <button
                type="button"
                data-testid="sniper-color-button"
                onClick={onCycleSniperColor}
                className="w-full flex items-center justify-between cursor-pointer group"
              >
                <div className="text-left">
                  <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300 group-hover:text-amber-300 transition-colors">
                    {t('pause_sniper_color')}
                  </div>
                  <div
                    className="font-display text-lg font-bold tracking-wide text-white uppercase leading-tight"
                    data-testid="sniper-color-name"
                  >
                    {colorScheme.name}
                  </div>
                </div>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {colorScheme.swatches.map((hex, idx) => (
                    <span
                      key={idx}
                      className="w-5 h-5 rounded-sm border border-slate-500/70"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
              <div
                className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 pt-0.5"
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
                          ? 'border-amber-400 ring-2 ring-amber-400/70 scale-110 z-10'
                          : 'border-slate-600/80 hover:scale-105'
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

            {/* Change Map Color Option */}
            <div className="w-full flex items-center justify-between gap-3 bg-slate-950/80 border border-slate-700 rounded-md px-3.5 py-2">
              <button
                type="button"
                data-testid="change-map-color-button"
                onClick={onCycleMapColor}
                className="flex-1 text-left cursor-pointer group"
              >
                <div className="text-[11px] font-bold tracking-widest uppercase text-sky-300 group-hover:text-amber-300 transition-colors">
                  {t('pause_map_color')}
                </div>
                <div
                  className="font-display text-lg font-bold tracking-wide text-white uppercase leading-tight"
                  data-testid="map-color-name"
                >
                  {mapScheme.name}{' '}
                  <span className="font-mono-hud text-xs text-slate-400 font-normal">
                    {mapScheme.hexLabel}
                  </span>
                </div>
              </button>
              <div
                className="flex items-center gap-1.5 shrink-0"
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
                    className={`w-5 h-5 rounded-sm border transition-transform cursor-pointer ${
                      preset.id === mapColorId
                        ? 'border-amber-400 ring-2 ring-amber-400/60 scale-110'
                        : 'border-slate-500/70 hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.swatchHex }}
                  />
                ))}
              </div>
            </div>

            {/* Game Language Option */}
            <div className="w-full flex flex-col gap-2 bg-slate-950/80 border border-slate-700 rounded-md p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase text-sky-300">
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
                        ? 'bg-amber-500 border-amber-400 text-slate-950 shadow-sm'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800'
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
          <div className="space-y-3.5 mb-6" data-testid="pause-panel-sound">
            {/* Master Sound */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-md p-4 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sound-master-slider"
                    className="text-xs font-bold tracking-widest uppercase text-sky-300"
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

              <div className="border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sound-sniper-slider"
                    className="text-xs font-bold tracking-widest uppercase text-sky-300"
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

              <div className="border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="sound-game-slider"
                    className="text-xs font-bold tracking-widest uppercase text-sky-300"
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
              className="w-full flex items-center justify-between bg-slate-950/80 hover:bg-slate-800/90 border border-slate-700 rounded-md px-4 py-2.5 transition-colors cursor-pointer"
            >
              <span className="text-xs font-bold tracking-widest uppercase text-slate-300">
                {muted ? t('sound_unmute') : t('sound_mute')}
              </span>
              <span
                className={`px-3 py-1 rounded text-xs font-mono-hud font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                  muted
                    ? 'bg-red-500/90 text-white'
                    : 'bg-slate-800 text-sky-300 border border-slate-600'
                }`}
              >
                {muted ? 'Muted' : 'Active'}
              </span>
            </button>
          </div>
        )}

        {/* === CONTROLS TAB === */}
        {activeTab === 'controls' && (
          <div className="mb-6" data-testid="pause-panel-controls">
            <div className="max-h-60 overflow-y-auto border border-slate-800 rounded-md bg-slate-950/85">
              <table className="w-full text-left border-collapse" data-testid="controls-table">
                <thead className="sticky top-0 bg-slate-900 border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-3 text-[11px] font-bold tracking-widest uppercase text-sky-300">
                      Action
                    </th>
                    <th className="py-2 px-3 text-[11px] font-bold tracking-widest uppercase text-slate-400">
                      Category
                    </th>
                    <th className="py-2 px-3 text-right text-[11px] font-bold tracking-widest uppercase text-sky-300">
                      Key / Button
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {CONTROL_ACTION_LIST.map((item) => {
                    const isListening = listeningAction === item.action;
                    return (
                      <tr key={item.action} className="hover:bg-slate-900/60">
                        <td className="py-2 px-3 text-sm font-medium text-slate-100">
                          {item.label}
                        </td>
                        <td className="py-2 px-3 text-xs text-slate-400">
                          {item.group}
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <button
                            type="button"
                            data-testid={`bind-${item.action}`}
                            onClick={() =>
                              setListeningAction(isListening ? null : item.action)
                            }
                            className={`min-w-[92px] py-1 px-2.5 rounded text-xs font-mono-hud font-bold uppercase tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isListening
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600'
                            }`}
                          >
                            {isListening
                              ? 'Press Key...'
                              : formatControlCode(controls[item.action])}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between mt-2.5 gap-3">
              <span className="text-xs text-slate-400">
                {listeningAction
                  ? 'Press any key or mouse button (Esc cancels)'
                  : 'Click a key button to change controls mid-game'}
              </span>
              <button
                type="button"
                data-testid="reset-controls-button"
                onClick={() => {
                  setListeningAction(null);
                  onResetControls();
                }}
                className="py-1.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded border border-slate-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('btn_reset_controls')}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="pause-resume-button"
            onPointerDown={(e) => {
              e.preventDefault();
              onResume();
            }}
            onClick={onResume}
            className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-colors cursor-pointer"
          >
            {t('btn_resume')}
          </button>
          {matchMode === 'multiplayer' ? (
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-2.5 px-4 bg-slate-800/80 hover:bg-slate-800 text-rose-300 font-display text-lg font-bold tracking-wider uppercase rounded-md border border-slate-700 transition-colors cursor-pointer"
            >
              {t('btn_leave_room')}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="pause-restart-button"
                onClick={onRestart}
                className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-lg font-bold tracking-wider uppercase rounded-md border border-slate-600 transition-colors cursor-pointer"
              >
                {t('btn_restart')}
              </button>
              <button
                type="button"
                data-testid="pause-return-title-button"
                onClick={onTitle}
                className="py-2.5 px-4 bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-display text-lg font-bold tracking-wider uppercase rounded-md border border-slate-700 transition-colors cursor-pointer"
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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="respawn-title"
        className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-lg p-8 shadow-2xl animate-hud-pop"
      >
        <div className="text-xs font-bold tracking-widest uppercase mb-1 text-red-400">
          {t('respawn_eliminated')}
        </div>
        <h2
          id="respawn-title"
          className="font-display text-5xl font-extrabold tracking-wide text-white uppercase mb-4"
        >
          {respawnReady ? 'Ready to Redeploy' : 'Recharging Drop Pod'}
        </h2>

        {hud.lastKillerName && (
          <div
            data-testid="respawn-killer"
            className="mb-5 flex items-center justify-between gap-3 bg-rose-950/35 border border-rose-500/40 rounded-md px-4 py-3"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-widest text-rose-300">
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
                  <span className="px-2 py-1 rounded-sm bg-amber-500/20 border border-amber-400/50 text-amber-300">
                    HS
                  </span>
                )}
                {(hud.lastKillerGrapple || hud.lastKillerAirshot) && (
                  <span className="px-2 py-1 rounded-sm bg-sky-500/20 border border-sky-400/50 text-sky-300">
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
              Respawn Timer
            </span>
            <span
              className={respawnReady ? 'text-sky-300 font-bold' : 'text-amber-300 font-bold'}
              data-testid="respawn-timer"
            >
              {respawnReady ? 'READY' : `${hud.respawnCooldown.toFixed(1)}s`}
            </span>
          </div>
          <div className="h-2 w-full bg-slate-950 border border-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${progressPct}%`,
                backgroundColor: respawnReady ? '#38bdf8' : '#f59e0b',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-7">
          <div className="bg-slate-950/80 border border-slate-800 rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              {t('hud_kills')}
            </div>
            <div className="font-mono-hud text-2xl font-bold text-white mt-1">
              {hud.eliminations}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              {t('results_headshots')}
            </div>
            <div className="font-mono-hud text-2xl font-bold text-amber-400 mt-1">
              {hud.headshots}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              {t('results_accuracy')}
            </div>
            <div className="font-mono-hud text-2xl font-bold text-sky-300 mt-1">
              {accuracy}%
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isMultiplayer ? (
            <div className="flex-1 py-3.5 px-5 bg-slate-800 text-sky-300 border border-slate-700 font-display text-xl font-bold tracking-wider uppercase rounded-md text-center">
              {respawnReady
                ? 'Redeploying...'
                : `Auto-Redeploy (${hud.respawnCooldown.toFixed(1)}s)`}
            </div>
          ) : (
            <button
              type="button"
              data-start="true"
              data-respawn="true"
              disabled={!respawnReady}
              onClick={onRespawn}
              className={`flex-1 py-3.5 px-5 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-all ${
                respawnReady
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
              }`}
            >
              {respawnReady ? t('btn_respawn') : t('respawn_in', { s: hud.respawnCooldown.toFixed(1) })}
            </button>
          )}
          <button
            type="button"
            onClick={onTitle}
            className="py-3.5 px-5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xl font-bold tracking-wider uppercase rounded-md border border-slate-600 transition-colors cursor-pointer"
          >
            {isMultiplayer ? t('btn_leave_room') : t('btn_title')}
          </button>
        </div>
      </div>
    </div>
  );
};
