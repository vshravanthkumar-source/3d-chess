import React from 'react';
import { GameMode, PieceColor } from '../types/chess';
import { Crown, Eye, Home, RotateCcw, Scale, Trophy } from './Icons';

interface GameResultModalProps {
  mode: GameMode;
  winner: PieceColor | 'draw';
  reason: string;
  humanColor: PieceColor;
  movesCount: number;
  eloDelta: number | null;
  tournamentRound: number;
  onRematch: () => void;
  onNextTournamentRound?: () => void;
  onInspectBoard: () => void;
  onMainMenu: () => void;
}

export const GameResultModal: React.FC<GameResultModalProps> = ({
  mode,
  winner,
  reason,
  humanColor,
  movesCount,
  eloDelta,
  tournamentRound,
  onRematch,
  onNextTournamentRound,
  onInspectBoard,
  onMainMenu,
}) => {
  const isDraw = winner === 'draw';
  const isTwoPlayer = mode === 'pvp';
  const playerWon = !isDraw && (isTwoPlayer ? true : winner === humanColor);

  const headline = isDraw
    ? 'Match Drawn'
    : isTwoPlayer
      ? `${winner === 'w' ? 'White' : 'Black'} Victorious`
      : playerWon
        ? 'Royal Victory'
        : 'Defeat';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080B14]/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Match result"
    >
      <div
        className="animate-panel-enter w-full max-w-md rounded-2xl border border-[#D4AF37]/45 bg-[#F5F0E2] dark:bg-[#101C38] p-6 shadow-2xl text-center royal-gold-glow"
      >
        <div
          className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${
            isDraw
              ? 'bg-slate-200 dark:bg-[#080B14] text-slate-600 dark:text-slate-300'
              : playerWon
                ? 'bg-[#D4AF37]/20 text-[#8C6B20] dark:text-[#D4AF37] border border-[#D4AF37]/50'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
          }`}
        >
          {isDraw ? (
            <Scale className="w-7 h-7" />
          ) : mode === 'tournament' && playerWon ? (
            <Trophy className="w-7 h-7" />
          ) : (
            <Crown className="w-7 h-7" />
          )}
        </div>

        <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2]">
          {headline}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          {reason}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/75 p-3">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Moves
            </div>
            <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-[#F5F0E2] mt-0.5">
              {Math.ceil(movesCount / 2)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Mode
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F0E2] mt-0.5 capitalize">
              {mode === 'pvp' ? 'Local 2P' : mode}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Rating
            </div>
            <div
              className={`font-mono-tabular text-sm font-bold mt-0.5 ${
                eloDelta === null
                  ? 'text-slate-500 dark:text-slate-400'
                  : eloDelta >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {eloDelta === null
                ? 'Casual'
                : eloDelta >= 0
                  ? `+${eloDelta}`
                  : eloDelta}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {mode === 'tournament' && winner === humanColor && onNextTournamentRound && (
            <button
              type="button"
              onClick={onNextTournamentRound}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#f0ca8c] py-3 px-4 text-sm font-bold text-[#080B14] shadow-md hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4" />
              {tournamentRound === 0
                ? 'Start New Crown Cup'
                : `Advance to Round ${tournamentRound + 1}`}
            </button>
          )}

          <button
            type="button"
            onClick={onRematch}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
              mode === 'tournament' && winner === humanColor
                ? 'border border-[#D4AF37]/40 bg-white dark:bg-[#080B14] text-slate-900 dark:text-[#F5F0E2] hover:border-[#D4AF37]'
                : 'bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#f0ca8c] text-[#080B14] shadow-md hover:brightness-105'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            Play Rematch
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onInspectBoard}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/30 py-2.5 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#D4AF37]/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              Review Board
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/30 py-2.5 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#D4AF37]/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
