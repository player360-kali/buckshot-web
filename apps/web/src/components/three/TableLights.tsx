import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import { SEATS, type SeatId } from "@/lib/three/layout";
import { useTablePing } from "@/hooks/use-table-ping";

const TURN_MOVE_MS = 400;

interface TableLightsProps {
  currentSeat: SeatId;
  roundNumber: number;
  hasWin: boolean;
}

/** The light that points at whoever's turn it is. */
export function TableLights({
  currentSeat,
  roundNumber,
  hasWin,
}: TableLightsProps) {
  const groupRef = useRef<Group>(null);
  const move = useRef({ from: 0, to: 0, elapsed: TURN_MOVE_MS });
  const initialY = useRef(SEATS[currentSeat].rotationY + Math.PI);

  useTablePing(groupRef, roundNumber, hasWin);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const from = group.rotation.y;
    const turn = SEATS[currentSeat].rotationY + Math.PI - from;
    const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
    move.current = { from, to: from + shortest, elapsed: 0 };
  }, [currentSeat]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    const state = move.current;
    if (!group || state.elapsed >= TURN_MOVE_MS) return;
    state.elapsed = Math.min(
      TURN_MOVE_MS,
      state.elapsed + Math.min(delta, 0.05) * 1000,
    );
    const eased = 1 - Math.pow(1 - state.elapsed / TURN_MOVE_MS, 3);
    group.rotation.y = state.from + (state.to - state.from) * eased;
  });

  return (
    <group ref={groupRef} rotation={[0, initialY.current, 0]}>
      <Model path={MODELS.winnerLight} />
    </group>
  );
}
