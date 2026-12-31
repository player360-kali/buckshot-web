import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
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
  const blinkerScene = useMemo(
    () => blinker.scene.clone(true),
    [blinker.scene],
  );

  const t = useRef(0);

  useFrame((_, delta) => {
    if (!blinkerScene) return;
    const active = state === "active";
    if (active) {
      t.current += delta * 4;
      const pulse = 0.5 + 0.5 * Math.sin(t.current);
      blinkerScene.traverse((obj) => {
        const mesh = obj as import("three").Mesh;
        if (mesh.isMesh && mesh.material) {
          const mat = mesh.material as import("three").MeshStandardMaterial;
          if (mat.emissive) mat.emissiveIntensity = pulse;
        }
      });
    } else {
      blinkerScene.traverse((obj) => {
        const mesh = obj as import("three").Mesh;
        if (mesh.isMesh && mesh.material) {
          const mat = mesh.material as import("three").MeshStandardMaterial;
          if (mat.emissive) mat.emissiveIntensity = 0;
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
