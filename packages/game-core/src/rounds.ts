import type {
  ActionResult,
  GameConfig,
  GameState,
  Player,
  PlayerId,
  PublicEvent,
  Room,
  SecretEvent,
} from '@buckshot/types';
import { distributeItems } from './distribute-items';
import { countShellTypes, loadShells, resolveShellConfig } from './shells';

export interface StartNextRoundInput {
  state: GameState;
  room: Room;
  gameConfig: GameConfig;
  now?: number;
}

export interface StartNextRoundResult {
  state: GameState;
  room: Room;
  publicEvents: PublicEvent[];
  secretEvents: SecretEvent[];
}

export function startNextRound(input: StartNextRoundInput): ActionResult<StartNextRoundResult> {
  const { state, room, gameConfig } = input;
  if (state.phase !== 'round_end' || room.phase !== 'round_end') {
    return { ok: false, error: 'invalid_phase' };
  }
  const aliveBefore = room.players.filter((player) => player.hp > 0);
  if (aliveBefore.length < 2) return { ok: false, error: 'invalid_phase' };

  const nextRoundNumber = state.round.roundNumber + 1;
  const progressionIndex = Math.min(nextRoundNumber - 1, gameConfig.roundHpProgression.length - 1);
  const roundHp = gameConfig.roundHpProgression[progressionIndex]!;
  const now = input.now ?? state.round.startedAt;
  const resolvedShellConfig = resolveShellConfig(room.config, state.rngState);
  const shellResult = loadShells(
    {
      shellsPerRound: resolvedShellConfig.shellsPerRound,
      liveRatio: resolvedShellConfig.liveRatio,
    },
    resolvedShellConfig.rngState,
    nextRoundNumber,
  );
  const aliveIds = new Set(aliveBefore.map((player) => player.id));
  const resetPlayers: Player[] = room.players.map((player) =>
    aliveIds.has(player.id)
      ? { ...player, hp: roundHp, maxHp: roundHp, inventory: [], skipNextTurn: false }
      : { ...player, skipNextTurn: false },
  );
  const itemResult = distributeItems(
    room.config,
    resetPlayers,
    shellResult.rngState,
    nextRoundNumber,
  );

  const requestedFirst: PlayerId | null = room.config.firstPlayerId;
  const firstPlayer =
    itemResult.players.find((player) => player.hp > 0 && player.id === requestedFirst) ??
    itemResult.players.find((player) => player.hp > 0 && player.id === room.hostId) ??
    itemResult.players.find((player) => player.hp > 0);
  if (!firstPlayer) return { ok: false, error: 'invalid_phase' };

  const direction: 1 | -1 = room.config.turnOrder === 'clockwise' ? 1 : -1;
  const newState: GameState = {
    ...state,
    phase: 'playing',
    round: {
      roundNumber: nextRoundNumber,
      shells: shellResult.shells,
      loaded: countShellTypes(shellResult.shells),
      currentShellIndex: 0,
      ejectedShells: [],
      startedAt: now,
    },
    turn: {
      currentPlayerId: firstPlayer.id,
      direction,
      shotCount: 0,
      skipNextPlayer: false,
      sawActive: false,
      shotgunPickedUp: false,
    },
    lastAction: null,
    rngState: itemResult.rngState,
  };
  const newRoom: Room = { ...room, players: itemResult.players, phase: 'playing', updatedAt: now };
  return {
    ok: true,
    data: {
      state: newState,
      room: newRoom,
      publicEvents: [
        {
          type: 'round_started',
          data: {
            roundNumber: nextRoundNumber,
            hp: roundHp,
            shellsCount: shellResult.shells.length,
          },
        },
        { type: 'turn_changed', data: { currentPlayerId: firstPlayer.id } },
      ],
      secretEvents: [],
    },
  };
}
