import { describe, expect, it } from 'bun:test';
import { asItemId, asPlayerId, asRoomId, asShellId, DEFAULT_GAME_CONFIG } from '@buckshot/types';
import type { GameState, Player, PlayerId, Room, RoomConfig } from '@buckshot/types';
import { applyTurnAction } from '../apply-turn-action';
import { createRng, nextInt, nextRandom } from '../rng';
import { computeShellCounts, countShellTypes, loadShells } from '../shells';
import { createGameState } from '../state';
import { countAlive, getNextPlayer } from '../turn';

const p1 = asPlayerId('p1');
const p2 = asPlayerId('p2');
const p3 = asPlayerId('p3');

function makeConfig(overrides: Partial<RoomConfig> = {}): RoomConfig {
  return {
    maxPlayers: 3,
    pin: '123456',
    startingHp: 2,
    shellsPerRound: 4,
    liveRatio: 1,
    itemsPerRound: 0,
    maxItemsPerPlayer: 8,
    turnOrder: 'clockwise',
    turnTimeoutMs: 30_000,
    firstPlayerId: null,
    ...overrides,
  };
}

function makePlayers(ids: PlayerId[], hp = 2): Player[] {
  return ids.map((id, index) => ({
    id,
    name: `Player ${index + 1}`,
    hp,
    maxHp: hp,
    inventory: [],
    isHost: index === 0,
    isConnected: true,
    skipNextTurn: false,
  }));
}

function makeFixture(
  options: {
    ids?: PlayerId[];
    hp?: number;
    shells?: ('live' | 'blank')[];
    liveRatio?: number;
    sawActive?: boolean;
  } = {},
): { state: GameState; room: Room } {
  const ids = options.ids ?? [p1, p2];
  const config = makeConfig({
    startingHp: options.hp ?? 2,
    shellsPerRound: options.shells?.length ?? 4,
    liveRatio: options.liveRatio ?? 1,
  });
  const players = makePlayers(ids, options.hp ?? 2);
  const roomId = asRoomId('room');
  const created = createGameState({
    roomId,
    config,
    gameConfig: DEFAULT_GAME_CONFIG,
    players,
    firstPlayerId: ids[0]!,
    seed: 24,
    now: 100,
  });
  const shells =
    options.shells?.map((type, index) => ({
      id: asShellId(`shell-${index}`),
      type,
    })) ?? created.state.round.shells;
  const state: GameState = {
    ...created.state,
    round: { ...created.state.round, shells },
    turn: { ...created.state.turn, sawActive: options.sawActive ?? false },
  };
  return {
    state,
    room: {
      id: roomId,
      pin: config.pin,
      hostId: ids[0]!,
      players: created.players,
      phase: 'playing',
      config,
      createdAt: 100,
      updatedAt: 100,
    },
  };
}

describe('serializable mulberry32 RNG', () => {
  it('repeats a sequence from the same seed/state', () => {
    let left = createRng(123);
    let right = createRng(123);
    for (let i = 0; i < 20; i++) {
      const a = nextRandom(left);
      const b = nextRandom(right);
      expect(a).toEqual(b);
      left = a.state;
      right = b.state;
    }
  });

  it('produces bounded integers and preserves state for an empty range', () => {
    let state = createRng(42);
    for (let i = 0; i < 100; i++) {
      const result = nextInt(state, 2, 5);
      expect(result.value).toBeGreaterThanOrEqual(2);
      expect(result.value).toBeLessThanOrEqual(5);
      state = result.state;
    }
    expect(nextInt(7, 4, 4)).toEqual({ value: 4, state: 7 });
  });
});

