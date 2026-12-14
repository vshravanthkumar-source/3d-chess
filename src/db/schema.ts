import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  username: text('username').notNull(),
  avatar: text('avatar').notNull().default('♔'),
  friendCode: text('friend_code').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const playerProfiles = pgTable('player_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  rapidElo: integer('rapid_elo').notNull().default(1420),
  blitzElo: integer('blitz_elo').notNull().default(1380),
  puzzleElo: integer('puzzle_elo').notNull().default(1250),
  wins: integer('wins').notNull().default(0),
  losses: integer('losses').notNull().default(0),
  draws: integer('draws').notNull().default(0),
  streak: integer('streak').notNull().default(0),
  bestStreak: integer('best_streak').notNull().default(0),
  tournamentWins: integer('tournament_wins').notNull().default(0),
  solvedPuzzles: jsonb('solved_puzzles').$type<string[]>().notNull().default([]),
  ratingHistory: jsonb('rating_history')
    .$type<{ date: string; rapidElo: number; blitzElo: number }[]>()
    .notNull()
    .default([]),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const games = pgTable('games', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  mode: text('mode').notNull(),
  opponentName: text('opponent_name').notNull(),
  opponentElo: integer('opponent_elo').notNull().default(1400),
  playerColor: text('player_color').notNull().default('w'),
  result: text('result').notNull(), // 'WIN' | 'LOSS' | 'DRAW'
  terminationReason: text('termination_reason').notNull(),
  eloDelta: integer('elo_delta').notNull().default(0),
  movesCount: integer('moves_count').notNull().default(0),
  pgn: text('pgn').notNull().default(''),
  finalFen: text('final_fen').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameMoves = pgTable('game_moves', {
  id: serial('id').primaryKey(),
  gameId: integer('game_id')
    .references(() => games.id, { onDelete: 'cascade' })
    .notNull(),
  ply: integer('ply').notNull(),
  san: text('san').notNull(),
  fromSquare: text('from_square').notNull(),
  toSquare: text('to_square').notNull(),
  evalCp: integer('eval_cp').notNull().default(0),
  quality: text('quality'),
});

export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
});

export const tournaments = pgTable('tournaments', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('active'),
  maxRounds: integer('max_rounds').notNull().default(4),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tournamentParticipants = pgTable('tournament_participants', {
  id: serial('id').primaryKey(),
  tournamentId: integer('tournament_id')
    .references(() => tournaments.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  currentRound: integer('current_round').notNull().default(0),
  score: integer('score').notNull().default(0),
  completed: boolean('completed').notNull().default(false),
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
});

export const friends = pgTable('friends', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  friendUsername: text('friend_username').notNull(),
  friendCode: text('friend_code').notNull(),
  status: text('status').notNull().default('accepted'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userSettings = pgTable('user_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(playerProfiles, {
    fields: [users.id],
    references: [playerProfiles.userId],
  }),
  settings: one(userSettings, {
    fields: [users.id],
    references: [userSettings.userId],
  }),
  games: many(games),
  achievements: many(achievements),
  friends: many(friends),
  notifications: many(notifications),
}));

export const gamesRelations = relations(games, ({ one, many }) => ({
  user: one(users, {
    fields: [games.userId],
    references: [users.id],
  }),
  moves: many(gameMoves),
}));

export const gameMovesRelations = relations(gameMoves, ({ one }) => ({
  game: one(games, {
    fields: [gameMoves.gameId],
    references: [games.id],
  }),
}));
