import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Group } from "three";
import type { Item, ShellType } from "@buckshot/types";
import type { Vec3 } from "@/lib/three/animations/types";
import {
  inventorySlotRotation,
  inventorySlotWorld,
} from "@/lib/three/inventory";
import { SCENE_SCALE, SEATS, SEAT_ORDER, type SeatId } from "@/lib/three/layout";
import { ItemOnTable } from "./ItemOnTable";
import { Shell } from "./Shell";
import type { ScenePlayer } from "./GameSceneContent";

export interface ItemAnimationState {
  seat: SeatId;
  slotIndex: number;
  targetSeat: SeatId;
  item: Item;
  ejectedShellType?: ShellType;
  flightTarget?: Vec3;
  persist?: boolean;
}

function EjectedShellVisual({ type }: { type: ShellType }) {
  const groupRef = useRef<Group>(null);
  const elapsedRef = useRef(0);

  useFrame((_, delta) => {
    elapsedRef.current += delta;
    if (elapsedRef.current >= 0.5 && groupRef.current) {
      groupRef.current.visible = false;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.16, 0]} scale={SCENE_SCALE}>
      <Shell type={type} ejectTrigger={1} />
    </group>
  );
}

interface ItemsLayerProps {
  players: readonly ScenePlayer[];
  inventories: Partial<Record<SeatId, readonly (Item | null)[]>>;
  itemAnimations: readonly ItemAnimationState[];
  onItemClick?: ((item: Item, slotIndex: number, seat: SeatId) => void) | undefined;
  onItemAnimationComplete?: ((itemId: Item["id"]) => void) | undefined;
}

/** Items lying on the table, plus the ones currently being used. */
export function ItemsLayer({
  players,
  inventories,
  itemAnimations,
  onItemClick,
  onItemAnimationComplete,
}: ItemsLayerProps) {
  const [hoveredSlot, setHoveredSlot] = useState<{
    seat: SeatId;
    slotIndex: number;
  } | null>(null);

  return (
    <>
      {SEAT_ORDER.map((seat) => {
        const player = players.find((candidate) => candidate.seat === seat);
        const seatInventory = inventories[seat];
        if (!player || player.hp <= 0 || !seatInventory) return null;
        return Array.from({ length: 8 }, (_, slotIndex) => {
          if (
            itemAnimations.some(
              (animation) =>
                animation.seat === seat && animation.slotIndex === slotIndex,
            )
          ) {
            return null;
          }
          const item = seatInventory[slotIndex] ?? null;
          if (!item) return null;
          return (
            <ItemOnTable
              key={`inv-${seat}-${slotIndex}`}
              type={item.type}
              position={inventorySlotWorld(seat, slotIndex)}
              rotationY={inventorySlotRotation(seat, slotIndex, item.type)}
              hovered={
                hoveredSlot?.seat === seat &&
                hoveredSlot.slotIndex === slotIndex
              }
              onHover={(hovered) =>
                setHoveredSlot(hovered ? { seat, slotIndex } : null)
              }
              onClick={() => onItemClick?.(item, slotIndex, seat)}
            />
          );
        });
      })}

      {/* Usage animations are shared with every client through game events. */}
      {itemAnimations.map((itemAnimation) => (
        <group
          key={`anim-${itemAnimation.seat}-${itemAnimation.slotIndex}-${itemAnimation.item.id}-${itemAnimation.targetSeat}-${itemAnimation.persist ? "waiting" : "flight"}`}
        >
          <ItemOnTable
            type={itemAnimation.item.type}
            position={inventorySlotWorld(
              itemAnimation.seat,
              itemAnimation.slotIndex,
            )}
            rotationY={inventorySlotRotation(
              itemAnimation.seat,
              itemAnimation.slotIndex,
              itemAnimation.item.type,
            )}
            hovered={false}
            onHover={() => {}}
            onClick={() => {}}
            active={true}
            targetPosition={
              itemAnimation.flightTarget ??
              SEATS[itemAnimation.targetSeat].position
            }
            onActiveComplete={() =>
              itemAnimation.persist
                ? undefined
                : onItemAnimationComplete?.(itemAnimation.item.id)
            }
          />
          {itemAnimation.ejectedShellType && (
            <EjectedShellVisual type={itemAnimation.ejectedShellType} />
          )}
        </group>
      ))}
    </>
  );
}
