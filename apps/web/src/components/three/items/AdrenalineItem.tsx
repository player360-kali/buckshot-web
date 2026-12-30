import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface AdrenalineItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
}

export function AdrenalineItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: AdrenalineItemProps) {
  const capRef = useRef<Group>(null);
  const body = useGLTF(MODELS.itemAdrenalineBody);
  const cap = useGLTF(MODELS.itemAdrenalineCap);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={body.scene} />
      <group ref={capRef} position={[-1.8, 0, 0]}>
        <primitive object={cap.scene} />
      </group>
    </group>
  );
}
