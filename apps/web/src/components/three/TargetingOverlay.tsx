import { Text } from "@react-three/drei";
import type { ItemType } from "@buckshot/types";
import type { Vec3 } from "@/lib/three/animations/types";
import { INVENTORY_ITEM_SCALE, targetAreaWorld } from "@/lib/three/inventory";
import { SEAT_ORDER, type SeatId } from "@/lib/three/layout";
import { ItemModel } from "./ItemModel";
import type { ScenePlayer } from "./GameSceneContent";

interface TargetingOverlayProps {
  targetingItemType: ItemType | null;
  mySeat?: SeatId | undefined;
  players: readonly ScenePlayer[];
  onTargetSelect?: ((seat: SeatId) => void) | undefined;
}

/** Jammer target spheres and the held adrenaline. */
export function TargetingOverlay({
  targetingItemType,
  mySeat,
  players,
  onTargetSelect,
}: TargetingOverlayProps) {
  return (
    <>
      {/* Jammer targets are named and clickable in the scene. */}
      {targetingItemType === "jammer" &&
        mySeat &&
        SEAT_ORDER.filter((s) => s !== mySeat).map((seat) => {
          const player = players.find((candidate) => candidate.seat === seat);
          if (!player || player.hp <= 0) return null;
          const spherePos = targetAreaWorld(seat);
          const namePos: Vec3 = [
            spherePos[0],
            spherePos[1] + 0.35,
            spherePos[2],
          ];
          return (
            <group key={`jammer-target-${seat}`}>
              <mesh
                position={spherePos}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) onTargetSelect?.(seat);
                }}
              >
                <sphereGeometry args={[0.35, 16, 16]} />
                <meshBasicMaterial
                  color="#ff3333"
                  transparent
                  opacity={0.3}
                  depthWrite={false}
                />
              </mesh>
              <Text
                position={namePos}
                fontSize={0.12}
                color="#ffffff"
                anchorX="center"
                anchorY="middle"
                outlineWidth={0.01}
                outlineColor="#000000"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) onTargetSelect?.(seat);
                }}
              >
                {player.name ?? "Player"}
              </Text>
            </group>
          );
        })}

      {targetingItemType === "adrenaline" && (
        <group position={[0, 0.55, 0]} scale={INVENTORY_ITEM_SCALE * 1.4}>
          <ItemModel type="adrenaline" state="active" />
        </group>
      )}
    </>
  );
}
