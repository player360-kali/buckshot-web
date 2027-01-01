import type {
  GameConfig,
  GameState,
  Player,
  PlayerId,
  RoomConfig,
  RoomId,
  RngState,
} from '@buckshot/types';
import { createRng, nextInt } from './rng';
import { distributeItems } from './distribute-items';
import { countShellTypes, loadShells, resolveShellConfig } from './shells';

export interface CreateGameStateInput {
  roomId: RoomId;
  config: RoomConfig;
  gameConfig: GameConfig;
  players: Player[];
  firstPlayerId: PlayerId;
  seed: number;
  now?: number;
}

export interface CreateGameStateResult {
  state: GameState;
  players: Player[];
}

function computeRound1Hp(
  config: RoomConfig,
  rngState: RngState,
): { hp: number; rngState: RngState } {
  if (config.startingHp === 'random') {
    const result = nextInt(rngState, 2, 5);
    return { hp: result.value, rngState: result.state };
  }
  return { hp: config.startingHp, rngState };
}

export function createGameState(input: CreateGameStateInput): CreateGameStateResult {
  const now = input.now ?? 0;
  const initialRngState = createRng(input.seed);
  const hpResult = computeRound1Hp(input.config, initialRngState);
  const resolvedShellConfig = resolveShellConfig(input.config, hpResult.rngState);
  const shellResult = loadShells(
    {
      shellsPerRound: resolvedShellConfig.shellsPerRound,
      liveRatio: resolvedShellConfig.liveRatio,
    },
    resolvedShellConfig.rngState,
    1,
  );
  const initializedPlayers = input.players.map((player): Player => ({
    ...player,
    hp: hpResult.hp,
    maxHp: hpResult.hp,
    inventory: [],
    skipNextTurn: false,
  }));
  const itemResult = distributeItems(
    input.config,
    initializedPlayers,
    shellResult.rngState,
    1,
  );

  const state: GameState = {
    roomId: input.roomId,
    phase: 'playing',
    round: {
      roundNumber: 1,
      shells: shellResult.shells,
      loaded: countShellTypes(shellResult.shells),
      currentShellIndex: 0,
      ejectedShells: [],
      startedAt: now,
    },
    turn: {
      currentPlayerId: input.firstPlayerId,
      direction: input.config.turnOrder === 'clockwise' ? 1 : -1,
      shotCount: 0,
      skipNextPlayer: false,
      sawActive: false,
      shotgunPickedUp: false,
    },
    lastAction: null,
    rngState: itemResult.rngState,
  };
  return { state, players: itemResult.players };
}
