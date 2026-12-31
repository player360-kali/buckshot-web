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

  const body = useGLTF(MODELS.itemInverterBody);
  const rotator = useGLTF(MODELS.itemInverterRotator);

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const rotatorScene = useMemo(
    () => rotator.scene.clone(true),
    [rotator.scene],
  );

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
