import { useEffect, useRef, useState } from "react";
import type { GameState } from "@buckshot/types";
import { SEAT_ORDER, type SeatId } from "@/lib/three/layout";
import { usePresenceStore } from "@/stores/presence-store";

const SHELL_REVEAL_MS = 3000;
/** Quarter turns added to the centre if it does not face the right seat. */
const TABLE_STEP_OFFSET = 0;

/** Opens the shell machine once per round and rotates the table with the turn. */
export function useRoundIntro(
  gameState: GameState | null,
  currentSeat: SeatId,
) {
  const everyoneReady = usePresenceStore((s) => s.waiting?.length === 0);
  const revealedRoundRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const [shellMachineOpen, setShellMachineOpen] = useState(false);
  const [briefcaseOpen, setBriefcaseOpen] = useState(false);
  const [tableStep, setTableStep] = useState(0);
  // Step 0 is seat N.
  const previousCurrentSeatRef = useRef<SeatId>("N");

  const roundNumber = gameState?.round.roundNumber;

  useEffect(() => {
    if (roundNumber === undefined || gameState?.phase !== "playing") return;
    if (!everyoneReady || revealedRoundRef.current === roundNumber) return;
    revealedRoundRef.current = roundNumber;
    setShellMachineOpen(true);
    setBriefcaseOpen(true);
    if (revealTimerRef.current !== null)
      window.clearTimeout(revealTimerRef.current);
    revealTimerRef.current = window.setTimeout(() => {
      setShellMachineOpen(false);
      setBriefcaseOpen(false);
    }, SHELL_REVEAL_MS);
  }, [everyoneReady, gameState?.phase, roundNumber]);

  // The centre turns to whoever plays next, the way the turns pass.
  const direction = gameState?.turn.direction ?? 1;
  useEffect(() => {
    const previousSeat = previousCurrentSeatRef.current;
    if (previousSeat === currentSeat) return;
    const delta =
      SEAT_ORDER.indexOf(currentSeat) - SEAT_ORDER.indexOf(previousSeat);
    const clockwise = (delta + SEAT_ORDER.length) % SEAT_ORDER.length;
    const quarters =
      direction === 1 ? clockwise : clockwise - SEAT_ORDER.length;
    // A positive Y turn goes from N to W, so seat order is negative.
    setTableStep((step) => step - quarters);
    previousCurrentSeatRef.current = currentSeat;
  }, [currentSeat, direction]);

  return {
    shellMachineOpen,
    briefcaseOpen,
    // The shell machine is shown from the same side every round.
    tableStep: shellMachineOpen ? 0 : tableStep + TABLE_STEP_OFFSET,
  };
}
