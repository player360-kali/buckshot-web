import type {
  GameState,
  ItemId,
  ItemType,
  Player,
  PlayerId,
  PublicEvent,
  SecretEvent,
} from "@buckshot/types";
import { nextInt } from "./rng";
import { countAlive } from "./turn";

export interface ItemEffectContext {
  state: GameState;
  players: Player[];
  actorPlayerId: PlayerId;
  itemId: ItemId;
  itemType: ItemType;
  targetPlayerId?: PlayerId;
  targetItemId?: ItemId;
  now: number;
}

export interface ItemEffectResult {
  newState: GameState;
  newPlayers: Player[];
  publicEvents: PublicEvent[];
  secretEvents: SecretEvent[];
  advanceTurn: boolean;
}

const publicItemUsed = (ctx: ItemEffectContext): PublicEvent => ({
  type: "item_used",
  data: { playerId: ctx.actorPlayerId, itemType: ctx.itemType },
});

const unchanged = (
  ctx: ItemEffectContext,
  publicEvents: PublicEvent[] = [publicItemUsed(ctx)],
  secretEvents: SecretEvent[] = [],
): ItemEffectResult => ({
  newState: ctx.state,
  newPlayers: ctx.players,
  publicEvents,
  secretEvents,
  advanceTurn: false,
});

function finishShellUse(ctx: ItemEffectContext): GameState["phase"] {
  const remaining = ctx.state.round.currentShellIndex + 1;
  return countAlive(ctx.players) <= 1
    ? "game_end"
    : remaining >= ctx.state.round.shells.length
      ? "round_end"
      : "playing";
}

function applyBeer(ctx: ItemEffectContext): ItemEffectResult {
  const shell = ctx.state.round.shells[ctx.state.round.currentShellIndex];
  if (!shell) return unchanged(ctx);
  const phase = finishShellUse(ctx);
  return {
    newState: {
      ...ctx.state,
      phase,
      round: {
        ...ctx.state.round,
        currentShellIndex: ctx.state.round.currentShellIndex + 1,
        ejectedShells: [...ctx.state.round.ejectedShells, shell],
      },
      lastAction: {
        playerId: ctx.actorPlayerId,
        actionType: "use_item",
        result: "eject",
        timestamp: ctx.now,
      },
    },
    newPlayers: ctx.players,
    publicEvents: [
      { type: "shell_ejected", data: { byPlayerId: ctx.actorPlayerId } },
      publicItemUsed(ctx),
    ],
    secretEvents: [],
    advanceTurn: true,
  };
}

function applyMagnifyingGlass(ctx: ItemEffectContext): ItemEffectResult {
  const shell = ctx.state.round.shells[ctx.state.round.currentShellIndex];
  return unchanged(
    ctx,
    [publicItemUsed(ctx)],
    shell
      ? [
          {
            targetPlayerId: ctx.actorPlayerId,
            type: "shell_revealed",
            data: { shellType: shell.type },
          },
        ]
      : [],
  );
}

function applyCigarettes(ctx: ItemEffectContext): ItemEffectResult {
  const newPlayers = ctx.players.map((player) =>
    player.id === ctx.actorPlayerId
      ? { ...player, hp: Math.min(player.maxHp, player.hp + 1) }
      : player,
  );
  const actor = newPlayers.find((player) => player.id === ctx.actorPlayerId);
  if (!actor) return unchanged(ctx);
  const oldHp = ctx.players.find((p) => p.id === actor.id)?.hp ?? actor.hp;
  return {
    ...unchanged(ctx, [
      publicItemUsed(ctx),
      {
        type: "hp_changed",
        data: { playerId: actor.id, hp: actor.hp, delta: actor.hp - oldHp },
      },
    ]),
    newPlayers,
    newState: {
      ...ctx.state,
      lastAction: {
        playerId: ctx.actorPlayerId,
        actionType: "use_item",
        result: "heal",
        timestamp: ctx.now,
      },
    },
  };
}

function applyHandSaw(ctx: ItemEffectContext): ItemEffectResult {
  return {
    ...unchanged(ctx, [
      publicItemUsed(ctx),
      { type: "saw_activated", data: { playerId: ctx.actorPlayerId } },
    ]),
    newState: { ...ctx.state, turn: { ...ctx.state.turn, sawActive: true } },
  };
}

function applySkipItem(ctx: ItemEffectContext): ItemEffectResult {
  const target = ctx.targetPlayerId;
  if (!target) return unchanged(ctx);
  const newPlayers = ctx.players.map((player) =>
    player.id === target ? { ...player, skipNextTurn: true } : player,
  );
  return {
    ...unchanged(ctx, [
      publicItemUsed(ctx),
      { type: "player_skipped_next_turn", data: { playerId: target } },
    ]),
    newPlayers,
    newState: {
      ...ctx.state,
      lastAction: {
        playerId: ctx.actorPlayerId,
        actionType: "use_item",
        result: "skip",
        timestamp: ctx.now,
      },
    },
  };
}

function applyInverter(ctx: ItemEffectContext): ItemEffectResult {
  const index = ctx.state.round.currentShellIndex;
  const shell = ctx.state.round.shells[index];
  if (!shell) return unchanged(ctx);
  const shells = ctx.state.round.shells.map((current, shellIndex) =>
    shellIndex === index
      ? {
          ...current,
          type:
            current.type === "live" ? ("blank" as const) : ("live" as const),
        }
      : current,
  );
  return {
    ...unchanged(ctx, [
      publicItemUsed(ctx),
      { type: "shell_inverted", data: { byPlayerId: ctx.actorPlayerId } },
    ]),
    newState: {
      ...ctx.state,
      round: { ...ctx.state.round, shells },
      lastAction: {
        playerId: ctx.actorPlayerId,
        actionType: "use_item",
        result: "flip",
        timestamp: ctx.now,
      },
    },
  };
}

