import { z } from "zod";
import { RoomConfigObjectSchema, TurnActionSchema } from "@buckshot/schemas";

export const RoomCreatePayloadSchema = z.object({
  name: z.string().min(1).max(20),
  config: RoomConfigObjectSchema.partial().optional(),
});

export const RoomJoinPayloadSchema = z.object({
  name: z.string().min(1).max(20),
  pin: z.string().regex(/^\d{6}$/, "PIN must be 6 digits"),
});

export const RoomReadyPayloadSchema = z.object({ ready: z.boolean() });

export const RoomUpdateConfigPayloadSchema = z.object({
  config: RoomConfigObjectSchema.partial(),
});

export const GameKickPayloadSchema = z.object({
  targetPlayerId: z.string().min(1).max(64),
});

export const GameActionPayloadSchema = z.object({
  actionId: z.string().min(1).max(64),
  action: TurnActionSchema,
});

export const SessionResumePayloadSchema = z.object({
  sessionToken: z.string().min(1).max(256),
});
