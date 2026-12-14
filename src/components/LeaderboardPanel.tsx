import React, { useEffect, useState } from 'react';
import { PlayerProfile } from '../types/chess';
import { Crown, RefreshCw, Trophy } from './Icons';

interface LeaderRow {
  username: string;
  avatar: string;
  rapidElo: number;
  blitzElo: number;
  puzzleElo: number;
  wins: number;
  losses: number;
  draws: number;
  bestStreak: number;
  tournamentWins: number;
}

interface LeaderboardPanelProps {
  profile: PlayerProfile;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  profile,
}) => {
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/leaderboard');
      if (res.ok) {
        const data = await res.json();
        setLeaders(Array.isArray(data.leaders) ? data.leaders : []);
      }
    } catch {
      // fallback handled below
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const displayRows: LeaderRow[] =
    leaders.length > 0
      ? leaders
      : [
          {
            username: profile.name,
            avatar: profile.avatar || '♔',
            rapidElo: profile.rapidElo,
            blitzElo: profile.blitzElo,
            puzzleElo: profile.puzzleElo,
            wins: profile.wins,
            losses: profile.losses,
            draws: profile.draws,
            bestStreak: profile.bestStreak,
            tournamentWins: profile.tournamentWins,
          },
        ];

  return (
    <aside className="animate-panel-enter w-full lg:w-[420px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
            Global Standings
          </div>
          <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1">
            Leaderboard
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Top Rapid, Blitz, and Puzzle ratings across Royal Chess 3D players.
          </p>
        </div>
        <button
          type="button"
          onClick={loadLeaderboard}
          aria-label="Refresh leaderboard"
          className="p-2 rounded-xl border border-[#D4AF37]/30 text-slate-700 dark:text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Player Personal Summary */}
      <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#080B14] text-[#D4AF37] flex items-center justify-center text-lg font-bold shrink-0">
            {profile.avatar || '♔'}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-[#F5F0E2] truncate">
              {profile.name} (You)
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">
              {profile.wins}W · {profile.losses}L · {profile.draws}D
            </div>
          </div>
        </div>
        <div className="text-right font-mono-tabular shrink-0">
          <div className="text-sm font-bold text-slate-900 dark:text-[#D4AF37]">
            {profile.rapidElo}
          </div>
          <div className="text-[10px] text-slate-600 dark:text-slate-400">
            Blitz {profile.blitzElo}
          </div>
        </div>
      </div>

      {/* Rankings Table */}
      <div className="space-y-2">
        {displayRows.map((row, idx) => {
          const total = row.wins + row.losses + row.draws;
          const winPct = total > 0 ? Math.round((row.wins / total) * 100) : 0;
          const isMe = row.username === profile.name;
          return (
            <div
              key={`${row.username}-${idx}`}
              className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                idx === 0
                  ? 'border-[#D4AF37]/60 bg-white/90 dark:bg-[#080B14]/85 royal-gold-glow'
                  : isMe
                    ? 'border-[#087CCB]/60 bg-white/85 dark:bg-[#080B14]/75'
                    : 'border-[#D4AF37]/20 bg-white/80 dark:bg-[#080B14]/65'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono-tabular text-xs font-bold shrink-0 ${
                    idx === 0
                      ? 'bg-[#D4AF37] text-[#080B14]'
                      : 'bg-slate-200 dark:bg-[#101C38] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {idx === 0 ? <Crown className="w-3.5 h-3.5" /> : idx + 1}
                </div>
                <div className="w-9 h-9 rounded-full bg-[#101C38] text-[#D4AF37] flex items-center justify-center text-base font-bold shrink-0">
                  {row.avatar || '♔'}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-[#F5F0E2] truncate">
                    {row.username}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Win {winPct}% · Puzzle {row.puzzleElo}
                    {row.tournamentWins > 0 && (
                      <span className="inline-flex items-center gap-0.5 ml-1.5 text-[#8C6B20] dark:text-[#D4AF37]">
                        <Trophy className="w-3 h-3" /> {row.tournamentWins}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono-tabular shrink-0">
                <div className="text-sm font-bold text-slate-900 dark:text-[#D4AF37]">
                  {row.rapidElo}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Blitz {row.blitzElo}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
