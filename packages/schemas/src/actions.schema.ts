import { z } from "zod";
import { PlayerIdSchema, ItemIdSchema } from "./ids.schema.ts";
import { ItemTypeSchema } from "./enums.schema.ts";
import type { ActionError, ActionResult, TurnAction } from "@buckshot/types";

const TurnActionInputSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("pickup_shotgun"),
  }),
  z.object({
    type: z.literal("shoot_self"),
  }),
  z.object({
    type: z.literal("shoot_opponent"),
    targetPlayerId: PlayerIdSchema,
  }),
  z.object({
    type: z.literal("use_item"),
    itemId: ItemIdSchema,
    itemType: ItemTypeSchema,
    targetPlayerId: PlayerIdSchema.optional(),
    targetItemId: ItemIdSchema.optional(),
  }),
]);

export const TurnActionSchema: z.ZodType<TurnAction> = TurnActionInputSchema.transform(
  (action): TurnAction => {
    if (action.type !== "use_item") return action;
    return {
      type: "use_item",
      itemId: action.itemId,
      itemType: action.itemType,
      ...(action.targetPlayerId === undefined
        ? {}
        : { targetPlayerId: action.targetPlayerId }),
      ...(action.targetItemId === undefined ? {} : { targetItemId: action.targetItemId }),
    };
  },
);

export const ActionErrorSchema: z.ZodType<ActionError> = z.enum([
  "not_your_turn",
  "invalid_phase",
  "invalid_target",
  "item_not_in_inventory",
  "item_requires_target",
  "item_not_targetable",
  "player_dead",
]);

export const ActionResultSchema: z.ZodType<ActionResult<unknown>> = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: z.unknown() }),
  z.object({ ok: z.literal(false), error: ActionErrorSchema }),
]);
