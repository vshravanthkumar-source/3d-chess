import React, { useState } from 'react';
import type { User } from '@firebase/auth';
import { PLAYER_AVATARS, PlayerProfile } from '../types/chess';
import { AccountFriend, AccountNotification } from './HomePanel';
import { Award, Bell, LogIn, LogOut, RotateCcw, UserPlus } from './Icons';

interface ProfilePanelProps {
  profile: PlayerProfile;
  authUser: User | null;
  friends: AccountFriend[];
  notifications: AccountNotification[];
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateName: (name: string) => void;
  onUpdateAvatar: (avatar: string) => void;
  onAddFriend: (username: string, code: string) => Promise<void>;
  onChallengeFriend: (friendName: string) => void;
  onMarkNotificationsRead: () => void;
  onResetProfile: () => void;
}

export const ProfilePanel: React.FC<ProfilePanelProps> = ({
  profile,
  authUser,
  friends,
  notifications,
  onSignIn,
  onSignOut,
  onUpdateName,
  onUpdateAvatar,
  onAddFriend,
  onChallengeFriend,
  onMarkNotificationsRead,
  onResetProfile,
}) => {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [friendName, setFriendName] = useState('');
  const [friendCode, setFriendCode] = useState('');
  const [addingFriend, setAddingFriend] = useState(false);

  const totalGames = profile.wins + profile.losses + profile.draws;
  const winRate =
    totalGames > 0 ? Math.round((profile.wins / totalGames) * 100) : 0;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftName.trim()) {
      onUpdateName(draftName.trim());
    }
    setEditing(false);
  };

  const handleFriendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim()) return;
    setAddingFriend(true);
    try {
      await onAddFriend(friendName.trim(), friendCode.trim());
      setFriendName('');
      setFriendCode('');
    } finally {
      setAddingFriend(false);
    }
  };

  const historyPts =
    profile.ratingHistory && profile.ratingHistory.length > 0
      ? profile.ratingHistory
      : [{ date: 'Now', rapidElo: profile.rapidElo, blitzElo: profile.blitzElo }];

  const chartMin =
    Math.min(...historyPts.map((p) => Math.min(p.rapidElo, p.blitzElo))) - 40;
  const chartMax =
    Math.max(...historyPts.map((p) => Math.max(p.rapidElo, p.blitzElo))) + 40;
  const span = Math.max(80, chartMax - chartMin);

  const rapidPoints = historyPts
    .map((p, i) => {
      const x =
        historyPts.length === 1
          ? 140
          : 12 + (i / (historyPts.length - 1)) * 256;
      const y = 70 - ((p.rapidElo - chartMin) / span) * 56;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <aside className="animate-panel-enter w-full lg:w-[420px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
            Ratings & Cloud Account
          </div>
          <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1">
            Player Profile
          </h2>
        </div>

        {authUser ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#080B14] hover:brightness-105 cursor-pointer shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            Google Sign In
          </button>
        )}
      </div>

      {/* Player Card */}
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-white/85 dark:bg-[#080B14]/75 p-4 space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#D4AF37]/20 text-[#8C6B20] dark:text-[#D4AF37] flex items-center justify-center shrink-0 text-2xl font-semibold border border-[#D4AF37]/40">
            {profile.avatar || '♔'}
          </div>
          <div className="min-w-0 flex-1">
            {editing ? (
              <form onSubmit={handleSaveName} className="flex gap-1.5">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  maxLength={24}
                  className="w-36 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#101C38] px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-2.5 py-1 text-xs font-semibold text-[#080B14] cursor-pointer"
                >
                  Save
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                  {profile.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(profile.name);
                    setEditing(true);
                  }}
                  className="text-[11px] font-medium text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer"
                >
                  Edit
                </button>
              </div>
            )}
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
              <span>
                {profile.tournamentWins} Crowns · {profile.solvedPuzzles.length} Puzzles
              </span>
              {profile.friendCode && (
                <span className="font-mono-tabular rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#8C6B20] dark:text-[#D4AF37]">
                  {profile.friendCode}
                </span>
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Select Crest Avatar
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {PLAYER_AVATARS.map((av) => {
              const active = (profile.avatar || '♔') === av;
              return (
                <button
                  key={av}
                  type="button"
                  onClick={() => onUpdateAvatar(av)}
                  className={`h-9 rounded-xl border text-lg flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#8C6B20] dark:text-[#D4AF37]'
                      : 'border-slate-300/70 dark:border-slate-700 bg-white dark:bg-[#101C38] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {av}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ratings */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Rapid ELO
          </div>
          <div className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-[#D4AF37] mt-0.5">
            {profile.rapidElo}
          </div>
        </div>
        <div className="rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Blitz ELO
          </div>
          <div className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-[#F5F0E2] mt-0.5">
            {profile.blitzElo}
          </div>
        </div>
        <div className="rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Puzzle ELO
          </div>
          <div className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-[#F5F0E2] mt-0.5">
            {profile.puzzleElo}
          </div>
        </div>
      </div>

      {/* Rating Progression SVG Chart */}
      <div className="rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-3.5">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold text-slate-800 dark:text-[#F5F0E2]">
            Rating Progression
          </span>
          <span className="font-mono-tabular text-[11px] text-[#087CCB] dark:text-[#D4AF37]">
            Rapid {profile.rapidElo}
          </span>
        </div>
        <svg viewBox="0 0 280 80" className="w-full h-20 overflow-visible">
          <line x1="12" y1="70" x2="268" y2="70" stroke="rgba(212,175,55,0.22)" strokeWidth="1" />
          <line x1="12" y1="40" x2="268" y2="40" stroke="rgba(212,175,55,0.12)" strokeWidth="1" />
          <polyline
            fill="none"
            stroke="#D4AF37"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={rapidPoints}
          />
        </svg>
      </div>

      {/* Performance */}
      <div className="rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800 dark:text-[#F5F0E2]">
            Win Rate
          </span>
          <span className="font-mono-tabular font-semibold text-slate-900 dark:text-[#D4AF37]">
            {winRate}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#087CCB] to-[#D4AF37]"
            style={{ width: `${winRate}%` }}
          />
        </div>
        <div className="grid grid-cols-4 gap-2 pt-1 text-center">
          <div>
            <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {profile.wins}
            </div>
            <div className="text-[10px] text-slate-500">Wins</div>
          </div>
          <div>
            <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {profile.losses}
            </div>
            <div className="text-[10px] text-slate-500">Losses</div>
          </div>
          <div>
            <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {profile.draws}
            </div>
            <div className="text-[10px] text-slate-500">Draws</div>
          </div>
          <div>
            <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {profile.bestStreak}
            </div>
            <div className="text-[10px] text-slate-500">Best Streak</div>
          </div>
        </div>
      </div>

      {/* Friends Circle */}
      <div className="rounded-xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2]">
          Friends Circle ({friends.length})
        </div>
        {authUser ? (
          <form onSubmit={handleFriendSubmit} className="grid grid-cols-[1fr_92px_auto] gap-1.5">
            <input
              type="text"
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
              placeholder="Username"
              maxLength={24}
              className="min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101C38] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={friendCode}
              onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
              placeholder="Code"
              maxLength={12}
              className="min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101C38] px-2 py-1.5 text-xs font-mono-tabular text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={addingFriend || !friendName.trim()}
              aria-label="Add friend"
              className="inline-flex items-center justify-center rounded-lg bg-[#D4AF37] px-2.5 py-1.5 text-xs font-bold text-[#080B14] disabled:opacity-40 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Sign in with Google to save friends and send private match invitations.
          </p>
        )}

        {friends.length > 0 && (
          <div className="space-y-1.5">
            {friends.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between text-xs rounded-lg border border-[#D4AF37]/15 px-2.5 py-1.5"
              >
                <span className="font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                  {f.friendUsername}{' '}
                  <span className="font-mono-tabular text-[10px] text-slate-500">
                    ({f.friendCode})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onChallengeFriend(f.friendUsername)}
                  className="text-[11px] font-semibold text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer shrink-0"
                >
                  Invite
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Achievements */}
      <div>
        <h3 className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
          Achievements
        </h3>
        {profile.achievements.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Complete matches, solve puzzles, or win a tournament to unlock honors.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {profile.achievements.map((ach) => (
              <div
                key={ach}
                className="flex items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-2 text-xs font-medium text-slate-900 dark:text-[#D4AF37]"
              >
                <Award className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span className="truncate">{ach}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Notifications */}
      {notifications.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-[#F5F0E2]">
              <Bell className="w-3.5 h-3.5 text-[#D4AF37]" />
              Notifications
            </h3>
            <button
              type="button"
              onClick={onMarkNotificationsRead}
              className="text-[11px] font-semibold text-[#087CCB] dark:text-[#D4AF37] hover:underline cursor-pointer"
            >
              Mark read
            </button>
          </div>
          <div className="space-y-1.5">
            {notifications.slice(0, 4).map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-[#D4AF37]/20 bg-white/75 dark:bg-[#080B14]/65 px-3 py-2 text-xs"
              >
                <div className="font-semibold text-slate-900 dark:text-[#F5F0E2]">
                  {n.title}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {n.body}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Matches */}
      <div>
        <h3 className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2">
          Recent Matches
        </h3>
        {profile.recentMatches.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No completed matches recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#D4AF37]/15">
            {profile.recentMatches.slice(0, 8).map((m) => (
              <div
                key={m.id}
                className="py-2 flex items-center justify-between text-xs gap-2"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-[#F5F0E2] truncate">
                    vs {m.opponent} · {m.mode}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {m.movesCount} moves · {m.date}
                  </div>
                </div>
                <span
                  className={`font-semibold font-mono-tabular shrink-0 ${
                    m.result === 'WIN'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : m.result === 'LOSS'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#8C6B20] dark:text-[#D4AF37]'
                  }`}
                >
                  {m.result} {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={onResetProfile}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Local Record
        </button>
      </div>
    </aside>
  );
};
