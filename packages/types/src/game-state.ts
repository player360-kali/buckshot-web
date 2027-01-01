import type { PlayerId, RoomId, ShellId } from "./ids";
import type { ShellType } from "./enums";

export type RngState = number;

export interface Shell {
  id: ShellId;
  type: ShellType;
}

export interface TurnState {
  currentPlayerId: PlayerId;
  direction: 1 | -1;
  shotCount: number;
  skipNextPlayer: boolean;
  sawActive: boolean;
  shotgunPickedUp: boolean;
}

export interface RoundState {
  roundNumber: number;
  shells: Shell[];
  /** Composition at load time. Public: never changes mid-load. */
  loaded: { live: number; blank: number };
  currentShellIndex: number;
  ejectedShells: Shell[];
  startedAt: number;
}

export interface LastAction {
  playerId: PlayerId;
  actionType: "shoot_self" | "shoot_opponent" | "use_item";
  result: "hit" | "miss" | "heal" | "eject" | "flip" | "skip" | "steal";
  timestamp: number;
}

export interface GameState {
  roomId: RoomId;
  phase: "playing" | "round_end" | "game_end";
  round: RoundState;
  turn: TurnState;
  lastAction: LastAction | null;
  rngState: RngState;
}
