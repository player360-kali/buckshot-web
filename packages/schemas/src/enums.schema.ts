import { z } from "zod";
import type { DisconnectReason, GamePhase, ItemType, ShellType, TurnActionType } from "@buckshot/types";

export const ShellTypeSchema: z.ZodType<ShellType> = z.enum(["live", "blank"]);

export const GamePhaseSchema: z.ZodType<GamePhase> = z.enum([
  "lobby",
  "starting",
  "playing",
  "round_end",
  "game_end",
]);

export const TurnActionTypeSchema: z.ZodType<TurnActionType> = z.enum([
  "shoot_self",
  "shoot_opponent",
  "use_item",
]);

export const ItemTypeSchema: z.ZodType<ItemType> = z.enum([
  "hand_saw",
  "magnifying_glass",
  "cigarettes",
  "beer",
  "handcuffs",
  "inverter",
  "burner_phone",
  "expired_medicine",
  "adrenaline",
  "remote",
  "jammer",
]);

export const DisconnectReasonSchema: z.ZodType<DisconnectReason> = z.enum([
  "timeout",
  "client_disconnect",
  "kicked",
]);
