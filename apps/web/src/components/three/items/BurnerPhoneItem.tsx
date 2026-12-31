import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MeshStandardMaterial } from "three";
import type { Mesh } from "three";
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
  const elapsedRef = useRef(0);
  const screenScene = useMemo(() => {
    const scene = screen.scene.clone(true);
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();
    });
    return scene;
  }, [screen.scene]);

  useFrame((_, delta) => {
    if (state !== "active") {
      elapsedRef.current = 0;
      return;
    }
    elapsedRef.current += delta;
    const pulse = 0.5 + 0.5 * Math.sin(elapsedRef.current * Math.PI * 4);
    screenScene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of materials) {
        if (material instanceof MeshStandardMaterial) {
          material.emissiveIntensity = 0.2 + pulse * 0.6;
        }
      }
    });
  });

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
