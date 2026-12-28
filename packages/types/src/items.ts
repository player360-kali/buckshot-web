import type { ItemId } from "./ids";
import type { ItemType } from "./enums";

export interface ItemDefinition {
  type: ItemType;
  name: string;
  description: string;
  consumable: boolean;
  requiresTarget: boolean;
}

export interface Item {
  id: ItemId;
  type: ItemType;
}
