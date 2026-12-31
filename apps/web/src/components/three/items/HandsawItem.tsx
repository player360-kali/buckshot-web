import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface HandsawItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function HandsawItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: HandsawItemProps) {
  const bladeRef = useRef<Group>(null);
  const elapsedRef = useRef(0);

  const blade = useGLTF(MODELS.itemHandsawBlade);
  const handle = useGLTF(MODELS.itemHandsawHandle);

  const bladeScene = useMemo(() => blade.scene.clone(true), [blade.scene]);
  const handleScene = useMemo(() => handle.scene.clone(true), [handle.scene]);

  useFrame((_, delta) => {
    const bladeGroup = bladeRef.current;
    if (!bladeGroup) return;
    if (state === "active") {
      elapsedRef.current += delta;
      bladeGroup.position.x =
        0.3 + Math.sin((elapsedRef.current / 0.3) * Math.PI * 2) * 0.05;
    } else {
      elapsedRef.current = 0;
      bladeGroup.position.x = 0.3;
    }
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={handleScene} />
      <group
        ref={bladeRef}
        rotation={[0, -Math.PI / 2, 0]}
        position={[0.3, 0.045, -1.5]}
      >
        <primitive object={bladeScene} />
      </group>
    </group>
  );
}
