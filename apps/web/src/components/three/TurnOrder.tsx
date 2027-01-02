import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { MODELS } from "@/lib/three/models";
import { useTablePing } from "@/hooks/use-table-ping";
import { Model } from "./Model";

const SPIN_SPEED = 0.5; // rad/s
const DIRECTION_PAUSE_MS = 900;

interface TurnOrderProps {
  /** 1: turns pass N, E, S, W. -1: the other way. */
  direction: 1 | -1;
  roundNumber: number;
  hasWin: boolean;
}

/** Spins all the time, the way the turns pass. */
export function TurnOrder({ direction, roundNumber, hasWin }: TurnOrderProps) {
  const groupRef = useRef<Group>(null);
  const pauseMs = useRef(0);
  const previousDirection = useRef(direction);

  useTablePing(groupRef, roundNumber, hasWin);

  useEffect(() => {
    if (previousDirection.current === direction) return;
    previousDirection.current = direction;
    pauseMs.current = DIRECTION_PAUSE_MS;
  }, [direction]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.05);
    if (pauseMs.current > 0) {
      pauseMs.current -= dt * 1000;
      return;
    }
    // A negative Y turn goes from N to E.
    group.rotation.y -= dt * SPIN_SPEED * direction;
  });

  return (
    <group ref={groupRef}>
      <Model path={MODELS.turnOrder} />
    </group>
  );
}
