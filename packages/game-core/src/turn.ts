import type { GameState, Player, PlayerId } from '@buckshot/types';

export function getNextPlayer(
  players: readonly Player[],
  currentId: PlayerId,
  direction: 1 | -1,
): PlayerId | null {
  if (players.length === 0) return null;
  const currentIndex = players.findIndex((player) => player.id === currentId);
  if (currentIndex < 0) {
    const alive = players.filter((player) => player.hp > 0);
    return direction === 1 ? (alive[0]?.id ?? null) : (alive.at(-1)?.id ?? null);
  }
  for (let distance = 1; distance <= players.length; distance++) {
    const index = (currentIndex + direction * distance + players.length) % players.length;
    const candidate = players[index]!;
    if (candidate.hp > 0) return candidate.id;
  }
  return null;
}

export function advanceTurn(state: GameState, players: readonly Player[]): GameState {
  const nextPlayerId = getNextPlayer(players, state.turn.currentPlayerId, state.turn.direction);
  if (nextPlayerId === null) return state;
  return {
    ...state,
    turn: {
      ...state.turn,
      currentPlayerId: nextPlayerId,
      shotgunPickedUp: false,
    },
  };
}

export interface AdvanceTurnResult {
  state: GameState;
  players: Player[];
  skippedPlayerIds: PlayerId[];
}

/** Advances past and consumes any queued skip-next-turn flags. */
export function advanceTurnWithSkips(
  state: GameState,
  sourcePlayers: readonly Player[],
): AdvanceTurnResult {
  let players = sourcePlayers.map((player) => ({ ...player }));
  let currentId = state.turn.currentPlayerId;
  const skippedPlayerIds: PlayerId[] = [];

  for (let attempt = 0; attempt < players.length; attempt++) {
    const nextId = getNextPlayer(players, currentId, state.turn.direction);
    if (nextId === null) break;
    const nextPlayer = players.find((player) => player.id === nextId);
    if (!nextPlayer?.skipNextTurn || nextId === currentId) {
      return {
        state: {
          ...state,
          turn: {
            ...state.turn,
            currentPlayerId: nextId,
            shotgunPickedUp: false,
          },
        },
        players,
        skippedPlayerIds,
      };
    }
    players = players.map((player) =>
      player.id === nextId ? { ...player, skipNextTurn: false } : player,
    );
    skippedPlayerIds.push(nextId);
    currentId = nextId;
  }

  return {
    state: {
      ...state,
      turn: {
        ...state.turn,
        currentPlayerId: currentId,
        shotgunPickedUp: false,
      },
    },
    players,
    skippedPlayerIds,
  };
}

export function countAlive(players: readonly Player[]): number {
  return players.reduce((count, player) => count + Number(player.hp > 0), 0);
}