describe('shell loading', () => {
  it('computes balanced and edge ratio counts', () => {
    expect(computeShellCounts(6, 0.5)).toEqual({ live: 3, blank: 3 });
    expect(computeShellCounts(6, 0.01)).toEqual({ live: 1, blank: 5 });
    expect(computeShellCounts(6, 0.99)).toEqual({ live: 5, blank: 1 });
    expect(computeShellCounts(4, 0)).toEqual({ live: 0, blank: 4 });
    expect(computeShellCounts(4, 1)).toEqual({ live: 4, blank: 0 });
  });

  it('loads a deterministic shuffled composition and advances RNG state', () => {
    const first = loadShells({ shellsPerRound: 6, liveRatio: 0.5 }, createRng(1), 1);
    const second = loadShells({ shellsPerRound: 6, liveRatio: 0.5 }, createRng(1), 1);
    expect(first).toEqual(second);
    expect(first.rngState).not.toBe(createRng(1));
    expect(first.shells).toHaveLength(6);
    expect(countShellTypes(first.shells)).toEqual({ live: 3, blank: 3 });
    expect(new Set(first.shells.map((shell) => shell.id)).size).toBe(6);
  });
});

describe('initial game state and turn order', () => {
  it('initializes round one HP, inventory, direction, and shells', () => {
    const config = makeConfig({ startingHp: 3, liveRatio: 0.5, shellsPerRound: 6 });
    const result = createGameState({
      roomId: asRoomId('state'),
      config,
      gameConfig: DEFAULT_GAME_CONFIG,
      players: makePlayers([p1, p2, p3], 99),
      firstPlayerId: p2,
      seed: 4,
      now: 456,
    });
    expect(result.players.every((player) => player.hp === 3 && player.maxHp === 3)).toBe(true);
    expect(
      result.players.every((player) => player.inventory.length === 0 && !player.skipNextTurn),
    ).toBe(true);
    expect(result.state.round.roundNumber).toBe(1);
    expect(result.state.round.startedAt).toBe(456);
    expect(result.state.turn.currentPlayerId).toBe(p2);
    expect(result.state.turn.direction).toBe(1);
    expect(result.state.round.shells).toHaveLength(6);
  });

  it('chooses random starting HP deterministically', () => {
    const input = {
      roomId: asRoomId('random-hp'),
      config: makeConfig({ startingHp: 'random' }),
      gameConfig: DEFAULT_GAME_CONFIG,
      players: makePlayers([p1, p2]),
      firstPlayerId: p1,
      seed: 88,
      now: 0,
    };
    const first = createGameState(input);
    expect(first).toEqual(createGameState(input));
    expect(first.players[0]!.hp).toBeGreaterThanOrEqual(2);
    expect(first.players[0]!.hp).toBeLessThanOrEqual(5);
  });

  it('cycles only living players in both directions', () => {
    const players = makePlayers([p1, p2, p3]).map((player) =>
      player.id === p2 ? { ...player, hp: 0 } : player,
    );
    expect(getNextPlayer(players, p1, 1)).toBe(p3);
    expect(getNextPlayer(players, p3, -1)).toBe(p1);
    expect(getNextPlayer(players, p2, 1)).toBe(p3);
    expect(getNextPlayer(players, p2, -1)).toBe(p1);
    expect(
      getNextPlayer(
        players.map((player) => ({ ...player, hp: 0 })),
        p1,
        1,
      ),
    ).toBeNull();
    expect(
      getNextPlayer(
        players.filter((player) => player.id === p1),
        p1,
        -1,
      ),
    ).toBe(p1);
    expect(countAlive(players)).toBe(2);
  });
});

