import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Object3D } from "three";

const PING_MS = 2000;
const BLINKS_PER_SECOND = 4;

/**
 * Blinks an object off and on when a round ends (the round number grows), and
 * without stopping once somebody has won.
 */
export function useTablePing(
  ref: RefObject<Object3D | null>,
  roundNumber: number,
  hasWin: boolean,
) {
  const elapsedMs = useRef(PING_MS);
  const previousRound = useRef(roundNumber);

  useEffect(() => {
    if (roundNumber > previousRound.current && previousRound.current > 0) {
      elapsedMs.current = 0;
    }
    previousRound.current = roundNumber;
  }, [roundNumber]);

  useFrame((_, delta) => {
    const object = ref.current;
    if (!object) return;
    elapsedMs.current += Math.min(delta, 0.05) * 1000;
    const blinking = hasWin || elapsedMs.current < PING_MS;
    const phase = (elapsedMs.current / 1000) * BLINKS_PER_SECOND;
    object.visible = !blinking || phase % 1 >= 0.5;
  });
}
