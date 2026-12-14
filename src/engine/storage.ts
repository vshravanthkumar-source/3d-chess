import {
  AILevel,
  GameMode,
  MoveRecord,
  PieceColor,
  PlayerProfile,
  StudioSettings,
  TimeControlId,
} from '../types/chess';

const SETTINGS_KEY = 'royal_chess_3d_settings_v2';
const PROFILE_KEY = 'royal_chess_3d_profile_v2';
const SAVED_GAMES_LS_KEY = 'royal_chess_3d_saved_games_v1';
const IDB_NAME = 'royal_chess_3d_offline_db';
const IDB_STORE = 'saved_games';

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  boardMaterial: 'Sapphire Blue',
  chessSet: 'Royal King',
  lighting: 'Royal Palace',
  graphicsQuality: 'high',
  animSpeed: 2,
  showCoordinates: true,
  soundEnabled: true,
  sfxVolume: 0.8,
  musicEnabled: true,
  musicVolume: 0.32,
  darkMode: true,
  language: 'en',
  aiThinkTimeMs: 700,
  highContrast: false,
  reducedMotion: false,
  largeText: false,
};

export const DEFAULT_PROFILE: PlayerProfile = {
  name: 'Sky Monarch',
  avatar: '♔',
  friendCode: 'RC-LOCAL',
  rapidElo: 1420,
  blitzElo: 1380,
  puzzleElo: 1250,
  wins: 0,
  losses: 0,
  draws: 0,
  streak: 0,
  bestStreak: 0,
  solvedPuzzles: [],
  tournamentWins: 0,
  recentMatches: [],
  achievements: [],
  ratingHistory: [{ date: 'Start', rapidElo: 1420, blitzElo: 1380 }],
};

export interface OfflineSavedGame {
  id: string;
  title: string;
  mode: GameMode;
  aiLevel: AILevel;
  humanColor: PieceColor;
  timeControl: TimeControlId;
  fen: string;
  initialFen: string;
  history: MoveRecord[];
  whiteTime: number;
  blackTime: number;
  savedAt: string;
}

export function loadStudioSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_STUDIO_SETTINGS;
    return { ...DEFAULT_STUDIO_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STUDIO_SETTINGS;
  }
}

export function saveStudioSettings(settings: StudioSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflineGame(game: OfflineSavedGame): Promise<void> {
  const db = await openOfflineDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(game);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return;
    } catch {
      db.close();
    }
  }
  try {
    const existing = listSavedGamesSync();
    const next = [game, ...existing.filter((g) => g.id !== game.id)].slice(0, 12);
    localStorage.setItem(SAVED_GAMES_LS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function listSavedGamesSync(): OfflineSavedGame[] {
  try {
    const raw = localStorage.getItem(SAVED_GAMES_LS_KEY);
    return raw ? (JSON.parse(raw) as OfflineSavedGame[]) : [];
  } catch {
    return [];
  }
}

export async function listOfflineGames(): Promise<OfflineSavedGame[]> {
  const db = await openOfflineDb();
  if (db) {
    try {
      const rows = await new Promise<OfflineSavedGame[]>((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => resolve((req.result as OfflineSavedGame[]) || []);
        req.onerror = () => resolve([]);
      });
      db.close();
      return rows.sort(
        (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
      );
    } catch {
      db.close();
    }
  }
  return listSavedGamesSync();
}

export async function deleteOfflineGame(id: string): Promise<void> {
  const db = await openOfflineDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();
    } catch {
      db.close();
    }
  }
  try {
    const next = listSavedGamesSync().filter((g) => g.id !== id);
    localStorage.setItem(SAVED_GAMES_LS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}
