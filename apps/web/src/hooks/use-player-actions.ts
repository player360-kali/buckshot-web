import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { GameState, Item, PlayerId, Room, TurnAction } from "@buckshot/types";
import type { ItemAnimationState } from "@/components/three/GameSceneContent";
import type { ShotgunMode } from "@/hooks/use-game-events";
import { socket } from "@/lib/socket";
import { seatForPlayerIndex, type SeatId } from "@/lib/three/layout";
import { uuid } from "@/lib/uuid";

interface PlayerActionOptions {
  room: Room | null;
  gameState: GameState | null;
  playerId: PlayerId | null;
  mySeat: SeatId;
  /** False while an animation runs or someone is missing. */
  inputOpen: boolean;
  shotgunMode: ShotgunMode;
  setShotgunMode: (mode: ShotgunMode) => void;
  setItemAnimations: Dispatch<SetStateAction<ItemAnimationState[]>>;
  setLastError: (error: string | null) => void;
}

export function usePlayerActions({
  room,
  gameState,
  playerId,
  mySeat,
  inputOpen,
  shotgunMode,
  setShotgunMode,
  setItemAnimations,
  setLastError,
}: PlayerActionOptions) {
  const [isSending, setIsSending] = useState(false);
  const [pickupAnimating, setPickupAnimating] = useState(false);
  const [aimTargetSeat, setAimTargetSeat] = useState<SeatId | null>(null);
  const [targeting, setTargeting] = useState<{
    item: Item;
    slotIndex: number;
  } | null>(null);

  const isMyTurn = Boolean(
    gameState && playerId && gameState.turn.currentPlayerId === playerId,
  );
  const isPlaying = gameState?.phase === "playing";
  const canAct = !isSending && inputOpen && isMyTurn && isPlaying;

  useEffect(() => {
    if (!isPlaying || !isMyTurn) {
      setShotgunMode("on-table");
      setAimTargetSeat(null);
      return;
    }
    if (gameState?.turn.shotgunPickedUp) {
      setShotgunMode("pov");
    } else {
      setShotgunMode("on-table");
    }
  }, [gameState?.turn.shotgunPickedUp, isMyTurn, isPlaying]);

  const removeItemAnimation = (itemId: Item["id"]) => {
    setItemAnimations((current) =>
      current.filter((animation) => animation.item.id !== itemId),
    );
  };

  const sendAction = (action: TurnAction, animatedItemId?: Item["id"]) => {
    if (isSending) return; // ← guard
    setIsSending(true);
    setLastError(null);
    socket.emit("game:action", { actionId: uuid(), action }, (response) => {
      setIsSending(false); // ← reset
      if (!response.ok) {
        setLastError(response.error);
        if (animatedItemId) removeItemAnimation(animatedItemId);
        if (action.type === "pickup_shotgun") setShotgunMode("on-table");
        if (action.type === "pickup_shotgun") setPickupAnimating(false);
      }
    });
  };

  const handleShotgunClick = () => {
    if (!canAct || shotgunMode !== "on-table") return;
    setShotgunMode("pov");
    setPickupAnimating(true);
    sendAction({ type: "pickup_shotgun" });
  };

  const handlePickupComplete = () => {
    setPickupAnimating(false);
    if (isMyTurn && gameState?.turn.shotgunPickedUp) setShotgunMode("pov");
  };

  const handleConfirmShot = (targetSeat: SeatId) => {
    if (!canAct || pickupAnimating || shotgunMode !== "pov" || !room) return;
    if (targetSeat === mySeat) {
      sendAction({ type: "shoot_self" });
      return;
    }
    const targetIndex = room.players.findIndex(
      (_, index) =>
        seatForPlayerIndex(index, room.players.length) === targetSeat,
    );
    const target = targetIndex >= 0 ? room.players[targetIndex] : undefined;
    if (!target || target.hp <= 0) return;
    sendAction({ type: "shoot_opponent", targetPlayerId: target.id });
  };

  const handleItemClick = (item: Item, slotIndex: number, seat: SeatId) => {
    // No items once the gun has been picked up.
    if (shotgunMode !== "on-table" || gameState?.turn.shotgunPickedUp) return;
    if (!canAct || !room) return;

    if (targeting?.item.type === "adrenaline") {
      if (seat === mySeat || item.type === "adrenaline") return;
      const targetIndex = room.players.findIndex(
        (_, index) => seatForPlayerIndex(index, room.players.length) === seat,
      );
      if (targetIndex < 0) return;
      const targetPlayer = room.players[targetIndex];
      if (!targetPlayer || targetPlayer.hp <= 0) return;

      setItemAnimations((current) => {
        const animation: ItemAnimationState = {
          seat: mySeat,
          slotIndex: targeting.slotIndex,
          targetSeat: seat,
          item: targeting.item,
        };
        const existingIndex = current.findIndex(
          (entry) => entry.item.id === targeting.item.id,
        );
        return existingIndex < 0
          ? [...current, animation]
          : current.map((entry, index) =>
              index === existingIndex ? animation : entry,
            );
      });
      sendAction(
        {
          type: "use_item",
          itemId: targeting.item.id,
          itemType: "adrenaline",
          targetPlayerId: targetPlayer.id,
          targetItemId: item.id,
        },
        targeting.item.id,
      );
      setTargeting(null);
      return;
    }

    if (seat !== mySeat) return;
    if (item.type === "jammer") {
      setTargeting({ item, slotIndex });
      return;
    }
    if (item.type === "adrenaline") {
      setItemAnimations((current) => [
        ...current,
        {
          seat: mySeat,
          slotIndex,
          targetSeat: mySeat,
          item,
          flightTarget: [0, 0.75, 0],
          persist: true,
        },
      ]);
      setTargeting({ item, slotIndex });
      return;
    }
    // Non-targeted → self target
    setItemAnimations((current) => [
      ...current,
      {
        seat: mySeat,
        slotIndex,
        targetSeat: mySeat,
        item,
      },
    ]);
    sendAction(
      { type: "use_item", itemId: item.id, itemType: item.type },
      item.id,
    );
  };

  const handleTargetSelect = (targetSeat: SeatId) => {
    if (!targeting || !room) return;
    if (targeting.item.type !== "jammer") return;
    const count = room.players.length;
    const targetIdx = Array.from({ length: count }, (_, i) => i).find(
      (i) => seatForPlayerIndex(i, count) === targetSeat,
    );
    if (targetIdx === undefined) return;
    const targetPlayer = room.players[targetIdx];
    if (!targetPlayer || targetPlayer.hp <= 0) return;

    setItemAnimations((current) => [
      ...current,
      {
        seat: mySeat,
        slotIndex: targeting.slotIndex,
        targetSeat,
        item: targeting.item,
      },
    ]);
    sendAction(
      {
        type: "use_item",
        itemId: targeting.item.id,
        itemType: targeting.item.type,
        targetPlayerId: targetPlayer.id,
      },
      targeting.item.id,
    );
    setTargeting(null);
  };

  return {
    isMyTurn,
    canAct,
    pickupAnimating,
    aimTargetSeat,
    setAimTargetSeat,
    targeting,
    removeItemAnimation,
    handleShotgunClick,
    handlePickupComplete,
    handleConfirmShot,
    handleItemClick,
    handleTargetSelect,
  };
}
