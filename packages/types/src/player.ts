import type { PlayerId } from './ids';
import type { Item } from './items';

export interface Player {
  id: PlayerId;
  name: string;
  hp: number;
  maxHp: number;
  inventory: (Item | null)[];
  isHost: boolean;
  isConnected: boolean;
  /** Handcuffed bo'lsa — keyingi navbatni o'tkazib yuboradi */
  skipNextTurn: boolean;
}

export interface PlayerConnectionState {
  playerId: PlayerId;
  connected: boolean;
  lastSeenAt: number;
  reconnectDeadline: number | null;
}