describe('shooting actions', () => {
  it('blank self-shot keeps the turn, increments shot count, and consumes shell', () => {
    const { state, room } = makeFixture({ shells: ['blank', 'live'] });
    const result = applyTurnAction({
      state,
      room,
      actorPlayerId: p1,
      action: { type: 'shoot_self' },
      now: 200,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[0]!.hp).toBe(2);
    expect(result.data.state.turn.currentPlayerId).toBe(p1);
    expect(result.data.state.turn.shotCount).toBe(1);
    expect(result.data.state.round.currentShellIndex).toBe(1);
    expect(result.data.state.turn.sawActive).toBe(false);
  });

  it('live self-shot damages actor and advances to the next player', () => {
    const { state, room } = makeFixture({ shells: ['live', 'blank'] });
    const result = applyTurnAction({
      state,
      room,
      actorPlayerId: p1,
      action: { type: 'shoot_self' },
      now: 201,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[0]!.hp).toBe(1);
    expect(result.data.state.turn.currentPlayerId).toBe(p2);
    expect(result.data.state.lastAction?.timestamp).toBe(201);
  });

  it('live self-shot eliminates the actor and ends the game', () => {
    const { state, room } = makeFixture({ hp: 1, shells: ['live', 'blank'] });
    const result = applyTurnAction({
      state,
      room,
      actorPlayerId: p1,
      action: { type: 'shoot_self' },
      now: 201,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[0]!.hp).toBe(0);
    expect(result.data.state.phase).toBe('game_end');
    expect(result.data.room.phase).toBe('game_end');
    expect(result.data.state.turn.currentPlayerId).toBe(p1);
  });

  it('opponent blank shot does no damage and advances the turn', () => {
    const { state, room } = makeFixture({ shells: ['blank', 'live'] });
    const result = applyTurnAction({
      state,
      room,
      actorPlayerId: p1,
      action: { type: 'shoot_opponent', targetPlayerId: p2 },
      now: 202,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[1]!.hp).toBe(2);
    expect(result.data.state.turn.currentPlayerId).toBe(p2);
  });

  it('opponent live shot does one damage and advances', () => {
    const { state, room } = makeFixture({ shells: ['live', 'blank'] });
    const result = applyTurnAction({
      state,
      room,
      actorPlayerId: p1,
      action: { type: 'shoot_opponent', targetPlayerId: p2 },
      now: 203,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[1]!.hp).toBe(1);
    expect(result.data.state.turn.currentPlayerId).toBe(p2);
  });

  it('saw doubles live damage, clears saw, and can eliminate the target', () => {
    const { state, room } = makeFixture({ hp: 2, shells: ['live', 'blank'], sawActive: true });
    const result = applyTurnAction({
      state,
      room,
      actorPlayerId: p1,
      action: { type: 'shoot_opponent', targetPlayerId: p2 },
      now: 204,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.room.players[1]!.hp).toBe(0);
    expect(result.data.state.phase).toBe('game_end');
    expect(result.data.room.phase).toBe('game_end');
    expect(result.data.state.turn.sawActive).toBe(false);
    expect(result.data.publicEvents.some((event) => event.type === 'player_eliminated')).toBe(true);
  });

  it('ends the round when shells run out with multiple players alive', () => {
    const { state, room } = makeFixture({ shells: ['blank'] });
    const result = applyTurnAction({
      state,
      room,
      actorPlayerId: p1,
      action: { type: 'shoot_self' },
      now: 205,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.state.phase).toBe('round_end');
    expect(result.data.room.phase).toBe('round_end');
  });

  it('rejects wrong turn, dead target, self as opponent, exhausted shells, and item use', () => {
    const fixture = makeFixture({ shells: ['live'] });
    expect(
      applyTurnAction({ ...fixture, actorPlayerId: p2, action: { type: 'shoot_self' } }),
    ).toEqual({ ok: false, error: 'not_your_turn' });
    expect(
      applyTurnAction({
        ...fixture,
        actorPlayerId: p1,
        action: { type: 'shoot_opponent', targetPlayerId: p1 },
      }),
    ).toEqual({ ok: false, error: 'invalid_target' });
    expect(
      applyTurnAction({
        ...fixture,
        actorPlayerId: p1,
        action: { type: 'use_item', itemId: asItemId('item'), itemType: 'beer' },
      }),
    ).toEqual({ ok: false, error: 'item_not_in_inventory' });
    const exhausted: GameState = {
      ...fixture.state,
      round: { ...fixture.state.round, currentShellIndex: 1 },
    };
    expect(
      applyTurnAction({
        ...fixture,
        state: exhausted,
        actorPlayerId: p1,
        action: { type: 'shoot_self' },
      }),
    ).toEqual({ ok: false, error: 'invalid_phase' });
    const deadRoom: Room = {
      ...fixture.room,
      players: fixture.room.players.map((player) =>
        player.id === p2 ? { ...player, hp: 0 } : player,
      ),
    };
    expect(
      applyTurnAction({
        ...fixture,
        room: deadRoom,
        actorPlayerId: p1,
        action: { type: 'shoot_opponent', targetPlayerId: p2 },
      }),
    ).toEqual({ ok: false, error: 'invalid_target' });
  });
});
