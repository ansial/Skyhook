import React, { useState } from 'react';

interface TitleScreenProps {
  onStartSingleplayer: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartSingleplayer,
}) => {
  const [multiplayerNoticeOpen, setMultiplayerNoticeOpen] = useState(false);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(11, 18, 32, 0.88) 0%, rgba(11, 18, 32, 0.66) 44%, rgba(11, 18, 32, 0.16) 76%, rgba(11, 18, 32, 0.28) 100%)',
      }}
    >
      {/* Top-Left Brand Emblem */}
      <div className="flex items-center gap-3">
        <svg
          viewBox="0 0 40 40"
          className="w-9 h-9 shrink-0"
          aria-hidden="true"
        >
          <polygon
            points="20,2 37,11 37,29 20,38 3,29 3,11"
            fill="#0f172a"
            stroke="#38bdf8"
            strokeWidth="2.5"
          />
          <path d="M20 8 L28 20 L20 17 L12 20 Z" fill="#f59e0b" />
          <circle cx="20" cy="24" r="3.5" fill="#f8fafc" />
          <line
            x1="20"
            y1="27.5"
            x2="20"
            y2="35"
            stroke="#38bdf8"
            strokeWidth="2.2"
          />
        </svg>
        <span className="font-display text-xl font-bold tracking-wider text-slate-100 hud-text-shadow">
          SKYHOOK ARENA
        </span>
      </div>

      {/* Left Negative-Space Main Menu & Mode Selection */}
      <div className="w-full max-w-2xl my-auto pointer-events-auto">
        <svg
          viewBox="0 0 540 124"
          className="w-full max-w-[440px] h-auto mb-3 overflow-visible"
          role="img"
          aria-label="SKYHOOK"
        >
          <path d="M6 16 L28 6 L28 26 Z" fill="#f59e0b" />
          <line
            x1="36"
            y1="16"
            x2="178"
            y2="16"
            stroke="#38bdf8"
            strokeWidth="2.5"
          />
          <text
            x="4"
            y="102"
            fill="#f8fafc"
            fontFamily="'Barlow Condensed', sans-serif"
            fontWeight="800"
            fontSize="98"
            letterSpacing="4"
            stroke="#0b1220"
            strokeWidth="6"
            paintOrder="stroke fill"
          >
            SKYHOOK
          </text>
        </svg>

        <p className="text-sm md:text-base text-slate-200 max-w-lg mb-6 leading-relaxed hud-text-shadow">
          Launch off elevated catwalks, latch your air grapple onto sky rings,
          and land precision sniper shots across an architectural arena.
        </p>

        {/* Singleplayer / Multiplayer Mode Sections */}
        <section
          aria-label="Game Modes"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {/* Singleplayer Section */}
          <div className="bg-slate-900/85 border border-sky-400/35 rounded-lg p-5 flex flex-col justify-between gap-4 shadow-xl">
            <div>
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <h2 className="font-display text-2xl font-bold tracking-wider uppercase text-slate-50">
                  Singleplayer
                </h2>
                <span className="text-xs text-sky-300 whitespace-nowrap">
                  Available Now
                </span>
              </div>
              <div className="text-xs text-slate-300/85 mb-2.5">
                Solo Arena · AI Bots · High Score
              </div>
              <p className="text-sm text-slate-200/95 leading-snug">
                Jump into the current arena against overwatch, marksman, and
                rusher bots.
              </p>
            </div>

            <button
              type="button"
              data-start="true"
              onClick={onStartSingleplayer}
              className="w-full px-6 py-3 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded-md shadow-md transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              Play Singleplayer
            </button>
          </div>

          {/* Multiplayer Section */}
          <div className="bg-slate-900/75 border border-slate-700/80 rounded-lg p-5 flex flex-col justify-between gap-4 shadow-xl">
            <div>
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <h2 className="font-display text-2xl font-bold tracking-wider uppercase text-slate-100">
                  Multiplayer
                </h2>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  Coming Later
                </span>
              </div>
              <div className="text-xs text-slate-400 mb-2.5">
                Online Lobbies · PvP Arena
              </div>
              <p
                role={multiplayerNoticeOpen ? 'status' : undefined}
                className="text-sm text-slate-300 leading-snug"
              >
                {multiplayerNoticeOpen
                  ? 'Multiplayer is not set up yet. Open Singleplayer to play the full arena now.'
                  : 'Head-to-head sniper duels and shared arena lobbies.'}
              </p>
            </div>

            <button
              type="button"
              data-testid="multiplayer-mode-button"
              onClick={() => setMultiplayerNoticeOpen((prev) => !prev)}
              className="w-full px-6 py-3 bg-slate-800 hover:bg-slate-700 active:bg-slate-800 text-slate-100 border border-slate-600/80 font-display text-xl font-bold tracking-wider uppercase rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              {multiplayerNoticeOpen ? 'Close Notice' : 'Multiplayer'}
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Safe-Margin Flat Control Hint */}
      <div className="text-xs md:text-sm text-slate-200/90 tracking-wide hud-text-shadow">
        WASD Move · Space Jump / Air Grapple · Hold 2 Scope · MB1 Shoot · R
        Reload · Esc Pause
      </div>
    </div>
  );
};
