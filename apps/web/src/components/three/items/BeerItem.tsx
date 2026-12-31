import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface BeerItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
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

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const capScene = useMemo(() => cap.scene.clone(true), [cap.scene]);
  const tabScene = useMemo(() => tab.scene.clone(true), [tab.scene]);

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
      <primitive object={bodyScene} />
      <group ref={capRef} rotation={[0, -Math.PI, 0]}>
        <primitive object={capScene} position={[0.15, 0, 0]} />
      </group>
      <group ref={tabRef} position={[0, 2.6, 0]} rotation={[0, Math.PI, 0]}>
        <primitive object={tabScene} />
      </group>
    </group>
  );
}
