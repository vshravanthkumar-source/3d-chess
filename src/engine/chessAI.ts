import { Chess, Move, PieceSymbol, Square } from 'chess.js';
import { AILevel, MoveRecord, getAILevelMeta } from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 6, 6, 6, 0, -10],
  [-5, 0, 6, 6, 6, 6, 0, -5],
  [0, 0, 6, 6, 6, 6, 0, -5],
  [-10, 6, 6, 6, 6, 6, 0, -10],
  [-10, 0, 6, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 32, 10, 0, 0, 10, 32, 20],
];

const KING_END_PST = [
  [-50, -40, -30, -20, -20, -30, -40, -50],
  [-30, -20, -10, 0, 0, -10, -20, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -30, 0, 0, 0, 0, -30, -30],
  [-50, -30, -30, -30, -30, -30, -30, -50],
];

export function evaluatePosition(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return 0;
  }

  const board = chess.board();
  let whiteMaterial = 0;
  let blackMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (piece.type !== 'k') {
        if (piece.color === 'w') {
          whiteMaterial += PIECE_VALUES[piece.type];
          if (piece.type === 'b') whiteBishops++;
        } else {
          blackMaterial += PIECE_VALUES[piece.type];
          if (piece.type === 'b') blackBishops++;
        }
      }
    }
  }

  const totalNonKing = whiteMaterial + blackMaterial;
  const endgameWeight = Math.max(0, Math.min(1, 1 - totalNonKing / 5200));

  let score = whiteMaterial - blackMaterial;
  if (whiteBishops >= 2) score += 32;
  if (blackBishops >= 2) score -= 32;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const row = piece.color === 'w' ? r : 7 - r;
      let pstVal = 0;
      switch (piece.type) {
        case 'p':
          pstVal = PAWN_PST[row][c];
          break;
        case 'n':
          pstVal = KNIGHT_PST[row][c];
          break;
        case 'b':
          pstVal = BISHOP_PST[row][c];
          break;
        case 'r':
          pstVal = ROOK_PST[row][c];
          break;
        case 'q':
          pstVal = QUEEN_PST[row][c];
          break;
        case 'k':
          pstVal =
            KING_MID_PST[row][c] * (1 - endgameWeight) +
            KING_END_PST[row][c] * endgameWeight;
          break;
      }
      score += piece.color === 'w' ? pstVal : -pstVal;
    }
  }

  if (chess.inCheck()) {
    score += chess.turn() === 'w' ? -28 : 28;
  }

  return Math.round(score);
}

function scoreMoveOrder(move: Move): number {
  let score = 0;
  if (move.captured) {
    score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion];
  }
  if (move.san.includes('+')) {
    score += 65;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    score += 45;
  }
  const file = move.to.charCodeAt(0) - 97;
  const rank = Number(move.to[1]) - 1;
  const distCenter = Math.abs(file - 3.5) + Math.abs(rank - 3.5);
  score += Math.round((7 - distCenter) * 2);
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number,
  deadline: number
): number {
  if (Date.now() > deadline) {
    return evaluatePosition(chess);
  }
  const standPat = evaluatePosition(chess);
  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion)
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1, deadline);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion)
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1, deadline);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  useQuiescence: boolean,
  deadline: number
): number {
  if (chess.isGameOver()) {
    if (chess.isCheckmate()) {
      return maximizing ? -90000 - depth * 100 : 90000 + depth * 100;
    }
    return 0;
  }
  if (depth <= 0 || Date.now() > deadline) {
    if (useQuiescence && Date.now() <= deadline) {
      return quiescence(chess, alpha, beta, maximizing, 2, deadline);
    }
    return evaluatePosition(chess);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = alphabeta(chess, depth - 1, alpha, beta, false, useQuiescence, deadline);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha || Date.now() > deadline) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = alphabeta(chess, depth - 1, alpha, beta, true, useQuiescence, deadline);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha || Date.now() > deadline) break;
    }
    return minEval;
  }
}

export interface SearchResult {
  move: Move | null;
  evalCp: number;
}

