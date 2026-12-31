import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface BurnerPhoneItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function BurnerPhoneItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: BurnerPhoneItemProps) {
  const body = useGLTF(MODELS.itemBurnerPhoneBody);
  const screen = useGLTF(MODELS.itemBurnerPhoneScreen);

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const screenScene = useMemo(() => screen.scene.clone(true), [screen.scene]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={bodyScene} />
      <primitive
        object={screenScene}
        position={[-1.3, 0, 0]}
        rotation={[0, 0, 0]} // open lids (Math.PI / 4) * 3
      />
    </group>
  );
}
