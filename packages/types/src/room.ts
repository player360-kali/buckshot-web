import type { PlayerId, RoomId } from "./ids";
import type { Player } from "./player";
import type { GamePhase } from "./enums";

export interface RoomConfig {
  maxPlayers: 2 | 3 | 4;
  pin: string;
  startingHp: number | "random";
  shellsPerRound: number;
  liveRatio: number;
  itemsPerRound: number | "random" | readonly [number, number, number];
  maxItemsPerPlayer: number;
  turnOrder: "clockwise" | "counter-clockwise";
  turnTimeoutMs: number;
  firstPlayerId: PlayerId | null;
}

export interface Room {
  id: RoomId;
  pin: string;
  hostId: PlayerId;
  players: Player[];
  phase: GamePhase;
  config: RoomConfig;
  createdAt: number;
  updatedAt: number;
}
