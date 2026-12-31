import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface InverterItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function InverterItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: InverterItemProps) {
  const rotatorRef = useRef<Group>(null);
  const elapsedRef = useRef(0);

  const body = useGLTF(MODELS.itemInverterBody);
  const rotator = useGLTF(MODELS.itemInverterRotator);

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const rotatorScene = useMemo(
    () => rotator.scene.clone(true),
    [rotator.scene],
  );

  useFrame((_, delta) => {
    const rotatorGroup = rotatorRef.current;
    if (!rotatorGroup) return;
    if (state === "active") {
      elapsedRef.current = Math.min(0.6, elapsedRef.current + delta);
      const progress = elapsedRef.current / 0.6;
      const eased = progress * progress * (3 - 2 * progress);
      rotatorGroup.rotation.y = Math.PI / 2 + Math.PI * eased;
    } else {
      elapsedRef.current = 0;
      rotatorGroup.rotation.y = Math.PI / 2;
    }
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={bodyScene} />
      <group
        ref={rotatorRef}
        position={[0.01, 0, 0.038]}
        rotation={[0, Math.PI / 2, 0]}
      >
        <primitive object={rotatorScene} />
      </group>
    </group>
  );
}
