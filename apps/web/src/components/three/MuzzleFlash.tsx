import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh, MeshBasicMaterial } from "three";
import { useAnimationQueue } from "@/stores/animation-queue";
import type { Vec3 } from "@/lib/three/animations/types";

export interface MuzzleFlashProps {
  position?: Vec3;
  force?: boolean;
}

const DEFAULT_POSITION: Vec3 = [0, 1, -1.5];

export function MuzzleFlash({
  position = DEFAULT_POSITION,
  force = false,
}: MuzzleFlashProps) {
  const current = useAnimationQueue((s) => s.current);
  const isFiring = force || current?.id === "fire";
  const meshRef = useRef<Mesh>(null);
  const matRef = useRef<MeshBasicMaterial>(null);
  const t = useRef(0);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    const mat = matRef.current;
    if (!mesh || !mat) return;

    if (isFiring) {
      t.current = Math.min(1, t.current + delta * 8);
      mesh.visible = true;
      mat.opacity = 1 - t.current;
      mesh.scale.setScalar(1 + t.current * 0.5);
    } else {
      t.current = 0;
      mesh.visible = false;
      mat.opacity = 0;
    }
  });

  return (
    <mesh ref={meshRef} position={position} visible={false}>
      <planeGeometry args={[0.5, 0.5]} />
      <meshBasicMaterial
        ref={matRef}
        color="#ffcc00"
        transparent
        opacity={0}
        depthWrite={false}
      />
    </mesh>
  );
}
