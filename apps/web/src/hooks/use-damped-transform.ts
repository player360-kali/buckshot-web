import { useFrame } from "@react-three/fiber";
import type { RefObject } from "react";
import type { Group } from "three";
import type { Vec3 } from "@/lib/three/animations/types";
import { damp } from "@/lib/three/animations/easing";

export function useDampedTransform(
  ref: RefObject<Group | null>,
  targetPosition: Vec3,
  targetRotation: Vec3,
  smoothing = 6,
): void {
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    g.position.x = damp(g.position.x, targetPosition[0], smoothing, delta);
    g.position.y = damp(g.position.y, targetPosition[1], smoothing, delta);
    g.position.z = damp(g.position.z, targetPosition[2], smoothing, delta);
    g.rotation.x = damp(g.rotation.x, targetRotation[0], smoothing, delta);
    g.rotation.y = damp(g.rotation.y, targetRotation[1], smoothing, delta);
    g.rotation.z = damp(g.rotation.z, targetRotation[2], smoothing, delta);
  });
}
