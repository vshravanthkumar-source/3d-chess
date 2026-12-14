import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { CoachReport, formatEvalLabel } from '../engine/chessAI';
import { GameMode, MoveRecord, PieceColor, PieceType } from '../types/chess';
import { OnlineRoomState } from '../multiplayer/wsClient';
import {
  BookOpen,
  Check,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  Lightbulb,
  Link2,
  RotateCcw,
  Trophy,
} from './Icons';

interface MatchSidebarProps {
  mode: GameMode;
  whiteName: string;
  whiteMeta: string;
  whiteAvatar?: string;
  blackName: string;
  blackMeta: string;
  blackAvatar?: string;
  whiteTime: number;
  blackTime: number;
  untimed: boolean;
  turn: PieceColor;
  isAiThinking: boolean;
  gameOverReason: string | null;
  winner: PieceColor | 'draw' | null;
  humanColor: PieceColor;
  tournamentRound: number;
  history: MoveRecord[];
  viewMoveIndex: number | null;
  onSelectViewMove: (idx: number | null) => void;
  evalCp: number;
  coachReport: CoachReport;
  lastAiExplanation: string | null;
  lastEngineSource: string | null;
  fen: string;
  pgn: string;
  statusNotice: string | null;
  onlineRoom?: OnlineRoomState | null;
  onRespondDraw?: (accept: boolean) => void;
  puzzleStatus: {
    title: string;
    theme: string;
    rating: number;
    solved: boolean;
    failed: boolean;
    hint: string;
  } | null;
  endgameStatus: {
    title: string;
    objective: string;
  } | null;
  onNextPuzzle?: () => void;
  onRetryPuzzle?: () => void;
  onRevealPuzzleHint?: () => void;
  onNextTournamentRound?: () => void;
  onNewMatch: () => void;
  onLoadFen: (fen: string) => boolean;
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const WHITE_GLYPHS: Record<PieceType, string> = {
  p: '♙',
  n: '♘',
  b: '♗',
  r: '♖',
  q: '♕',
  k: '♔',
};

const BLACK_GLYPHS: Record<PieceType, string> = {
  p: '♟',
  n: '♞',
  b: '♝',
  r: '♜',
  q: '♛',
  k: '♚',
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const MatchSidebar: React.FC<MatchSidebarProps> = ({
  mode,
  whiteName,
  whiteMeta,
  whiteAvatar = '♔',
  blackName,
  blackMeta,
  blackAvatar = '♚',
  whiteTime,
  blackTime,
  untimed,
  turn,
  isAiThinking,
  gameOverReason,
  winner,
  humanColor,
  tournamentRound,
  history,
  viewMoveIndex,
  onSelectViewMove,
  evalCp,
  coachReport,
  lastAiExplanation,
  lastEngineSource,
  fen,
  pgn,
  statusNotice,
  onlineRoom,
  onRespondDraw,
  puzzleStatus,
  endgameStatus,
  onNextPuzzle,
  onRetryPuzzle,
  onRevealPuzzleHint,
  onNextTournamentRound,
  onNewMatch,
  onLoadFen,
}) => {
  const [tab, setTab] = useState<'moves' | 'coach' | 'data'>('moves');
  const [fenInput, setFenInput] = useState('');
  const [fenError, setFenError] = useState('');
  const [copiedType, setCopiedType] = useState<'fen' | 'pgn' | 'invite' | null>(null);
  const [showPuzzleTextHint, setShowPuzzleTextHint] = useState(false);

  const material = useMemo(() => {
    const c = new Chess(fen);
    const start: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
    const onW: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
    const onB: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
    const b = c.board();
    for (let r = 0; r < 8; r++) {
      for (let col = 0; col < 8; col++) {
        const p = b[r][col];
        if (!p) continue;
        if (p.color === 'w') onW[p.type]++;
        else onB[p.type]++;
      }
    }
    const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
    const capturedByWhite: PieceType[] = [];
    const capturedByBlack: PieceType[] = [];
    let wPts = 0;
    let bPts = 0;
    for (const t of order) {
      wPts += onW[t] * PIECE_VALUES[t];
      bPts += onB[t] * PIECE_VALUES[t];
      for (let i = 0; i < Math.max(0, start[t] - onB[t]); i++) capturedByWhite.push(t);
      for (let i = 0; i < Math.max(0, start[t] - onW[t]); i++) capturedByBlack.push(t);
    }
    return {
      capturedByWhite,
      capturedByBlack,
      whiteLead: wPts - bPts,
    };
  }, [fen]);

  const movePairs: {
    num: number;
    white?: { rec: MoveRecord; idx: number };
    black?: { rec: MoveRecord; idx: number };
  }[] = [];
  for (let i = 0; i < history.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      white: { rec: history[i], idx: i },
      black: history[i + 1] ? { rec: history[i + 1], idx: i + 1 } : undefined,
    });
  }

