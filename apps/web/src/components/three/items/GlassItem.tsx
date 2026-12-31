import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Group, Material, Mesh } from "three";
import { MODELS } from "@/lib/three/models";

function transparentClone(material: Material): Material {
  const clone = material.clone();
  clone.transparent = true;
  return clone;
}

export interface GlassItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
}

export function GlassItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
}: GlassItemProps) {
  const intact = useGLTF(MODELS.itemGlassIntact);
  const glassRef = useRef<Group>(null);
  const elapsedRef = useRef(0);
  const intactScene = useMemo(() => {
    const scene = intact.scene.clone(true);
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(transparentClone)
        : transparentClone(mesh.material);
    });
    return scene;
  }, [intact.scene]);

  useFrame((_, delta) => {
    const glass = glassRef.current;
    if (!glass) return;
    const active = state === "active";
    elapsedRef.current = active ? elapsedRef.current + delta : 0;
    const pulse = active
      ? 0.5 + 0.5 * Math.sin(elapsedRef.current * Math.PI * 4)
      : 1;
    glass.scale.setScalar(active ? 1 + pulse * 0.1 : 1);
    intactScene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of materials) {
        material.opacity = active ? 0.55 + pulse * 0.45 : 1;
      }
    });
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <group ref={glassRef}>
        <primitive object={intactScene} />
      </group>
    </group>
  );
}
