import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Move, Square } from 'chess.js';
import type { User } from '@firebase/auth';
import {
  ChevronDown,
  ChevronUp,
  Flag,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  Music,
  Redo2,
  RotateCcw,
  Save,
  Scale,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
} from './components/Icons';
import {
  AILevel,
  GameMode,
  MoveRecord,
  PieceColor,
  PieceType,
  PlayerProfile,
  ScreenTab,
  StudioSettings,
  TIME_CONTROLS,
  TOURNAMENT_LADDER,
  TimeControlId,
  getAILevelMeta,
} from './types/chess';
import {
  classifyMoveQuality,
  evaluatePosition,
  generateCoachReport,
} from './engine/chessAI';
import { stockfishService } from './engine/stockfishService';
import { ENDGAME_LAB, VERIFIED_PUZZLES } from './engine/puzzles';
import { AcademyLesson } from './engine/academyData';
import { t } from './engine/i18n';
import {
  DEFAULT_PROFILE,
  OfflineSavedGame,
  deleteOfflineGame,
  listOfflineGames,
  loadProfile,
  loadStudioSettings,
  saveOfflineGame,
  saveProfile,
  saveStudioSettings,
} from './engine/storage';
import {
  authFetch,
  logOut,
  signInWithGoogle,
  subscribeAuthState,
} from './lib/firebase';
import { soundEngine } from './audio/soundEngine';
import {
  ChessWebSocketClient,
  OnlineRoomState,
  PublicRoomListing,
  fetchOpenRooms,
  getOrCreateClientId,
} from './multiplayer/wsClient';
import { ChessSceneCanvas, LastMoveAnimInfo } from './three/ChessSceneCanvas';
import { HomePanel, AccountFriend, AccountNotification } from './components/HomePanel';
import { PlayLobby } from './components/PlayLobby';
import { MatchSidebar } from './components/MatchSidebar';
import { AcademyPanel } from './components/AcademyPanel';
import { PuzzlesPanel } from './components/PuzzlesPanel';
import { TournamentsPanel } from './components/TournamentsPanel';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { StudioPanel } from './components/StudioPanel';
import { ProfilePanel } from './components/ProfilePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { PromotionModal } from './components/PromotionModal';
import { GameResultModal } from './components/GameResultModal';

const NAV_ITEMS: { id: ScreenTab; i18nKey: string }[] = [
  { id: 'home', i18nKey: 'home' },
  { id: 'play', i18nKey: 'play' },
  { id: 'match', i18nKey: 'match' },
  { id: 'academy', i18nKey: 'academy' },
  { id: 'puzzles', i18nKey: 'puzzles' },
  { id: 'tournaments', i18nKey: 'tournaments' },
  { id: 'leaderboard', i18nKey: 'leaderboard' },
  { id: 'studio', i18nKey: 'studio' },
  { id: 'profile', i18nKey: 'profile' },
  { id: 'settings', i18nKey: 'settings' },
];

function findCheckedKingSquare(chess: Chess): Square | null {
  if (!chess.inCheck()) return null;
  const turn = chess.turn();
  const board = chess.board();
  const files = 'abcdefgh';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === 'k' && p.color === turn) {
        return `${files[c]}${8 - r}` as Square;
      }
    }
  }
  return null;
}

