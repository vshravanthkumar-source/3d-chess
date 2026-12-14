import React, { useState } from 'react';
import {
  AILevel,
  GameMode,
  PieceColor,
  PlayerProfile,
  TOURNAMENT_LADDER,
  TimeControlId,
  TIME_CONTROLS,
  getAILevelMeta,
} from '../types/chess';
import { ENDGAME_LAB, VERIFIED_PUZZLES } from '../engine/puzzles';
import { PublicRoomListing } from '../multiplayer/wsClient';
import { OfflineSavedGame } from '../engine/storage';
import { AccountFriend } from './HomePanel';
import {
  Cpu,
  Globe,
  Users,
  Puzzle,
  Trophy,
  Compass,
  Play,
  RefreshCw,
  Zap,
  PlusCircle,
  FolderOpen,
} from './Icons';

interface PlayLobbyProps {
  profile: PlayerProfile;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  aiLevel: AILevel;
  onSelectAiLevel: (lvl: AILevel) => void;
  playerSide: PieceColor | 'random';
  onSelectPlayerSide: (side: PieceColor | 'random') => void;
  timeControl: TimeControlId;
  onSelectTimeControl: (tc: TimeControlId) => void;
  selectedPuzzleIdx: number;
  onSelectPuzzleIdx: (idx: number) => void;
  tournamentRound: number;
  selectedEndgameIdx: number;
  onSelectEndgameIdx: (idx: number) => void;
  onLaunchGame: () => void;
  wsConnected: boolean;
  openRooms: PublicRoomListing[];
  onRefreshRooms: () => void;
  onQuickMatch: () => void;
  onCreateOnlineRoom: (isPublic: boolean) => void;
  onJoinOnlineRoom: (code: string) => void;
  onlineError: string | null;
  friends: AccountFriend[];
  savedGames: OfflineSavedGame[];
  onResumeSavedGame: (game: OfflineSavedGame) => void;
}

const MODE_OPTIONS: {
  id: GameMode;
  title: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'ai',
    title: 'Player vs AI',
    desc: 'Stockfish 19 (20 tiers)',
    icon: <Cpu className="w-4 h-4" />,
  },
  {
    id: 'online',
    title: 'Online Match',
    desc: 'Real-time multiplayer',
    icon: <Globe className="w-4 h-4" />,
  },
  {
    id: 'pvp',
    title: '2 Player',
    desc: 'Pass & play locally',
    icon: <Users className="w-4 h-4" />,
  },
  {
    id: 'puzzle',
    title: 'Daily Puzzles',
    desc: 'Tactical combinations',
    icon: <Puzzle className="w-4 h-4" />,
  },
  {
    id: 'tournament',
    title: 'Tournaments',
    desc: 'Royal Crown Cup ladder',
    icon: <Trophy className="w-4 h-4" />,
  },
  {
    id: 'endgame',
    title: 'Endgame Lab',
    desc: 'Master classic finales',
    icon: <Compass className="w-4 h-4" />,
  },
];

const QUICK_AI_TIERS: { label: string; level: number }[] = [
  { label: 'Beginner', level: 3 },
  { label: 'Club', level: 9 },
  { label: 'Master', level: 15 },
  { label: 'GM', level: 20 },
];

