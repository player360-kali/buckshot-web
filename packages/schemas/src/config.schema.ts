import { z } from "zod";
import type { GameConfig } from "@buckshot/types";
import { DEFAULT_GAME_CONFIG as TypesDefaultGameConfig } from "@buckshot/types";

export const GameConfigSchema: z.ZodType<GameConfig> = z.object({
  minPlayers: z.literal(2),
  maxPlayers: z.literal(4),
  startingHp: z.number().int().min(1).max(10),
  roundHpProgression: z.tuple([
    z.number().int().min(1).max(10),
    z.number().int().min(1).max(10),
    z.number().int().min(1).max(10),
  ]),
  shellsPerRound: z.number().int().min(4).max(10),
  liveRatio: z.number().min(0).max(1),
  itemsPerRound: z.number().int().min(0).max(8),
  shellBalance: z.object({
    liveRatio: z.number().min(0).max(1),
    blankRatio: z.number().min(0).max(1),
  }),
  turnTimeoutMs: z.number().int().positive(),
  reconnectTimeoutMs: z.number().int().positive(),
});

export const DEFAULT_GAME_CONFIG = TypesDefaultGameConfig;
