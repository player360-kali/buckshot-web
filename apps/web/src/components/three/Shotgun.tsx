import { useEffect, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import type { Group } from "three";
import { MODELS } from "@/lib/three/models";
import { SHOTGUN_POSES } from "@/lib/three/animations/poses";
import { useAnimationQueue } from "@/stores/animation-queue";
import { useDampedTransform } from "@/hooks/use-damped-transform";

function poseNameForStep(stepName: string | null): string {
  if (stepName === "shotgun:aim-self") return "aim-self";
  if (stepName === "shotgun:aim-opponent") return "aim-opponent";
  if (stepName === "shotgun:fire") return "recoil";
  return "idle";
}

export interface ShotgunProps {
  poseOverride?: "idle" | "aim-self" | "aim-opponent" | "recoil";
  scale?: number;
}

export function Shotgun({ poseOverride, scale = 1 }: ShotgunProps) {
  const ref = useRef<Group>(null);
  const { scene } = useGLTF(MODELS.shotgunBase);
  const current = useAnimationQueue((s) => s.current);
  const poseName = poseOverride ?? poseNameForStep(current?.name ?? null);
  const pose = SHOTGUN_POSES[poseName] ?? SHOTGUN_POSES.idle!;

  useDampedTransform(ref, pose.position, pose.rotation, 8);

  return <primitive ref={ref} object={scene} scale={scale} />;
}
