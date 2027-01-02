import type {
  ActionResult,
  GameState,
  PlayerId,
  PublicEvent,
  Room,
  SecretEvent,
  TurnAction,
} from "@buckshot/types";
import { getItemDefinition } from "./item-definitions";
import { dispatchItem } from "./item-effects";
import { applyShot } from "./shoot";
import { advanceTurnWithSkips } from "./turn";
import { countShellTypes, resolveShellConfig, loadShells } from "./shells";

export interface ApplyTurnActionInput {
  state: GameState;
  room: Room;
  actorPlayerId: PlayerId;
  action: TurnAction;
  now?: number;
}

export interface ApplyTurnActionResult {
  state: GameState;
  room: Room;
  publicEvents: PublicEvent[];
  secretEvents: SecretEvent[];
}

function reloadIfExhausted(
  state: GameState,
  room: Room,
): { state: GameState; events: PublicEvent[] } {
  if (
    state.phase !== "playing" ||
    state.round.currentShellIndex < state.round.shells.length
  ) {
    return { state, events: [] };
  }
  const resolved = resolveShellConfig(room.config, state.rngState);
  const loaded = loadShells(
    {
      shellsPerRound: resolved.shellsPerRound,
      liveRatio: resolved.liveRatio,
    },
    resolved.rngState,
    state.round.roundNumber,
  );
  return {
    state: {
      ...state,
      round: {
        ...state.round,
        shells: loaded.shells,
        loaded: countShellTypes(loaded.shells),
        currentShellIndex: 0,
        ejectedShells: [],
      },
      rngState: loaded.rngState,
    },
    events: [
      {
        type: "shells_reloaded",
        data: {
          shellsCount: loaded.shells.length,
          liveCount: loaded.shells.filter((s) => s.type === "live").length,
          blankCount: loaded.shells.filter((s) => s.type === "blank").length,
        },
      },
    ],
  };
}

export function applyTurnAction(
  input: ApplyTurnActionInput,
): ActionResult<ApplyTurnActionResult> {
  const { state, room, actorPlayerId, action } = input;
  const now = input.now ?? state.round.startedAt;
  if (state.phase !== "playing" || room.phase !== "playing")
    return { ok: false, error: "invalid_phase" };
  if (state.turn.currentPlayerId !== actorPlayerId)
    return { ok: false, error: "not_your_turn" };
  const actor = room.players.find((player) => player.id === actorPlayerId);
  if (!actor || actor.hp <= 0) return { ok: false, error: "player_dead" };
  if (action.type === "pickup_shotgun") {
    if (state.turn.shotgunPickedUp) {
      return {
        ok: true,
        data: { state, room, publicEvents: [], secretEvents: [] },
      };
    }
    const pickedUpState: GameState = {
      ...state,
      turn: { ...state.turn, shotgunPickedUp: true },
    };
    return {
      ok: true,
      data: {
        state: pickedUpState,
        room: { ...room, updatedAt: now },
        publicEvents: [
          {
            type: "shotgun_picked_up",
            data: { playerId: actorPlayerId },
          },
        ],
        secretEvents: [],
      },
    };
  }
  // No items once the gun has been picked up.
  if (action.type === "use_item" && state.turn.shotgunPickedUp)
    return { ok: false, error: "shotgun_in_hand" };
  if (action.type === "use_item")
    return applyUseItem({ state, room, actorPlayerId, action, now });

  let targetPlayerId: PlayerId;
  if (action.type === "shoot_self") {
    targetPlayerId = actorPlayerId;
  } else {
    targetPlayerId = action.targetPlayerId;
    if (targetPlayerId === actorPlayerId)
      return { ok: false, error: "invalid_target" };
    const target = room.players.find((player) => player.id === targetPlayerId);
    if (!target || target.hp <= 0)
      return { ok: false, error: "invalid_target" };
  }

  const outcome = applyShot({
    state,
    players: room.players,
    actorPlayerId,
    targetPlayerId,
  });
  let newState: GameState = {
    ...outcome.newState,
    // Every shot puts the gun back on the table, also when the turn stays.
    turn: { ...outcome.newState.turn, shotgunPickedUp: false },
    lastAction: outcome.newState.lastAction
      ? { ...outcome.newState.lastAction, timestamp: now }
      : null,
  };
  let players = outcome.newPlayers;

  // Advance turn (skip flags consumed)
  if (newState.phase === "playing" && outcome.turnAdvanced) {
    const advanced = advanceTurnWithSkips(newState, players);
    newState = advanced.state;
    players = advanced.players;
    if (advanced.skippedPlayerIds.length > 0) {
      outcome.publicEvents.push({
        type: "player_turn_skipped",
        data: { playerIds: advanced.skippedPlayerIds },
      });
    }
    outcome.publicEvents.push({
      type: "turn_changed",
      data: { currentPlayerId: newState.turn.currentPlayerId },
    });
  }

  // Shell exhaustion → reload (keep same round)
  const reloaded = reloadIfExhausted(newState, room);
  newState = reloaded.state;
  outcome.publicEvents.push(...reloaded.events);

  const newRoom: Room = {
    ...room,
    players,
    phase: newState.phase === "playing" ? room.phase : newState.phase,
    updatedAt: now,
  };
  return {
    ok: true,
    data: {
      state: newState,
      room: newRoom,
      publicEvents: outcome.publicEvents,
      secretEvents: [],
    },
  };
}

