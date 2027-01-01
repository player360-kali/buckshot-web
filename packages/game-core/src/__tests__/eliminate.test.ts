import { expect, test } from "bun:test";
import { asPlayerId, type GameState, type Player } from "@buckshot/types";
import { eliminatePlayer } from "../eliminate";

const player = (id: string): Player => ({
  id: asPlayerId(id), name: id, hp: 3, maxHp: 3, inventory: [],
  isHost: false, isConnected: true, skipNextTurn: false,
});
const state = {
  phase: "playing",
  turn: { currentPlayerId: asPlayerId("a"), direction: 1, sawActive: true, shotgunPickedUp: true },
} as unknown as GameState;

test("kicking the current player passes the turn", () => {
  const result = eliminatePlayer(state, [player("a"), player("b"), player("c")], asPlayerId("a"));
  expect(result.state.turn.currentPlayerId).toBe(asPlayerId("b"));
  expect(result.state.turn.shotgunPickedUp).toBe(false);
});

test("one player left ends the game", () => {
  expect(eliminatePlayer(state, [player("a"), player("b")], asPlayerId("b")).state.phase).toBe("game_end");
});
