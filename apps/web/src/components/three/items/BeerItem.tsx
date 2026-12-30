import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface BeerItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
}

export function BeerItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: BeerItemProps) {
  const capRef = useRef<Group>(null);
  const tabRef = useRef<Group>(null);

  const body = useGLTF(MODELS.itemBeerBody);
  const cap = useGLTF(MODELS.itemBeerCap);
  const tab = useGLTF(MODELS.itemBeerTab);

  useFrame((_, delta) => {
    if (!capRef.current || !tabRef.current) return;
    const active = state === "active";
    capRef.current.position.y +=
      ((active ? 0.8 : 2.56) - capRef.current.position.y) * delta * 8;
    tabRef.current.rotation.z +=
      ((active ? -0.6 : 0) - tabRef.current.rotation.z) * delta * 18;
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={body.scene} />
      <group ref={capRef} position={[-0.18, 0, 0]} rotation={[0, -Math.PI, 0]}>
        <primitive object={cap.scene} />
      </group>
      <group ref={tabRef} position={[0, 2.6, 0]} rotation={[0, Math.PI, 0]}>
        <primitive object={tab.scene} />
      </group>
    </group>
  );
}
