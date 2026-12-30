import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface BurnerPhoneItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
}

export function BurnerPhoneItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: BurnerPhoneItemProps) {
  const body = useGLTF(MODELS.itemBurnerPhoneBody);
  const screen = useGLTF(MODELS.itemBurnerPhoneScreen);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={body.scene} />
      <primitive
        object={screen.scene}
        position={[-1.3, 0, 0]}
        rotation={[0, 0, (Math.PI / 4) * 3]}
      />
    </group>
  );
}
