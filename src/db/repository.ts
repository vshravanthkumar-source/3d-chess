import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  friends,
  gameMoves,
  games,
  notifications,
  playerProfiles,
  tournamentParticipants,
  tournaments,
  userSettings,
  users,
} from './schema.ts';

function generateFriendCode(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  return `RC-${(hash % 900000 + 100000).toString(36).toUpperCase().padStart(4, '0')}`;
}

export async function ensureSeedTournaments() {
  try {
    const defaults = [
      {
        slug: 'royal-crown-cup',
        title: 'Royal Crown Cup',
        description: '4-round knockout ladder culminating against the Sapphire Monarch.',
        status: 'active',
        maxRounds: 4,
      },
      {
        slug: 'sapphire-blitz-open',
        title: 'Sapphire Blitz Open',
        description: 'Fast-paced 3+2 blitz circuit testing tactical precision under pressure.',
        status: 'active',
        maxRounds: 4,
      },
      {
        slug: 'palace-grand-classic',
        title: 'Palace Grand Classical',
        description: 'Classical 30+0 master bracket for deep positional calculation.',
        status: 'upcoming',
        maxRounds: 4,
      },
    ];
    for (const t of defaults) {
      await db
        .insert(tournaments)
        .values(t)
        .onConflictDoNothing({ target: tournaments.slug });
    }
  } catch (error) {
    console.error('Tournament seed check failed:', error);
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const cleanName =
      (displayName || email.split('@')[0] || 'Royal Monarch')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .slice(0, 24) || 'Royal Monarch';

    const [user] = await db
      .insert(users)
      .values({
        uid,
        email,
        username: cleanName,
        avatar: '♔',
        friendCode: generateFriendCode(uid),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    const existingProfile = await db
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.userId, user.id))
      .limit(1);

    if (existingProfile.length === 0) {
      await db
        .insert(playerProfiles)
        .values({
          userId: user.id,
          ratingHistory: [
            {
              date: new Date().toLocaleDateString(),
              rapidElo: 1420,
              blitzElo: 1380,
            },
          ],
        })
        .onConflictDoNothing({ target: playerProfiles.userId });

      await db.insert(notifications).values({
        userId: user.id,
        title: 'Welcome to Royal Chess 3D',
        body: 'Your account is synced with cloud ratings, match archives, and leaderboard rankings.',
      });
    }

    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getFullAccountSnapshot(userId: number) {
  try {
    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const [profRow] = await db
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.userId, userId))
      .limit(1);

    const recentGames = await db
      .select()
      .from(games)
      .where(eq(games.userId, userId))
      .orderBy(desc(games.createdAt))
      .limit(20);

    const unlocked = await db
      .select()
      .from(achievements)
      .where(eq(achievements.userId, userId))
      .orderBy(desc(achievements.unlockedAt));

    const friendRows = await db
      .select()
      .from(friends)
      .where(eq(friends.userId, userId))
      .orderBy(desc(friends.createdAt));

    const notifRows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(15);

    const [settingsRow] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);

    return {
      user: userRow
        ? {
            id: userRow.id,
            username: userRow.username,
            avatar: userRow.avatar,
            friendCode: userRow.friendCode,
          }
        : null,
      profile: profRow ?? null,
      recentGames,
      achievements: unlocked.map((a) => a.title),
      friends: friendRows,
      notifications: notifRows,
      settings: settingsRow?.settingsJson ?? null,
    };
  } catch (error) {
    console.error('Failed to fetch account snapshot:', error);
    throw new Error('Failed to load profile data.', { cause: error });
  }
}

