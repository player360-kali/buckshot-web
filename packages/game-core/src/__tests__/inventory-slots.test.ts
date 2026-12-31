import { describe, expect, it } from "bun:test";
import {
  asItemId,
  asPlayerId,
  asRoomId,
  asShellId,
} from "@buckshot/types";
import type { GameState, Item, Player, Room, RoomConfig } from "@buckshot/types";
import { applyTurnAction } from "../apply-turn-action";
import { distributeItems } from "../distribute-items";

const p1 = asPlayerId("p1");
const p2 = asPlayerId("p2");

function player(id: typeof p1, inventory: (Item | null)[]): Player {
  return {
    id,
    name: id,
    hp: 3,
    maxHp: 3,
    inventory,
    isHost: id === p1,
    isConnected: true,
    skipNextTurn: false,
  };
}

const config: RoomConfig = {
  maxPlayers: 2,
  pin: "123456",
  startingHp: 3,
  shellsPerRound: 4,
  liveRatio: 0.5,
  itemsPerRound: 1,
  maxItemsPerPlayer: 8,
  turnOrder: "clockwise",
  turnTimeoutMs: 30_000,
  firstPlayerId: p1,
};

function state(): GameState {
  return {
    roomId: asRoomId("room"),
    phase: "playing",
    round: {
      roundNumber: 1,
      shells: [
        { id: asShellId("shell-1"), type: "blank" },
        { id: asShellId("shell-2"), type: "live" },
      ],
      currentShellIndex: 0,
      ejectedShells: [],
      startedAt: 1,
    },
    turn: {
      currentPlayerId: p1,
      direction: 1,
      shotCount: 0,
      skipNextPlayer: false,
      sawActive: false,
      shotgunPickedUp: false,
    },
    lastAction: null,
    rngState: 1,
  };
}

function room(players: Player[]): Room {
  return {
    id: asRoomId("room"),
    pin: config.pin,
    hostId: p1,
    players,
    phase: "playing",
    config,
    createdAt: 1,
    updatedAt: 1,
  };
}

describe("inventory slots", () => {
  it("picks up the shotgun once and broadcasts the pickup event", () => {
    const result = applyTurnAction({
      state: state(),
      room: room([player(p1, []), player(p2, [])]),
      actorPlayerId: p1,
      action: { type: "pickup_shotgun" },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.state.turn.shotgunPickedUp).toBe(true);
    expect(result.data.publicEvents).toEqual([
      { type: "shotgun_picked_up", data: { playerId: p1 } },
    ]);
    const fired = applyTurnAction({
      state: {
        ...result.data.state,
        round: {
          ...result.data.state.round,
          shells: [
            { id: asShellId("live-shot"), type: "live" },
            { id: asShellId("blank-shot"), type: "blank" },
          ],
        },
      },
      room: result.data.room,
      actorPlayerId: p1,
      action: { type: "shoot_opponent", targetPlayerId: p2 },
    });
    expect(fired.ok).toBe(true);
    if (!fired.ok) return;
    expect(fired.data.state.turn.currentPlayerId).toBe(p2);
    expect(fired.data.state.turn.shotgunPickedUp).toBe(false);
  });

  it("leaves a null in the used item's slot without shifting later items", () => {
    const first = { id: asItemId("beer-1"), type: "beer" } as const;
    const second = { id: asItemId("remote-1"), type: "remote" } as const;
    const players = [player(p1, [first, second]), player(p2, [])];
    const result = applyTurnAction({
      state: state(),
      room: room(players),
      actorPlayerId: p1,
      action: { type: "use_item", itemId: first.id, itemType: first.type },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[0]?.inventory).toEqual([null, second]);
  });

  it("fills the lowest empty inventory slot during distribution", () => {
    const first = { id: asItemId("first"), type: "beer" } as const;
    const third = { id: asItemId("third"), type: "remote" } as const;
    const result = distributeItems(
      config,
      [player(p1, [first, null, third]), player(p2, [])],
      1,
      1,
    );
    const inventory = result.players[0]?.inventory;

    expect(inventory).toHaveLength(3);
    expect(inventory?.[0]).toEqual(first);
    expect(inventory?.[1]).not.toBeNull();
    expect(inventory?.[2]).toEqual(third);
  });

  it("nulls the stolen slot and does not add the stolen item to the actor", () => {
    const adrenaline = { id: asItemId("adrenaline-1"), type: "adrenaline" } as const;
    const targetFirst = { id: asItemId("target-first"), type: "remote" } as const;
    const stolen = { id: asItemId("target-stolen"), type: "beer" } as const;
    const players = [
      player(p1, [adrenaline]),
      player(p2, [targetFirst, stolen]),
    ];
    const result = applyTurnAction({
      state: state(),
      room: room(players),
      actorPlayerId: p1,
      action: {
        type: "use_item",
        itemId: adrenaline.id,
        itemType: "adrenaline",
        targetPlayerId: p2,
        targetItemId: stolen.id,
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[0]?.inventory).toEqual([null]);
    expect(result.data.room.players[1]?.inventory).toEqual([targetFirst, null]);
  });
});
