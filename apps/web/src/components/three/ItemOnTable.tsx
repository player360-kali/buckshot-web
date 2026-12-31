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
  rotationY?: number;
  hovered: boolean;
  onHover: (hovered: boolean) => void;
  onClick: () => void;
  active?: boolean;
  targetPosition?: Vec3;
  onActiveComplete?: () => void;
}

export function ItemOnTable({
  type,
  position,
  rotationY = 0,
  hovered,
  onHover,
  onClick,
  active = false,
  targetPosition,
  onActiveComplete,
}: ItemOnTableProps) {
  const groupRef = useRef<Group>(null);
  const t = useRef(0);
  const flightT = useRef(0);
  const completedRef = useRef(false);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;

    // ── Flight animation (usage) ──
    if (active && targetPosition) {
      flightT.current = Math.min(1, flightT.current + delta / 1.5);
      const ft = flightT.current;

      if (ft < 0.2) {
        const p = ft / 0.2;
        g.position.x = position[0];
        g.position.y = position[1] + p * 0.3;
        g.position.z = position[2];
      } else if (ft < 0.7) {
        const p = (ft - 0.2) / 0.5;
        g.position.x = position[0] + (targetPosition[0] - position[0]) * p;
        g.position.y = position[1] + 0.3 + Math.sin(p * Math.PI) * 0.25;
        g.position.z = position[2] + (targetPosition[2] - position[2]) * p;
        g.rotation.y += delta * 4;
      } else {
        g.position.x = targetPosition[0];
        g.position.y = targetPosition[1] + 0.35;
        g.position.z = targetPosition[2];
        if (!completedRef.current) {
          completedRef.current = true;
          onActiveComplete?.();
        }
        g.scale.setScalar(0);
        return;
      }
      g.scale.setScalar(INVENTORY_ITEM_SCALE * 1.4);
      return;
    }

    // ── Hover / idle ──
    if (!hovered) {
      g.position.y += (position[1] - g.position.y) * delta * 8;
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
        if (!active) onHover(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        if (!active) onHover(false);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button === 0 && !active) onClick();
      }}
    >
      <ItemModel type={type} state={active ? "active" : "idle"} />
    </group>
  );
}
