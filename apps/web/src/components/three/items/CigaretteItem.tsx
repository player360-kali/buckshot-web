import { useMemo, useRef } from "react";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface CigaretteItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function CigaretteItem({
  position = [0, 0, 0],
  rotation = [Math.PI / 2, 0, 0],
  scale = 1,
  state = "idle",
}: CigaretteItemProps) {
  const capRef = useRef<Group>(null);
  const cigRef = useRef<Group>(null);

  const body = useGLTF(MODELS.itemCigaretteBody);
  const cap = useGLTF(MODELS.itemCigaretteCap);
  const cigarette = useGLTF(MODELS.itemCigarette);

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const capScene = useMemo(() => cap.scene.clone(true), [cap.scene]);
  const cigaretteScene = useMemo(
    () => cigarette.scene.clone(true),
    [cigarette.scene],
  );

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={bodyScene} />
      <group
        ref={capRef}
        position={[0, 0.85, -0.52]}
        rotation={[0, Math.PI / 2, Math.PI + (Math.PI / 360) * 4]}
        scale={1.15}
      >
        <primitive object={capScene} />
      </group>
      <group ref={cigRef} rotation={[0, 0, 0]} position={[0, 0.75, -0.5]}>
        <primitive object={cigaretteScene} />
      </group>
    </group>
  );
}
