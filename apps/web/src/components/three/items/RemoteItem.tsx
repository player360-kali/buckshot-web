import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MeshStandardMaterial } from "three";
import type { Mesh } from "three";
import { MODELS } from "@/lib/three/models";

export interface RemoteItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function RemoteItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: RemoteItemProps) {
  const body = useGLTF(MODELS.itemRemoteBody);
  const blinker = useGLTF(MODELS.itemRemoteBlinker);

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const blinkerScene = useMemo(() => {
    const scene = blinker.scene.clone(true);
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone();
    });
    return scene;
  }, [blinker.scene]);

  const t = useRef(0);

  useFrame((_, delta) => {
    if (!blinkerScene) return;
    const active = state === "active";
    if (active) {
      t.current += delta;
      const pulseTime = t.current * Math.PI * 4;
      const pulse = 0.5 + 0.5 * Math.sin(pulseTime);
      blinkerScene.traverse((obj) => {
        const mesh = obj as Mesh;
        if (mesh.isMesh && mesh.material) {
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          for (const material of materials) {
            if (material instanceof MeshStandardMaterial) {
              material.emissiveIntensity = pulse;
            }
          }
        }
      });
    } else {
      blinkerScene.traverse((obj) => {
        const mesh = obj as Mesh;
        if (mesh.isMesh && mesh.material) {
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          for (const material of materials) {
            if (material instanceof MeshStandardMaterial) {
              material.emissiveIntensity = 0;
            }
          }
        }
      });
    }
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={bodyScene} />
      {state === "active" && (
        <primitive object={blinkerScene} position={[-0.87, 0.25, 0.03]} />
      )}
    </group>
  );
}
