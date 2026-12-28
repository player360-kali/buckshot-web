import { z } from "zod";
import { ItemIdSchema } from "./ids.schema.ts";
import { ItemTypeSchema } from "./enums.schema.ts";
import type { Item, ItemDefinition } from "@buckshot/types";

export const ItemDefinitionSchema: z.ZodType<ItemDefinition> = z.object({
  type: ItemTypeSchema,
  name: z.string().min(1),
  description: z.string(),
  consumable: z.boolean(),
  requiresTarget: z.boolean(),
});

export const ItemSchema: z.ZodType<Item> = z.object({
  id: ItemIdSchema,
  type: ItemTypeSchema,
});
