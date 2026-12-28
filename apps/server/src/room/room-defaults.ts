import type { RoomConfig } from '@buckshot/types';

/** Default lobby settings. The PIN is generated when a room is created. */
export const DEFAULT_ROOM_CONFIG: Omit<RoomConfig, 'pin'> = {
  maxPlayers: 4,
  startingHp: 2,
  shellsPerRound: 6,
  liveRatio: 0.5,
  itemsPerRound: [0, 2, 4],
  maxItemsPerPlayer: 8,
  turnOrder: 'clockwise',
  turnTimeoutMs: 30_000,
  firstPlayerId: null,
};
