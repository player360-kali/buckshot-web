import type {
  ActionResult,
  GameState,
  PlayerId,
  PublicEvent,
  Room,
  SecretEvent,
  TurnAction,
} from '@buckshot/types';
import { getItemDefinition } from './item-definitions';
import { dispatchItem } from './item-effects';
import { applyShot } from './shoot';
import { advanceTurnWithSkips } from './turn';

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

export function applyTurnAction(input: ApplyTurnActionInput): ActionResult<ApplyTurnActionResult> {
  const { state, room, actorPlayerId, action } = input;
  const now = input.now ?? state.round.startedAt;
  if (state.phase !== 'playing' || room.phase !== 'playing')
    return { ok: false, error: 'invalid_phase' };
  if (state.turn.currentPlayerId !== actorPlayerId) return { ok: false, error: 'not_your_turn' };
  const actor = room.players.find((player) => player.id === actorPlayerId);
  if (!actor || actor.hp <= 0) return { ok: false, error: 'player_dead' };
  if (action.type === 'use_item') return applyUseItem({ state, room, actorPlayerId, action, now });

  let targetPlayerId: PlayerId;
  if (action.type === 'shoot_self') {
    targetPlayerId = actorPlayerId;
  } else {
    targetPlayerId = action.targetPlayerId;
    if (targetPlayerId === actorPlayerId) return { ok: false, error: 'invalid_target' };
    const target = room.players.find((player) => player.id === targetPlayerId);
    if (!target || target.hp <= 0) return { ok: false, error: 'invalid_target' };
  }
  if (state.round.currentShellIndex >= state.round.shells.length)
    return { ok: false, error: 'invalid_phase' };

  const outcome = applyShot({ state, players: room.players, actorPlayerId, targetPlayerId });
  let newState: GameState = {
    ...outcome.newState,
    lastAction: outcome.newState.lastAction
      ? { ...outcome.newState.lastAction, timestamp: now }
      : null,
  };
  if (newState.phase === 'playing' && outcome.turnAdvanced) {
    const advanced = advanceTurnWithSkips(newState, outcome.newPlayers);
    newState = advanced.state;
    if (advanced.skippedPlayerIds.length > 0) {
      outcome.publicEvents.push({
        type: 'player_turn_skipped',
        data: { playerIds: advanced.skippedPlayerIds },
      });
    }
    outcome.newPlayers = advanced.players;
    outcome.publicEvents.push({
      type: 'turn_changed',
      data: { currentPlayerId: newState.turn.currentPlayerId },
    });
  }
  const newRoom: Room = {
    ...room,
    players: outcome.newPlayers,
    phase: newState.phase === 'playing' ? room.phase : newState.phase,
    updatedAt: now,
  };
  return {
    ok: true,
    data: { state: newState, room: newRoom, publicEvents: outcome.publicEvents, secretEvents: [] },
  };
}

function applyUseItem(input: {
  state: GameState;
  room: Room;
  actorPlayerId: PlayerId;
  action: Extract<TurnAction, { type: 'use_item' }>;
  now: number;
}): ActionResult<ApplyTurnActionResult> {
  const { state, room, actorPlayerId, action, now } = input;
  const actor = room.players.find((player) => player.id === actorPlayerId);
  if (!actor || actor.hp <= 0) return { ok: false, error: 'player_dead' };
  const item = actor.inventory.find((entry) => entry.id === action.itemId);
  if (!item) return { ok: false, error: 'item_not_in_inventory' };
  if (item.type !== action.itemType) return { ok: false, error: 'invalid_target' };

  const definition = getItemDefinition(action.itemType);
  if (definition.requiresTarget) {
    if (!action.targetPlayerId) return { ok: false, error: 'item_requires_target' };
    if (action.targetPlayerId === actorPlayerId) return { ok: false, error: 'invalid_target' };
    const target = room.players.find((player) => player.id === action.targetPlayerId);
    if (!target || target.hp <= 0) return { ok: false, error: 'invalid_target' };
  }
  if (action.itemType === 'adrenaline') {
    if (!action.targetItemId) return { ok: false, error: 'invalid_target' };
    const target = room.players.find((player) => player.id === action.targetPlayerId);
    const stolenItem = target?.inventory.find((entry) => entry.id === action.targetItemId);
    if (!stolenItem) return { ok: false, error: 'invalid_target' };
    if (stolenItem.type === 'adrenaline') return { ok: false, error: 'item_not_targetable' };
  }

  const playersWithoutItem = room.players.map((player) =>
    player.id === actorPlayerId
      ? { ...player, inventory: player.inventory.filter((entry) => entry.id !== action.itemId) }
      : player,
  );
  const effect = dispatchItem({
    state,
    players: playersWithoutItem,
    actorPlayerId,
    itemId: action.itemId,
    itemType: action.itemType,
    ...(action.targetPlayerId === undefined ? {} : { targetPlayerId: action.targetPlayerId }),
    ...(action.targetItemId === undefined ? {} : { targetItemId: action.targetItemId }),
    now,
  });
  const itemResult =
    action.itemType === 'beer'
      ? 'eject'
      : action.itemType === 'adrenaline'
        ? 'steal'
        : action.itemType === 'inverter' || action.itemType === 'remote'
          ? 'flip'
          : action.itemType === 'handcuffs' || action.itemType === 'jammer'
            ? 'skip'
            : action.itemType === 'cigarettes' || action.itemType === 'expired_medicine'
              ? 'heal'
              : 'miss';
  let newState: GameState = {
    ...effect.newState,
    lastAction: {
      playerId: actorPlayerId,
      actionType: 'use_item',
      result: itemResult,
      timestamp: now,
    },
  };

  let players = effect.newPlayers;
  if (newState.phase === 'playing' && effect.advanceTurn) {
    const advanced = advanceTurnWithSkips(newState, players);
    newState = advanced.state;
    players = advanced.players;
    for (const skippedPlayerId of advanced.skippedPlayerIds) {
      effect.publicEvents.push({
        type: 'player_turn_skipped',
        data: { playerId: skippedPlayerId },
      });
    }
    effect.publicEvents.push({
      type: 'turn_changed',
      data: { currentPlayerId: newState.turn.currentPlayerId },
    });
  }

  const newRoom: Room = {
    ...room,
    players,
    phase: newState.phase === 'playing' ? room.phase : newState.phase,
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