export async function updateUserIdentity(
  userId: number,
  username: string,
  avatar: string
) {
  try {
    const cleanName = username.trim().slice(0, 24) || 'Royal Monarch';
    const cleanAvatar = avatar.trim().slice(0, 4) || '♔';
    const [updated] = await db
      .update(users)
      .set({
        username: cleanName,
        avatar: cleanAvatar,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update user identity:', error);
    throw new Error('Failed to update profile.', { cause: error });
  }
}

export async function upsertUserSettings(
  userId: number,
  settingsJson: Record<string, unknown>
) {
  try {
    const [row] = await db
      .insert(userSettings)
      .values({
        userId,
        settingsJson,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          settingsJson,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to save user settings:', error);
    throw new Error('Failed to save settings.', { cause: error });
  }
}

export interface SaveGameInput {
  mode: string;
  opponentName: string;
  opponentElo: number;
  playerColor: string;
  result: 'WIN' | 'LOSS' | 'DRAW';
  terminationReason: string;
  eloDelta: number;
  isBlitz: boolean;
  movesCount: number;
  pgn: string;
  finalFen: string;
  tournamentWon?: boolean;
  moves: {
    ply: number;
    san: string;
    fromSquare: string;
    toSquare: string;
    evalCp: number;
    quality?: string;
  }[];
  unlockedTitles?: string[];
}

export async function recordCompletedGame(
  userId: number,
  input: SaveGameInput
) {
  try {
    const [createdGame] = await db
      .insert(games)
      .values({
        userId,
        mode: input.mode,
        opponentName: input.opponentName.slice(0, 48),
        opponentElo: input.opponentElo,
        playerColor: input.playerColor,
        result: input.result,
        terminationReason: input.terminationReason.slice(0, 120),
        eloDelta: input.eloDelta,
        movesCount: input.movesCount,
        pgn: input.pgn,
        finalFen: input.finalFen,
      })
      .returning();

    if (input.moves.length > 0) {
      await db.insert(gameMoves).values(
        input.moves.map((m) => ({
          gameId: createdGame.id,
          ply: m.ply,
          san: m.san,
          fromSquare: m.fromSquare,
          toSquare: m.toSquare,
          evalCp: m.evalCp,
          quality: m.quality ?? null,
        }))
      );
    }

    const [prof] = await db
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.userId, userId))
      .limit(1);

    if (prof) {
      const isWin = input.result === 'WIN';
      const isDraw = input.result === 'DRAW';
      const nextStreak = isWin ? prof.streak + 1 : 0;
      const nextBest = Math.max(prof.bestStreak, nextStreak);
      const nextRapid = input.isBlitz
        ? prof.rapidElo
        : Math.max(400, prof.rapidElo + input.eloDelta);
      const nextBlitz = input.isBlitz
        ? Math.max(400, prof.blitzElo + input.eloDelta)
        : prof.blitzElo;

      const historyEntry = {
        date: new Date().toLocaleDateString(),
        rapidElo: nextRapid,
        blitzElo: nextBlitz,
      };
      const nextRatingHistory = [...prof.ratingHistory, historyEntry].slice(-30);

      await db
        .update(playerProfiles)
        .set({
          rapidElo: nextRapid,
          blitzElo: nextBlitz,
          wins: prof.wins + (isWin ? 1 : 0),
          losses: prof.losses + (!isWin && !isDraw ? 1 : 0),
          draws: prof.draws + (isDraw ? 1 : 0),
          streak: nextStreak,
          bestStreak: nextBest,
          tournamentWins: prof.tournamentWins + (input.tournamentWon ? 1 : 0),
          ratingHistory: nextRatingHistory,
          updatedAt: new Date(),
        })
        .where(eq(playerProfiles.userId, userId));
    }

    if (input.unlockedTitles && input.unlockedTitles.length > 0) {
      const existing = await db
        .select()
        .from(achievements)
        .where(eq(achievements.userId, userId));
      const existingSet = new Set(existing.map((a) => a.title));

      for (const title of input.unlockedTitles) {
        if (!existingSet.has(title)) {
          const code = title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          await db.insert(achievements).values({ userId, code, title });
          await db.insert(notifications).values({
            userId,
            title: `Achievement Unlocked: ${title}`,
            body: `Earned during ${input.mode} play against ${input.opponentName}.`,
          });
        }
      }
    }

    return createdGame;
  } catch (error) {
    console.error('Failed to record completed game:', error);
    throw new Error('Failed to save completed game.', { cause: error });
  }
}

export async function getGameMovesForUser(userId: number, gameId: number) {
  try {
    const [gameRow] = await db
      .select()
      .from(games)
      .where(and(eq(games.id, gameId), eq(games.userId, userId)))
      .limit(1);

    if (!gameRow) return null;

    const moves = await db
      .select()
      .from(gameMoves)
      .where(eq(gameMoves.gameId, gameId))
      .orderBy(gameMoves.ply);

    return { game: gameRow, moves };
  } catch (error) {
    console.error('Failed to fetch game moves:', error);
    throw new Error('Failed to load game replay.', { cause: error });
  }
}

export async function recordPuzzleSolved(
  userId: number,
  puzzleId: string,
  ratingGain = 18
) {
  try {
    const [prof] = await db
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.userId, userId))
      .limit(1);

    if (!prof) return null;
    if (prof.solvedPuzzles.includes(puzzleId)) return prof;

    const nextSolved = [...prof.solvedPuzzles, puzzleId];
    const [updated] = await db
      .update(playerProfiles)
      .set({
        puzzleElo: prof.puzzleElo + ratingGain,
        solvedPuzzles: nextSolved,
        updatedAt: new Date(),
      })
      .where(eq(playerProfiles.userId, userId))
      .returning();

    if (nextSolved.length >= 3) {
      const existing = await db
        .select()
        .from(achievements)
        .where(
          and(eq(achievements.userId, userId), eq(achievements.title, 'Tactician'))
        )
        .limit(1);
      if (existing.length === 0) {
        await db.insert(achievements).values({
          userId,
          code: 'tactician',
          title: 'Tactician',
        });
      }
    }

    return updated;
  } catch (error) {
    console.error('Failed to record solved puzzle:', error);
    throw new Error('Failed to save puzzle progress.', { cause: error });
  }
}