export function findBestMove(fen: string, level: AILevel | string): SearchResult {
  const chess = new Chess(fen);
  const legalMoves = orderMoves(chess.moves({ verbose: true }));
  if (legalMoves.length === 0) {
    return { move: null, evalCp: evaluatePosition(chess) };
  }

  const cfg = getAILevelMeta(level);
  const depth = cfg.depth;
  const useQuiescence = cfg.level >= 11;
  const deadline = Date.now() + (cfg.level >= 15 ? 750 : 450);
  const maximizing = chess.turn() === 'w';

  let bestMove = legalMoves[0];
  let bestScore = maximizing ? -Infinity : Infinity;
  const scoredMoves: { move: Move; score: number }[] = [];

  for (const move of legalMoves) {
    chess.move(move);
    const score = alphabeta(
      chess,
      depth - 1,
      -Infinity,
      Infinity,
      !maximizing,
      useQuiescence,
      deadline
    );
    chess.undo();

    const jitter = cfg.randomness > 0 ? (Math.random() - 0.5) * cfg.randomness : 0;
    const adjusted = score + jitter;
    scoredMoves.push({ move, score: adjusted });

    if (maximizing) {
      if (adjusted > bestScore) {
        bestScore = adjusted;
        bestMove = move;
      }
    } else {
      if (adjusted < bestScore) {
        bestScore = adjusted;
        bestMove = move;
      }
    }
  }

  if (cfg.level <= 4 && scoredMoves.length > 2 && Math.random() < 0.35) {
    scoredMoves.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
    const pickIdx = Math.floor(Math.random() * Math.min(3, scoredMoves.length));
    bestMove = scoredMoves[pickIdx].move;
  }

  return {
    move: bestMove,
    evalCp: Math.round(bestScore),
  };
}

export function formatEvalLabel(evalCp: number): string {
  if (Math.abs(evalCp) > 50000) {
    return evalCp > 0 ? '+M' : '-M';
  }
  const pawns = evalCp / 100;
  const sign = pawns > 0.05 ? '+' : '';
  return `${sign}${pawns.toFixed(1)}`;
}

export function classifyMoveQuality(
  prevEvalCp: number,
  nextEvalCp: number,
  moverColor: 'w' | 'b'
): MoveRecord['quality'] {
  const loss =
    moverColor === 'w' ? prevEvalCp - nextEvalCp : nextEvalCp - prevEvalCp;
  if (loss <= 15) return 'Best';
  if (loss <= 55) return 'Good';
  if (loss <= 125) return 'Inaccuracy';
  if (loss <= 260) return 'Mistake';
  return 'Blunder';
}

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

export function explainMove(_fenBefore: string, move: Move, evalCp: number): string {
  if (move.san.includes('#')) {
    return `${move.san} delivers checkmate and seals the victory.`;
  }
  if (move.flags.includes('k')) {
    return 'Castles kingside to shield the King and bring the Rook into active play.';
  }
  if (move.flags.includes('q')) {
    return 'Castles queenside to safeguard the King and activate the Rook along the d-file.';
  }
  if (move.promotion) {
    return `${move.san} promotes the passed pawn to a ${PIECE_NAMES[move.promotion]} with decisive force.`;
  }
  if (move.san.includes('+')) {
    return `${move.san} places the King in check, seizing tempo and forcing a defensive reply.`;
  }
  if (move.captured) {
    return `${move.san} captures the opponent's ${PIECE_NAMES[move.captured]} on ${move.to} (${formatEvalLabel(evalCp)}).`;
  }
  const central = new Set(['d4', 'e4', 'd5', 'e5', 'c4', 'f4', 'c5', 'f5']);
  if (central.has(move.to)) {
    return `${move.san} strengthens control of key central squares (${formatEvalLabel(evalCp)}).`;
  }
  return `${move.san} repositions the ${PIECE_NAMES[move.piece]} to ${move.to} to improve piece coordination.`;
}

const OPENING_BOOK: { moves: string[]; name: string }[] = [
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], name: 'Ruy Lopez (Spanish Opening)' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], name: 'Italian Game: Giuoco Piano' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], name: 'Italian Game' },
  { moves: ['e4', 'e5', 'Nf3', 'Nf6'], name: 'Petrov Defense' },
  { moves: ['e4', 'c5', 'Nf3', 'd6', 'd4'], name: 'Sicilian Defense: Open' },
  { moves: ['e4', 'c5'], name: 'Sicilian Defense' },
  { moves: ['e4', 'e6', 'd4', 'd5'], name: 'French Defense' },
  { moves: ['e4', 'c6', 'd4', 'd5'], name: 'Caro-Kann Defense' },
  { moves: ['e4', 'd5'], name: 'Scandinavian Defense' },
  { moves: ['d4', 'd5', 'c4', 'e6'], name: "Queen's Gambit Declined" },
  { moves: ['d4', 'd5', 'c4', 'c6'], name: 'Slav Defense' },
  { moves: ['d4', 'd5', 'c4'], name: "Queen's Gambit" },
  { moves: ['d4', 'Nf6', 'c4', 'g6'], name: "King's Indian Defense" },
  { moves: ['d4', 'd5', 'Bf4'], name: 'London System' },
  { moves: ['c4'], name: 'English Opening' },
  { moves: ['Nf3'], name: 'Réti Opening' },
  { moves: ['e4'], name: "King's Pawn Opening" },
  { moves: ['d4'], name: "Queen's Pawn Opening" },
];

