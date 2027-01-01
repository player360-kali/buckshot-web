import { z } from "zod";
import { PlayerIdSchema, RoomIdSchema, ShellIdSchema } from "./ids.schema.ts";
import { ShellTypeSchema } from "./enums.schema.ts";
import type { GameState, RoundState, Shell, TurnState } from "@buckshot/types";

export const ShellSchema: z.ZodType<Shell> = z.object({
  id: ShellIdSchema,
  type: ShellTypeSchema,
});

export const TurnStateSchema: z.ZodType<TurnState> = z.object({
  currentPlayerId: PlayerIdSchema,
  direction: z.union([z.literal(1), z.literal(-1)]),
  shotCount: z.number().int().nonnegative(),
  sawActive: z.boolean(),
  skipNextPlayer: z.boolean(),
  shotgunPickedUp: z.boolean(),
});

export const RoundStateSchema: z.ZodType<RoundState> = z.object({
  roundNumber: z.number().int().positive(),
  shells: z.array(ShellSchema),
  loaded: z.object({ live: z.number().int().nonnegative(), blank: z.number().int().nonnegative() }),
  currentShellIndex: z.number().int().nonnegative(),
  ejectedShells: z.array(ShellSchema),
  startedAt: z.number().int().nonnegative(),
});

export const LastActionSchema = z.object({
  playerId: PlayerIdSchema,
  actionType: z.enum(["shoot_self", "shoot_opponent", "use_item"]),
  result: z.enum(["hit", "miss", "heal", "eject", "flip", "skip", "steal"]),
  timestamp: z.number().int().nonnegative(),
});

export const GameStateSchema: z.ZodType<GameState> = z.object({
  roomId: RoomIdSchema,
  phase: z.enum(["playing", "round_end", "game_end"]),
  round: RoundStateSchema,
  turn: TurnStateSchema,
  lastAction: LastActionSchema.nullable(),
  rngState: z.number().int(),
});