export function App() {
  const [settings, setSettings] = useState<StudioSettings>(() => loadStudioSettings());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [friends, setFriends] = useState<AccountFriend[]>([]);
  const [notifications, setNotifications] = useState<AccountNotification[]>([]);
  const [savedGames, setSavedGames] = useState<OfflineSavedGame[]>([]);

  const [screen, setScreen] = useState<ScreenTab>('play');
  const [zenMode, setZenMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Lobby config (20 Stockfish tiers; default Level 8)
  const [lobbyMode, setLobbyMode] = useState<GameMode>('ai');
  const [aiLevel, setAiLevel] = useState<AILevel>(8);
  const [playerSideChoice, setPlayerSideChoice] = useState<PieceColor | 'random'>('w');
  const [timeControl, setTimeControl] = useState<TimeControlId>('10+0');
  const [selectedPuzzleIdx, setSelectedPuzzleIdx] = useState(0);
  const [tournamentRound, setTournamentRound] = useState(0);
  const [selectedEndgameIdx, setSelectedEndgameIdx] = useState(0);

  // Active Match config
  const [activeMode, setActiveMode] = useState<GameMode>('ai');
  const [activeAiLevel, setActiveAiLevel] = useState<AILevel>(8);
  const [humanColor, setHumanColor] = useState<PieceColor>('w');
  const [activeTimeControl, setActiveTimeControl] = useState<TimeControlId>('10+0');

  // Chess state
  const chessRef = useRef<Chess>(new Chess());
  const [initialFen, setInitialFen] = useState<string>(() => chessRef.current.fen());
  const [fen, setFen] = useState<string>(() => chessRef.current.fen());
  const [history, setHistory] = useState<MoveRecord[]>([]);
  const [redoStack, setRedoStack] = useState<MoveRecord[]>([]);
  const [viewMoveIndex, setViewMoveIndex] = useState<number | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<{ to: Square; isCapture: boolean }[]>([]);
  const [lastMove, setLastMove] = useState<LastMoveAnimInfo | null>(null);
  const [hintMove, setHintMove] = useState<{ from: Square; to: Square } | null>(null);
  const [evalCp, setEvalCp] = useState<number>(0);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [lastAiExplanation, setLastAiExplanation] = useState<string | null>(null);
  const [lastEngineSource, setLastEngineSource] = useState<string | null>(null);
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  const [winner, setWinner] = useState<PieceColor | 'draw' | null>(null);
  const [resultDismissed, setResultDismissed] = useState(false);
  const [lastEloDelta, setLastEloDelta] = useState<number | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: PieceColor;
  } | null>(null);

  // Puzzle state
  const [puzzleStep, setPuzzleStep] = useState(0);
  const [puzzleSolved, setPuzzleSolved] = useState(false);
  const [puzzleFailed, setPuzzleFailed] = useState(false);

  // Clocks
  const [whiteTime, setWhiteTime] = useState(600);
  const [blackTime, setBlackTime] = useState(600);

  // Board piece cascade trigger
  const [boardResetTrigger, setBoardResetTrigger] = useState(0);

  // Online Multiplayer state
  const clientId = useMemo(() => getOrCreateClientId(), []);
  const wsClientRef = useRef<ChessWebSocketClient | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [openRooms, setOpenRooms] = useState<PublicRoomListing[]>([]);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomState | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const prevOnlineRoomRef = useRef<OnlineRoomState | null>(null);
  const recordedOnlineFinishRef = useRef<string | null>(null);
  const settingsSyncTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  // Load offline saved games from IndexedDB
  const refreshSavedGames = useCallback(async () => {
    const gamesList = await listOfflineGames();
    setSavedGames(gamesList);
  }, []);

  useEffect(() => {
    refreshSavedGames();
  }, [refreshSavedGames]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showNotice('Fullscreen mode is restricted by this browser window.');
    }
  }, [showNotice]);

  // Sync Firebase Auth + Cloud SQL Account Snapshot
  const hydrateCloudAccount = useCallback(async () => {
    try {
      const res = await authFetch('/api/me');
      if (!res.ok) return;
      const data = await res.json();
      if (data.user && data.profile) {
        const mappedMatches = Array.isArray(data.recentGames)
          ? data.recentGames.map((g: Record<string, unknown>) => ({
              id: String(g.id),
              opponent: String(g.opponentName || 'Opponent'),
              mode: String(g.mode || 'ai'),
              result: (g.result as 'WIN' | 'LOSS' | 'DRAW') || 'DRAW',
              movesCount: Math.ceil((Number(g.movesCount) || 0) / 2),
              eloDelta: Number(g.eloDelta) || 0,
              date: g.createdAt
                ? new Date(String(g.createdAt)).toLocaleDateString()
                : new Date().toLocaleDateString(),
              pgn: typeof g.pgn === 'string' ? g.pgn : undefined,
            }))
          : [];

        setProfile((prev) => ({
          ...prev,
          name: String(data.user.username || prev.name),
          avatar: String(data.user.avatar || prev.avatar),
          friendCode: String(data.user.friendCode || prev.friendCode || 'RC-CLOUD'),
          rapidElo: Number(data.profile.rapidElo) || prev.rapidElo,
          blitzElo: Number(data.profile.blitzElo) || prev.blitzElo,
          puzzleElo: Number(data.profile.puzzleElo) || prev.puzzleElo,
          wins: Number(data.profile.wins) ?? prev.wins,
          losses: Number(data.profile.losses) ?? prev.losses,
          draws: Number(data.profile.draws) ?? prev.draws,
          streak: Number(data.profile.streak) ?? prev.streak,
          bestStreak: Number(data.profile.bestStreak) ?? prev.bestStreak,
          tournamentWins: Number(data.profile.tournamentWins) ?? prev.tournamentWins,
          solvedPuzzles: Array.isArray(data.profile.solvedPuzzles)
            ? data.profile.solvedPuzzles
            : prev.solvedPuzzles,
          ratingHistory: Array.isArray(data.profile.ratingHistory)
            ? data.profile.ratingHistory
            : prev.ratingHistory,
          achievements: Array.isArray(data.achievements)
            ? data.achievements
            : prev.achievements,
          recentMatches: mappedMatches.length > 0 ? mappedMatches : prev.recentMatches,
        }));
      }
      if (Array.isArray(data.friends)) setFriends(data.friends);
      if (Array.isArray(data.notifications)) setNotifications(data.notifications);
      if (data.settings && typeof data.settings === 'object') {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
    } catch {
      // keep local profile seamlessly
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      setAuthUser(user);
      if (user) {
        hydrateCloudAccount();
      } else {
        setFriends([]);
        setNotifications([]);
      }
    });
    return () => unsub();
  }, [hydrateCloudAccount]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showNotice('Signed in and synced with Royal Cloud.');
    } catch {
      showNotice('Google sign-in popup was closed or blocked.');
    }
  }, [showNotice]);

  const handleSignOut = useCallback(async () => {
    try {
      await logOut();
      showNotice('Signed out cleanly.');
    } catch {
      // ignore
    }
  }, [showNotice]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
    soundEngine.setSfxConfig(settings.soundEnabled, settings.sfxVolume ?? 0.8);
    soundEngine.setMusicConfig(
      settings.musicEnabled ?? true,
      settings.musicVolume ?? 0.32
    );
    saveStudioSettings(settings);

    if (authUser) {
      if (settingsSyncTimerRef.current) {
        window.clearTimeout(settingsSyncTimerRef.current);
      }
      settingsSyncTimerRef.current = window.setTimeout(() => {
        authFetch('/api/settings', {
          method: 'PUT',
          body: JSON.stringify({ settings }),
        }).catch(() => {});
      }, 650);
    }
  }, [authUser, settings]);

  useEffect(() => {
    const unlock = () => {
      if (settings.musicEnabled) {
        soundEngine.startMusicOnGesture();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [settings.musicEnabled]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  const updateSettings = useCallback((patch: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const displayedFen = useMemo(() => {
    if (viewMoveIndex === null) return fen;
    if (viewMoveIndex < 0) return initialFen;
    return history[viewMoveIndex]?.fenAfter ?? fen;
  }, [fen, history, initialFen, viewMoveIndex]);

  const displayedTurn: PieceColor = useMemo(() => {
    return new Chess(displayedFen).turn();
  }, [displayedFen]);

  const displayedEvalCp = useMemo(() => {
    if (viewMoveIndex === null) return evalCp;
    if (viewMoveIndex < 0) return 0;
    return history[viewMoveIndex]?.evalCp ?? evalCp;
  }, [evalCp, history, viewMoveIndex]);

  const displayedLastMove: LastMoveAnimInfo | null = useMemo(() => {
    if (viewMoveIndex === null) return lastMove;
    if (viewMoveIndex < 0) return null;
    const m = history[viewMoveIndex];
    if (!m) return null;
    return {
      from: m.from as Square,
      to: m.to as Square,
      isCastle: m.flags.includes('k') || m.flags.includes('q'),
      isCapture: Boolean(m.captured),
      isEnPassant: m.flags.includes('e'),
      isPromotion: Boolean(m.promotion),
    };
  }, [history, lastMove, viewMoveIndex]);

  const checkSquare = useMemo(() => {
    return findCheckedKingSquare(new Chess(displayedFen));
  }, [displayedFen]);

  const isCheckmate = useMemo(() => {
    return new Chess(displayedFen).isCheckmate();
  }, [displayedFen]);

  const coachReport = useMemo(() => {
    const sliced =
      viewMoveIndex === null
        ? history
        : viewMoveIndex < 0
          ? []
          : history.slice(0, viewMoveIndex + 1);
    return generateCoachReport(displayedFen, sliced, null);
  }, [displayedFen, history, viewMoveIndex]);

  const recordMatchOutcome = useCallback(
    (
      outcomeWinner: PieceColor | 'draw',
      modeUsed: GameMode,
      aiLvl: AILevel,
      humanCol: PieceColor,
      movesSnapshot: MoveRecord[],
      reasonText: string,
      overrideOppName?: string,
      overrideOppElo?: number
    ) => {
      if (modeUsed === 'pvp' || modeUsed === 'puzzle') {
        setLastEloDelta(null);
        return;
      }

      const aiMeta = getAILevelMeta(aiLvl);
      const isWin = outcomeWinner === humanCol;
      const isDraw = outcomeWinner === 'draw';
      const oppName =
        overrideOppName ||
        (modeUsed === 'tournament'
          ? TOURNAMENT_LADDER[Math.min(tournamentRound, 3)].name
          : modeUsed === 'endgame'
            ? ENDGAME_LAB[selectedEndgameIdx].title
            : aiMeta.name);

      const oppElo =
        overrideOppElo ??
        (modeUsed === 'tournament'
          ? TOURNAMENT_LADDER[Math.min(tournamentRound, 3)].elo
          : aiMeta.elo);

      const isBlitz = activeTimeControl === '3+2' || activeTimeControl === '5+0';
      const currentElo = isBlitz ? profile.blitzElo : profile.rapidElo;
      const expected = 1 / (1 + Math.pow(10, (oppElo - currentElo) / 400));
      const actual = isWin ? 1 : isDraw ? 0.5 : 0;
      const eloDelta = Math.round(28 * (actual - expected));
      setLastEloDelta(eloDelta);

      const achsToSync: string[] = [];
      const resultStr: 'WIN' | 'LOSS' | 'DRAW' = isWin ? 'WIN' : isDraw ? 'DRAW' : 'LOSS';
      const dateStr = new Date().toLocaleDateString();

      setProfile((prev) => {
        const nextStreak = isWin ? prev.streak + 1 : 0;
        const nextBest = Math.max(prev.bestStreak, nextStreak);
        const achs = new Set(prev.achievements);
        if (isWin) {
          achs.add('First Victory');
          achsToSync.push('First Victory');
        }
        if (nextStreak >= 5) {
          achs.add('5 Win Streak');
          achsToSync.push('5 Win Streak');
        }
        if (modeUsed === 'ai' && isWin && aiMeta.level >= 18) {
          achs.add('Grandmaster Slayer');
          achsToSync.push('Grandmaster Slayer');
        }
        if (modeUsed === 'online' && isWin) {
          achs.add('Arena Challenger');
          achsToSync.push('Arena Challenger');
        }

        let nextTourneyWins = prev.tournamentWins;
        if (modeUsed === 'tournament' && isWin && tournamentRound >= 3) {
          achs.add('Crown Champion');
          achsToSync.push('Crown Champion');
          nextTourneyWins += 1;
        }

        const nextRapid = isBlitz ? prev.rapidElo : Math.max(400, prev.rapidElo + eloDelta);
        const nextBlitz = isBlitz ? Math.max(400, prev.blitzElo + eloDelta) : prev.blitzElo;

        const summary = {
          id: `${Date.now()}`,
          opponent: oppName,
          mode:
            modeUsed === 'online'
              ? 'Online'
              : modeUsed === 'tournament'
                ? 'Tournament'
                : modeUsed === 'endgame'
                  ? 'Endgame Lab'
                  : TIME_CONTROLS[activeTimeControl].category,
          result: resultStr,
          movesCount: Math.ceil(movesSnapshot.length / 2),
          eloDelta,
          date: dateStr,
        };

        const nextHistoryPts = [
          ...(prev.ratingHistory ?? []),
          { date: dateStr, rapidElo: nextRapid, blitzElo: nextBlitz },
        ].slice(-30);

        return {
          ...prev,
          rapidElo: nextRapid,
          blitzElo: nextBlitz,
          wins: prev.wins + (isWin ? 1 : 0),
          losses: prev.losses + (!isWin && !isDraw ? 1 : 0),
          draws: prev.draws + (isDraw ? 1 : 0),
          streak: nextStreak,
          bestStreak: nextBest,
          tournamentWins: nextTourneyWins,
          achievements: Array.from(achs),
          recentMatches: [summary, ...prev.recentMatches].slice(0, 20),
          ratingHistory: nextHistoryPts,
        };
      });

      if (authUser) {
        authFetch('/api/games', {
          method: 'POST',
          body: JSON.stringify({
            mode: modeUsed,
            opponentName: oppName,
            opponentElo: oppElo,
            playerColor: humanCol,
            result: resultStr,
            terminationReason: reasonText,
            eloDelta,
            isBlitz,
            movesCount: movesSnapshot.length,
            pgn: chessRef.current.pgn(),
            finalFen: chessRef.current.fen(),
            tournamentWon: modeUsed === 'tournament' && isWin && tournamentRound >= 3,
            unlockedTitles: achsToSync,
            moves: movesSnapshot.map((m, idx) => ({
              ply: idx + 1,
              san: m.san,
              fromSquare: m.from,
              toSquare: m.to,
              evalCp: m.evalCp,
              quality: m.quality,
            })),
          }),
        })
          .then((r) => (r.ok ? hydrateCloudAccount() : undefined))
          .catch(() => {});
      }

      if (modeUsed === 'tournament' && isWin) {
        setTournamentRound((r) => (r >= 3 ? 0 : r + 1));
      }
    },
    [
      activeTimeControl,
      authUser,
      hydrateCloudAccount,
      profile.blitzElo,
      profile.rapidElo,
      selectedEndgameIdx,
      tournamentRound,
    ]
  );

  // Sync incoming authoritative room state from WebSocket server (NO camera flips)
  const handleOnlineRoomState = useCallback(
    (room: OnlineRoomState) => {
      const prev = prevOnlineRoomRef.current;
      prevOnlineRoomRef.current = room;
      setOnlineRoom(room);
      setOnlineError(null);

      const myCol: PieceColor = room.black?.clientId === clientId ? 'b' : 'w';

      const isNewOrRematch =
        !prev ||
        prev.code !== room.code ||
        (prev.status === 'finished' && room.status === 'active' && room.history.length === 0);

      if (isNewOrRematch) {
        recordedOnlineFinishRef.current = null;
        setResultDismissed(false);
        setLastEloDelta(null);
        setLastAiExplanation(null);
        setLastEngineSource(null);
        setBoardResetTrigger((t) => t + 1);
      } else if (room.status === 'finished' && prev?.status !== 'finished') {
        setResultDismissed(false);
      }

      const nextChess = new Chess(room.fen);
      chessRef.current = nextChess;

      setActiveMode('online');
      setHumanColor(myCol);
      setActiveTimeControl(room.timeControl);
      setInitialFen(new Chess().fen());
      setFen(room.fen);
      setHistory(room.history);
      setRedoStack([]);
      setViewMoveIndex(null);
      setSelectedSquare(null);
      setLegalTargets([]);
      setLastMove(room.lastMove);
      setHintMove(null);
      setEvalCp(evaluatePosition(nextChess));
      setIsAiThinking(false);
      setWhiteTime(room.whiteTime);
      setBlackTime(room.blackTime);
      setWinner(room.winner);
      setGameOverReason(room.gameOverReason);
      setPendingPromotion(null);
      setScreen('match');
      setZenMode(false);

      if (prev && room.history.length > prev.history.length) {
        const latest = room.history[room.history.length - 1];
        if (nextChess.isCheckmate()) {
          soundEngine.playGameOver(room.winner === myCol);
        } else if (nextChess.inCheck()) {
          soundEngine.playCheck();
        } else if (latest.flags.includes('k') || latest.flags.includes('q')) {
          soundEngine.playCastle();
        } else if (latest.captured) {
          soundEngine.playCapture();
        } else {
          soundEngine.playMove();
        }
      }

      if (
        room.status === 'finished' &&
        room.winner &&
        recordedOnlineFinishRef.current !== `${room.code}-${room.history.length}`
      ) {
        recordedOnlineFinishRef.current = `${room.code}-${room.history.length}`;
        const oppSeat = myCol === 'w' ? room.black : room.white;
        if (oppSeat) {
          recordMatchOutcome(
            room.winner,
            'online',
            8,
            myCol,
            room.history,
            room.gameOverReason || 'Online match concluded',
            oppSeat.name,
            oppSeat.elo
          );
        }
      }
    },
    [clientId, recordMatchOutcome]
  );

  const handleOnlineRoomRef = useRef(handleOnlineRoomState);
  handleOnlineRoomRef.current = handleOnlineRoomState;

  const ensureWsClient = useCallback(() => {
    if (!wsClientRef.current) {
      wsClientRef.current = new ChessWebSocketClient({
        onRoomState: (room) => handleOnlineRoomRef.current(room),
        onClockSync: (wTime, bTime) => {
          setWhiteTime(wTime);
          setBlackTime(bTime);
        },
        onError: (msg) => {
          setOnlineError(msg);
          showNotice(msg);
        },
        onStatusChange: (connected) => {
          setWsConnected(connected);
        },
      });
    }
    wsClientRef.current.connect();
    return wsClientRef.current;
  }, [showNotice]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room');
    if (inviteCode && inviteCode.trim().length >= 4) {
      setLobbyMode('online');
      const client = ensureWsClient();
      client.send({
        type: 'room:join',
        code: inviteCode.trim().toUpperCase(),
        clientId,
        name: profile.name,
        avatar: profile.avatar || '♔',
        elo: profile.rapidElo,
      });
    }
    return () => {
      wsClientRef.current?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshOpenRooms = useCallback(async () => {
    const list = await fetchOpenRooms();
    setOpenRooms(list);
  }, []);

  useEffect(() => {
    if (screen === 'play' && lobbyMode === 'online') {
      ensureWsClient();
      refreshOpenRooms();
      const iv = window.setInterval(refreshOpenRooms, 5000);
      return () => window.clearInterval(iv);
    }
  }, [ensureWsClient, lobbyMode, refreshOpenRooms, screen]);

  const handleQuickMatch = useCallback(() => {
    setOnlineError(null);
    const client = ensureWsClient();
    client.send({
      type: 'room:quickmatch',
      clientId,
      name: profile.name,
      avatar: profile.avatar || '♔',
      elo: profile.rapidElo,
      timeControl,
    });
    soundEngine.playClick();
  }, [clientId, ensureWsClient, profile.avatar, profile.name, profile.rapidElo, timeControl]);

  const handleCreateOnlineRoom = useCallback(
    (isPublic: boolean) => {
      setOnlineError(null);
      const client = ensureWsClient();
      client.send({
        type: 'room:create',
        clientId,
        name: profile.name,
        avatar: profile.avatar || '♔',
        elo: profile.rapidElo,
        timeControl,
        isPublic,
      });
      soundEngine.playClick();
    },
    [clientId, ensureWsClient, profile.avatar, profile.name, profile.rapidElo, timeControl]
  );

  const handleJoinOnlineRoom = useCallback(
    (code: string) => {
      setOnlineError(null);
      const client = ensureWsClient();
      client.send({
        type: 'room:join',
        code: code.trim().toUpperCase(),
        clientId,
        name: profile.name,
        avatar: profile.avatar || '♔',
        elo: profile.rapidElo,
      });
      soundEngine.playClick();
    },
    [clientId, ensureWsClient, profile.avatar, profile.name, profile.rapidElo]
  );

  const startMatch = useCallback(
    (opts?: {
      mode?: GameMode;
      puzzleIdx?: number;
      endgameIdx?: number;
      customFen?: string;
    }) => {
      const mode = opts?.mode ?? lobbyMode;
      if (mode === 'online') {
        handleQuickMatch();
        return;
      }
      const chess = new Chess();
      let hColor: PieceColor = 'w';
      let lvl: AILevel = aiLevel;

      if (opts?.customFen) {
        chess.load(opts.customFen);
        hColor = chess.turn();
      } else if (mode === 'ai') {
        hColor =
          playerSideChoice === 'random'
            ? Math.random() < 0.5
              ? 'w'
              : 'b'
            : playerSideChoice;
      } else if (mode === 'tournament') {
        const opp =
          TOURNAMENT_LADDER[Math.min(tournamentRound, TOURNAMENT_LADDER.length - 1)];
        lvl = opp.level;
        hColor = 'w';
      } else if (mode === 'puzzle') {
        const pIdx = opts?.puzzleIdx ?? selectedPuzzleIdx;
        const puz = VERIFIED_PUZZLES[pIdx];
        chess.load(puz.fen);
        hColor = chess.turn();
      } else if (mode === 'endgame') {
        const eIdx = opts?.endgameIdx ?? selectedEndgameIdx;
        const drill = ENDGAME_LAB[eIdx];
        chess.load(drill.fen);
        hColor = drill.playerColor;
        lvl = 20;
      }

      const startFen = chess.fen();
      chessRef.current = chess;
      setActiveMode(mode);
      setActiveAiLevel(lvl);
      setHumanColor(hColor);
      setActiveTimeControl(timeControl);

      setInitialFen(startFen);
      setFen(startFen);
      setHistory([]);
      setRedoStack([]);
      setViewMoveIndex(null);
      setSelectedSquare(null);
      setLegalTargets([]);
      setLastMove(null);
      setHintMove(null);
      setEvalCp(evaluatePosition(chess));
      setIsAiThinking(false);
      setLastAiExplanation(null);
      setLastEngineSource(null);
      setGameOverReason(null);
      setWinner(null);
      setResultDismissed(false);
      setLastEloDelta(null);
      setStatusNotice(null);
      setPendingPromotion(null);
      setPuzzleStep(0);
      setPuzzleSolved(false);
      setPuzzleFailed(false);

      const tcSecs =
        mode === 'puzzle' || mode === 'endgame'
          ? 0
          : TIME_CONTROLS[timeControl].seconds;
      setWhiteTime(tcSecs);
      setBlackTime(tcSecs);

      setBoardResetTrigger((t) => t + 1);
      setScreen('match');
      setZenMode(false);
      soundEngine.playClick();
    },
    [
      aiLevel,
      handleQuickMatch,
      lobbyMode,
      playerSideChoice,
      selectedEndgameIdx,
      selectedPuzzleIdx,
      timeControl,
      tournamentRound,
    ]
  );

  const commitMove = useCallback(
    (
      moveInput: { from: Square; to: Square; promotion?: Exclude<PieceType, 'p' | 'k'> },
      overrideEvalCp?: number
    ) => {
      const chess = chessRef.current;
      const prevEval = evaluatePosition(chess);
      let move: Move | null = null;
      try {
        move = chess.move(moveInput);
      } catch {
        return null;
      }
      if (!move) return null;

      const nextEval =
        typeof overrideEvalCp === 'number' && Math.abs(overrideEvalCp) > 0
          ? overrideEvalCp
          : evaluatePosition(chess);
      const quality = classifyMoveQuality(prevEval, nextEval, move.color);

      const record: MoveRecord = {
        san: move.san,
        from: move.from,
        to: move.to,
        piece: move.piece,
        color: move.color,
        captured: move.captured,
        promotion: move.promotion,
        flags: move.flags,
        fenAfter: chess.fen(),
        evalCp: nextEval,
        quality,
      };

      const isCastle = move.flags.includes('k') || move.flags.includes('q');
      const isCapture = Boolean(move.captured);
      const isEnPassant = move.flags.includes('e');
      const isPromotion = Boolean(move.promotion);

      const nextHistory = [...history, record];
      setLastMove({
        from: move.from,
        to: move.to,
        isCastle,
        isCapture,
        isEnPassant,
        isPromotion,
      });
      setViewMoveIndex(null);
      setFen(chess.fen());
      setHistory(nextHistory);
      setRedoStack([]);
      setSelectedSquare(null);
      setLegalTargets([]);
      setHintMove(null);
      setStatusNotice(null);
      setEvalCp(nextEval);

      const inc =
        activeMode === 'ai' || activeMode === 'pvp' || activeMode === 'tournament'
          ? TIME_CONTROLS[activeTimeControl].increment
          : 0;
      if (inc > 0) {
        if (move.color === 'w') setWhiteTime((t) => t + inc);
        else setBlackTime((t) => t + inc);
      }

      if (chess.isCheckmate()) {
        const winCol: PieceColor = move.color;
        soundEngine.playGameOver(winCol === humanColor || activeMode === 'pvp');
      } else if (chess.inCheck()) {
        soundEngine.playCheck();
      } else if (isCastle) {
        soundEngine.playCastle();
      } else if (isCapture) {
        soundEngine.playCapture();
      } else {
        soundEngine.playMove();
      }

      if (chess.isGameOver()) {
        let reason = 'Game Over';
        let winCol: PieceColor | 'draw' = 'draw';
        if (chess.isCheckmate()) {
          winCol = move.color;
          reason = `Checkmate by ${move.color === 'w' ? 'White' : 'Black'}`;
        } else if (chess.isStalemate()) {
          reason = 'Draw by Stalemate';
        } else if (chess.isThreefoldRepetition()) {
          reason = 'Draw by Threefold Repetition';
        } else if (chess.isInsufficientMaterial()) {
          reason = 'Draw by Insufficient Material';
        } else if (chess.isDraw()) {
          reason = 'Draw by 50-Move Rule';
        }
        setWinner(winCol);
        setGameOverReason(reason);
        recordMatchOutcome(
          winCol,
          activeMode,
          activeAiLevel,
          humanColor,
          nextHistory,
          reason
        );
      }

      return move;
    },
    [
      activeAiLevel,
      activeMode,
      activeTimeControl,
      history,
      humanColor,
      recordMatchOutcome,
    ]
  );

  const handlePuzzlePlayerMove = useCallback(
    (move: Move) => {
      const puz = VERIFIED_PUZZLES[selectedPuzzleIdx];
      const expectedUci = puz.solution[puzzleStep];
      const playedUci = `${move.from}${move.to}${move.promotion || ''}`;

      if (playedUci === expectedUci) {
        const nextStep = puzzleStep + 1;
        if (nextStep >= puz.solution.length) {
          setPuzzleSolved(true);
          soundEngine.playGameOver(true);
          setProfile((prev) => {
            const already = prev.solvedPuzzles.includes(puz.id);
            const nextSolved = already
              ? prev.solvedPuzzles
              : [...prev.solvedPuzzles, puz.id];
            const achs = new Set(prev.achievements);
            if (nextSolved.length >= 3) achs.add('Tactician');
            return {
              ...prev,
              puzzleElo: already ? prev.puzzleElo : prev.puzzleElo + 18,
              solvedPuzzles: nextSolved,
              achievements: Array.from(achs),
            };
          });
          if (authUser) {
            authFetch('/api/puzzles/solve', {
              method: 'POST',
              body: JSON.stringify({ puzzleId: puz.id }),
            }).catch(() => {});
          }
        } else {
          const replyUci = puz.solution[nextStep];
          setPuzzleStep(nextStep + 1);
          setTimeout(() => {
            const from = replyUci.slice(0, 2) as Square;
            const to = replyUci.slice(2, 4) as Square;
            const promo = replyUci[4] as Exclude<PieceType, 'p' | 'k'> | undefined;
            commitMove({ from, to, promotion: promo });
          }, 380);
        }
      } else {
        setPuzzleFailed(true);
      }
    },
    [authUser, commitMove, puzzleStep, selectedPuzzleIdx]
  );

  // Trigger Genuine Stockfish 19 WASM AI response
  useEffect(() => {
    if (screen !== 'match' || gameOverReason) return;
    if (
      activeMode !== 'ai' &&
      activeMode !== 'tournament' &&
      activeMode !== 'endgame'
    ) {
      return;
    }

    const chess = chessRef.current;
    if (chess.turn() === humanColor || chess.isGameOver()) return;

    let cancelled = false;
    setIsAiThinking(true);
    const currentFen = chess.fen();

    const timer = window.setTimeout(async () => {
      const result = await stockfishService.searchBestMove(
        currentFen,
        activeAiLevel,
        settings.aiThinkTimeMs
      );
      if (cancelled) return;
      setIsAiThinking(false);
      if (result.move && chessRef.current.fen() === currentFen) {
        setLastAiExplanation(result.explanation);
        setLastEngineSource(result.engineSource);
        commitMove(
          {
            from: result.move.from,
            to: result.move.to,
            promotion: result.move.promotion as
              | Exclude<PieceType, 'p' | 'k'>
              | undefined,
          },
          result.evalCp
        );
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    activeAiLevel,
    activeMode,
    commitMove,
    fen,
    gameOverReason,
    humanColor,
    screen,
    settings.aiThinkTimeMs,
  ]);

  // Countdown clock for local timed modes
  useEffect(() => {
    if (screen !== 'match' || gameOverReason) return;
    if (activeMode === 'puzzle' || activeMode === 'endgame' || activeMode === 'online') return;
    if (activeTimeControl === 'untimed') return;

    const timer = window.setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((t) => {
          if (t <= 1) {
            const reason = 'Time expired — Black wins on time';
            setWinner('b');
            setGameOverReason(reason);
            soundEngine.playGameOver(humanColor === 'b');
            recordMatchOutcome('b', activeMode, activeAiLevel, humanColor, history, reason);
            return 0;
          }
          return t - 1;
        });
      } else {
        setBlackTime((t) => {
          if (t <= 1) {
            const reason = 'Time expired — White wins on time';
            setWinner('w');
            setGameOverReason(reason);
            soundEngine.playGameOver(humanColor === 'w');
            recordMatchOutcome('w', activeMode, activeAiLevel, humanColor, history, reason);
            return 0;
          }
          return t - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    activeAiLevel,
    activeMode,
    activeTimeControl,
    gameOverReason,
    history,
    humanColor,
    recordMatchOutcome,
    screen,
  ]);

  const executeAttemptMove = useCallback(
    (from: Square, to: Square) => {
      const chess = chessRef.current;
      const matchingMoves = chess
        .moves({ square: from, verbose: true })
        .filter((m) => m.to === to);

      if (matchingMoves.length === 0) return false;

      if (matchingMoves.some((m) => m.promotion)) {
        setPendingPromotion({
          from,
          to,
          color: chess.turn(),
        });
        return true;
      }

      if (activeMode === 'online') {
        if (!onlineRoom || onlineRoom.status !== 'active') return false;
        if (chess.turn() !== humanColor) return false;
        ensureWsClient().send({
          type: 'move:make',
          code: onlineRoom.code,
          clientId,
          from,
          to,
        });
        setSelectedSquare(null);
        setLegalTargets([]);
        return true;
      }

      const moved = commitMove({ from, to });
      if (moved && activeMode === 'puzzle') {
        handlePuzzlePlayerMove(moved);
      }
      return Boolean(moved);
    },
    [
      activeMode,
      clientId,
      commitMove,
      ensureWsClient,
      handlePuzzlePlayerMove,
      humanColor,
      onlineRoom,
    ]
  );

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (screen !== 'match' || gameOverReason || isAiThinking || viewMoveIndex !== null) return;
      if (activeMode === 'puzzle' && (puzzleSolved || puzzleFailed)) return;
      if (activeMode === 'online' && (!onlineRoom || onlineRoom.status !== 'active')) return;

      const chess = chessRef.current;
      if (
        (activeMode === 'ai' ||
          activeMode === 'online' ||
          activeMode === 'tournament' ||
          activeMode === 'endgame') &&
        chess.turn() !== humanColor
      ) {
        return;
      }

      if (selectedSquare && executeAttemptMove(selectedSquare, square)) {
        return;
      }

      if (selectedSquare === square) {
        setSelectedSquare(null);
        setLegalTargets([]);
        return;
      }

      const piece = chess.get(square);
      if (piece && piece.color === chess.turn()) {
        const moves = chess.moves({ square, verbose: true });
        setSelectedSquare(square);
        setLegalTargets(
          moves.map((m) => ({
            to: m.to,
            isCapture: Boolean(m.captured),
          }))
        );
        soundEngine.playClick();
      } else {
        setSelectedSquare(null);
        setLegalTargets([]);
      }
    },
    [
      activeMode,
      executeAttemptMove,
      gameOverReason,
      humanColor,
      isAiThinking,
      onlineRoom,
      puzzleFailed,
      puzzleSolved,
      screen,
      selectedSquare,
      viewMoveIndex,
    ]
  );

  const handleDragMove = useCallback(
    (from: Square, to: Square) => {
      if (screen !== 'match' || gameOverReason || isAiThinking || viewMoveIndex !== null) return;
      if (
        activeMode === 'online' &&
        (!onlineRoom || onlineRoom.status !== 'active' || chessRef.current.turn() !== humanColor)
      ) {
        return;
      }
      executeAttemptMove(from, to);
    },
    [activeMode, executeAttemptMove, gameOverReason, humanColor, isAiThinking, onlineRoom, screen, viewMoveIndex]
  );

  const handleUndo = useCallback(() => {
    if (isAiThinking || history.length === 0 || activeMode === 'online') return;
    if (activeMode === 'puzzle') {
      startMatch({ mode: 'puzzle', puzzleIdx: selectedPuzzleIdx });
      return;
    }
    const chess = chessRef.current;
    const steps =
      (activeMode === 'ai' || activeMode === 'tournament' || activeMode === 'endgame') &&
      chess.turn() === humanColor &&
      history.length >= 2
        ? 2
        : 1;

    const undone: MoveRecord[] = [];
    for (let i = 0; i < steps; i++) {
      const m = chess.undo();
      if (m) {
        const popped = history[history.length - 1 - i];
        if (popped) undone.unshift(popped);
      }
    }

    setViewMoveIndex(null);
    setFen(chess.fen());
    setHistory((prev) => prev.slice(0, prev.length - undone.length));
    setRedoStack((prev) => [...undone, ...prev]);
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    setHintMove(null);
    setGameOverReason(null);
    setWinner(null);
    setResultDismissed(false);
    setEvalCp(evaluatePosition(chess));
    soundEngine.playClick();
  }, [
    activeMode,
    history,
    humanColor,
    isAiThinking,
    selectedPuzzleIdx,
    startMatch,
  ]);

  const handleRedo = useCallback(() => {
    if (isAiThinking || redoStack.length === 0 || activeMode === 'puzzle') return;
    const next = redoStack[0];
    const chess = chessRef.current;
    try {
      const m = chess.move({
        from: next.from,
        to: next.to,
        promotion: next.promotion,
      });
      if (!m) return;
      setViewMoveIndex(null);
      setFen(chess.fen());
      setHistory((prev) => [...prev, next]);
      setRedoStack((prev) => prev.slice(1));
      setLastMove({
        from: m.from,
        to: m.to,
        isCastle: m.flags.includes('k') || m.flags.includes('q'),
        isCapture: Boolean(m.captured),
        isEnPassant: m.flags.includes('e'),
        isPromotion: Boolean(m.promotion),
      });
      setEvalCp(evaluatePosition(chess));
      soundEngine.playMove();
    } catch {
      // ignore
    }
  }, [activeMode, isAiThinking, redoStack]);

  const handleHint = useCallback(async () => {
    if (screen !== 'match' || gameOverReason || isAiThinking) return;
    setViewMoveIndex(null);
    if (activeMode === 'puzzle') {
      const puz = VERIFIED_PUZZLES[selectedPuzzleIdx];
      const uci = puz.solution[puzzleStep];
      if (uci) {
        setHintMove({
          from: uci.slice(0, 2) as Square,
          to: uci.slice(2, 4) as Square,
        });
        soundEngine.playClick();
      }
      return;
    }
    const res = await stockfishService.searchBestMove(chessRef.current.fen(), 18, 550);
    if (res.move) {
      setHintMove({ from: res.move.from, to: res.move.to });
      setLastAiExplanation(`Suggested: ${res.explanation}`);
      setLastEngineSource(res.engineSource);
      soundEngine.playClick();
    }
  }, [activeMode, gameOverReason, isAiThinking, puzzleStep, screen, selectedPuzzleIdx]);

  const handleSaveCurrentGame = useCallback(async () => {
    if (screen !== 'match' || activeMode === 'online') return;
    const title =
      activeMode === 'ai'
        ? `vs ${getAILevelMeta(activeAiLevel).name}`
        : activeMode === 'pvp'
          ? 'Local 2-Player Match'
          : activeMode === 'tournament'
            ? 'Royal Crown Cup'
            : activeMode === 'endgame'
              ? ENDGAME_LAB[selectedEndgameIdx].title
              : 'Saved Board';

    await saveOfflineGame({
      id: `${activeMode}-${initialFen.slice(0, 18)}`,
      title,
      mode: activeMode,
      aiLevel: activeAiLevel,
      humanColor,
      timeControl: activeTimeControl,
      fen: chessRef.current.fen(),
      initialFen,
      history,
      whiteTime,
      blackTime,
      savedAt: new Date().toISOString(),
    });
    await refreshSavedGames();
    showNotice('Match saved offline to IndexedDB.');
    soundEngine.playClick();
  }, [
    activeAiLevel,
    activeMode,
    activeTimeControl,
    blackTime,
    history,
    humanColor,
    initialFen,
    refreshSavedGames,
    screen,
    selectedEndgameIdx,
    showNotice,
    whiteTime,
  ]);

  const handleResumeSavedGame = useCallback(
    (saved: OfflineSavedGame) => {
      try {
        const chess = new Chess(saved.fen);
        chessRef.current = chess;
        setActiveMode(saved.mode);
        setActiveAiLevel(saved.aiLevel);
        setHumanColor(saved.humanColor);
        setActiveTimeControl(saved.timeControl);
        setInitialFen(saved.initialFen);
        setFen(saved.fen);
        setHistory(saved.history);
        setRedoStack([]);
        setViewMoveIndex(null);
        setSelectedSquare(null);
        setLegalTargets([]);
        setLastMove(null);
        setHintMove(null);
        setEvalCp(evaluatePosition(chess));
        setWhiteTime(saved.whiteTime);
        setBlackTime(saved.blackTime);
        setGameOverReason(null);
        setWinner(null);
        setResultDismissed(false);
        setBoardResetTrigger((t) => t + 1);
        setScreen('match');
        soundEngine.playClick();
      } catch {
        showNotice('Saved game data could not be loaded.');
      }
    },
    [showNotice]
  );

  const handleOfferDraw = useCallback(() => {
    if (gameOverReason || activeMode === 'puzzle' || isAiThinking) return;
    if (activeMode === 'online') {
      if (!onlineRoom || onlineRoom.status !== 'active') return;
      ensureWsClient().send({
        type: 'draw:offer',
        code: onlineRoom.code,
        clientId,
      });
      showNotice('Draw offer sent to opponent.');
      soundEngine.playClick();
      return;
    }
    if (activeMode === 'pvp') {
      setWinner('draw');
      setGameOverReason('Draw by Mutual Agreement');
      soundEngine.playGameOver(false);
      return;
    }
    if (history.length < 10) {
      showNotice('Opponent declined: play at least 5 full moves before offering a draw.');
      soundEngine.playClick();
      return;
    }
    const aiScore = humanColor === 'w' ? -evalCp : evalCp;
    if (aiScore <= -110 || (Math.abs(aiScore) <= 45 && history.length >= 24)) {
      const reason = 'Draw Agreed by AI Opponent';
      setWinner('draw');
      setGameOverReason(reason);
      soundEngine.playGameOver(true);
      recordMatchOutcome('draw', activeMode, activeAiLevel, humanColor, history, reason);
    } else {
      showNotice(`${getAILevelMeta(activeAiLevel).name} declined the draw offer.`);
      soundEngine.playClick();
    }
  }, [
    activeAiLevel,
    activeMode,
    clientId,
    ensureWsClient,
    evalCp,
    gameOverReason,
    history,
    humanColor,
    isAiThinking,
    onlineRoom,
    recordMatchOutcome,
    showNotice,
  ]);

  const handleRespondDraw = useCallback(
    (accept: boolean) => {
      if (activeMode !== 'online' || !onlineRoom) return;
      ensureWsClient().send({
        type: 'draw:respond',
        code: onlineRoom.code,
        clientId,
        accept,
      });
      soundEngine.playClick();
    },
    [activeMode, clientId, ensureWsClient, onlineRoom]
  );

  const handleResign = useCallback(() => {
    if (gameOverReason || activeMode === 'puzzle') return;
    if (activeMode === 'online') {
      if (!onlineRoom || onlineRoom.status !== 'active') return;
      ensureWsClient().send({
        type: 'game:resign',
        code: onlineRoom.code,
        clientId,
      });
      soundEngine.playGameOver(false);
      return;
    }
    const loser = activeMode === 'pvp' ? chessRef.current.turn() : humanColor;
    const winCol: PieceColor = loser === 'w' ? 'b' : 'w';
    const reason = `${loser === 'w' ? 'White' : 'Black'} resigned`;
    setWinner(winCol);
    setGameOverReason(reason);
    soundEngine.playGameOver(false);
    recordMatchOutcome(winCol, activeMode, activeAiLevel, humanColor, history, reason);
  }, [
    activeAiLevel,
    activeMode,
    clientId,
    ensureWsClient,
    gameOverReason,
    history,
    humanColor,
    onlineRoom,
    recordMatchOutcome,
  ]);

  const handleLoadFen = useCallback((customFen: string): boolean => {
    try {
      const test = new Chess(customFen);
      const loadedFen = test.fen();
      chessRef.current = test;
      setActiveMode('pvp');
      setInitialFen(loadedFen);
      setFen(loadedFen);
      setHistory([]);
      setRedoStack([]);
      setViewMoveIndex(null);
      setSelectedSquare(null);
      setLegalTargets([]);
      setLastMove(null);
      setHintMove(null);
      setGameOverReason(null);
      setWinner(null);
      setResultDismissed(false);
      setLastEloDelta(null);
      setBoardResetTrigger((t) => t + 1);
      setEvalCp(evaluatePosition(test));
      return true;
    } catch {
      return false;
    }
  }, []);

  // Keyboard shortcuts (NO camera rotation/flip shortcuts)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setZenMode((z) => !z);
      } else if ((e.key === 'z' || e.key === 'Z') && screen === 'match') {
        handleUndo();
      } else if (e.key === 'ArrowLeft' && screen === 'match' && history.length > 0) {
        setViewMoveIndex((cur) => {
          const idx = cur === null ? history.length - 1 : cur;
          return idx <= 0 ? -1 : idx - 1;
        });
      } else if (e.key === 'ArrowRight' && screen === 'match' && history.length > 0) {
        setViewMoveIndex((cur) => {
          if (cur === null) return null;
          const next = cur + 1;
          return next >= history.length - 1 ? null : next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, history.length, screen]);

  const activeAiMeta = getAILevelMeta(activeAiLevel);

  const whiteName =
    activeMode === 'online'
      ? onlineRoom?.white?.name ?? 'Waiting for White…'
      : activeMode === 'pvp'
        ? 'Player 1'
        : activeMode === 'puzzle'
          ? 'White'
          : humanColor === 'w'
            ? profile.name
            : activeMode === 'tournament'
              ? TOURNAMENT_LADDER[Math.min(tournamentRound, 3)].name
              : activeAiMeta.name;

  const whiteMeta =
    activeMode === 'online'
      ? onlineRoom?.white
        ? `${onlineRoom.white.elo} ELO`
        : 'Open Seat'
      : activeMode === 'pvp'
        ? 'Local'
        : activeMode === 'puzzle'
          ? 'Tactics'
          : humanColor === 'w'
            ? `${profile.rapidElo} ELO`
            : `${activeAiMeta.elo} ELO`;

  const whiteAvatar =
    activeMode === 'online'
      ? onlineRoom?.white?.avatar ?? '♔'
      : activeMode === 'pvp' || activeMode === 'puzzle'
        ? '♔'
        : humanColor === 'w'
          ? profile.avatar || '♔'
          : activeMode === 'tournament'
            ? TOURNAMENT_LADDER[Math.min(tournamentRound, 3)].avatarSymbol
            : '⚙';

  const blackName =
    activeMode === 'online'
      ? onlineRoom?.black?.name ?? 'Waiting for Opponent…'
      : activeMode === 'pvp'
        ? 'Player 2'
        : activeMode === 'puzzle'
          ? 'Black'
          : humanColor === 'b'
            ? profile.name
            : activeMode === 'tournament'
              ? TOURNAMENT_LADDER[Math.min(tournamentRound, 3)].name
              : activeAiMeta.name;

  const blackMeta =
    activeMode === 'online'
      ? onlineRoom?.black
        ? `${onlineRoom.black.elo} ELO`
        : 'Open Seat'
      : activeMode === 'pvp'
        ? 'Local'
        : activeMode === 'puzzle'
          ? 'Tactics'
          : humanColor === 'b'
            ? `${profile.rapidElo} ELO`
            : `${activeAiMeta.elo} ELO`;

  const blackAvatar =
    activeMode === 'online'
      ? onlineRoom?.black?.avatar ?? '♚'
      : activeMode === 'pvp' || activeMode === 'puzzle'
        ? '♚'
        : humanColor === 'b'
          ? profile.avatar || '♚'
          : activeMode === 'tournament'
            ? TOURNAMENT_LADDER[Math.min(tournamentRound, 3)].avatarSymbol
            : '⚙';

  const untimed =
    activeMode === 'puzzle' ||
    activeMode === 'endgame' ||
    activeTimeControl === 'untimed';

  const isBoardInteractive = screen === 'match' && viewMoveIndex === null;

  const rootA11yClasses = [
    settings.highContrast ? 'a11y-high-contrast' : '',
    settings.largeText ? 'a11y-large-text' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={`h-screen w-screen flex flex-col bg-[#F5F0E2] dark:bg-[#080B14] text-[#080B14] dark:text-[#F5F0E2] overflow-hidden ${rootA11yClasses}`}
    >
      {/* Top Navigation Bar */}
      {!zenMode && (
        <header className="h-14 shrink-0 border-b border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#080B14] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 z-20">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="font-display text-sm sm:text-base lg:text-lg font-bold tracking-wide text-[#080B14] dark:text-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(settings.language, 'brand')}
          </button>

          <nav className="no-scrollbar flex-1 min-w-0 flex items-center gap-1 sm:gap-3 overflow-x-auto px-1">
            {NAV_ITEMS.map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setScreen(nav.id)}
                className={`px-2 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  screen === nav.id
                    ? 'border-[#D4AF37] text-[#080B14] dark:text-[#D4AF37] font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-[#F5F0E2]'
                }`}
              >
                {t(settings.language, nav.i18nKey)}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !settings.musicEnabled;
                updateSettings({ musicEnabled: next });
                if (next) soundEngine.startMusicOnGesture();
              }}
              aria-label="Toggle music"
              title={settings.musicEnabled ? 'Mute background music' : 'Play background music'}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                settings.musicEnabled
                  ? 'border-[#D4AF37]/60 text-[#8C6B20] dark:text-[#D4AF37] bg-[#D4AF37]/15'
                  : 'border-slate-300 dark:border-slate-700 text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
              aria-label="Toggle sound"
              title={settings.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:border-[#D4AF37] transition-colors cursor-pointer"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ darkMode: !settings.darkMode })}
              aria-label="Toggle theme"
              className="hidden sm:flex w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-300 dark:border-slate-700 items-center justify-center text-slate-700 dark:text-slate-300 hover:border-[#D4AF37] transition-colors cursor-pointer"
            >
              {settings.darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:border-[#D4AF37] transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                screen === 'match' || screen === 'studio'
                  ? setZenMode(true)
                  : startMatch()
              }
              className="hidden md:inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#f0ca8c] px-3.5 py-2 text-xs font-bold text-[#080B14] hover:brightness-105 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {screen === 'match' || screen === 'studio'
                ? 'Zen View'
                : t(settings.language, 'quickPlay')}
            </button>
          </div>
        </header>
      )}

      {/* Main Responsive Workspace (Vertical on Mobile/Tablet, Left Board + Right Panel on Desktop) */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Locked 3D Chessboard Viewport */}
        <div
          className={`relative overflow-hidden ${
            zenMode
              ? 'flex-1 h-full'
              : 'h-[43dvh] min-h-[250px] shrink-0 lg:h-full lg:flex-1 lg:min-h-0'
          }`}
        >
          <ChessSceneCanvas
            fen={displayedFen}
            turn={displayedTurn}
            selectedSquare={isBoardInteractive ? selectedSquare : null}
            legalTargets={isBoardInteractive ? legalTargets : []}
            lastMove={displayedLastMove}
            hintMove={isBoardInteractive ? hintMove : null}
            checkSquare={checkSquare}
            isCheckmate={isCheckmate}
            interactive={isBoardInteractive}
            boardMaterial={settings.boardMaterial}
            chessSet={settings.chessSet}
            lighting={settings.lighting}
            graphicsQuality={settings.graphicsQuality}
            animSpeed={settings.animSpeed}
            showCoordinates={settings.showCoordinates}
            reducedMotion={settings.reducedMotion}
            darkMode={settings.darkMode}
            boardResetTrigger={boardResetTrigger}
            onSquareClick={handleSquareClick}
            onDragMove={handleDragMove}
          />

          {/* Compact Top-Left Match Status Strip */}
          {screen === 'match' && !zenMode && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 rounded-xl border border-[#D4AF37]/35 bg-[#F5F0E2]/95 dark:bg-[#080B14]/92 px-3 py-1.5 text-xs shadow-sm max-w-[calc(100%-20px)] truncate">
              <span className="font-semibold text-slate-900 dark:text-[#D4AF37]">
                {activeMode === 'ai'
                  ? `vs ${activeAiMeta.name}`
                  : activeMode === 'online'
                    ? `Online · ${onlineRoom?.code ?? ''}`
                    : activeMode === 'pvp'
                      ? 'Pass & Play'
                      : activeMode === 'puzzle'
                        ? 'Tactical Puzzle'
                        : activeMode === 'tournament'
                          ? 'Royal Crown Cup'
                          : 'Endgame Drill'}
              </span>
              <span className="mx-1.5 text-slate-400">·</span>
              <span className="text-slate-700 dark:text-slate-300">
                {viewMoveIndex !== null
                  ? 'History Replay'
                  : gameOverReason
                    ? 'Finished'
                    : displayedTurn === 'w'
                      ? t(settings.language, 'whiteToMove')
                      : t(settings.language, 'blackToMove')}
              </span>
              {checkSquare && !isCheckmate && !gameOverReason && viewMoveIndex === null && (
                <>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    {t(settings.language, 'check')}
                  </span>
                </>
              )}
            </div>
          )}

          {zenMode && (
            <button
              type="button"
              onClick={() => setZenMode(false)}
              className="absolute top-4 right-4 z-20 rounded-xl border border-[#D4AF37]/50 bg-[#080B14]/95 px-3.5 py-2 text-xs font-semibold text-[#D4AF37] shadow-md cursor-pointer"
            >
              Exit Zen View (H)
            </button>
          )}

          {/* Collapsible Bottom Control Dock (NO Camera Rotation Buttons) */}
          {(screen === 'match' || screen === 'studio') && !zenMode && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[96%]">
              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className="mb-1 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-[#D4AF37]/35 bg-[#F5F0E2]/95 dark:bg-[#080B14]/95 px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-[#D4AF37] cursor-pointer"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    Show Controls
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    Hide Controls
                  </>
                )}
              </button>

              {!dockCollapsed && (
                <div className="no-scrollbar flex items-center gap-1 rounded-2xl border border-[#D4AF37]/40 bg-[#F5F0E2]/95 dark:bg-[#080B14]/95 px-2.5 py-1.5 shadow-lg overflow-x-auto max-w-full">
                  {screen === 'match' && activeMode !== 'online' && (
                    <>
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={history.length === 0 || isAiThinking}
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-[#D4AF37]/15 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        {t(settings.language, 'undo')}
                      </button>

                      <button
                        type="button"
                        onClick={handleRedo}
                        disabled={redoStack.length === 0 || isAiThinking}
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-[#D4AF37]/15 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                        {t(settings.language, 'redo')}
                      </button>

                      <button
                        type="button"
                        onClick={handleHint}
                        disabled={Boolean(gameOverReason) || isAiThinking}
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#8C6B20] dark:text-[#D4AF37] hover:bg-[#D4AF37]/15 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        {t(settings.language, 'hint')}
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveCurrentGame}
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#087CCB] dark:text-[#087CCB] hover:bg-[#087CCB]/15 cursor-pointer whitespace-nowrap"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {t(settings.language, 'saveGame')}
                      </button>
                    </>
                  )}

                  {screen === 'match' && activeMode !== 'puzzle' && (
                    <>
                      <button
                        type="button"
                        onClick={handleOfferDraw}
                        disabled={Boolean(gameOverReason) || isAiThinking}
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-[#D4AF37]/15 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        {t(settings.language, 'draw')}
                      </button>

                      <button
                        type="button"
                        onClick={handleResign}
                        disabled={Boolean(gameOverReason)}
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        {t(settings.language, 'resign')}
                      </button>
                    </>
                  )}

                  {screen === 'match' && activeMode !== 'online' && (
                    <button
                      type="button"
                      onClick={() => startMatch({ mode: activeMode })}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-[#D4AF37]/15 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {t(settings.language, 'restart')}
                    </button>
                  )}

                  {screen === 'studio' && (
                    <button
                      type="button"
                      onClick={() => startMatch({ mode: 'ai' })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#080B14] cursor-pointer whitespace-nowrap"
                    >
                      Launch Match with Theme
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Contextual Side Panel (all 10 screens) */}
        {!zenMode && screen === 'home' && (
          <HomePanel
            profile={profile}
            authUser={authUser}
            savedGames={savedGames}
            notifications={notifications}
            friends={friends}
            onSignIn={handleSignIn}
            onNavigate={setScreen}
            onQuickStartMode={(mode) => {
              setLobbyMode(mode);
              if (mode === 'online') {
                setScreen('play');
              } else {
                startMatch({ mode });
              }
            }}
            onResumeSavedGame={handleResumeSavedGame}
            onDeleteSavedGame={async (id) => {
              await deleteOfflineGame(id);
              await refreshSavedGames();
            }}
            onMarkNotificationsRead={async () => {
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
              if (authUser) {
                await authFetch('/api/notifications/read', { method: 'POST' }).catch(
                  () => {}
                );
              }
            }}
            onChallengeFriend={(name) => {
              setLobbyMode('online');
              handleCreateOnlineRoom(false);
              showNotice(`Private room created for ${name} — copy invite link in sidebar!`);
            }}
          />
        )}

        {!zenMode && screen === 'play' && (
          <PlayLobby
            profile={profile}
            selectedMode={lobbyMode}
            onSelectMode={setLobbyMode}
            aiLevel={aiLevel}
            onSelectAiLevel={setAiLevel}
            playerSide={playerSideChoice}
            onSelectPlayerSide={setPlayerSideChoice}
            timeControl={timeControl}
            onSelectTimeControl={setTimeControl}
            selectedPuzzleIdx={selectedPuzzleIdx}
            onSelectPuzzleIdx={setSelectedPuzzleIdx}
            tournamentRound={tournamentRound}
            selectedEndgameIdx={selectedEndgameIdx}
            onSelectEndgameIdx={setSelectedEndgameIdx}
            onLaunchGame={() => startMatch()}
            wsConnected={wsConnected}
            openRooms={openRooms}
            onRefreshRooms={refreshOpenRooms}
            onQuickMatch={handleQuickMatch}
            onCreateOnlineRoom={handleCreateOnlineRoom}
            onJoinOnlineRoom={handleJoinOnlineRoom}
            onlineError={onlineError}
            friends={friends}
            savedGames={savedGames}
            onResumeSavedGame={handleResumeSavedGame}
          />
        )}

        {!zenMode && screen === 'match' && (
          <MatchSidebar
            mode={activeMode}
            whiteName={whiteName}
            whiteMeta={whiteMeta}
            whiteAvatar={whiteAvatar}
            blackName={blackName}
            blackMeta={blackMeta}
            blackAvatar={blackAvatar}
            whiteTime={whiteTime}
            blackTime={blackTime}
            untimed={untimed}
            turn={displayedTurn}
            isAiThinking={isAiThinking}
            gameOverReason={gameOverReason}
            winner={winner}
            humanColor={humanColor}
            tournamentRound={tournamentRound}
            history={history}
            viewMoveIndex={viewMoveIndex}
            onSelectViewMove={setViewMoveIndex}
            evalCp={displayedEvalCp}
            coachReport={coachReport}
            lastAiExplanation={lastAiExplanation}
            lastEngineSource={lastEngineSource}
            fen={displayedFen}
            pgn={chessRef.current.pgn()}
            statusNotice={statusNotice}
            onlineRoom={onlineRoom}
            onRespondDraw={handleRespondDraw}
            puzzleStatus={
              activeMode === 'puzzle'
                ? {
                    title: VERIFIED_PUZZLES[selectedPuzzleIdx].title,
                    theme: VERIFIED_PUZZLES[selectedPuzzleIdx].theme,
                    rating: VERIFIED_PUZZLES[selectedPuzzleIdx].rating,
                    solved: puzzleSolved,
                    failed: puzzleFailed,
                    hint: VERIFIED_PUZZLES[selectedPuzzleIdx].hint,
                  }
                : null
            }
            endgameStatus={
              activeMode === 'endgame'
                ? {
                    title: ENDGAME_LAB[selectedEndgameIdx].title,
                    objective: ENDGAME_LAB[selectedEndgameIdx].objective,
                  }
                : null
            }
            onNextPuzzle={() => {
              const nextIdx = (selectedPuzzleIdx + 1) % VERIFIED_PUZZLES.length;
              setSelectedPuzzleIdx(nextIdx);
              startMatch({ mode: 'puzzle', puzzleIdx: nextIdx });
            }}
            onRetryPuzzle={() => {
              startMatch({ mode: 'puzzle', puzzleIdx: selectedPuzzleIdx });
            }}
            onRevealPuzzleHint={handleHint}
            onNextTournamentRound={() => {
              startMatch({ mode: 'tournament' });
            }}
            onNewMatch={() => {
              if (activeMode === 'online' && onlineRoom) {
                ensureWsClient().send({
                  type: 'game:rematch',
                  code: onlineRoom.code,
                  clientId,
                });
              } else {
                startMatch({ mode: activeMode });
              }
            }}
            onLoadFen={handleLoadFen}
          />
        )}

        {!zenMode && screen === 'academy' && (
          <AcademyPanel
            onPracticeLesson={(lesson: AcademyLesson) => {
              setLobbyMode('ai');
              startMatch({ mode: 'ai', customFen: lesson.practiceFen });
              showNotice(`Practicing: ${lesson.title}`);
            }}
          />
        )}

        {!zenMode && screen === 'puzzles' && (
          <PuzzlesPanel
            profile={profile}
            selectedPuzzleIdx={selectedPuzzleIdx}
            onSelectAndLaunchPuzzle={(idx) => {
              setSelectedPuzzleIdx(idx);
              startMatch({ mode: 'puzzle', puzzleIdx: idx });
            }}
          />
        )}

        {!zenMode && screen === 'tournaments' && (
          <TournamentsPanel
            tournamentRound={tournamentRound}
            authUser={authUser}
            onPlayCurrentRound={() => startMatch({ mode: 'tournament' })}
            onSignIn={handleSignIn}
          />
        )}

        {!zenMode && screen === 'leaderboard' && (
          <LeaderboardPanel profile={profile} />
        )}

        {!zenMode && screen === 'studio' && (
          <StudioPanel settings={settings} onUpdate={updateSettings} />
        )}

        {!zenMode && screen === 'profile' && (
          <ProfilePanel
            profile={profile}
            authUser={authUser}
            friends={friends}
            notifications={notifications}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onUpdateName={(name) => {
              setProfile((p) => ({ ...p, name }));
              if (authUser) {
                authFetch('/api/profile', {
                  method: 'PUT',
                  body: JSON.stringify({ username: name, avatar: profile.avatar }),
                }).catch(() => {});
              }
            }}
            onUpdateAvatar={(avatar) => {
              setProfile((p) => ({ ...p, avatar }));
              if (authUser) {
                authFetch('/api/profile', {
                  method: 'PUT',
                  body: JSON.stringify({ username: profile.name, avatar }),
                }).catch(() => {});
              }
            }}
            onAddFriend={async (username, code) => {
              if (!authUser) {
                await handleSignIn();
                return;
              }
              const res = await authFetch('/api/friends', {
                method: 'POST',
                body: JSON.stringify({ friendUsername: username, friendCode: code }),
              });
              if (res.ok) {
                await hydrateCloudAccount();
                showNotice(`Added ${username} to your Royal Circle!`);
              }
            }}
            onChallengeFriend={(name) => {
              setLobbyMode('online');
              handleCreateOnlineRoom(false);
              showNotice(`Private room created for ${name} — copy invite link in sidebar!`);
            }}
            onMarkNotificationsRead={async () => {
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
              if (authUser) {
                await authFetch('/api/notifications/read', { method: 'POST' }).catch(
                  () => {}
                );
              }
            }}
            onResetProfile={() => setProfile(DEFAULT_PROFILE)}
          />
        )}

        {!zenMode && screen === 'settings' && (
          <SettingsPanel
            settings={settings}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onUpdate={updateSettings}
            onOpenStudio={() => setScreen('studio')}
          />
        )}
      </main>

      {pendingPromotion && (
        <PromotionModal
          color={pendingPromotion.color}
          onSelect={(piece) => {
            const { from, to } = pendingPromotion;
            setPendingPromotion(null);
            if (activeMode === 'online' && onlineRoom) {
              ensureWsClient().send({
                type: 'move:make',
                code: onlineRoom.code,
                clientId,
                from,
                to,
                promotion: piece,
              });
              setSelectedSquare(null);
              setLegalTargets([]);
            } else {
              const moved = commitMove({ from, to, promotion: piece });
              if (moved && activeMode === 'puzzle') {
                handlePuzzlePlayerMove(moved);
              }
            }
          }}
          onCancel={() => {
            setPendingPromotion(null);
            setSelectedSquare(null);
            setLegalTargets([]);
          }}
        />
      )}

      {screen === 'match' && gameOverReason && winner && !resultDismissed && (
        <GameResultModal
          mode={activeMode}
          winner={winner}
          reason={gameOverReason}
          humanColor={humanColor}
          movesCount={history.length}
          eloDelta={
            activeMode === 'pvp' || activeMode === 'puzzle'
              ? null
              : lastEloDelta
          }
          tournamentRound={tournamentRound}
          onRematch={() => {
            setResultDismissed(false);
            if (activeMode === 'online' && onlineRoom) {
              ensureWsClient().send({
                type: 'game:rematch',
                code: onlineRoom.code,
                clientId,
              });
            } else {
              startMatch({ mode: activeMode });
            }
          }}
          onNextTournamentRound={
            activeMode === 'tournament'
              ? () => {
                  setResultDismissed(false);
                  startMatch({ mode: 'tournament' });
                }
              : undefined
          }
          onInspectBoard={() => setResultDismissed(true)}
          onMainMenu={() => {
            setResultDismissed(true);
            setScreen('play');
          }}
        />
      )}
    </div>
  );
}

export default App;
