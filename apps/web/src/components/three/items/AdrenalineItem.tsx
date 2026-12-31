import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface AdrenalineItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function AdrenalineItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: AdrenalineItemProps) {
  const groupRef = useRef<Group>(null);
  const capRef = useRef<Group>(null);
  const elapsedRef = useRef(0);
  const body = useGLTF(MODELS.itemAdrenalineBody);
  const cap = useGLTF(MODELS.itemAdrenalineCap);

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const capScene = useMemo(() => cap.scene.clone(true), [cap.scene]);

  useFrame((_, delta) => {
    const active = state === "active";
    elapsedRef.current = active ? elapsedRef.current + delta : 0;
    if (groupRef.current) {
      const lift = active ? Math.min(0.1, (elapsedRef.current / 0.5) * 0.1) : 0;
      groupRef.current.position.y = position[1] + lift;
    }
    if (capRef.current) {
      const lift = active
        ? Math.min(0.15, (elapsedRef.current / 0.5) * 0.15)
        : 0;
      capRef.current.position.y = lift;
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      <primitive object={bodyScene} />
      <group ref={capRef} position={[-1.8, 0, 0]}>
        <primitive object={capScene} />
      </group>
    </group>
  );
}
