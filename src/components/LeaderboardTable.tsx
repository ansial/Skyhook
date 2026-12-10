import React from 'react';
import { Trophy } from 'lucide-react';
import { useLanguage } from '../game/LanguageContext';
import { LeaderboardEntry } from '../game/types';

interface LeaderboardTableProps {
  mode: '1v1' | 'tdm' | 'ffa';
  entries: LeaderboardEntry[];
  blueTeamKills: number;
  redTeamKills: number;
  compact?: boolean;
}

function formatKd(kills: number, deaths: number): string {
  if (deaths <= 0) {
    return kills > 0 ? kills.toFixed(1) : '0.0';
  }
  return (kills / deaths).toFixed(2);
}

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  mode,
  entries,
  blueTeamKills,
  redTeamKills,
  compact = false,
}) => {
  const { t } = useLanguage();

  if (entries.length === 0) return null;

  if (compact) {
    const topEntries = entries.slice(0, 4);
    const localIdx = entries.findIndex((e) => e.isLocal);
    const showLocalExtra = localIdx >= 4;

    return (
      <div
        data-testid="hud-live-leaderboard"
        className="w-56 sm:w-64 bg-slate-950/80 border border-slate-700/75 rounded-md px-2.5 py-2 shadow-md"
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest uppercase text-amber-300">
            <Trophy className="w-3 h-3 shrink-0" />
            <span>{t('leaderboard_title')}</span>
          </div>
          <span className="text-[9px] font-mono-hud text-slate-400 uppercase tracking-wider">
            TAB
          </span>
        </div>

        <div className="space-y-1">
          {topEntries.map((entry, idx) => (
            <div
              key={entry.id}
              data-testid={`hud-lb-row-${entry.id}`}
              className={`flex items-center justify-between gap-2 px-1.5 py-0.5 rounded text-[11px] font-mono-hud ${
                entry.isLocal
                  ? 'bg-sky-500/20 border border-sky-400/50 text-white font-bold'
                  : 'text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-slate-400 w-4 shrink-0">#{idx + 1}</span>
                {mode === 'tdm' && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      entry.team === 'red' ? 'bg-rose-400' : 'bg-sky-400'
                    }`}
                  />
                )}
                <span className="truncate">{entry.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                <span className="text-amber-300 font-bold">{entry.kills}</span>
                <span className="text-slate-500">/</span>
                <span className="text-slate-400">{entry.deaths}</span>
              </div>
            </div>
          ))}

          {showLocalExtra && (
            <>
              <div className="border-t border-slate-800 my-0.5" />
              <div
                data-testid={`hud-lb-row-${entries[localIdx].id}`}
                className="flex items-center justify-between gap-2 px-1.5 py-0.5 rounded text-[11px] font-mono-hud bg-sky-500/20 border border-sky-400/50 text-white font-bold"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-slate-300 w-4 shrink-0">#{localIdx + 1}</span>
                  {mode === 'tdm' && (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        entries[localIdx].team === 'red' ? 'bg-rose-400' : 'bg-sky-400'
                      }`}
                    />
                  )}
                  <span className="truncate">{entries[localIdx].name}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                  <span className="text-amber-300 font-bold">{entries[localIdx].kills}</span>
                  <span className="text-slate-500">/</span>
                  <span className="text-slate-300">{entries[localIdx].deaths}</span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="mt-1.5 pt-1 border-t border-slate-800/80 text-[9px] font-mono-hud text-slate-400 text-center uppercase tracking-wider">
          {t('leaderboard_tab_hint')}
        </div>
      </div>
    );
  }

  if (mode === 'tdm') {
    const blueList = entries.filter((e) => e.team === 'blue');
    const redList = entries.filter((e) => e.team === 'red');

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="tdm-leaderboard-grid">
        {([
          { id: 'blue' as const, label: t('mp_blue_squad'), score: blueTeamKills, list: blueList },
          { id: 'red' as const, label: t('mp_red_squad'), score: redTeamKills, list: redList },
        ]).map((squad) => {
          const isBlue = squad.id === 'blue';
          return (
            <div
              key={squad.id}
              data-testid={`leaderboard-team-${squad.id}`}
              className={`rounded-md border bg-slate-950/90 overflow-hidden ${
                isBlue ? 'border-sky-500/50' : 'border-rose-500/50'
              }`}
            >
              <div
                className={`px-3 py-2 flex items-center justify-between border-b ${
                  isBlue
                    ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                }`}
              >
                <span className="font-display text-sm font-extrabold tracking-wider uppercase">
                  {squad.label}
                </span>
                <span className="font-mono-hud text-base font-extrabold text-white">
                  {squad.score}
                </span>
              </div>

              <table className="w-full text-left border-collapse text-xs font-mono-hud">
                <thead className="bg-slate-900/90 text-[10px] text-slate-400 uppercase border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 px-2.5">#</th>
                    <th className="py-1.5 px-2">{t('leaderboard_player')}</th>
                    <th className="py-1.5 px-2 text-right">{t('leaderboard_kills')}</th>
                    <th className="py-1.5 px-2 text-right">{t('leaderboard_deaths')}</th>
                    <th className="py-1.5 px-2 text-right">{t('leaderboard_kd')}</th>
                    <th className="py-1.5 px-2.5 text-right">{t('leaderboard_hs')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {squad.list.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-3 px-3 text-center text-slate-500">
                        —
                      </td>
                    </tr>
                  ) : (
                    squad.list.map((entry, idx) => (
                      <tr
                        key={entry.id}
                        className={
                          entry.isLocal
                            ? 'bg-sky-500/15 text-white font-bold'
                            : 'text-slate-200'
                        }
                      >
                        <td className="py-1.5 px-2.5 text-slate-400">{idx + 1}</td>
                        <td className="py-1.5 px-2 max-w-[110px] truncate">
                          {entry.name}
                          {entry.isLocal ? ` (${t('results_you')})` : ''}
                        </td>
                        <td className="py-1.5 px-2 text-right text-amber-300 font-bold tabular-nums">
                          {entry.kills}
                        </td>
                        <td className="py-1.5 px-2 text-right text-slate-400 tabular-nums">
                          {entry.deaths}
                        </td>
                        <td className="py-1.5 px-2 text-right text-sky-300 tabular-nums">
                          {formatKd(entry.kills, entry.deaths)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right text-slate-300 tabular-nums">
                          {entry.headshots}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    );
  }

  // FFA / Ranked single-table leaderboard
  return (
    <div
      data-testid="ffa-leaderboard-table"
      className="rounded-md border border-slate-700 bg-slate-950/90 overflow-hidden"
    >
      <table className="w-full text-left border-collapse text-xs font-mono-hud">
        <thead className="bg-slate-900 text-[10px] text-slate-400 uppercase border-b border-slate-800">
          <tr>
            <th className="py-2 px-3">#</th>
            <th className="py-2 px-2.5">{t('leaderboard_player')}</th>
            <th className="py-2 px-2.5 text-right">{t('leaderboard_kills')}</th>
            <th className="py-2 px-2.5 text-right">{t('leaderboard_deaths')}</th>
            <th className="py-2 px-2.5 text-right">{t('leaderboard_kd')}</th>
            <th className="py-2 px-2.5 text-right">{t('leaderboard_hs')}</th>
            <th className="py-2 px-3 text-right">{t('leaderboard_streak')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/75">
          {entries.map((entry, idx) => (
            <tr
              key={entry.id}
              className={
                entry.isLocal
                  ? 'bg-sky-500/15 text-white font-bold'
                  : idx === 0
                    ? 'bg-amber-500/10 text-amber-100'
                    : 'text-slate-200'
              }
            >
              <td className="py-2 px-3 font-bold text-slate-400">
                {idx === 0 ? (
                  <span className="text-amber-400">#1</span>
                ) : (
                  `#${idx + 1}`
                )}
              </td>
              <td className="py-2 px-2.5 max-w-[140px] truncate">
                {entry.name}
                {entry.isLocal ? ` (${t('results_you')})` : ''}
              </td>
              <td className="py-2 px-2.5 text-right text-amber-300 font-bold tabular-nums">
                {entry.kills}
              </td>
              <td className="py-2 px-2.5 text-right text-slate-400 tabular-nums">
                {entry.deaths}
              </td>
              <td className="py-2 px-2.5 text-right text-sky-300 tabular-nums">
                {formatKd(entry.kills, entry.deaths)}
              </td>
              <td className="py-2 px-2.5 text-right text-slate-300 tabular-nums">
                {entry.headshots}
              </td>
              <td className="py-2 px-3 text-right text-emerald-300 tabular-nums">
                {entry.streak}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
