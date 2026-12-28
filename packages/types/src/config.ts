export interface GameConfig {
  minPlayers: 2;
  maxPlayers: 4;
  startingHp: number;
  roundHpProgression: readonly [number, number, number];
  shellsPerRound: number;
  liveRatio: number;
  itemsPerRound: number;
  shellBalance: {
    liveRatio: number;
    blankRatio: number;
  };
  turnTimeoutMs: number;
  reconnectTimeoutMs: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  minPlayers: 2,
  maxPlayers: 4,
  startingHp: 2,
  roundHpProgression: [2, 4, 5] as const,
  shellsPerRound: 6,
  liveRatio: 0.5,
  itemsPerRound: 3,
  shellBalance: { liveRatio: 0.5, blankRatio: 0.5 },
  turnTimeoutMs: 30_000,
  reconnectTimeoutMs: 60_000,
} as const;
