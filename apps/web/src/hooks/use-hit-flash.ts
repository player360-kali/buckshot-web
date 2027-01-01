import { useEffect, useRef, useState } from "react";

/** Red screen-edge flash when someone takes damage. */
export function useHitFlash() {
  const [hitFlash, setHitFlash] = useState(0);
  const [hitFlashTransitionMs, setHitFlashTransitionMs] = useState(0);
  const hitFlashTimerRef = useRef<number | null>(null);

  const flashHit = (opacity: number, durationMs: number) => {
    setHitFlashTransitionMs(0);
    setHitFlash(opacity);
    if (hitFlashTimerRef.current !== null) {
      window.clearTimeout(hitFlashTimerRef.current);
    }
    hitFlashTimerRef.current = window.setTimeout(() => {
      setHitFlashTransitionMs(durationMs);
      setHitFlash(0);
    }, 40);
  };

  useEffect(
    () => () => {
      if (hitFlashTimerRef.current !== null)
        window.clearTimeout(hitFlashTimerRef.current);
    },
    [],
  );

  return { hitFlash, hitFlashTransitionMs, flashHit };
}
