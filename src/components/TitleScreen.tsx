import React from 'react';
import { Globe, Layers, Settings, BookOpen } from 'lucide-react';
import { useLanguage } from '../game/LanguageContext';
import { ARENA_MAP_PRESETS, ArenaMapId } from '../game/types';

interface TitleScreenProps {
  selectedMapId: ArenaMapId;
  onSelectMap: (mapId: ArenaMapId) => void;
  onStartSingleplayer: () => void;
  onOpenMultiplayer: () => void;
  onOpenTutorial: () => void;
  onOpenSettings?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedMapId,
  onSelectMap,
  onStartSingleplayer,
  onOpenMultiplayer,
  onOpenTutorial,
  onOpenSettings,
}) => {
  const { lang, setLang, t, languages } = useLanguage();

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-10 md:p-14 pointer-events-none overflow-y-auto"
      style={{
        background:
          'linear-gradient(90deg, rgba(9, 14, 24, 0.84) 0%, rgba(9, 14, 24, 0.52) 34%, rgba(9, 14, 24, 0.08) 64%, rgba(9, 14, 24, 0) 100%)',
      }}
    >
      {/* Top Header: Emblem on Left, Settings & Language Switcher on Right */}
      <div className="flex items-center justify-between w-full pointer-events-auto">
        <div className="flex items-center">
          <svg
            viewBox="0 0 40 40"
            className="w-8 h-8 shrink-0 drop-shadow-[0_2px_8px_rgba(9,14,24,0.7)]"
            aria-hidden="true"
          >
            <polygon
              points="20,2 37,11 37,29 20,38 3,29 3,11"
              fill="#0b1220"
              stroke="#38bdf8"
              strokeWidth="2.4"
            />
            <path d="M20 8 L28 20 L20 17 L12 20 Z" fill="#f59e0b" />
            <circle cx="20" cy="24" r="3.2" fill="#f8fafc" />
            <line
              x1="20"
              y1="27.2"
              x2="20"
              y2="34.5"
              stroke="#38bdf8"
              strokeWidth="2.2"
            />
          </svg>
        </div>

        <div className="flex items-center gap-2">
          {onOpenSettings && (
            <button
              type="button"
              data-testid="title-settings-button"
              aria-label={t('pause_settings')}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onOpenSettings();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onOpenSettings();
              }}
              className="p-1.5 sm:px-2.5 sm:py-1.5 bg-slate-950/80 border border-white/20 rounded-md text-sky-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer flex items-center gap-1.5 backdrop-blur-md shadow-lg"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline text-[11px] font-mono-hud font-bold uppercase tracking-wider text-slate-200">
                {t('pause_settings')}
              </span>
            </button>
          )}

          {/* Language Options Switcher */}
          <div
            role="group"
            aria-label={t('select_language')}
            className="flex items-center gap-1 bg-slate-950/80 border border-white/20 rounded-md p-1 backdrop-blur-md shadow-lg"
          >
          <Globe className="w-3.5 h-3.5 text-sky-400 mx-1 shrink-0" aria-hidden="true" />
          {languages.map((l) => (
            <button
              key={l.id}
              type="button"
              data-testid={`title-lang-${l.id}`}
              onClick={() => setLang(l.id)}
              className={`px-2 py-1 text-[11px] font-mono-hud font-bold rounded uppercase transition-colors cursor-pointer ${
                lang === l.id
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
              title={l.name}
            >
              {l.flag}
            </button>
          ))}
        </div>
      </div>
    </div>

      {/* Left-Rail Command Menu */}
      <div className="w-full max-w-[330px] sm:max-w-[360px] my-auto pointer-events-auto">
        <div className="flex items-center gap-2.5 mb-2" aria-hidden="true">
          <svg viewBox="0 0 18 16" className="w-4 h-3.5 shrink-0">
            <path d="M0 8 L16 1 L16 15 Z" fill="#f59e0b" />
          </svg>
          <span className="h-[2px] w-24 bg-sky-400/90" />
        </div>

        <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-extrabold tracking-[0.06em] uppercase text-slate-50 leading-[0.9] hud-text-shadow select-none">
          SKYHOOK
        </h1>

        <div
          className="mt-4 mb-4 h-px w-full bg-gradient-to-r from-white/25 via-white/10 to-transparent"
          aria-hidden="true"
        />

        {/* Pre-Match Arena Map Selector (Maps A / B / C) */}
        <div
          role="group"
          aria-label={t('map_select_label')}
          data-testid="title-map-selector"
          className="mb-4 rounded-sm bg-slate-950/78 border border-white/15 p-3 backdrop-blur-md shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="flex items-center gap-1.5 text-[11px] font-mono-hud font-bold uppercase tracking-widest text-sky-300">
              <Layers className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              {t('map_select_label')}
            </span>
            <span className="text-[11px] font-mono-hud font-bold uppercase text-amber-300">
              {`MAP ${selectedMapId.toUpperCase()} · ${t(`map_${selectedMapId}_name`)}`}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {ARENA_MAP_PRESETS.map((preset) => {
              const active = selectedMapId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`title-map-${preset.id}`}
                  aria-pressed={active}
                  onClick={() => onSelectMap(preset.id)}
                  className={`px-2 py-2 rounded-sm border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-400 border-sky-300 text-slate-950 shadow-sm'
                      : 'bg-slate-900/85 hover:bg-slate-800 border-white/15 text-slate-200'
                  }`}
                >
                  <div className="font-mono-hud text-[11px] font-extrabold uppercase tracking-wider leading-tight">
                    {`MAP ${preset.letter}`}
                  </div>
                  <div
                    className={`text-[11px] font-bold truncate mt-0.5 ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {t(preset.nameKey)}
                  </div>
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-[11px] text-slate-300/90 leading-snug">
            {t(`map_${selectedMapId}_desc`)}
          </p>
        </div>

        <nav aria-label={t('title_gamemodes')} className="flex flex-col gap-3">
          <button
            type="button"
            data-start="true"
            data-testid="singleplayer-mode-button"
            onClick={onStartSingleplayer}
            className="group w-full px-6 py-4 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-display text-2xl font-bold tracking-[0.09em] uppercase rounded-sm shadow-lg transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 cursor-pointer flex items-center justify-between"
          >
            <span>{t('title_singleplayer')}</span>
            <svg
              viewBox="0 0 20 20"
              className="w-5 h-5 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 10H15M15 10L10.5 5.5M15 10L10.5 14.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
            </svg>
          </button>

          <button
            type="button"
            data-testid="multiplayer-mode-button"
            onClick={onOpenMultiplayer}
            className="group w-full px-6 py-4 bg-slate-950/75 hover:bg-slate-900/90 active:bg-slate-950 backdrop-blur-md border border-white/20 border-l-4 border-l-sky-400 hover:border-sky-400/80 text-slate-50 font-display text-2xl font-bold tracking-[0.09em] uppercase rounded-sm shadow-lg transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 cursor-pointer flex items-center justify-between"
          >
            <span>{t('title_multiplayer')}</span>
            <svg
              viewBox="0 0 20 20"
              className="w-5 h-5 shrink-0 text-sky-400 transition-transform duration-150 group-hover:translate-x-1"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 10H15M15 10L10.5 5.5M15 10L10.5 14.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
            </svg>
          </button>

          <button
            type="button"
            data-testid="tutorial-mode-button"
            onClick={onOpenTutorial}
            className="group w-full px-6 py-3.5 bg-slate-950/60 hover:bg-slate-900/80 active:bg-slate-950 backdrop-blur-md border border-white/15 border-l-4 border-l-amber-500 hover:border-amber-500/80 text-slate-200 hover:text-white font-display text-xl font-bold tracking-[0.09em] uppercase rounded-sm shadow-lg transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 cursor-pointer flex items-center justify-between"
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-amber-400" />
              {t('title_tutorial')}
            </span>
            <svg
              viewBox="0 0 20 20"
              className="w-4 h-4 shrink-0 text-amber-400 transition-transform duration-150 group-hover:translate-x-1"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 10H15M15 10L10.5 5.5M15 10L10.5 14.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
            </svg>
          </button>
        </nav>
      </div>

      {/* Bottom Safe-Margin Spacer */}
      <div className="h-6" aria-hidden="true" />
    </div>
  );
};
