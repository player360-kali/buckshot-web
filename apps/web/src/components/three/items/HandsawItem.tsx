import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface HandsawItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
}

export function HandsawItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: HandsawItemProps) {
  const bladeRef = useRef<Group>(null);
  const blade = useGLTF(MODELS.itemHandsawBlade);
  const handle = useGLTF(MODELS.itemHandsawHandle);
  const t = useRef(0);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={handle.scene} />
      <group
        ref={bladeRef}
        rotation={[0, -Math.PI / 2, 0]}
        position={[0.3, 0.045, -1.5]}
      >
        <primitive object={blade.scene} />
      </group>
    </group>
  );
}