function applyBurnerPhone(ctx: ItemEffectContext): ItemEffectResult {
  const index = Math.min(
    ctx.state.round.currentShellIndex + 2,
    ctx.state.round.shells.length - 1,
  );
  const shell = ctx.state.round.shells[index];
  const secretEvents: SecretEvent[] = shell
    ? [
        {
          targetPlayerId: ctx.actorPlayerId,
          type: "shell_position_revealed",
          data: { position: index, shellType: shell.type },
        },
      ]
    : [];
  return unchanged(ctx, [publicItemUsed(ctx)], secretEvents);
}

function applyExpiredMedicine(ctx: ItemEffectContext): ItemEffectResult {
  const roll = nextInt(ctx.state.rngState, 1, 100);
  const good = roll.value <= 50;
  const newPlayers = ctx.players.map((player) =>
    player.id === ctx.actorPlayerId
      ? {
          ...player,
          hp: Math.max(0, Math.min(player.maxHp, player.hp + (good ? 2 : -1))),
        }
      : player,
  );
  const actor = newPlayers.find((player) => player.id === ctx.actorPlayerId);
  if (!actor) return unchanged(ctx);
  const oldHp =
    ctx.players.find((player) => player.id === ctx.actorPlayerId)?.hp ??
    actor.hp;
  const aliveCount = countAlive(newPlayers);
  const actorDied = actor.hp <= 0;
  const phase: GameState["phase"] =
    aliveCount <= 1 ? "game_end" : ctx.state.phase;
  const events: PublicEvent[] = [
    publicItemUsed(ctx),
    {
      type: "hp_changed",
      data: { playerId: actor.id, hp: actor.hp, delta: actor.hp - oldHp },
    },
  ];
  if (actorDied) {
    events.push({ type: "player_eliminated", data: { playerId: actor.id } });
  }
  const shouldAdvanceTurn = actorDied && aliveCount >= 2;
  return {
    ...unchanged(ctx, events),
    newPlayers,
    newState: {
      ...ctx.state,
      phase,
      rngState: roll.state,
      lastAction: {
        playerId: ctx.actorPlayerId,
        actionType: "use_item",
        result: good ? "heal" : "hit",
        timestamp: ctx.now,
      },
    },
    advanceTurn: shouldAdvanceTurn,
  };
}

function applyRemote(ctx: ItemEffectContext): ItemEffectResult {
  if (countAlive(ctx.players) <= 2) return unchanged(ctx);
  const direction: 1 | -1 = ctx.state.turn.direction === 1 ? -1 : 1;
  return {
    ...unchanged(ctx, [
      publicItemUsed(ctx),
      { type: "direction_changed", data: { newDirection: direction } },
    ]),
    newState: {
      ...ctx.state,
      turn: { ...ctx.state.turn, direction },
      lastAction: {
        playerId: ctx.actorPlayerId,
        actionType: "use_item",
        result: "flip",
        timestamp: ctx.now,
      },
    },
  };
}

function applyAdrenaline(ctx: ItemEffectContext): ItemEffectResult {
  const targetPlayerId = ctx.targetPlayerId;
  const targetItemId = ctx.targetItemId;
  if (!targetPlayerId || !targetItemId) return unchanged(ctx);
  const target = ctx.players.find((player) => player.id === targetPlayerId);
  const stolen = target?.inventory.find((item) => item.id === targetItemId);
  if (!target || !stolen || stolen.type === "adrenaline") {
    return unchanged(ctx);
  }
  const playersWithoutStolen = ctx.players.map((player) =>
    player.id === targetPlayerId
      ? {
          ...player,
          inventory: player.inventory.filter(
            (item) => item.id !== targetItemId,
          ),
        }
      : player,
  );
  const stolenContext: ItemEffectContext = {
    ...ctx,
    players: playersWithoutStolen,
    itemId: stolen.id,
    itemType: stolen.type,
    targetPlayerId,
  };
  const result = dispatchItem(stolenContext);
  const innerChanged = result.newState.lastAction !== ctx.state.lastAction;
  const lastAction =
    innerChanged && result.newState.lastAction
      ? result.newState.lastAction
      : {
          playerId: ctx.actorPlayerId,
          actionType: "use_item" as const,
          result: "steal" as const,
          timestamp: ctx.now,
        };
  return {
    ...result,
    newState: { ...result.newState, lastAction },
    publicEvents: [
      {
        type: "item_stolen",
        data: {
          playerId: ctx.actorPlayerId,
          fromPlayerId: targetPlayerId,
          itemType: stolen.type,
        },
      },
      ...result.publicEvents,
    ],
  };
}

export function dispatchItem(ctx: ItemEffectContext): ItemEffectResult {
  switch (ctx.itemType) {
    case "beer":
      return applyBeer(ctx);
    case "magnifying_glass":
      return applyMagnifyingGlass(ctx);
    case "cigarettes":
      return applyCigarettes(ctx);
    case "hand_saw":
      return applyHandSaw(ctx);
    case "handcuffs":
    case "jammer":
      return applySkipItem(ctx);
    case "inverter":
      return applyInverter(ctx);
    case "burner_phone":
      return applyBurnerPhone(ctx);
    case "expired_medicine":
      return applyExpiredMedicine(ctx);
    case "adrenaline":
      return applyAdrenaline(ctx);
    case "remote":
      return applyRemote(ctx);
  }
}
