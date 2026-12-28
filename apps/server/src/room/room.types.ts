import type { GameState, PlayerId, Room } from '@buckshot/types';

/** Internal in-memory room state, including ready and socket bindings. */
export interface RoomState {
  room: Room;
  readyPlayerIds: Set<PlayerId>;
  gameState: GameState | null;
  socketsByPlayerId: Map<PlayerId, string>;
  /** Idempotency keys for game:action; cleared on round transitions. */
  processedActionIds: Set<string>;
}