export function identifyOpening(history: MoveRecord[]): string {
  if (history.length === 0) return 'Starting Position';
  const sans = history.slice(0, 8).map((m) => m.san);
  for (const entry of OPENING_BOOK) {
    if (
      sans.length >= entry.moves.length &&
      entry.moves.every((m, idx) => sans[idx] === m)
    ) {
      return entry.name;
    }
  }
  return 'Custom / Asymmetric Opening';
}

export interface CoachReport {
  headline: string;
  advice: string;
  phase: 'Opening' | 'Middlegame' | 'Endgame';
  openingName: string;
  evalLabel: string;
  kingSafety: string;
  centerControl: string;
  blundersCount: number;
  mistakesCount: number;
  bestCount: number;
}

export function generateCoachReport(
  fen: string,
  history: MoveRecord[],
  bestHint?: Move | null
): CoachReport {
  const chess = new Chess(fen);
  const evalCp = evaluatePosition(chess);
  const board = chess.board();

  let nonKingPieces = 0;
  let whiteCenter = 0;
  let blackCenter = 0;
  const centerSquares: Square[] = ['d4', 'e4', 'd5', 'e5'];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== 'k' && p.type !== 'p') nonKingPieces++;
    }
  }

  for (const sq of centerSquares) {
    const p = chess.get(sq);
    if (p) {
      if (p.color === 'w') whiteCenter++;
      else blackCenter++;
    }
  }

  const phase: CoachReport['phase'] =
    history.length < 12 ? 'Opening' : nonKingPieces <= 6 ? 'Endgame' : 'Middlegame';

  const last = history[history.length - 1];
  let headline = 'Position is balanced';
  if (chess.isCheckmate()) {
    headline = `Checkmate — ${chess.turn() === 'w' ? 'Black' : 'White'} wins`;
  } else if (chess.inCheck()) {
    headline = `${chess.turn() === 'w' ? 'White' : 'Black'} King is in check`;
  } else if (Math.abs(evalCp) > 300) {
    headline = `${evalCp > 0 ? 'White' : 'Black'} holds a decisive advantage`;
  } else if (Math.abs(evalCp) > 100) {
    headline = `${evalCp > 0 ? 'White' : 'Black'} stands slightly better`;
  }

  let advice = '';
  if (chess.isCheckmate()) {
    advice = 'Review the final combination in the Moves tab or start a rematch.';
  } else if (chess.inCheck()) {
    advice = 'Respond immediately to the check by blocking, capturing the attacker, or stepping the King to safety.';
  } else if (last && (last.quality === 'Mistake' || last.quality === 'Blunder')) {
    advice = `${last.san} conceded ground (${last.quality}). Watch for loose defenders and undefended back ranks.`;
  } else if (phase === 'Opening') {
    advice = 'Develop knights and bishops toward central squares (d4, e4, d5, e5) and castle early to connect your rooks.';
  } else if (phase === 'Endgame') {
    advice = 'Activate your King toward the center and push passed pawns with rook or minor piece support.';
  } else {
    advice = bestHint
      ? `Consider ${bestHint.san} to improve piece coordination and maintain initiative.`
      : 'Look for tactical forks, pins along open files, and outposts for your knights.';
  }

  const kingSafety = chess.inCheck()
    ? 'Under direct attack'
    : phase === 'Endgame'
      ? 'Active endgame king'
      : 'Castled / shielded';

  const centerControl =
    whiteCenter > blackCenter
      ? 'White controls center'
      : blackCenter > whiteCenter
        ? 'Black controls center'
        : 'Contested evenly';

  let blundersCount = 0;
  let mistakesCount = 0;
  let bestCount = 0;
  for (const m of history) {
    if (m.quality === 'Blunder') blundersCount++;
    else if (m.quality === 'Mistake') mistakesCount++;
    else if (m.quality === 'Best') bestCount++;
  }

  return {
    headline,
    advice,
    phase,
    openingName: identifyOpening(history),
    evalLabel: formatEvalLabel(evalCp),
    kingSafety,
    centerControl,
    blundersCount,
    mistakesCount,
    bestCount,
  };
}
