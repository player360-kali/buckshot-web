export const TEXTURES = {
  charge: "/textures/health_counter_charge.png",
  displayRounds: "/textures/display_rounds.png",
  displayRoundIndecator: "/textures/display_round_indicator.png",
  healthCounterCorruption: "/textures/health_counter_corruption.png",
} as const;

export type TextureKey = keyof typeof TEXTURES;
