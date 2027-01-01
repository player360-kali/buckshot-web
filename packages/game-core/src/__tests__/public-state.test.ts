import { expect, test } from "bun:test";
import { asPlayerId, asRoomId, DEFAULT_ROOM_CONFIG_VALUES, DEFAULT_GAME_CONFIG, type Player } from "@buckshot/types";
import { createGameState } from "../state";
import { toPublicState } from "../public-state";

const player = (id: string): Player => ({
  id: asPlayerId(id), name: id, hp: 0, maxHp: 0, inventory: [],
  isHost: false, isConnected: true, skipNextTurn: false,
});

test("public state hides shell order and rng, even after inversion", () => {
  const { state } = createGameState({
    roomId: asRoomId("r"),
    config: { ...DEFAULT_ROOM_CONFIG_VALUES, pin: "123456", shellsPerRound: 6, liveRatio: 0.5 },
    gameConfig: DEFAULT_GAME_CONFIG,
    players: [player("a"), player("b")],
    firstPlayerId: asPlayerId("a"),
    seed: 42,
  });
  const inverted = {
    ...state,
    round: {
      ...state.round,
      shells: state.round.shells.map((s) => ({ ...s, type: "live" as const })),
    },
  };
  const view = toPublicState(inverted);
  expect(view.rngState).toBe(0);
  expect(view.round.shells.map((s) => s.type)).toEqual(["live", "live", "live", "blank", "blank", "blank"]);
});
