import type { GameState } from "@buckshot/types";
import { asShellId } from "@buckshot/types";

/**
 * State that is safe to send to clients: no RNG state, no real shell order.
 * `shells` keeps its length but only reflects the counts announced at load.
 */
export function toPublicState(state: GameState): GameState {
  const { live, blank } = state.round.loaded;
  const shells = Array.from({ length: live + blank }, (_, index) => ({
    id: asShellId(`r${state.round.roundNumber}-${index}`),
    type: index < live ? ("live" as const) : ("blank" as const),
  }));
  return { ...state, rngState: 0, round: { ...state.round, shells } };
}
