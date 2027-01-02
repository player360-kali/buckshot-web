import type { PlayerId, ItemId } from "./ids";
import type { ItemType } from "./enums";
import type { GameState } from "./game-state";

export type TurnAction =
  | { type: "pickup_shotgun" }
  | { type: "shoot_self" }
  | { type: "shoot_opponent"; targetPlayerId: PlayerId }
  | {
      type: "use_item";
      itemId: ItemId;
      itemType: ItemType;
      targetPlayerId?: PlayerId;
      targetItemId?: ItemId;
    };

export type ActionError =
  | "not_your_turn"
  | "invalid_phase"
  | "invalid_target"
  | "item_not_in_inventory"
  | "item_requires_target"
  | "item_not_targetable"
  | "player_dead"
  | "item_not_implemented"
  | "shotgun_in_hand";

export interface PublicEvent {
  type: string;
  data: Record<string, unknown>;
}

export interface SecretEvent {
  targetPlayerId: PlayerId;
  type: string;
  data: Record<string, unknown>;
}

export interface ActionOutcome {
  state: GameState;
  publicEvents: PublicEvent[];
  secretEvents: SecretEvent[];
}

export type ActionResult<T = void> =
  { ok: true; data: T } | { ok: false; error: ActionError };
