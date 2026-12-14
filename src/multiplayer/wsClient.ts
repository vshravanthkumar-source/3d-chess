import { MoveRecord, PieceColor, TimeControlId } from '../types/chess';
import { LastMoveAnimInfo } from '../three/ChessSceneCanvas';

export interface OnlineSeat {
  clientId: string;
  name: string;
  avatar: string;
  elo: number;
  connected: boolean;
}

export interface OnlineRoomState {
  code: string;
  isPublic: boolean;
  fen: string;
  pgn: string;
  turn: PieceColor;
  timeControl: TimeControlId;
  white: OnlineSeat | null;
  black: OnlineSeat | null;
  whiteTime: number;
  blackTime: number;
  status: 'waiting' | 'active' | 'finished';
  winner: PieceColor | 'draw' | null;
  gameOverReason: string | null;
  drawOfferFrom: PieceColor | null;
  history: MoveRecord[];
  lastMove: LastMoveAnimInfo | null;
}

export interface PublicRoomListing {
  code: string;
  hostName: string;
  hostElo: number;
  timeControl: TimeControlId;
}

export function getOrCreateClientId(): string {
  const key = 'royal_chess_3d_client_id';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const id = `rc-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return `rc-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export async function fetchOpenRooms(): Promise<PublicRoomListing[]> {
  try {
    const res = await fetch('/api/rooms');
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.waiting) ? data.waiting : [];
  } catch {
    return [];
  }
}

export class ChessWebSocketClient {
  private ws: WebSocket | null = null;
  private onRoomState: (room: OnlineRoomState) => void;
  private onClockSync: (wTime: number, bTime: number) => void;
  private onError: (msg: string) => void;
  private onStatusChange: (connected: boolean) => void;
  private queue: string[] = [];

  constructor(callbacks: {
    onRoomState: (room: OnlineRoomState) => void;
    onClockSync: (wTime: number, bTime: number) => void;
    onError: (msg: string) => void;
    onStatusChange: (connected: boolean) => void;
  }) {
    this.onRoomState = callbacks.onRoomState;
    this.onClockSync = callbacks.onClockSync;
    this.onError = callbacks.onError;
    this.onStatusChange = callbacks.onStatusChange;
  }

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.onStatusChange(true);
      while (this.queue.length > 0) {
        const msg = this.queue.shift();
        if (msg) ws.send(msg);
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data));
        if (data.type === 'room:state' && data.room) {
          this.onRoomState(data.room as OnlineRoomState);
        } else if (data.type === 'clock:sync') {
          this.onClockSync(Number(data.whiteTime), Number(data.blackTime));
        } else if (data.type === 'error' && data.message) {
          this.onError(String(data.message));
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onclose = () => {
      this.onStatusChange(false);
    };

    ws.onerror = () => {
      this.onStatusChange(false);
    };
  }

  public send(payload: Record<string, unknown>): void {
    const raw = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
    } else {
      this.queue.push(raw);
      this.connect();
    }
  }

  public disconnect(): void {
    this.queue = [];
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
