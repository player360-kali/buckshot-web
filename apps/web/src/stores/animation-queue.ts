import { create } from "zustand";
import type { AnimationStep } from "@/lib/three/animations/types";

export interface AnimationQueueState {
  queue: AnimationStep[];
  current: AnimationStep | null;
  play: (steps: AnimationStep[]) => void;
  advance: () => void;
  clear: () => void;
}

export const useAnimationQueue = create<AnimationQueueState>((set) => ({
  queue: [],
  current: null,
  play: (steps) => {
    const first = steps[0];
    if (!first) return;
    set({ queue: steps, current: first });
  },
  advance: () => {
    set((s) => {
      const rest = s.queue.slice(1);
      const next = rest[0];
      return { queue: rest, current: next ?? null };
    });
  },
  clear: () => set({ queue: [], current: null }),
}));
