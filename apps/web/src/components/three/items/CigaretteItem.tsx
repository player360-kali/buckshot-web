import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";
import LightCenter from "../LightCenter";

export interface CigaretteItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
}

export function CigaretteItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: CigaretteItemProps) {
  const capRef = useRef<Group>(null);
  const cigRef = useRef<Group>(null);

  const body = useGLTF(MODELS.itemCigaretteBody);
  const cap = useGLTF(MODELS.itemCigaretteCap);
  const cigarette = useGLTF(MODELS.itemCigarette);

  return (
    <group position={position} rotation={[0, 0, 0]} scale={scale}>
      <primitive object={body.scene} />
      <group
        ref={capRef}
        position={[0, 0.85, -0.52]}
        rotation={[0, Math.PI / 2, Math.PI + (Math.PI / 360) * 4]}
        scale={1.15}
      >
        <primitive object={cap.scene} />
      </group>
      <group ref={cigRef} rotation={[0, 0, 0]} position={[0, 0.75, -0.5]}>
        <primitive object={cigarette.scene} />
      </group>
      <LightCenter />
    </group>
  );
}
