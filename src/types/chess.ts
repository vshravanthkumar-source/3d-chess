export type ScreenTab =
  | 'home'
  | 'play'
  | 'match'
  | 'academy'
  | 'puzzles'
  | 'tournaments'
  | 'leaderboard'
  | 'profile'
  | 'studio'
  | 'settings';

export type GameMode = 'ai' | 'pvp' | 'online' | 'puzzle' | 'tournament' | 'endgame';

// 20-tier Stockfish calibration (1 = Beginner ~600 ELO -> 20 = Grandmaster ~2850 ELO)
export type AILevel = number;

export type TimeControlId = '3+2' | '5+0' | '10+0' | '30+0' | 'untimed';

export type BoardMaterial =
  | 'Sapphire Blue'
  | 'Royal Gold'
  | 'Emerald Green'
  | 'Obsidian Black'
  | 'Silver Platinum'
  | 'Classic Wood'
  | 'Crystal Glass';

export type ChessSetStyle =
  | 'Royal King'
  | 'Classic Staunton'
  | 'Marble'
  | 'Crystal'
  | 'Obsidian'
  | 'Metallic';

export type LightingPreset = 'Royal Palace' | 'Studio' | 'Midnight' | 'Sunset';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type AppLanguage = 'en' | 'es' | 'fr' | 'de' | 'hi';

export type AnimSpeed = 1 | 2 | 3;

export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  piece: PieceType;
  color: PieceColor;
  captured?: PieceType;
  promotion?: PieceType;
  flags: string;
  fenAfter: string;
  evalCp: number;
  quality?: 'Best' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder';
}

export interface MatchSummary {
  id: string;
  opponent: string;
  mode: string;
  result: 'WIN' | 'LOSS' | 'DRAW';
  movesCount: number;
  eloDelta: number;
  date: string;
  pgn?: string;
}

export interface StudioSettings {
  boardMaterial: BoardMaterial;
  chessSet: ChessSetStyle;
  lighting: LightingPreset;
  graphicsQuality: GraphicsQuality;
  animSpeed: AnimSpeed;
  showCoordinates: boolean;
  soundEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  darkMode: boolean;
  language: AppLanguage;
  aiThinkTimeMs: number;
  highContrast: boolean;
  reducedMotion: boolean;
  largeText: boolean;
}

export const PLAYER_AVATARS = ['♔', '♕', '♖', '♗', '♘', '♙'] as const;

export interface RatingPoint {
  date: string;
  rapidElo: number;
  blitzElo: number;
}

export interface PlayerProfile {
  name: string;
  avatar: string;
  friendCode?: string;
  rapidElo: number;
  blitzElo: number;
  puzzleElo: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  bestStreak: number;
  solvedPuzzles: string[];
  tournamentWins: number;
  recentMatches: MatchSummary[];
  achievements: string[];
  ratingHistory?: RatingPoint[];
}

export interface ChessPuzzle {
  id: string;
  title: string;
  theme: string;
  rating: number;
  fen: string;
  solution: string[];
  hint: string;
}

export interface EndgameScenario {
  id: string;
  title: string;
  category: string;
  objective: string;
  fen: string;
  playerColor: PieceColor;
}

export interface TournamentOpponent {
  round: number;
  name: string;
  title: string;
  elo: number;
  level: AILevel;
  avatarSymbol: string;
}

export interface AILevelMeta {
  level: number;
  tier: string;
  name: string;
  elo: number;
  skill: number; // Stockfish Skill Level 0..20
  depth: number;
  randomness: number;
}

export function getAILevelMeta(levelInput: number | string): AILevelMeta {
  let lvl = typeof levelInput === 'number' ? Math.round(levelInput) : 8;
  if (levelInput === 'easy') lvl = 3;
  else if (levelInput === 'medium') lvl = 9;
  else if (levelInput === 'hard') lvl = 15;
  else if (levelInput === 'expert') lvl = 20;

  const clamped = Math.max(1, Math.min(20, lvl));
  const elo = 600 + (clamped - 1) * 118;
  const skill = clamped - 1; // 0..19, or 20 at lvl 20
  const depth = clamped <= 4 ? 1 : clamped <= 9 ? 2 : clamped <= 14 ? 3 : 4;
  const randomness = Math.max(0, Math.round((20 - clamped) * 2.5));

  let tier = 'Beginner';
  let name = `Palace Squire Lv.${clamped}`;
  if (clamped >= 18) {
    tier = 'Grandmaster';
    name = `Sapphire Grandmaster Lv.${clamped}`;
  } else if (clamped >= 14) {
    tier = 'Master';
    name = `Royal Master Lv.${clamped}`;
  } else if (clamped >= 9) {
    tier = 'Advanced';
    name = `Knight Tactician Lv.${clamped}`;
  } else if (clamped >= 5) {
    tier = 'Intermediate';
    name = `Castle Guard Lv.${clamped}`;
  }

  return {
    level: clamped,
    tier,
    name,
    elo,
    skill: clamped === 20 ? 20 : skill,
    depth,
    randomness,
  };
}

export const TIME_CONTROLS: Record<
  TimeControlId,
  { label: string; seconds: number; increment: number; category: string }
> = {
  '3+2': { label: '3 + 2', seconds: 180, increment: 2, category: 'Blitz' },
  '5+0': { label: '5 + 0', seconds: 300, increment: 0, category: 'Blitz' },
  '10+0': { label: '10 + 0', seconds: 600, increment: 0, category: 'Rapid' },
  '30+0': { label: '30 + 0', seconds: 1800, increment: 0, category: 'Classical' },
  untimed: { label: 'Untimed', seconds: 0, increment: 0, category: 'Casual' },
};

export const TOURNAMENT_LADDER: TournamentOpponent[] = [
  { round: 1, name: 'Rook Apprentice', title: 'Quarterfinal', elo: 836, level: 3, avatarSymbol: '♜' },
  { round: 2, name: 'Bishop Tactician', title: 'Semifinal', elo: 1426, level: 8, avatarSymbol: '♝' },
  { round: 3, name: 'Obsidian Master', title: 'Finalist', elo: 2134, level: 14, avatarSymbol: '♞' },
  { round: 4, name: 'Sapphire Monarch', title: 'Grand Championship', elo: 2842, level: 20, avatarSymbol: '♛' },
];
