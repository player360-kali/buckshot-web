import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { MODELS } from "@/lib/three/models";
import { Model } from "../Model";

// Lid poses (local coords, relative to briefcase body origin)
const CLOSE_POS: [number, number, number] = [-1.16, 0.6, 0.1];
const OPEN_POS: [number, number, number] = [-1.14, 0.65, 0.1];
const CLOSE_ROT_Z = 0;
const OPEN_ROT_Z = (Math.PI / 12) * 10; // 135°

// Fallback defaults (N seat) — real values come from
// briefcaseTransformForSeat(seat) via props.
const DEFAULT_POSITION: [number, number, number] = [-0.08, 2, -9];
const DEFAULT_ROTATION: [number, number, number] = [0, Math.PI / 2, 0];

const DURATION_S = 0.2; // full open/close duration

export interface BriefcaseProps {
  open?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export function Briefcase({
  open = false,
  position = DEFAULT_POSITION,
  rotation = DEFAULT_ROTATION,
}: BriefcaseProps) {
  const lidRef = useRef<Group>(null);
  const progressRef = useRef(0);
  const startProgressRef = useRef(0);
  const targetProgressRef = useRef(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    startProgressRef.current = progressRef.current;
    targetProgressRef.current = open ? 1 : 0;
    elapsedRef.current = 0;
  }, [open]);

  useFrame((_, delta) => {
    const lid = lidRef.current;
    if (!lid) return;

    const start = startProgressRef.current;
    const target = targetProgressRef.current;
    const diff = target - start;
    if (Math.abs(diff) < 0.0001) {
      progressRef.current = target;
    } else {
      elapsedRef.current = Math.min(elapsedRef.current + delta, DURATION_S);
      const t = elapsedRef.current / DURATION_S;
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      progressRef.current = start + diff * eased;
    }

    const p = progressRef.current;

    lid.position.x = CLOSE_POS[0] + (OPEN_POS[0] - CLOSE_POS[0]) * p;
    lid.position.y = CLOSE_POS[1] + (OPEN_POS[1] - CLOSE_POS[1]) * p;
    lid.position.z = CLOSE_POS[2] + (OPEN_POS[2] - CLOSE_POS[2]) * p;
    lid.rotation.z = CLOSE_ROT_Z + (OPEN_ROT_Z - CLOSE_ROT_Z) * p;
  });

  return (
    <group position={position} rotation={rotation}>
      <Model path={MODELS.briefcase} />
      <group ref={lidRef} position={CLOSE_POS}>
        <Model path={MODELS.briefcaseLid} />
      </group>
    </group>
  );
}
