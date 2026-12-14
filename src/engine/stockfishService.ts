import { Chess, Move, Square } from 'chess.js';
import { AILevel, PieceType, getAILevelMeta } from '../types/chess';
import { explainMove, findBestMove } from './chessAI';

export interface StockfishResult {
  move: Move | null;
  evalCp: number;
  pv: string[];
  explanation: string;
  engineSource: 'Stockfish 19' | 'Royal Engine';
}

interface PendingQuery {
  resolve: (result: { bestUci: string | null; evalCp: number; pv: string[] }) => void;
  timer: number;
  latestEvalCp: number;
  latestPv: string[];
  turn: 'w' | 'b';
}

class StockfishWorkerService {
  private worker: Worker | null = null;
  private ready = false;
  private initStarted = false;
  private initFailed = false;
  private queue: (() => void)[] = [];
  private activeQuery: PendingQuery | null = null;

  private ensureInit() {
    if (this.initStarted || this.initFailed || typeof Worker === 'undefined') return;
    this.initStarted = true;
    try {
      const worker = new Worker('/stockfish/stockfish-19-lite-single.js');
      this.worker = worker;

      const failSafe = window.setTimeout(() => {
        if (!this.ready) {
          this.initFailed = true;
          this.flushFallback();
        }
      }, 4500);

      worker.onmessage = (e: MessageEvent) => {
        const line = String(e.data || '');
        if (line === 'uciok') {
          worker.postMessage('isready');
          return;
        }
        if (line === 'readyok') {
          window.clearTimeout(failSafe);
          this.ready = true;
          const tasks = this.queue.splice(0, this.queue.length);
          tasks.forEach((fn) => fn());
          return;
        }

        if (!this.activeQuery) return;
        const q = this.activeQuery;

        if (line.startsWith('info ')) {
          const mateMatch = /\bscore mate (-?\d+)/.exec(line);
          const cpMatch = /\bscore cp (-?\d+)/.exec(line);
          const pvMatch = /\bpv ([a-h][1-8][a-h][1-8][qrbn]?(?:\s+[a-h][1-8][a-h][1-8][qrbn]?)*)/.exec(
            line
          );
          if (mateMatch) {
            const mateVal = Number(mateMatch[1]);
            const whiteSign = q.turn === 'w' ? 1 : -1;
            q.latestEvalCp = (mateVal > 0 ? 95000 : -95000) * whiteSign;
          } else if (cpMatch) {
            const cpVal = Number(cpMatch[1]);
            q.latestEvalCp = q.turn === 'w' ? cpVal : -cpVal;
          }
          if (pvMatch) {
            q.latestPv = pvMatch[1].trim().split(/\s+/).slice(0, 5);
          }
        } else if (line.startsWith('bestmove ')) {
          window.clearTimeout(q.timer);
          const tok = line.split(/\s+/)[1];
          const bestUci = tok && tok !== '(none)' ? tok : null;
          this.activeQuery = null;
          q.resolve({
            bestUci,
            evalCp: q.latestEvalCp,
            pv: q.latestPv,
          });
        }
      };

      worker.onerror = () => {
        window.clearTimeout(failSafe);
        this.initFailed = true;
        this.flushFallback();
      };

      worker.postMessage('uci');
    } catch {
      this.initFailed = true;
      this.flushFallback();
    }
  }

  private flushFallback() {
    if (this.activeQuery) {
      window.clearTimeout(this.activeQuery.timer);
      const q = this.activeQuery;
      this.activeQuery = null;
      q.resolve({ bestUci: null, evalCp: 0, pv: [] });
    }
    const tasks = this.queue.splice(0, this.queue.length);
    tasks.forEach((fn) => fn());
  }

  private runWhenReady(fn: () => void) {
    this.ensureInit();
    if (this.ready || this.initFailed || typeof Worker === 'undefined') {
      fn();
    } else {
      this.queue.push(fn);
    }
  }

  public async searchBestMove(
    fen: string,
    level: AILevel,
    thinkTimeMs = 700
  ): Promise<StockfishResult> {
    const chess = new Chess(fen);
    if (chess.isGameOver()) {
      return {
        move: null,
        evalCp: 0,
        pv: [],
        explanation: 'Game has already concluded.',
        engineSource: 'Royal Engine',
      };
    }

    const meta = getAILevelMeta(level);
    const clampedThink = Math.max(200, Math.min(2500, thinkTimeMs));
    const effectiveMoveTime =
      meta.level <= 4
        ? Math.min(260, clampedThink)
        : meta.level <= 10
          ? Math.min(550, clampedThink)
          : clampedThink;

    const uciResult = await new Promise<{
      bestUci: string | null;
      evalCp: number;
      pv: string[];
    }>((resolve) => {
      this.runWhenReady(() => {
        if (this.initFailed || !this.worker || !this.ready) {
          resolve({ bestUci: null, evalCp: 0, pv: [] });
          return;
        }

        if (this.activeQuery) {
          window.clearTimeout(this.activeQuery.timer);
          this.worker.postMessage('stop');
          this.activeQuery.resolve({ bestUci: null, evalCp: 0, pv: [] });
          this.activeQuery = null;
        }

        const timer = window.setTimeout(() => {
          if (this.activeQuery) {
            this.worker?.postMessage('stop');
            const q = this.activeQuery;
            this.activeQuery = null;
            q.resolve({
              bestUci: q.latestPv[0] ?? null,
              evalCp: q.latestEvalCp,
              pv: q.latestPv,
            });
          }
        }, effectiveMoveTime + 1200);

        this.activeQuery = {
          resolve,
          timer,
          latestEvalCp: 0,
          latestPv: [],
          turn: chess.turn(),
        };

        try {
          this.worker.postMessage(`setoption name Skill Level value ${meta.skill}`);
          if (meta.level >= 8 && meta.level < 20) {
            const sfElo = Math.max(1320, Math.min(2850, meta.elo));
            this.worker.postMessage('setoption name UCI_LimitStrength value true');
            this.worker.postMessage(`setoption name UCI_Elo value ${sfElo}`);
          } else {
            this.worker.postMessage('setoption name UCI_LimitStrength value false');
          }
          this.worker.postMessage(`position fen ${fen}`);
          this.worker.postMessage(`go movetime ${effectiveMoveTime}`);
        } catch {
          window.clearTimeout(timer);
          this.activeQuery = null;
          resolve({ bestUci: null, evalCp: 0, pv: [] });
        }
      });
    });

    if (uciResult.bestUci) {
      const from = uciResult.bestUci.slice(0, 2) as Square;
      const to = uciResult.bestUci.slice(2, 4) as Square;
      const promotion = uciResult.bestUci[4] as
        | Exclude<PieceType, 'p' | 'k'>
        | undefined;
      try {
        const probe = new Chess(fen);
        const move = probe.move({ from, to, promotion });
        if (move) {
          const explanation = explainMove(fen, move, uciResult.evalCp);
          return {
            move,
            evalCp: uciResult.evalCp,
            pv: uciResult.pv,
            explanation,
            engineSource: 'Stockfish 19',
          };
        }
      } catch {
        // Fall through to local search fallback
      }
    }

    const fallback = findBestMove(fen, level);
    const explanation = fallback.move
      ? explainMove(fen, fallback.move, fallback.evalCp)
      : 'No legal moves remaining.';
    return {
      move: fallback.move,
      evalCp: fallback.evalCp,
      pv: fallback.move ? [`${fallback.move.from}${fallback.move.to}`] : [],
      explanation,
      engineSource: 'Royal Engine',
    };
  }
}

export const stockfishService = new StockfishWorkerService();
