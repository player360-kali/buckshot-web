import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";
import { useMemo } from "react";

export interface GlassItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function GlassItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: GlassItemProps) {
  const broken = useGLTF(MODELS.itemGlassBroken);
  const intact = useGLTF(MODELS.itemGlassIntact);

  const brokenScene = useMemo(() => broken.scene.clone(true), [broken.scene]);
  const intactScene = useMemo(() => intact.scene.clone(true), [intact.scene]);

  // "active" state = broken (used/inverted), "idle" = intact
  const isBroken = state === "active";

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive
        position={isBroken ? [0.72, 0.1, 0] : [0, 0, 0]}
        object={isBroken ? brokenScene : intactScene}
      />
    </group>
  );
}
