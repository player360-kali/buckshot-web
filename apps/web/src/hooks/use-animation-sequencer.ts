import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { useAnimationQueue } from "@/stores/animation-queue";

export function useAnimationSequencer(): void {
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    const { current, advance } = useAnimationQueue.getState();
    if (!current) {
      elapsed.current = 0;
      return;
    }
    elapsed.current += delta;
    if (elapsed.current >= current.duration) {
      elapsed.current = 0;
      advance();
    }
  });
}
