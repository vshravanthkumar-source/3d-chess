import React from 'react';
import { VERIFIED_PUZZLES } from '../engine/puzzles';
import { PlayerProfile } from '../types/chess';
import { CheckCircle2, Play, Puzzle } from './Icons';

interface PuzzlesPanelProps {
  profile: PlayerProfile;
  selectedPuzzleIdx: number;
  onSelectAndLaunchPuzzle: (idx: number) => void;
}

export const PuzzlesPanel: React.FC<PuzzlesPanelProps> = ({
  profile,
  selectedPuzzleIdx,
  onSelectAndLaunchPuzzle,
}) => {
  return (
    <aside className="animate-panel-enter w-full lg:w-[420px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
            Tactical Training
          </div>
          <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1">
            Daily Puzzles
          </h2>
        </div>
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1.5 text-right">
          <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-[#D4AF37]">
            {profile.puzzleElo}
          </div>
          <div className="text-[10px] text-slate-600 dark:text-slate-300">
            Puzzle Rating
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-300">
        Solved {profile.solvedPuzzles.length} of {VERIFIED_PUZZLES.length} verified combinations. Select any puzzle to solve it directly on the 3D board.
      </p>

      <div className="space-y-2.5">
        {VERIFIED_PUZZLES.map((puz, idx) => {
          const solved = profile.solvedPuzzles.includes(puz.id);
          const active = selectedPuzzleIdx === idx;
          return (
            <div
              key={puz.id}
              className={`rounded-2xl border p-3.5 transition-all ${
                active
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 royal-gold-glow'
                  : 'border-slate-300/70 dark:border-slate-700/80 bg-white/85 dark:bg-[#080B14]/75'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Puzzle className="w-3.5 h-3.5 text-[#087CCB] dark:text-[#D4AF37] shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-[#F5F0E2] truncate">
                      {idx + 1}. {puz.title}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {puz.theme} · Rating {puz.rating}
                  </div>
                </div>
                {solved && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Solved
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectAndLaunchPuzzle(idx)}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#087CCB] hover:bg-[#076cb2] text-white py-2 px-3 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {solved ? 'Replay Puzzle' : 'Solve Now'}
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
