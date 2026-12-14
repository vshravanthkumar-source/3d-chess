import React, { useEffect, useState } from 'react';
import type { User } from '@firebase/auth';
import { TOURNAMENT_LADDER } from '../types/chess';
import { authFetch, optionalAuthFetch } from '../lib/firebase';
import { CheckCircle2, Crown, Play, RefreshCw, Trophy } from './Icons';

interface ServerTournament {
  id: number;
  slug: string;
  title: string;
  description: string;
  status: string;
  maxRounds: number;
  participation: {
    id: number;
    currentRound: number;
    score: number;
    completed: boolean;
  } | null;
}

interface TournamentsPanelProps {
  tournamentRound: number;
  authUser: User | null;
  onPlayCurrentRound: () => void;
  onSignIn: () => void;
}

export const TournamentsPanel: React.FC<TournamentsPanelProps> = ({
  tournamentRound,
  authUser,
  onPlayCurrentRound,
  onSignIn,
}) => {
  const [events, setEvents] = useState<ServerTournament[]>([]);
  const [loading, setLoading] = useState(false);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTournaments = async () => {
    setLoading(true);
    try {
      const res = await optionalAuthFetch('/api/tournaments');
      if (res.ok) {
        const data = await res.json();
        setEvents(Array.isArray(data.tournaments) ? data.tournaments : []);
      }
    } catch {
      // keep ladder playable offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTournaments();
  }, [authUser?.uid]);

  const handleJoin = async (id: number) => {
    if (!authUser) {
      onSignIn();
      return;
    }
    setJoiningId(id);
    setNotice(null);
    try {
      const res = await authFetch(`/api/tournaments/${id}/join`, {
        method: 'POST',
      });
      if (res.ok) {
        setNotice('Registered for tournament bracket!');
        await loadTournaments();
      } else {
        setNotice('Could not complete tournament registration.');
      }
    } catch {
      setNotice('Sign in to register on the cloud leaderboard.');
    } finally {
      setJoiningId(null);
    }
  };

  const currentChallenger =
    TOURNAMENT_LADDER[Math.min(tournamentRound, TOURNAMENT_LADDER.length - 1)];

  return (
    <aside className="animate-panel-enter w-full lg:w-[420px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
            Championship Arena
          </div>
          <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1">
            Tournaments
          </h2>
        </div>
        <button
          type="button"
          onClick={loadTournaments}
          aria-label="Refresh tournaments"
          className="p-2 rounded-xl border border-[#D4AF37]/30 text-slate-700 dark:text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Royal Crown Cup 4-Round Ladder */}
      <div className="rounded-2xl border border-[#D4AF37]/35 bg-white/85 dark:bg-[#080B14]/75 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-[#F5F0E2]">
            <Crown className="w-4 h-4 text-[#D4AF37]" />
            Royal Crown Cup Ladder
          </div>
          <span className="font-mono-tabular text-[11px] font-semibold text-[#087CCB] dark:text-[#D4AF37]">
            Round {Math.min(tournamentRound + 1, 4)} / 4
          </span>
        </div>

        <div className="space-y-1.5">
          {TOURNAMENT_LADDER.map((opp, idx) => {
            const isCurrent = idx === Math.min(tournamentRound, 3);
            const cleared = idx < tournamentRound;
            return (
              <div
                key={opp.round}
                className={`rounded-xl border px-3 py-2 flex items-center justify-between ${
                  isCurrent
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#101C38]/60'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">{opp.avatarSymbol}</span>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
                      {opp.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {opp.title} · {opp.elo} ELO
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-semibold ${
                    cleared
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : isCurrent
                        ? 'text-[#8C6B20] dark:text-[#D4AF37]'
                        : 'text-slate-400'
                  }`}
                >
                  {cleared ? 'Defeated' : isCurrent ? 'Current' : 'Locked'}
                </span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onPlayCurrentRound}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#f0ca8c] py-3 px-4 text-xs font-bold text-[#080B14] shadow-sm hover:brightness-105 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Play {currentChallenger.title} vs {currentChallenger.name}
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-2 text-xs text-slate-900 dark:text-[#F5F0E2]">
          {notice}
        </div>
      )}

      {/* Official Cloud Events */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2]">
          Official Championship Events
        </div>
        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4AF37]/30 px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
            {loading ? 'Loading tournament circuits…' : 'Crown Cup circuit is open for immediate play above.'}
          </div>
        ) : (
          events.map((ev) => {
            const joined = Boolean(ev.participation);
            return (
              <div
                key={ev.id}
                className="rounded-2xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-[#F5F0E2]">
                    <Trophy className="w-4 h-4 text-[#D4AF37]" />
                    {ev.title}
                  </div>
                  <span className="rounded-md bg-[#087CCB]/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#087CCB] dark:text-[#D4AF37]">
                    {ev.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {ev.description}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    {ev.maxRounds} Rounds
                  </span>
                  {joined ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Entered (Round {(ev.participation?.currentRound ?? 0) + 1})
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={joiningId === ev.id}
                      onClick={() => handleJoin(ev.id)}
                      className="rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-[#D4AF37] hover:bg-[#D4AF37]/25 cursor-pointer disabled:opacity-50"
                    >
                      {joiningId === ev.id ? 'Joining…' : authUser ? 'Enter Bracket' : 'Sign In to Enter'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