  const activeIdx = viewMoveIndex === null ? history.length - 1 : viewMoveIndex;
  const isReviewing = viewMoveIndex !== null && viewMoveIndex < history.length - 1;

  const clampedCp = Math.max(-1000, Math.min(1000, evalCp));
  const whitePct = Math.round(50 + (clampedCp / 1000) * 45);

  const handleCopy = async (text: string, kind: 'fen' | 'pgn' | 'invite') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleApplyFen = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fenInput.trim()) return;
    const ok = onLoadFen(fenInput.trim());
    if (!ok) setFenError('Invalid FEN string.');
    else {
      setFenError('');
      setFenInput('');
    }
  };

  return (
    <aside className="animate-panel-enter w-full lg:w-[370px] xl:w-[400px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-hidden">
      {/* Online Room Status & Invite Banner */}
      {mode === 'online' && onlineRoom && (
        <div className="px-4 py-2.5 border-b border-[#D4AF37]/25 bg-[#D4AF37]/15 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] flex items-center gap-1.5">
              <span>Room</span>
              <span className="font-mono-tabular tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
                {onlineRoom.code}
              </span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
              {onlineRoom.status === 'waiting'
                ? 'Waiting for opponent to join…'
                : onlineRoom.white?.connected && onlineRoom.black?.connected
                  ? 'Both players online'
                  : 'Opponent temporarily disconnected'}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              handleCopy(
                `${window.location.origin}${window.location.pathname}?room=${onlineRoom.code}`,
                'invite'
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/45 bg-white dark:bg-[#080B14] px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 dark:text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer shrink-0 whitespace-nowrap"
          >
            {copiedType === 'invite' ? (
              <>
                <Check className="w-3 h-3 text-emerald-500" />
                Copied Link
              </>
            ) : (
              <>
                <Link2 className="w-3 h-3" />
                Copy Invite
              </>
            )}
          </button>
        </div>
      )}

      {/* Black Player Clock Row */}
      <div className="px-4 py-3 border-b border-[#D4AF37]/20 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#080B14] text-[#D4AF37] flex items-center justify-center shrink-0 text-base font-semibold border border-[#D4AF37]/30">
            {blackAvatar}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                {blackName}
              </span>
              {turn === 'b' && !gameOverReason && (
                <span className="text-[11px] font-medium text-[#087CCB] dark:text-[#D4AF37]">
                  {isAiThinking ? 'Calculating…' : 'To move'}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Black · {blackMeta}
            </div>
            {material.capturedByBlack.length > 0 && (
              <div className="mt-1 flex items-center gap-1 text-xs leading-none text-slate-700 dark:text-slate-300">
                <span>
                  {material.capturedByBlack.slice(0, 10).map((t) => WHITE_GLYPHS[t]).join('')}
                </span>
                {material.whiteLead < 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#8C6B20] dark:text-[#D4AF37]">
                    +{Math.abs(material.whiteLead)}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        <div
          className={`relative overflow-hidden font-mono-tabular text-base font-semibold px-3 py-1.5 rounded-lg border shrink-0 transition-colors ${
            turn === 'b' && !gameOverReason
              ? !untimed && blackTime <= 30
                ? 'border-rose-500/70 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : 'border-[#D4AF37]/70 bg-[#D4AF37]/15 text-slate-900 dark:text-[#D4AF37]'
              : 'border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-[#080B14]/70 text-slate-600 dark:text-slate-400'
          }`}
        >
          <span>{untimed ? '∞' : formatClock(blackTime)}</span>
          {turn === 'b' && !gameOverReason && !untimed && (
            <span
              className="absolute bottom-0 left-0 h-0.5 bg-[#D4AF37] transition-all duration-1000"
              style={{ width: `${((blackTime % 60) / 60) * 100}%` }}
            />
          )}
        </div>
      </div>

      {/* Live Evaluation Bar + Opening Book Strip */}
      <div className="px-4 py-2 border-b border-[#D4AF37]/20 space-y-1.5">
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-[#080B14] overflow-hidden border border-[#D4AF37]/30">
            <div
              className="h-full bg-[#F5F0E2] transition-all duration-300"
              style={{ width: `${whitePct}%` }}
            />
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-slate-800 dark:text-[#D4AF37] w-12 text-right">
            {formatEvalLabel(evalCp)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1 truncate">
            <BookOpen className="w-3 h-3 text-[#D4AF37] shrink-0" />
            <span className="truncate">{coachReport.openingName}</span>
          </span>
          {lastEngineSource && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#087CCB] dark:text-[#D4AF37] shrink-0">
              <Cpu className="w-3 h-3" />
              {lastEngineSource}
            </span>
          )}
        </div>
      </div>

      {/* AI Move Explanation Banner */}
      {lastAiExplanation && !gameOverReason && (
        <div className="mx-4 mt-2.5 rounded-xl border border-[#087CCB]/35 bg-[#087CCB]/10 dark:bg-[#080B14]/70 px-3 py-2 text-[11px] text-slate-800 dark:text-[#F5F0E2]">
          {lastAiExplanation}
        </div>
      )}

      {/* Incoming Online Draw Offer */}
      {mode === 'online' &&
        onlineRoom?.drawOfferFrom &&
        onlineRoom.drawOfferFrom !== humanColor &&
        !gameOverReason &&
        onRespondDraw && (
          <div className="mx-4 mt-2.5 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Opponent offered a draw
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onRespondDraw(true)}
                className="rounded-lg bg-[#D4AF37] px-2.5 py-1 text-[11px] font-bold text-[#080B14] cursor-pointer"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => onRespondDraw(false)}
                className="rounded-lg border border-slate-400 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        )}

      {statusNotice && !gameOverReason && (
        <div className="mx-4 mt-2.5 rounded-xl border border-[#D4AF37]/30 bg-white/80 dark:bg-[#080B14]/75 px-3 py-2 text-xs text-slate-800 dark:text-[#F5F0E2]">
          {statusNotice}
        </div>
      )}

      {isReviewing && (
        <div className="mx-4 mt-2.5 rounded-xl border border-[#087CCB]/40 bg-[#087CCB]/10 px-3 py-2 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-900 dark:text-[#F5F0E2]">
            Inspecting move {activeIdx + 1} of {history.length}
          </span>
          <button
            type="button"
            onClick={() => onSelectViewMove(null)}
            className="font-semibold text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer whitespace-nowrap"
          >
            Return to Live
          </button>
        </div>
      )}

      {gameOverReason && (
        <div className="mx-4 mt-2.5 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 p-3.5">
          <div className="text-xs font-semibold text-[#8C6B20] dark:text-[#D4AF37]">
            {winner === 'draw'
              ? 'Draw'
              : winner === 'w'
                ? 'White Wins'
                : 'Black Wins'}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-[#F5F0E2]">
            {gameOverReason}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {mode === 'tournament' &&
              winner === humanColor &&
              onNextTournamentRound && (
                <button
                  type="button"
                  onClick={onNextTournamentRound}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#080B14] hover:brightness-105 cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  {tournamentRound === 0
                    ? 'Start New Cup'
                    : `Play Round ${tournamentRound + 1}`}
                </button>
              )}
            <button
              type="button"
              onClick={onNewMatch}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#080B14] px-3 py-1.5 text-xs font-semibold text-[#F5F0E2] hover:opacity-90 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Rematch
            </button>
          </div>
        </div>
      )}

      {mode === 'puzzle' && puzzleStatus && (
        <div className="mx-4 mt-2.5 rounded-xl border border-[#D4AF37]/30 bg-white/80 dark:bg-[#080B14]/75 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {puzzleStatus.theme} · Rating {puzzleStatus.rating}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-[#F5F0E2]">
            {puzzleStatus.title}
          </div>
          {puzzleStatus.solved ? (
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Puzzle Solved
              </span>
              {onNextPuzzle && (
                <button
                  type="button"
                  onClick={() => {
                    setShowPuzzleTextHint(false);
                    onNextPuzzle();
                  }}
                  className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#080B14] cursor-pointer"
                >
                  Next Puzzle
                </button>
              )}
            </div>
          ) : puzzleStatus.failed ? (
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                Incorrect move — try again
              </span>
              {onRetryPuzzle && (
                <button
                  type="button"
                  onClick={onRetryPuzzle}
                  className="rounded-lg border border-slate-400 px-3 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              {showPuzzleTextHint ? (
                <p className="text-xs text-[#8C6B20] dark:text-[#D4AF37] leading-relaxed">
                  {puzzleStatus.hint}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowPuzzleTextHint(true);
                    onRevealPuzzleHint?.();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Show Tactical Hint
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {mode === 'endgame' && endgameStatus && (
        <div className="mx-4 mt-2.5 rounded-xl border border-[#D4AF37]/30 bg-white/80 dark:bg-[#080B14]/75 p-3.5">
          <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F0E2]">
            {endgameStatus.title}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {endgameStatus.objective}
          </p>
        </div>
      )}

      {/* Inspector Tabs */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 dark:bg-[#080B14]/70 p-1">
          {(['moves', 'coach', 'data'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === t
                  ? 'bg-[#D4AF37] text-[#080B14] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t === 'moves' ? 'Moves' : t === 'coach' ? 'Coach' : 'FEN / PGN'}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-4 py-3">
        {tab === 'moves' && (
          <div className="flex-1 min-h-0 flex flex-col">
            {history.length > 0 && (
              <div className="flex items-center justify-between gap-1 pb-2 mb-2 border-b border-[#D4AF37]/15">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Click any move to replay
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onSelectViewMove(-1)}
                    disabled={activeIdx < 0}
                    title="Start position"
                    className="p-1 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronFirst className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectViewMove(activeIdx <= 0 ? -1 : activeIdx - 1)
                    }
                    disabled={activeIdx < 0}
                    title="Previous move"
                    className="p-1 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = activeIdx + 1;
                      onSelectViewMove(next >= history.length - 1 ? null : next);
                    }}
                    disabled={activeIdx >= history.length - 1}
                    title="Next move"
                    className="p-1 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectViewMove(null)}
                    disabled={viewMoveIndex === null}
                    title="Jump to live"
                    className="p-1 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLast className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto custom-scroll">
              {movePairs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  Tap or drag any piece on the 3D board to make your opening move.
                </p>
              ) : (
                <div className="divide-y divide-[#D4AF37]/10">
                  {movePairs.map((pair) => (
                    <div
                      key={pair.num}
                      className="grid grid-cols-[34px_1fr_1fr] items-center py-1 text-xs font-mono-tabular"
                    >
                      <span className="text-slate-400 dark:text-slate-500">
                        {pair.num}.
                      </span>
                      {pair.white && (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectViewMove(
                              pair.white!.idx === history.length - 1
                                ? null
                                : pair.white!.idx
                            )
                          }
                          className={`text-left px-2 py-1 rounded-md transition-colors cursor-pointer ${
                            activeIdx === pair.white.idx
                              ? 'bg-[#D4AF37]/25 text-slate-900 dark:text-[#D4AF37] font-semibold'
                              : 'text-slate-900 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {pair.white.rec.san}
                          {pair.white.rec.quality &&
                            (pair.white.rec.quality === 'Mistake' ||
                              pair.white.rec.quality === 'Blunder') && (
                              <span className="ml-1 text-[10px] text-rose-500 font-sans">
                                {pair.white.rec.quality}
                              </span>
                            )}
                        </button>
                      )}
                      {pair.black ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectViewMove(
                              pair.black!.idx === history.length - 1
                                ? null
                                : pair.black!.idx
                            )
                          }
                          className={`text-left px-2 py-1 rounded-md transition-colors cursor-pointer ${
                            activeIdx === pair.black.idx
                              ? 'bg-[#D4AF37]/25 text-slate-900 dark:text-[#D4AF37] font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {pair.black.rec.san}
                          {pair.black.rec.quality &&
                            (pair.black.rec.quality === 'Mistake' ||
                              pair.black.rec.quality === 'Blunder') && (
                              <span className="ml-1 text-[10px] text-rose-500 font-sans">
                                {pair.black.rec.quality}
                              </span>
                            )}
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'coach' && (
          <div className="space-y-3 overflow-y-auto custom-scroll">
            <div className="rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/75 p-3.5">
              <div className="text-[11px] font-semibold text-[#8C6B20] dark:text-[#D4AF37]">
                {coachReport.phase} · Eval {coachReport.evalLabel}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F5F0E2]">
                {coachReport.headline}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {coachReport.advice}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#D4AF37]/20 bg-white/75 dark:bg-[#080B14]/65 p-3">
                <div className="text-slate-500 dark:text-slate-400">King Safety</div>
                <div className="mt-1 font-semibold text-slate-900 dark:text-[#F5F0E2]">
                  {coachReport.kingSafety}
                </div>
              </div>
              <div className="rounded-xl border border-[#D4AF37]/20 bg-white/75 dark:bg-[#080B14]/65 p-3">
                <div className="text-slate-500 dark:text-slate-400">Center</div>
                <div className="mt-1 font-semibold text-slate-900 dark:text-[#F5F0E2]">
                  {coachReport.centerControl}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-[#D4AF37]/20 bg-white/75 dark:bg-[#080B14]/65 p-2.5">
                <div className="font-mono-tabular font-bold text-emerald-600 dark:text-emerald-400">
                  {coachReport.bestCount}
                </div>
                <div className="text-[10px] text-slate-500">Best Moves</div>
              </div>
              <div className="rounded-xl border border-[#D4AF37]/20 bg-white/75 dark:bg-[#080B14]/65 p-2.5">
                <div className="font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                  {coachReport.mistakesCount}
                </div>
                <div className="text-[10px] text-slate-500">Mistakes</div>
              </div>
              <div className="rounded-xl border border-[#D4AF37]/20 bg-white/75 dark:bg-[#080B14]/65 p-2.5">
                <div className="font-mono-tabular font-bold text-rose-600 dark:text-rose-400">
                  {coachReport.blundersCount}
                </div>
                <div className="text-[10px] text-slate-500">Blunders</div>
              </div>
            </div>
          </div>
        )}

        {tab === 'data' && (
          <div className="space-y-3 text-xs overflow-y-auto custom-scroll">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Current FEN
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(fen, 'fen')}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedType === 'fen' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#080B14]/75 p-2 font-mono-tabular text-[11px] break-all text-slate-700 dark:text-slate-300">
                {fen}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  PGN Notation
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(pgn || '*', 'pgn')}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedType === 'pgn' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#080B14]/75 p-2 font-mono-tabular text-[11px] max-h-24 overflow-y-auto text-slate-700 dark:text-slate-300">
                {pgn || 'No moves recorded'}
              </div>
            </div>

            <form onSubmit={handleApplyFen} className="pt-1">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Load Custom FEN Position
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fenInput}
                  onChange={(e) => setFenInput(e.target.value)}
                  placeholder="Paste FEN string…"
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14]/75 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#D4AF37]"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#080B14] cursor-pointer whitespace-nowrap"
                >
                  Load
                </button>
              </div>
              {fenError && (
                <p className="mt-1 text-[11px] text-rose-500">{fenError}</p>
              )}
            </form>
          </div>
        )}
      </div>

      {/* White Player Clock Row */}
      <div className="px-4 py-3 border-t border-[#D4AF37]/20 flex items-center justify-between gap-3 bg-white/60 dark:bg-[#080B14]/65">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#D4AF37]/20 text-[#8C6B20] dark:text-[#D4AF37] flex items-center justify-center shrink-0 text-base font-semibold border border-[#D4AF37]/40">
            {whiteAvatar}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                {whiteName}
              </span>
              {turn === 'w' && !gameOverReason && (
                <span className="text-[11px] font-medium text-[#087CCB] dark:text-[#D4AF37]">
                  {isAiThinking ? 'Calculating…' : 'To move'}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              White · {whiteMeta}
            </div>
            {material.capturedByWhite.length > 0 && (
              <div className="mt-1 flex items-center gap-1 text-xs leading-none text-slate-700 dark:text-slate-300">
                <span>
                  {material.capturedByWhite.slice(0, 10).map((t) => BLACK_GLYPHS[t]).join('')}
                </span>
                {material.whiteLead > 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#8C6B20] dark:text-[#D4AF37]">
                    +{material.whiteLead}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        <div
          className={`relative overflow-hidden font-mono-tabular text-base font-semibold px-3 py-1.5 rounded-lg border shrink-0 transition-colors ${
            turn === 'w' && !gameOverReason
              ? !untimed && whiteTime <= 30
                ? 'border-rose-500/70 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : 'border-[#D4AF37]/70 bg-[#D4AF37]/15 text-slate-900 dark:text-[#D4AF37]'
              : 'border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#080B14]/70 text-slate-600 dark:text-slate-400'
          }`}
        >
          <span>{untimed ? '∞' : formatClock(whiteTime)}</span>
          {turn === 'w' && !gameOverReason && !untimed && (
            <span
              className="absolute bottom-0 left-0 h-0.5 bg-[#D4AF37] transition-all duration-1000"
              style={{ width: `${((whiteTime % 60) / 60) * 100}%` }}
            />
          )}
        </div>
      </div>
    </aside>
  );
};
