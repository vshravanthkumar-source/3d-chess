import React from 'react';
import type { User } from '@firebase/auth';
import {
  BookOpen,
  Cpu,
  Crown,
  Globe,
  LogIn,
  Palette,
  Play,
  Puzzle,
  Trash2,
  Trophy,
  Users,
  Bell,
} from './Icons';
import { GameMode, PlayerProfile, ScreenTab } from '../types/chess';
import { OfflineSavedGame } from '../engine/storage';

export interface AccountNotification {
  id: number;
  title: string;
  body: string;
  read: boolean;
  createdAt?: string;
}

export interface AccountFriend {
  id: number;
  friendUsername: string;
  friendCode: string;
  status: string;
}

interface HomePanelProps {
  profile: PlayerProfile;
  authUser: User | null;
  savedGames: OfflineSavedGame[];
  notifications: AccountNotification[];
  friends: AccountFriend[];
  onSignIn: () => void;
  onNavigate: (tab: ScreenTab) => void;
  onQuickStartMode: (mode: GameMode) => void;
  onResumeSavedGame: (game: OfflineSavedGame) => void;
  onDeleteSavedGame: (id: string) => void;
  onMarkNotificationsRead: () => void;
  onChallengeFriend: (friendName: string) => void;
}

export const HomePanel: React.FC<HomePanelProps> = ({
  profile,
  authUser,
  savedGames,
  notifications,
  friends,
  onSignIn,
  onNavigate,
  onQuickStartMode,
  onResumeSavedGame,
  onDeleteSavedGame,
  onMarkNotificationsRead,
  onChallengeFriend,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <aside className="animate-panel-enter w-full lg:w-[420px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-5">
      {/* Royal Hero Banner */}
      <div className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#080B14] via-[#101C38] to-[#0c274d] p-4 text-[#F5F0E2] shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
            <Crown className="w-3.5 h-3.5" />
            Ultimate Universal Edition
          </div>
          <span className="font-mono-tabular text-[11px] font-semibold text-[#D4AF37]">
            {profile.rapidElo} ELO
          </span>
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold mt-1.5 text-white">
          Welcome, {profile.name}
        </h1>
        <p className="mt-1 text-xs text-slate-300 leading-relaxed">
          Command the sapphire 3D board from a locked precision perspective powered by Stockfish 19 and real-time online arenas.
        </p>
        <div className="mt-3.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onQuickStartMode('ai')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#f0ca8c] px-4 py-2 text-xs font-bold text-[#080B14] shadow-sm hover:brightness-105 transition-all cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Play Stockfish AI
          </button>
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#F5F0E2] hover:bg-white/15 transition-colors cursor-pointer"
          >
            Match Lobby
          </button>
        </div>
      </div>

      {/* Cloud Sync / Sign-In Card */}
      {!authUser && (
        <div className="rounded-2xl border border-[#087CCB]/35 bg-[#087CCB]/10 dark:bg-[#080B14]/70 p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Cloud Profile & Ratings
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              Sign in with Google to sync Cloud SQL stats, friends, and leaderboards.
            </div>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 py-2 text-xs font-bold text-[#080B14] shrink-0 cursor-pointer hover:brightness-105"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In
          </button>
        </div>
      )}

      {/* Quick Launch Modes Grid */}
      <div>
        <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
          Royal Sanctum Quick Access
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onQuickStartMode('ai')}
            className="rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-3 text-left hover:border-[#D4AF37] transition-colors cursor-pointer"
          >
            <Cpu className="w-4 h-4 text-[#D4AF37]" />
            <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Stockfish AI (1–20)
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              20 calibrated levels
            </div>
          </button>

          <button
            type="button"
            onClick={() => onQuickStartMode('online')}
            className="rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-3 text-left hover:border-[#D4AF37] transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4 text-[#087CCB] dark:text-[#D4AF37]" />
            <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Online Arena
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Live WebSocket play
            </div>
          </button>

          <button
            type="button"
            onClick={() => onQuickStartMode('pvp')}
            className="rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-3 text-left hover:border-[#D4AF37] transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#D4AF37]" />
            <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Local 2-Player
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Shared tabletop match
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('puzzles')}
            className="rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-3 text-left hover:border-[#D4AF37] transition-colors cursor-pointer"
          >
            <Puzzle className="w-4 h-4 text-[#D4AF37]" />
            <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Daily Puzzles
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {profile.solvedPuzzles.length} solved · {profile.puzzleElo} ELO
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('academy')}
            className="rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-3 text-left hover:border-[#D4AF37] transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#D4AF37]" />
            <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Chess Academy
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Interactive lessons
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-3 text-left hover:border-[#D4AF37] transition-colors cursor-pointer"
          >
            <Palette className="w-4 h-4 text-[#D4AF37]" />
            <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
              Customization
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              7 boards · 6 piece sets
            </div>
          </button>
        </div>
      </div>

      {/* Saved Offline / Resumable Games (IndexedDB) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2]">
            Saved Games ({savedGames.length})
          </span>
          <button
            type="button"
            onClick={() => onNavigate('tournaments')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer"
          >
            <Trophy className="w-3 h-3" />
            Tournaments
          </button>
        </div>
        {savedGames.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4AF37]/30 px-3 py-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
            Save any active match from the board dock to resume it offline anytime.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scroll pr-1">
            {savedGames.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                    {g.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {g.history.length} moves · {new Date(g.savedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResumeSavedGame(g)}
                    className="rounded-lg bg-[#D4AF37] px-2.5 py-1 text-[11px] font-bold text-[#080B14] cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedGame(g.id)}
                    aria-label="Delete saved game"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Friends Quick Challenge */}
      {friends.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
            Challenge a Friend
          </div>
          <div className="space-y-1.5">
            {friends.slice(0, 4).map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-[#D4AF37]/20 bg-white/80 dark:bg-[#080B14]/70 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                    {f.friendUsername}
                  </div>
                  <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    {f.friendCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChallengeFriend(f.friendUsername)}
                  className="rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 text-[11px] font-semibold text-slate-900 dark:text-[#D4AF37] cursor-pointer"
                >
                  Create Invite
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notifications */}
      {notifications.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-[#F5F0E2]">
              <Bell className="w-3.5 h-3.5 text-[#D4AF37]" />
              Royal Dispatches {unreadCount > 0 ? `(${unreadCount})` : ''}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkNotificationsRead}
                className="text-[11px] font-semibold text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {notifications.slice(0, 3).map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  n.read
                    ? 'border-slate-300/60 dark:border-slate-800 bg-white/60 dark:bg-[#080B14]/50'
                    : 'border-[#D4AF37]/45 bg-[#D4AF37]/10'
                }`}
              >
                <div className="font-semibold text-slate-900 dark:text-[#F5F0E2]">
                  {n.title}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  {n.body}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
