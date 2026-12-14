import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import {
  requireAuth,
  optionalAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  addFriendForUser,
  getFullAccountSnapshot,
  getGameMovesForUser,
  getLeaderboardRows,
  getOrCreateUser,
  joinTournamentForUser,
  listTournamentsWithUser,
  markAllNotificationsRead,
  recordCompletedGame,
  recordPuzzleSolved,
  updateUserIdentity,
  upsertUserSettings,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type TimeControlKey = '3+2' | '5+0' | '10+0' | '30+0' | 'untimed';
type PieceColor = 'w' | 'b';

interface PlayerSeat {
  clientId: string;
  name: string;
  avatar: string;
  elo: number;
  connected: boolean;
}

interface ServerMoveRecord {
  san: string;
  from: string;
  to: string;
  piece: string;
  color: PieceColor;
  captured?: string;
  promotion?: string;
  flags: string;
  fenAfter: string;
  evalCp: number;
}

interface GameRoom {
  code: string;
  isPublic: boolean;
  chess: Chess;
  timeControl: TimeControlKey;
  white: PlayerSeat | null;
  black: PlayerSeat | null;
  whiteTime: number;
  blackTime: number;
  status: 'waiting' | 'active' | 'finished';
  winner: PieceColor | 'draw' | null;
  gameOverReason: string | null;
  drawOfferFrom: PieceColor | null;
  history: ServerMoveRecord[];
  lastMove: {
    from: string;
    to: string;
    isCastle: boolean;
    isCapture: boolean;
    isEnPassant: boolean;
    isPromotion: boolean;
  } | null;
  sockets: Map<string, WebSocket>;
  createdAt: number;
}

const TIME_SECONDS: Record<TimeControlKey, { seconds: number; increment: number }> = {
  '3+2': { seconds: 180, increment: 2 },
  '5+0': { seconds: 300, increment: 0 },
  '10+0': { seconds: 600, increment: 0 },
  '30+0': { seconds: 1800, increment: 0 },
  untimed: { seconds: 0, increment: 0 },
};

const rooms = new Map<string, GameRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room: GameRoom) {
  return {
    code: room.code,
    isPublic: room.isPublic,
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    turn: room.chess.turn(),
    timeControl: room.timeControl,
    white: room.white,
    black: room.black,
    whiteTime: room.whiteTime,
    blackTime: room.blackTime,
    status: room.status,
    winner: room.winner,
    gameOverReason: room.gameOverReason,
    drawOfferFrom: room.drawOfferFrom,
    history: room.history,
    lastMove: room.lastMove,
  };
}

function broadcastRoom(room: GameRoom, eventType = 'room:state') {
  const payload = JSON.stringify({
    type: eventType,
    room: serializeRoom(room),
  });
  room.sockets.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  });
}

function sendError(ws: WebSocket, message: string) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'error', message }));
  }
}

function getSeatColor(room: GameRoom, clientId: string): PieceColor | null {
  if (room.white?.clientId === clientId) return 'w';
  if (room.black?.clientId === clientId) return 'b';
  return null;
}