export const PlayLobby: React.FC<PlayLobbyProps> = ({
  profile,
  selectedMode,
  onSelectMode,
  aiLevel,
  onSelectAiLevel,
  playerSide,
  onSelectPlayerSide,
  timeControl,
  onSelectTimeControl,
  selectedPuzzleIdx,
  onSelectPuzzleIdx,
  tournamentRound,
  selectedEndgameIdx,
  onSelectEndgameIdx,
  onLaunchGame,
  wsConnected,
  openRooms,
  onRefreshRooms,
  onQuickMatch,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onlineError,
  friends,
  savedGames,
  onResumeSavedGame,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [roomVisibility, setRoomVisibility] = useState<'public' | 'private'>('public');

  const aiMeta = getAILevelMeta(aiLevel);
  const currentChallenger =
    TOURNAMENT_LADDER[Math.min(tournamentRound, TOURNAMENT_LADDER.length - 1)];

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length >= 4) {
      onJoinOnlineRoom(cleaned);
    }
  };

  return (
    <aside className="animate-panel-enter w-full lg:w-[420px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
          Royal Chess 3D Arena
        </div>
        <h1 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1 text-balance">
          Rule the Board.
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Command sculpted 3D pieces from a locked precision perspective, challenge Stockfish 19 across 20 calibrated tiers, or compete live online.
        </p>
      </div>

      {/* Player Quick Summary */}
      <div className="mt-4 flex items-center justify-between rounded-xl border border-[#D4AF37]/30 bg-white/85 dark:bg-[#080B14]/75 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#D4AF37]/20 text-[#8C6B20] dark:text-[#D4AF37] flex items-center justify-center shrink-0 text-lg font-semibold border border-[#D4AF37]/40">
            {profile.avatar || '♔'}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
              {profile.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {profile.wins}W · {profile.losses}L · {profile.draws}D
            </div>
          </div>
        </div>
        <div className="text-right font-mono-tabular">
          <div className="text-sm font-bold text-slate-900 dark:text-[#D4AF37]">
            {profile.rapidElo}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            Rapid ELO
          </div>
        </div>
      </div>

      {/* Mode Selection */}
      <div className="mt-5">
        <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
          Select Mode
        </div>
        <div className="grid grid-cols-2 gap-2">
          {MODE_OPTIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMode(m.id)}
              className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                selectedMode === m.id
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-slate-900 dark:text-[#F5F0E2] royal-gold-glow'
                  : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70 text-slate-700 dark:text-slate-300 hover:border-[#D4AF37]/50'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-[#087CCB] dark:text-[#D4AF37]">{m.icon}</span>
                <span className="text-xs font-semibold whitespace-nowrap">
                  {m.title}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {m.desc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* AI Mode Controls (20 Stockfish Levels) */}
      {selectedMode === 'ai' && (
        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-[#D4AF37]/30 bg-white/80 dark:bg-[#080B14]/70 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
                  {aiMeta.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {aiMeta.tier} Tier · Stockfish Skill {aiMeta.skill}/20
                </div>
              </div>
              <span className="font-mono-tabular rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 px-2.5 py-1 text-xs font-bold text-[#8C6B20] dark:text-[#D4AF37]">
                {aiMeta.elo} ELO
              </span>
            </div>

            <input
              type="range"
              min={1}
              max={20}
              value={aiMeta.level}
              aria-label="Stockfish AI difficulty level"
              onChange={(e) => onSelectAiLevel(Number(e.target.value))}
              className="w-full accent-[#D4AF37] cursor-pointer"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_AI_TIERS.map((tier) => {
                const active = aiMeta.level === tier.level;
                return (
                  <button
                    key={tier.level}
                    type="button"
                    onClick={() => onSelectAiLevel(tier.level)}
                    className={`rounded-lg border py-1.5 px-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#080B14]'
                        : 'border-slate-300/70 dark:border-slate-700 bg-white/70 dark:bg-[#101C38]/80 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
              Play As
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'w', label: 'White ♔' },
                  { id: 'random', label: 'Random ⚖' },
                  { id: 'b', label: 'Black ♚' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectPlayerSide(opt.id)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    playerSide === opt.id
                      ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-slate-900 dark:text-[#D4AF37]'
                      : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {(selectedMode === 'ai' || selectedMode === 'pvp' || selectedMode === 'online') && (
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
            Time Control
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {(Object.keys(TIME_CONTROLS) as TimeControlId[]).map((tc) => (
              <button
                key={tc}
                type="button"
                onClick={() => onSelectTimeControl(tc)}
                className={`rounded-xl border py-2 text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  timeControl === tc
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-slate-900 dark:text-[#D4AF37]'
                    : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70 text-slate-600 dark:text-slate-300'
                }`}
              >
                {TIME_CONTROLS[tc].label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Online Multiplayer Panel */}
      {selectedMode === 'online' && (
        <div className="mt-4 space-y-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Server Arena</span>
            <span
              className={`font-semibold ${
                wsConnected
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-[#8C6B20] dark:text-[#D4AF37]'
              }`}
            >
              {wsConnected ? 'Connected' : 'Connecting…'}
            </span>
          </div>

          {onlineError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {onlineError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onQuickMatch}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#f0ca8c] py-2.5 px-3 text-xs font-bold text-[#080B14] shadow-sm hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              Quick Match
            </button>
            <button
              type="button"
              onClick={() => onCreateOnlineRoom(roomVisibility === 'public')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#080B14] py-2.5 px-3 text-xs font-semibold text-[#F5F0E2] hover:border-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
              Create Room
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300">Room visibility</span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-[#080B14]/70 p-0.5">
              {(['public', 'private'] as const).map((vis) => (
                <button
                  key={vis}
                  type="button"
                  onClick={() => setRoomVisibility(vis)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize cursor-pointer ${
                    roomVisibility === vis
                      ? 'bg-[#D4AF37] text-[#080B14]'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {vis}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleJoinSubmit} className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Enter 6-char room code…"
              maxLength={8}
              className="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14]/80 px-3 py-2 text-xs font-mono-tabular uppercase tracking-wider text-slate-900 dark:text-white focus:outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              disabled={joinCode.trim().length < 4}
              className="rounded-xl bg-[#D4AF37] px-3.5 py-2 text-xs font-bold text-[#080B14] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              Join
            </button>
          </form>

          {friends.length > 0 && (
            <div className="rounded-xl border border-[#D4AF37]/25 bg-white/75 dark:bg-[#080B14]/65 p-3">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Invite Friend to Private Table
              </div>
              <div className="flex flex-wrap gap-1.5">
                {friends.slice(0, 4).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onCreateOnlineRoom(false)}
                    className="rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-semibold text-slate-900 dark:text-[#D4AF37] cursor-pointer"
                  >
                    Challenge {f.friendUsername}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Open Public Tables ({openRooms.length})
              </span>
              <button
                type="button"
                onClick={onRefreshRooms}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Refresh
              </button>
            </div>
            {openRooms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4AF37]/30 px-3 py-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                No open public rooms yet. Click Quick Match or Create Room to host.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scroll pr-1">
                {openRooms.map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => onJoinOnlineRoom(r.code)}
                    className="w-full text-left rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 hover:border-[#D4AF37] px-3 py-2 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {r.hostName} · {r.hostElo} ELO
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        Code {r.code} · {TIME_CONTROLS[r.timeControl].label}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#087CCB] dark:text-[#D4AF37] shrink-0">
                      Join
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedMode === 'puzzle' && (
        <div className="mt-5">
          <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
            Tactical Puzzles ({profile.solvedPuzzles.length}/{VERIFIED_PUZZLES.length} solved)
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto custom-scroll pr-1">
            {VERIFIED_PUZZLES.map((puz, idx) => {
              const solved = profile.solvedPuzzles.includes(puz.id);
              return (
                <button
                  key={puz.id}
                  type="button"
                  onClick={() => onSelectPuzzleIdx(idx)}
                  className={`w-full text-left rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    selectedPuzzleIdx === idx
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                      : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                      {idx + 1}. {puz.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {puz.theme}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular text-xs font-semibold text-slate-700 dark:text-[#D4AF37]">
                      {puz.rating}
                    </div>
                    {solved && (
                      <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Solved
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selectedMode === 'tournament' && (
        <div className="mt-5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2]">
            Royal Crown Cup · Round {Math.min(tournamentRound + 1, 4)} of 4
          </div>
          <div className="space-y-1.5">
            {TOURNAMENT_LADDER.map((opp, idx) => {
              const isCurrent = idx === Math.min(tournamentRound, 3);
              const cleared = idx < tournamentRound;
              return (
                <div
                  key={opp.round}
                  className={`rounded-xl border px-3 py-2.5 flex items-center justify-between ${
                    isCurrent
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                      : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70'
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
                    {cleared ? 'Defeated' : isCurrent ? 'Next' : 'Locked'}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Next challenger: {currentChallenger.name} ({currentChallenger.elo} ELO)
          </p>
        </div>
      )}

      {selectedMode === 'endgame' && (
        <div className="mt-5">
          <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
            Endgame Scenarios
          </div>
          <div className="space-y-1.5">
            {ENDGAME_LAB.map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectEndgameIdx(idx)}
                className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
                  selectedEndgameIdx === idx
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                    : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
                  {sc.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {sc.category} · {sc.objective}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Resume Offline Saved Game Shortcut */}
      {savedGames.length > 0 && selectedMode !== 'online' && (
        <div className="mt-4 rounded-xl border border-[#D4AF37]/25 bg-white/75 dark:bg-[#080B14]/65 px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                Resume: {savedGames[0].title}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {savedGames[0].history.length} moves saved offline
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onResumeSavedGame(savedGames[0])}
            className="rounded-lg border border-[#D4AF37]/50 px-2.5 py-1 text-[11px] font-semibold text-[#8C6B20] dark:text-[#D4AF37] cursor-pointer shrink-0"
          >
            Load
          </button>
        </div>
      )}

      {selectedMode !== 'online' && (
        <div className="mt-auto pt-5">
          <button
            type="button"
            onClick={onLaunchGame}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#f0ca8c] py-3.5 px-5 text-sm font-bold text-[#080B14] shadow-md hover:brightness-105 transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {selectedMode === 'puzzle'
              ? 'Launch Tactical Puzzle'
              : selectedMode === 'tournament'
                ? `Play ${currentChallenger.title}`
                : selectedMode === 'endgame'
                  ? 'Start Endgame Drill'
                  : 'Play 3D Match'}
          </button>
        </div>
      )}
    </aside>
  );
};
