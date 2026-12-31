import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { ItemType } from "@buckshot/types";
import { ItemModel } from "./ItemModel";
import { INVENTORY_ITEM_SCALE } from "@/lib/three/inventory";
import type { Vec3 } from "@/lib/three/animations/types";

export interface ItemOnTableProps {
  type: ItemType;
  position: Vec3;
  /** Base rotation around Y (diagonal in slot). */
  rotationY?: number;
  hovered: boolean;
  onHover: (hovered: boolean) => void;
  onClick: () => void;
}

export function ItemOnTable({
  type,
  position,
  rotationY = 0,
  hovered,
  onHover,
  onClick,
}: ItemOnTableProps) {
  const groupRef = useRef<Group>(null);
  const t = useRef(0);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    if (!hovered) {
      // Reset to base
      const targetY = position[1];
      g.position.y += (targetY - g.position.y) * delta * 8;
      g.rotation.y += (rotationY - g.rotation.y) * delta * 6;
      const targetScale = INVENTORY_ITEM_SCALE;
      g.scale.x += (targetScale - g.scale.x) * delta * 8;
      g.scale.y = g.scale.x;
      g.scale.z = g.scale.x;
      t.current = 0;
      return;
    }

    const targetY = position[1] + 0.04;
    g.position.y += (targetY - g.position.y) * delta * 8;

    const targetScale = INVENTORY_ITEM_SCALE * 1.15;
    g.scale.x += (targetScale - g.scale.x) * delta * 8;
    g.scale.y = g.scale.x;
    g.scale.z = g.scale.x;

    t.current += delta * 3;
    // Hover: wobble around base rotation
    g.rotation.y = rotationY + Math.sin(t.current) * 0.35;
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={INVENTORY_ITEM_SCALE}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHover(false);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button === 0) onClick();
      }}
    >
      <ItemModel type={type} state={hovered ? "active" : "idle"} />
    </group>
  );
}