// Authoritative server 1-second clock ticker for active timed rooms
setInterval(() => {
  const now = Date.now();
  rooms.forEach((room, code) => {
    if (now - room.createdAt > 7200_000 && room.sockets.size === 0) {
      rooms.delete(code);
      return;
    }

    if (room.status !== 'active' || room.timeControl === 'untimed') return;
    const turn = room.chess.turn();
    if (turn === 'w') {
      room.whiteTime = Math.max(0, room.whiteTime - 1);
      if (room.whiteTime === 0) {
        room.status = 'finished';
        room.winner = 'b';
        room.gameOverReason = 'Time expired — Black wins on time';
        broadcastRoom(room);
      } else {
        const tickMsg = JSON.stringify({
          type: 'clock:sync',
          whiteTime: room.whiteTime,
          blackTime: room.blackTime,
        });
        room.sockets.forEach((ws) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(tickMsg);
        });
      }
    } else {
      room.blackTime = Math.max(0, room.blackTime - 1);
      if (room.blackTime === 0) {
        room.status = 'finished';
        room.winner = 'w';
        room.gameOverReason = 'Time expired — White wins on time';
        broadcastRoom(room);
      } else {
        const tickMsg = JSON.stringify({
          type: 'clock:sync',
          whiteTime: room.whiteTime,
          blackTime: room.blackTime,
        });
        room.sockets.forEach((ws) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(tickMsg);
        });
      }
    }
  });
}, 1000);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url || '';
    if (reqUrl === '/ws' || reqUrl.startsWith('/ws?')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (reqUrl === '/vite-hmr' || reqUrl.startsWith('/vite-hmr?')) {
      // Handled by Vite's attached WebSocket server on /vite-hmr
      return;
    } else {
      socket.destroy();
    }
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Authenticated Cloud SQL Account & Profile Sync
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const user = await getOrCreateUser(uid, email, name);
      const snapshot = await getFullAccountSnapshot(user.id);
      res.json(snapshot);
    } catch (error) {
      console.error('GET /api/me failed:', error);
      res.status(500).json({ error: 'Failed to load cloud account.' });
    }
  });

  app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      const username = String(req.body?.username || '').trim();
      const avatar = String(req.body?.avatar || '♔').trim();
      if (!username || username.length > 24) {
        res.status(400).json({ error: 'Username must be between 1 and 24 characters.' });
        return;
      }
      const updated = await updateUserIdentity(user.id, username, avatar);
      res.json({
        username: updated.username,
        avatar: updated.avatar,
        friendCode: updated.friendCode,
      });
    } catch (error) {
      console.error('PUT /api/profile failed:', error);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  app.put('/api/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      const payload = req.body?.settings;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        res.status(400).json({ error: 'Invalid settings payload.' });
        return;
      }
      const row = await upsertUserSettings(user.id, payload as Record<string, unknown>);
      res.json({ settings: row.settingsJson });
    } catch (error) {
      console.error('PUT /api/settings failed:', error);
      res.status(500).json({ error: 'Failed to save settings.' });
    }
  });

  app.post('/api/games', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      const body = req.body ?? {};
      const resultVal = body.result;
      if (resultVal !== 'WIN' && resultVal !== 'LOSS' && resultVal !== 'DRAW') {
        res.status(400).json({ error: 'Invalid match result.' });
        return;
      }
      const movesArr = Array.isArray(body.moves)
        ? body.moves.slice(0, 400).map((m: Record<string, unknown>, idx: number) => ({
            ply: Number(m.ply) || idx + 1,
            san: String(m.san || '').slice(0, 16),
            fromSquare: String(m.fromSquare || '').slice(0, 4),
            toSquare: String(m.toSquare || '').slice(0, 4),
            evalCp: Number(m.evalCp) || 0,
            quality: m.quality ? String(m.quality).slice(0, 24) : undefined,
          }))
        : [];

      const created = await recordCompletedGame(user.id, {
        mode: String(body.mode || 'ai').slice(0, 32),
        opponentName: String(body.opponentName || 'Stockfish AI').slice(0, 48),
        opponentElo: Number(body.opponentElo) || 1400,
        playerColor: String(body.playerColor || 'w').slice(0, 4),
        result: resultVal,
        terminationReason: String(body.terminationReason || 'Completed').slice(0, 120),
        eloDelta: Number(body.eloDelta) || 0,
        isBlitz: Boolean(body.isBlitz),
        movesCount: Number(body.movesCount) || movesArr.length,
        pgn: String(body.pgn || '').slice(0, 16000),
        finalFen: String(body.finalFen || '').slice(0, 128),
        tournamentWon: Boolean(body.tournamentWon),
        moves: movesArr,
        unlockedTitles: Array.isArray(body.unlockedTitles)
          ? body.unlockedTitles.slice(0, 12).map((t: unknown) => String(t).slice(0, 48))
          : [],
      });

      const snapshot = await getFullAccountSnapshot(user.id);
      res.status(201).json({ gameId: created.id, snapshot });
    } catch (error) {
      console.error('POST /api/games failed:', error);
      res.status(500).json({ error: 'Failed to save match.' });
    }
  });

  app.get('/api/games/:id/moves', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      const gameId = Number(req.params.id);
      if (!Number.isInteger(gameId) || gameId <= 0) {
        res.status(400).json({ error: 'Invalid game ID.' });
        return;
      }
      const data = await getGameMovesForUser(user.id, gameId);
      if (!data) {
        res.status(404).json({ error: 'Game not found.' });
        return;
      }
      res.json(data);
    } catch (error) {
      console.error('GET /api/games/:id/moves failed:', error);
      res.status(500).json({ error: 'Failed to load game moves.' });
    }
  });

  app.post('/api/puzzles/solve', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      const puzzleId = String(req.body?.puzzleId || '').trim().slice(0, 48);
      if (!puzzleId) {
        res.status(400).json({ error: 'Missing puzzle ID.' });
        return;
      }
      const updated = await recordPuzzleSolved(user.id, puzzleId, 18);
      res.json({ profile: updated });
    } catch (error) {
      console.error('POST /api/puzzles/solve failed:', error);
      res.status(500).json({ error: 'Failed to record puzzle progress.' });
    }
  });

  app.get('/api/leaderboard', async (_req, res) => {
    try {
      const leaders = await getLeaderboardRows();
      res.json({ leaders });
    } catch (error) {
      console.error('GET /api/leaderboard failed:', error);
      res.status(500).json({ error: 'Failed to load leaderboard.' });
    }
  });

  app.get('/api/tournaments', optionalAuth, async (req: AuthRequest, res) => {
    try {
      let userId: number | undefined;
      if (req.user) {
        const user = await getOrCreateUser(req.user.uid, req.user.email ?? '');
        userId = user.id;
      }
      const tournaments = await listTournamentsWithUser(userId);
      res.json({ tournaments });
    } catch (error) {
      console.error('GET /api/tournaments failed:', error);
      res.status(500).json({ error: 'Failed to load tournaments.' });
    }
  });

  app.post('/api/tournaments/:id/join', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      const tournamentId = Number(req.params.id);
      if (!Number.isInteger(tournamentId) || tournamentId <= 0) {
        res.status(400).json({ error: 'Invalid tournament ID.' });
        return;
      }
      const participant = await joinTournamentForUser(user.id, tournamentId);
      res.json({ participant });
    } catch (error) {
      console.error('POST /api/tournaments/:id/join failed:', error);
      res.status(500).json({ error: 'Failed to join tournament.' });
    }
  });

  app.post('/api/friends', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      const friendUsername = String(req.body?.friendUsername || '').trim();
      const friendCode = String(req.body?.friendCode || '').trim();
      if (!friendUsername) {
        res.status(400).json({ error: 'Enter a friend username.' });
        return;
      }
      const friend = await addFriendForUser(user.id, friendUsername, friendCode);
      res.status(201).json({ friend });
    } catch (error) {
      console.error('POST /api/friends failed:', error);
      res.status(500).json({ error: 'Failed to add friend.' });
    }
  });

  app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateUser(uid, email);
      await markAllNotificationsRead(user.id);
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/notifications/read failed:', error);
      res.status(500).json({ error: 'Failed to update notifications.' });
    }
  });

  // Public WebSocket multiplayer waiting rooms
  app.get('/api/rooms', (_req, res) => {
    const waiting: {
      code: string;
      hostName: string;
      hostElo: number;
      timeControl: TimeControlKey;
    }[] = [];
    rooms.forEach((r) => {
      if (r.isPublic && r.status === 'waiting' && r.white && !r.black) {
        waiting.push({
          code: r.code,
          hostName: r.white.name,
          hostElo: r.white.elo,
          timeControl: r.timeControl,
        });
      }
    });
    res.json({ waiting });
  });

  wss.on('connection', (ws: WebSocket) => {
    let joinedRoomCode: string | null = null;
    let joinedClientId: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');
      const clientId = String(msg.clientId || '');
      const playerName = String(msg.name || 'Monarch').slice(0, 24);
      const playerAvatar = String(msg.avatar || '♔').slice(0, 4);
      const playerElo = Number(msg.elo) || 1420;

      if (type === 'room:create' || type === 'room:quickmatch') {
        if (!clientId) return sendError(ws, 'Missing client identity.');

        if (type === 'room:quickmatch') {
          let openRoom: GameRoom | null = null;
          for (const r of rooms.values()) {
            if (
              r.isPublic &&
              r.status === 'waiting' &&
              r.white &&
              !r.black &&
              r.white.clientId !== clientId
            ) {
              openRoom = r;
              break;
            }
          }
          if (openRoom) {
            openRoom.black = {
              clientId,
              name: playerName,
              avatar: playerAvatar,
              elo: playerElo,
              connected: true,
            };
            openRoom.status = 'active';
            openRoom.sockets.set(clientId, ws);
            joinedRoomCode = openRoom.code;
            joinedClientId = clientId;
            broadcastRoom(openRoom);
            return;
          }
        }

        const tc =
          (String(msg.timeControl || '10+0') as TimeControlKey) in TIME_SECONDS
            ? (String(msg.timeControl || '10+0') as TimeControlKey)
            : '10+0';
        const secs = TIME_SECONDS[tc].seconds;
        const code = generateRoomCode();
        const room: GameRoom = {
          code,
          isPublic: type === 'room:quickmatch' || Boolean(msg.isPublic),
          chess: new Chess(),
          timeControl: tc,
          white: {
            clientId,
            name: playerName,
            avatar: playerAvatar,
            elo: playerElo,
            connected: true,
          },
          black: null,
          whiteTime: secs,
          blackTime: secs,
          status: 'waiting',
          winner: null,
          gameOverReason: null,
          drawOfferFrom: null,
          history: [],
          lastMove: null,
          sockets: new Map([[clientId, ws]]),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        joinedRoomCode = code;
        joinedClientId = clientId;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          return sendError(ws, `Room "${code}" not found.`);
        }
        if (!clientId) return sendError(ws, 'Missing client identity.');

        if (room.white?.clientId === clientId) {
          room.white.connected = true;
          room.sockets.set(clientId, ws);
          joinedRoomCode = code;
          joinedClientId = clientId;
          broadcastRoom(room);
          return;
        }
        if (room.black?.clientId === clientId) {
          room.black.connected = true;
          room.sockets.set(clientId, ws);
          joinedRoomCode = code;
          joinedClientId = clientId;
          broadcastRoom(room);
          return;
        }

        if (room.black) {
          return sendError(ws, `Room "${code}" is already full.`);
        }

        room.black = {
          clientId,
          name: playerName,
          avatar: playerAvatar,
          elo: playerElo,
          connected: true,
        };
        room.status = 'active';
        room.sockets.set(clientId, ws);
        joinedRoomCode = code;
        joinedClientId = clientId;
        broadcastRoom(room);
        return;
      }

      const code = String(msg.code || joinedRoomCode || '').toUpperCase();
      const room = rooms.get(code);
      if (!room) return;
      const seatColor = getSeatColor(room, clientId || joinedClientId || '');
      if (!seatColor) return;

      if (type === 'move:make') {
        if (room.status !== 'active') return;
        if (room.chess.turn() !== seatColor) {
          return sendError(ws, 'Not your turn.');
        }

        const from = String(msg.from || '');
        const to = String(msg.to || '');
        const promotion = msg.promotion ? String(msg.promotion) : undefined;

        let move: Move | null = null;
        try {
          move = room.chess.move({ from, to, promotion });
        } catch {
          move = null;
        }
        if (!move) {
          sendError(ws, 'Illegal move rejected by server.');
          broadcastRoom(room);
          return;
        }

        const inc = TIME_SECONDS[room.timeControl].increment;
        if (inc > 0) {
          if (move.color === 'w') room.whiteTime += inc;
          else room.blackTime += inc;
        }

        room.drawOfferFrom = null;
        room.lastMove = {
          from: move.from,
          to: move.to,
          isCastle: move.flags.includes('k') || move.flags.includes('q'),
          isCapture: Boolean(move.captured),
          isEnPassant: move.flags.includes('e'),
          isPromotion: Boolean(move.promotion),
        };

        room.history.push({
          san: move.san,
          from: move.from,
          to: move.to,
          piece: move.piece,
          color: move.color,
          captured: move.captured,
          promotion: move.promotion,
          flags: move.flags,
          fenAfter: room.chess.fen(),
          evalCp: 0,
        });

        if (room.chess.isGameOver()) {
          room.status = 'finished';
          if (room.chess.isCheckmate()) {
            room.winner = move.color;
            room.gameOverReason = `Checkmate by ${move.color === 'w' ? 'White' : 'Black'}`;
          } else if (room.chess.isStalemate()) {
            room.winner = 'draw';
            room.gameOverReason = 'Draw by Stalemate';
          } else if (room.chess.isThreefoldRepetition()) {
            room.winner = 'draw';
            room.gameOverReason = 'Draw by Threefold Repetition';
          } else if (room.chess.isInsufficientMaterial()) {
            room.winner = 'draw';
            room.gameOverReason = 'Draw by Insufficient Material';
          } else {
            room.winner = 'draw';
            room.gameOverReason = 'Draw by 50-Move Rule';
          }
        }

        broadcastRoom(room);
        return;
      }

      if (type === 'draw:offer') {
        if (room.status !== 'active') return;
        room.drawOfferFrom = seatColor;
        broadcastRoom(room);
        return;
      }

      if (type === 'draw:respond') {
        if (room.status !== 'active') return;
        const accept = Boolean(msg.accept);
        if (accept && room.drawOfferFrom && room.drawOfferFrom !== seatColor) {
          room.status = 'finished';
          room.winner = 'draw';
          room.gameOverReason = 'Draw by Mutual Agreement';
          room.drawOfferFrom = null;
        } else {
          room.drawOfferFrom = null;
        }
        broadcastRoom(room);
        return;
      }

      if (type === 'game:resign') {
        if (room.status !== 'active') return;
        room.status = 'finished';
        room.winner = seatColor === 'w' ? 'b' : 'w';
        room.gameOverReason = `${seatColor === 'w' ? 'White' : 'Black'} resigned`;
        broadcastRoom(room);
        return;
      }

      if (type === 'game:rematch') {
        if (!room.white || !room.black) return;
        const prevWhite = room.white;
        room.white = room.black;
        room.black = prevWhite;
        room.chess = new Chess();
        const secs = TIME_SECONDS[room.timeControl].seconds;
        room.whiteTime = secs;
        room.blackTime = secs;
        room.status = 'active';
        room.winner = null;
        room.gameOverReason = null;
        room.drawOfferFrom = null;
        room.history = [];
        room.lastMove = null;
        broadcastRoom(room);
      }
    });

    ws.on('close', () => {
      if (joinedRoomCode && joinedClientId) {
        const room = rooms.get(joinedRoomCode);
        if (room) {
          room.sockets.delete(joinedClientId);
          if (room.white?.clientId === joinedClientId) room.white.connected = false;
          if (room.black?.clientId === joinedClientId) room.black.connected = false;
          broadcastRoom(room);
        }
      }
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server,
          path: '/vite-hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(3000, '0.0.0.0', () => {
    console.log('Royal Chess 3D server listening on http://0.0.0.0:3000');
  });
}

startServer();
