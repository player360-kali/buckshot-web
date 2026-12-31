import { z } from 'zod';
import type { Room, RoomConfig } from '@buckshot/types';
import { PlayerIdSchema, RoomIdSchema } from './ids.schema';
import { PlayerSchema } from './player.schema';
import { GamePhaseSchema } from './enums.schema';

export const RoomConfigObjectSchema = z.object({
  maxPlayers: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  pin: z.string().regex(/^\d{6}$/, 'PIN must be 6 digits'),
  startingHp: z.union([z.number().int().min(2).max(5), z.literal('random')]),
  shellsPerRound: z.union([
    z.number().int().min(1).max(10),
    z.literal('random'),
  ]),
  liveRatio: z.union([z.number().min(0).max(1), z.literal('random')]),
  itemsPerRound: z.union([
    z.number().int().min(0).max(8),
    z.literal('random'),
    z.tuple([
      z.number().int().min(0).max(8),
      z.number().int().min(0).max(8),
      z.number().int().min(0).max(8),
    ]),
  ]),
  maxItemsPerPlayer: z.number().int().min(1).max(8),
  turnOrder: z.enum(['clockwise', 'counter-clockwise']),
  turnTimeoutMs: z.number().int().positive(),
  firstPlayerId: PlayerIdSchema.nullable(),
});

export const RoomConfigSchema: z.ZodType<RoomConfig> = RoomConfigObjectSchema;

export const RoomSchema: z.ZodType<Room> = z.object({
  id: RoomIdSchema,
  pin: z.string().regex(/^\d{6}$/),
  hostId: PlayerIdSchema,
  players: z.array(PlayerSchema),
  phase: GamePhaseSchema,
  config: RoomConfigSchema,
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});
