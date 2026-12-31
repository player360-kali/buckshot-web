import type { PlayerId, RoomId } from "./ids";
import type { Player } from "./player";
import type { GamePhase } from "./enums";
import { DEFAULT_GAME_CONFIG } from "./config";

export interface RoomConfig {
  maxPlayers: 2 | 3 | 4;
  pin: string;
  startingHp: number | "random";
  shellsPerRound: number | "random";
  liveRatio: number | "random";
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

export const DEFAULT_ROOM_CONFIG_VALUES: Omit<RoomConfig, "pin"> = {
  maxPlayers: DEFAULT_GAME_CONFIG.maxPlayers,
  startingHp: DEFAULT_GAME_CONFIG.roundHpProgression[0],
  shellsPerRound: DEFAULT_GAME_CONFIG.shellsPerRound,
  liveRatio: DEFAULT_GAME_CONFIG.liveRatio,
  itemsPerRound: DEFAULT_GAME_CONFIG.itemsPerRound,
  maxItemsPerPlayer: 8,
  turnOrder: "clockwise",
  turnTimeoutMs: DEFAULT_GAME_CONFIG.turnTimeoutMs,
  firstPlayerId: null,
};
