import type { GameState, Player, PlayerId } from "@buckshot/types";
import { advanceTurnWithSkips, countAlive } from "./turn";

/** Removes a player from the running game (kicked or left). */
export function eliminatePlayer(
  state: GameState,
  sourcePlayers: readonly Player[],
  playerId: PlayerId,
): { state: GameState; players: Player[] } {
  const players = sourcePlayers.map((player) =>
    player.id === playerId ? { ...player, hp: 0 } : player,
  );
  if (countAlive(players) <= 1) return { state: { ...state, phase: "game_end" }, players };
  if (state.turn.currentPlayerId !== playerId) return { state, players };
  return advanceTurnWithSkips({ ...state, turn: { ...state.turn, sawActive: false } }, players);
}
