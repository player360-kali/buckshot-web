export interface GameConfig {
  minPlayers: 2;
  maxPlayers: 4;
  startingHp: number;
  roundHpProgression: readonly [number, number, number];
  shellsPerRound: number;
  liveRatio: number;
  itemsPerRound: number;
  turnTimeoutMs: number;
  reconnectTimeoutMs: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  minPlayers: 2,
  maxPlayers: 4,
  startingHp: 3,
  roundHpProgression: [3, 4, 5] as const,
  shellsPerRound: 10,
  liveRatio: 0.5,
  itemsPerRound: 3,
  turnTimeoutMs: 30_000,
  reconnectTimeoutMs: 60_000,
} as const;
