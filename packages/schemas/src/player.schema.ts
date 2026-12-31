import { z } from "zod";
import { PlayerIdSchema } from "./ids.schema.ts";
import { ItemSchema } from "./items.schema.ts";
import type { Player, PlayerConnectionState } from "@buckshot/types";

export const PlayerSchema: z.ZodType<Player> = z.object({
  id: PlayerIdSchema,
  name: z.string().min(1).max(20),
  hp: z.number().int().min(0).max(5),
  maxHp: z.number().int().min(3).max(5),
  inventory: z.array(ItemSchema.nullable()),
  isHost: z.boolean(),
  isConnected: z.boolean(),
  skipNextTurn: z.boolean(),
});

export const PlayerConnectionStateSchema: z.ZodType<PlayerConnectionState> =
  z.object({
    playerId: PlayerIdSchema,
    connected: z.boolean(),
    lastSeenAt: z.number().int().nonnegative(),
    reconnectDeadline: z.number().int().nonnegative().nullable(),
  });
