import type { Item, PlayerId, Room } from "@buckshot/types";
import type { GameActionResultPayload } from "@buckshot/networking";
import type { ItemAnimationState } from "@/components/three/GameSceneContent";
import { seatForPlayerIndex, type SeatId } from "@/lib/three/layout";

/** `previousRoom` must be the snapshot from before the action: used items are still in it. */
export function buildItemAnimations(
  previousRoom: Room,
  payload: GameActionResultPayload,
): ItemAnimationState[] {
  const seatForPlayer = (id: PlayerId): SeatId | null => {
    const index = previousRoom.players.findIndex(
      (player) => player.id === id,
    );
    return index < 0
      ? null
      : seatForPlayerIndex(index, previousRoom.players.length);
  };
  const usedEvents = payload.publicEvents.filter(
    (event) => event.type === "item_used",
  );
  const stolenEvent = payload.publicEvents.find(
    (event) => event.type === "item_stolen",
  );
  const ejectedShellType = payload.publicEvents.some(
    (event) => event.type === "shell_ejected",
  )
    ? payload.state.round.ejectedShells.at(-1)?.type
    : undefined;
  const animations: ItemAnimationState[] = [];

  if (stolenEvent) {
    const actorValue = stolenEvent.data.playerId;
    const targetValue = stolenEvent.data.fromPlayerId;
    if (
      typeof actorValue === "string" &&
      typeof targetValue === "string"
    ) {
      const actorId = actorValue as PlayerId;
      const actor = previousRoom.players.find(
        (player) => player.id === actorId,
      );
      const actorSeat = seatForPlayer(actorId);
      const targetSeat = seatForPlayer(targetValue as PlayerId);
      const remaining =
        payload.room.players.find((player) => player.id === actorId)
          ?.inventory ?? [];
      const usedItem = actor?.inventory.find(
        (item): item is Item =>
          item !== null &&
          item.type === "adrenaline" &&
          !remaining.some((candidate) => candidate?.id === item.id),
      );
      const slotIndex = usedItem
        ? actor?.inventory.findIndex((item) => item?.id === usedItem.id)
        : -1;
      if (
        actorSeat &&
        targetSeat &&
        usedItem &&
        slotIndex !== undefined &&
        slotIndex >= 0
      ) {
        animations.push({
          seat: actorSeat,
          slotIndex,
          targetSeat,
          item: usedItem,
          ...(ejectedShellType ? { ejectedShellType } : {}),
        });
      }
    }
  } else {
    for (const event of usedEvents) {
      const playerValue = event.data.playerId;
      const itemType = event.data.itemType;
      if (typeof playerValue !== "string" || typeof itemType !== "string")
        continue;
      const actorId = playerValue as PlayerId;
      const actor = previousRoom.players.find(
        (player) => player.id === actorId,
      );
      const actorSeat = seatForPlayer(actorId);
      const remaining =
        payload.room.players.find((player) => player.id === actorId)
          ?.inventory ?? [];
      const usedItem = actor?.inventory.find(
        (item): item is Item =>
          item !== null &&
          item.type === itemType &&
          !remaining.some((candidate) => candidate?.id === item.id),
      );
      const slotIndex = usedItem
        ? actor?.inventory.findIndex((item) => item?.id === usedItem.id)
        : -1;
      if (
        !actorSeat ||
        !usedItem ||
        slotIndex === undefined ||
        slotIndex < 0
      )
        continue;

      let targetSeat = actorSeat;
      if (itemType === "jammer") {
        const skipped = payload.publicEvents.find(
          (candidate) =>
            candidate.type === "player_skipped_next_turn" &&
            typeof candidate.data.playerId === "string",
        );
        if (skipped && typeof skipped.data.playerId === "string") {
          targetSeat =
            seatForPlayer(skipped.data.playerId as PlayerId) ?? actorSeat;
        }
      }
      animations.push({
        seat: actorSeat,
        slotIndex,
        targetSeat,
        item: usedItem,
        ...(ejectedShellType ? { ejectedShellType } : {}),
      });
    }
  }

  return animations;
}

/** Adds animations, replacing any that already run for the same item. */
export function mergeItemAnimations(
  current: readonly ItemAnimationState[],
  incoming: readonly ItemAnimationState[],
): ItemAnimationState[] {
  const next = [...current];
  for (const animation of incoming) {
    const index = next.findIndex((entry) => entry.item.id === animation.item.id);
    if (index < 0) next.push(animation);
    else next[index] = animation;
  }
  return next;
}
