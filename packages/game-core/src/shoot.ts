import type { GameState, Player, PlayerId, PublicEvent } from '@buckshot/types';
import { countAlive } from './turn';

export interface ShotContext {
  state: GameState;
  players: Player[];
  actorPlayerId: PlayerId;
  targetPlayerId: PlayerId;
}

export interface ShotOutcome {
  newState: GameState;
  newPlayers: Player[];
  publicEvents: PublicEvent[];
  turnAdvanced: boolean;
  actorEliminated: boolean;
  targetEliminated: boolean;
}

export function applyShot(ctx: ShotContext): ShotOutcome {
  const { state, players, actorPlayerId, targetPlayerId } = ctx;
  const shell = state.round.shells[state.round.currentShellIndex];
  if (!shell) throw new Error(`No shell at index ${state.round.currentShellIndex}`);
  const isSelfShot = actorPlayerId === targetPlayerId;
  const isLive = shell.type === 'live';
  const damage = isLive ? (state.turn.sawActive ? 2 : 1) : 0;
  const turnKept = isSelfShot && !isLive;
  const newPlayers = players.map((player) =>
    player.id === targetPlayerId && damage > 0
      ? { ...player, hp: Math.max(0, player.hp - damage) }
      : player,
  );
  const targetAfter = newPlayers.find((player) => player.id === targetPlayerId);
  if (!targetAfter) throw new Error(`Target ${targetPlayerId} not found`);

  const actorEliminated = isSelfShot && targetAfter.hp <= 0;
  const targetEliminated = !isSelfShot && targetAfter.hp <= 0;
  const currentShellIndex = state.round.currentShellIndex + 1;
  const publicEvents: PublicEvent[] = [
    {
      type: 'shot',
      data: { actorPlayerId, targetPlayerId, isSelfShot, shellType: shell.type, damage, turnKept },
    },
  ];
  if (damage > 0) {
    publicEvents.push({
      type: 'hp_changed',
      data: { playerId: targetPlayerId, hp: targetAfter.hp, delta: -damage },
    });
  }
  if (actorEliminated || targetEliminated) {
    publicEvents.push({ type: 'player_eliminated', data: { playerId: targetPlayerId } });
  }

  const aliveCount = countAlive(newPlayers);
  const exhausted = currentShellIndex >= state.round.shells.length;
  const phase: GameState['phase'] =
    aliveCount <= 1 ? 'game_end' : exhausted ? 'round_end' : 'playing';
  const newState: GameState = {
    ...state,
    phase,
    round: {
      ...state.round,
      currentShellIndex,
      ejectedShells: [...state.round.ejectedShells, shell],
    },
    turn: {
      ...state.turn,
      shotCount: state.turn.shotCount + 1,
      sawActive: state.turn.sawActive && !isLive,
    },
    lastAction: {
      playerId: actorPlayerId,
      actionType: isSelfShot ? 'shoot_self' : 'shoot_opponent',
      result: isLive ? 'hit' : 'miss',
      timestamp: state.round.startedAt,
    },
  };
  return {
    newState,
    newPlayers,
    publicEvents,
    turnAdvanced: !turnKept,
    actorEliminated,
    targetEliminated,
  };
}