function applyUseItem(input: {
  state: GameState;
  room: Room;
  actorPlayerId: PlayerId;
  action: Extract<TurnAction, { type: "use_item" }>;
  now: number;
}): ActionResult<ApplyTurnActionResult> {
  const { state, room, actorPlayerId, action, now } = input;
  const actor = room.players.find((player) => player.id === actorPlayerId);
  if (!actor || actor.hp <= 0) return { ok: false, error: "player_dead" };
  const item = actor.inventory.find((entry) => entry?.id === action.itemId);
  if (!item) return { ok: false, error: "item_not_in_inventory" };
  if (item.type !== action.itemType)
    return { ok: false, error: "invalid_target" };

  const definition = getItemDefinition(action.itemType);
  if (definition.requiresTarget) {
    if (!action.targetPlayerId)
      return { ok: false, error: "item_requires_target" };
    if (action.targetPlayerId === actorPlayerId)
      return { ok: false, error: "invalid_target" };
    const target = room.players.find(
      (player) => player.id === action.targetPlayerId,
    );
    if (!target || target.hp <= 0)
      return { ok: false, error: "invalid_target" };
  }
  if (action.itemType === "hand_saw" && state.turn.sawActive) {
    return { ok: false, error: "invalid_phase" };
  }
  if (action.itemType === "adrenaline") {
    if (!action.targetItemId) return { ok: false, error: "invalid_target" };
    const target = room.players.find(
      (player) => player.id === action.targetPlayerId,
    );
    const stolenItem = target?.inventory.find(
      (entry) => entry?.id === action.targetItemId,
    );
    if (!stolenItem) return { ok: false, error: "invalid_target" };
    if (stolenItem.type === "adrenaline")
      return { ok: false, error: "item_not_targetable" };
  }

  const playersWithoutItem = room.players.map((player) => {
    if (player.id !== actorPlayerId) return player;
    const slotIndex = player.inventory.findIndex(
      (entry) => entry?.id === action.itemId,
    );
    return {
      ...player,
      inventory:
        slotIndex < 0
          ? player.inventory
          : player.inventory.map((entry, index) =>
              index === slotIndex ? null : entry,
            ),
    };
  });
  const effect = dispatchItem({
    state,
    players: playersWithoutItem,
    actorPlayerId,
    itemId: action.itemId,
    itemType: action.itemType,
    ...(action.targetPlayerId === undefined
      ? {}
      : { targetPlayerId: action.targetPlayerId }),
    ...(action.targetItemId === undefined
      ? {}
      : { targetItemId: action.targetItemId }),
    now,
  });
  const itemResult =
    action.itemType === "beer"
      ? "eject"
      : action.itemType === "adrenaline"
        ? "steal"
        : action.itemType === "inverter" || action.itemType === "remote"
          ? "flip"
          : action.itemType === "jammer"
            ? "skip"
            : action.itemType === "cigarettes"
              ? "heal"
              : "miss";
  let newState: GameState = {
    ...effect.newState,
    lastAction: {
      playerId: actorPlayerId,
      actionType: "use_item",
      result: itemResult,
      timestamp: now,
    },
  };
  let players = effect.newPlayers;

  // Advance turn (skip flags consumed) when item advances turn
  if (newState.phase === "playing" && effect.advanceTurn) {
    const advanced = advanceTurnWithSkips(newState, players);
    newState = advanced.state;
    players = advanced.players;
    if (advanced.skippedPlayerIds.length > 0) {
      effect.publicEvents.push({
        type: "player_turn_skipped",
        data: { playerIds: advanced.skippedPlayerIds },
      });
    }
    effect.publicEvents.push({
      type: "turn_changed",
      data: { currentPlayerId: newState.turn.currentPlayerId },
    });
  }

  // Shell exhaustion → reload
  const reloaded = reloadIfExhausted(newState, room);
  newState = reloaded.state;
  effect.publicEvents.push(...reloaded.events);

  const newRoom: Room = {
    ...room,
    players,
    phase: newState.phase === "playing" ? room.phase : newState.phase,
    updatedAt: now,
  };
  return {
    ok: true,
    data: {
      state: newState,
      room: newRoom,
      publicEvents: effect.publicEvents,
      secretEvents: effect.secretEvents,
    },
  };
}