export async function getLeaderboardRows() {
  try {
    const rows = await db
      .select({
        username: users.username,
        avatar: users.avatar,
        rapidElo: playerProfiles.rapidElo,
        blitzElo: playerProfiles.blitzElo,
        puzzleElo: playerProfiles.puzzleElo,
        wins: playerProfiles.wins,
        losses: playerProfiles.losses,
        draws: playerProfiles.draws,
        bestStreak: playerProfiles.bestStreak,
        tournamentWins: playerProfiles.tournamentWins,
      })
      .from(playerProfiles)
      .innerJoin(users, eq(playerProfiles.userId, users.id))
      .orderBy(desc(playerProfiles.rapidElo))
      .limit(25);

    return rows;
  } catch (error) {
    console.error('Failed to fetch leaderboard:', error);
    throw new Error('Failed to load leaderboard.', { cause: error });
  }
}

export async function listTournamentsWithUser(userId?: number) {
  try {
    await ensureSeedTournaments();
    const list = await db.select().from(tournaments).orderBy(tournaments.id);
    if (!userId) {
      return list.map((t) => ({ ...t, participation: null }));
    }
    const parts = await db
      .select()
      .from(tournamentParticipants)
      .where(eq(tournamentParticipants.userId, userId));
    const map = new Map(parts.map((p) => [p.tournamentId, p]));
    return list.map((t) => ({
      ...t,
      participation: map.get(t.id) ?? null,
    }));
  } catch (error) {
    console.error('Failed to load tournaments:', error);
    throw new Error('Failed to load tournaments.', { cause: error });
  }
}

export async function joinTournamentForUser(
  userId: number,
  tournamentId: number
) {
  try {
    const existing = await db
      .select()
      .from(tournamentParticipants)
      .where(
        and(
          eq(tournamentParticipants.tournamentId, tournamentId),
          eq(tournamentParticipants.userId, userId)
        )
      )
      .limit(1);

    if (existing.length > 0) return existing[0];

    const [created] = await db
      .insert(tournamentParticipants)
      .values({
        tournamentId,
        userId,
        currentRound: 0,
        score: 0,
        completed: false,
      })
      .returning();

    await db.insert(notifications).values({
      userId,
      title: 'Tournament Entry Confirmed',
      body: 'You have entered the championship bracket. Good luck!',
    });

    return created;
  } catch (error) {
    console.error('Failed to join tournament:', error);
    throw new Error('Failed to join tournament.', { cause: error });
  }
}

export async function addFriendForUser(
  userId: number,
  friendUsername: string,
  friendCode: string
) {
  try {
    const cleanName = friendUsername.trim().slice(0, 24);
    const cleanCode = friendCode.trim().toUpperCase().slice(0, 16) || 'RC-GUEST';
    const [row] = await db
      .insert(friends)
      .values({
        userId,
        friendUsername: cleanName,
        friendCode: cleanCode,
        status: 'accepted',
      })
      .returning();

    await db.insert(notifications).values({
      userId,
      title: `Friend Added: ${cleanName}`,
      body: `You can now send ${cleanName} a private room invite code anytime.`,
    });

    return row;
  } catch (error) {
    console.error('Failed to add friend:', error);
    throw new Error('Failed to add friend.', { cause: error });
  }
}

export async function markAllNotificationsRead(userId: number) {
  try {
    await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.userId, userId));
  } catch (error) {
    console.error('Failed to mark notifications read:', error);
    throw new Error('Failed to update notifications.', { cause: error });
  }
}
