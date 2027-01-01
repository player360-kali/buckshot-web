import { useEffect, useRef, useState } from "react";
import type { GameState } from "@buckshot/types";
import { SEAT_ORDER, type SeatId } from "@/lib/three/layout";
import { usePresenceStore } from "@/stores/presence-store";

const SHELL_REVEAL_MS = 3000;

/** Opens the shell machine once per round and rotates the table with the turn. */
export function useRoundIntro(gameState: GameState | null, currentSeat: SeatId) {
  const everyoneReady = usePresenceStore((s) => s.waiting?.length === 0);
  const revealedRoundRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const [shellMachineOpen, setShellMachineOpen] = useState(false);
  const [briefcaseOpen, setBriefcaseOpen] = useState(false);
  const [tableStep, setTableStep] = useState(0);
  const previousCurrentSeatRef = useRef<SeatId | null>(null);

  const currentSeatRef = useRef(currentSeat);
  currentSeatRef.current = currentSeat;
  const roundNumber = gameState?.round.roundNumber;

  useEffect(() => {
    if (roundNumber === undefined || gameState?.phase !== "playing") return;
    if (!everyoneReady || revealedRoundRef.current === roundNumber) return;
    revealedRoundRef.current = roundNumber;
    setShellMachineOpen(true);
    setBriefcaseOpen(true);
    setTableStep(0);
    previousCurrentSeatRef.current = currentSeatRef.current;
    if (revealTimerRef.current !== null)
      window.clearTimeout(revealTimerRef.current);
    revealTimerRef.current = window.setTimeout(() => {
      setShellMachineOpen(false);
      setBriefcaseOpen(false);
    }, SHELL_REVEAL_MS);
  }, [everyoneReady, gameState?.phase, roundNumber]);

  useEffect(() => {
    const previousSeat = previousCurrentSeatRef.current;
    if (previousSeat === null) {
      previousCurrentSeatRef.current = currentSeat;
      return;
    }
    if (previousSeat === currentSeat) return;
    const seatDelta =
      SEAT_ORDER.indexOf(currentSeat) - SEAT_ORDER.indexOf(previousSeat);
    setTableStep((step) => step + seatDelta);
    previousCurrentSeatRef.current = currentSeat;
  }, [currentSeat]);

  return { shellMachineOpen, briefcaseOpen, tableStep };
}
