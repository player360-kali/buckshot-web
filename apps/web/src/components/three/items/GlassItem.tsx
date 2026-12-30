import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface GlassItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
}

export function GlassItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: GlassItemProps) {
  const intact = useGLTF(MODELS.itemGlassIntact);
  const broken = useGLTF(MODELS.itemGlassBroken);

  // "active" state = broken (used/inverted), "idle" = intact
  const isBroken = state === "active";

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive
        position={isBroken ? [0.72, 0.1, 0] : [0, 0, 0]}
        object={isBroken ? broken.scene : intact.scene}
      />
      {state === "highlighted" && (
        <pointLight intensity={0.5} color="#ffcc44" distance={1} />
      )}
    </group>
  );
}
