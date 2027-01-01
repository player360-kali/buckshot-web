import { create } from "zustand";
import type { WaitingPlayer } from "@buckshot/networking";

export interface Waiting extends WaitingPlayer {
  kickAt: number;
}

interface PresenceState {
  /** null until the server has told us who is missing. */
  waiting: Waiting[] | null;
  sceneReady: boolean;
}

export const usePresenceStore = create<PresenceState>(() => ({
  waiting: null,
  sceneReady: false,
}));
