import { describe, expect, it } from 'bun:test';
import { asItemId, asPlayerId, asRoomId, DEFAULT_GAME_CONFIG } from '@buckshot/types';
import type { GameState, Item, Player, PlayerId, Room, RoomConfig } from '@buckshot/types';
import { distributeItems, getItemsCountForRound } from '../distribute-items';
import { createRng } from '../rng';
import { startNextRound } from '../rounds';
import { createGameState } from '../state';

const p1 = asPlayerId('round-p1');
const p2 = asPlayerId('round-p2');
const p3 = asPlayerId('round-p3');

function config(overrides: Partial<RoomConfig> = {}): RoomConfig {
  return {
    maxPlayers: 3,
    pin: '654321',
    startingHp: 2,
    shellsPerRound: 6,
    liveRatio: 0.5,
    itemsPerRound: 2,
    maxItemsPerPlayer: 8,
    turnOrder: 'counter-clockwise',
    turnTimeoutMs: 30_000,
    firstPlayerId: null,
    ...overrides,
  };
}

function players(ids: PlayerId[] = [p1, p2, p3]): Player[] {
  return ids.map((id, index) => ({
    id,
    name: `P${index}`,
    hp: 2,
    maxHp: 2,
    inventory: [],
    isHost: index === 0,
    isConnected: true,
    skipNextTurn: index === 1,
  }));
}

function roundEndFixture(overrides: Partial<RoomConfig> = {}): { state: GameState; room: Room } {
  const roomConfig = config(overrides);
  const roomId = asRoomId('round-room');
  const initial = createGameState({
    roomId,
    config: roomConfig,
    gameConfig: DEFAULT_GAME_CONFIG,
    players: players(),
    firstPlayerId: p1,
    seed: 88,
    now: 100,
  });
  return {
    state: {
      ...initial.state,
      phase: 'round_end',
      turn: { ...initial.state.turn, sawActive: true, skipNextPlayer: true, shotCount: 9 },
      lastAction: { playerId: p1, actionType: 'shoot_self', result: 'hit', timestamp: 99 },
    },
    room: {
      id: roomId,
      pin: roomConfig.pin,
      hostId: p1,
      players: initial.players.map((p) => ({ ...p, skipNextTurn: true })),
      phase: 'round_end',
      config: roomConfig,
      createdAt: 1,
      updatedAt: 99,
    },
  };
}

describe('item distribution', () => {
  it('distributes nothing in round one and handles numeric/round-specific counts', () => {
    const source = players();
    const skipped = distributeItems(config(), source, createRng(10), 1);
    expect(skipped.players).toBe(source);
    expect(skipped.rngState).toBe(createRng(10));
    expect(getItemsCountForRound(config({ itemsPerRound: [0, 2, 4] }), 2)).toEqual({
      count: 2,
      isRandom: false,
    });
    expect(getItemsCountForRound(config({ itemsPerRound: [0, 2, 4] }), 4)).toEqual({
      count: 0,
      isRandom: false,
    });
    expect(getItemsCountForRound(config({ itemsPerRound: 'random' }), 2)).toEqual({
      count: 0,
      isRandom: true,
    });
  });

  it('is deterministic, caps inventory, and skips dead players', () => {
    const held: Item = { id: asItemId('held'), type: 'beer' };
    const source = players().map((p) =>
      p.id === p1
        ? { ...p, inventory: [held] }
        : p.id === p3
          ? { ...p, hp: 0, inventory: [held] }
          : p,
    );
    const cfg = config({ maxItemsPerPlayer: 2, itemsPerRound: 4 });
    const first = distributeItems(cfg, source, createRng(22), 2);
    const second = distributeItems(cfg, source, createRng(22), 2);
    expect(first).toEqual(second);
    expect(first.players[0]!.inventory).toHaveLength(2);
    expect(first.players[1]!.inventory).toHaveLength(2);
    expect(first.players[2]).toBe(source[2]);
  });

  it('resolves random per-player counts from serializable RNG', () => {
    const cfg = config({ itemsPerRound: 'random', maxItemsPerPlayer: 3 });
    const result = distributeItems(cfg, players([p1, p2]), createRng(3), 2);
    expect(result).toEqual(distributeItems(cfg, players([p1, p2]), createRng(3), 2));
    expect(result.players.every((p) => p.inventory.length <= 3)).toBe(true);
  });
});

describe('round transitions', () => {
  it('starts round two with HP progression, shells, items, and reset transient state', () => {
    const { state, room } = roundEndFixture({ itemsPerRound: [0, 2, 4] });
    const deadRoom: Room = {
      ...room,
      players: room.players.map((p) => (p.id === p3 ? { ...p, hp: 0 } : p)),
    };
    const result = startNextRound({
      state,
      room: deadRoom,
      gameConfig: DEFAULT_GAME_CONFIG,
      now: 500,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.state.phase).toBe('playing');
    expect(result.data.room.phase).toBe('playing');
    expect(result.data.state.round.roundNumber).toBe(2);
    expect(result.data.state.round.startedAt).toBe(500);
    expect(result.data.state.round.shells).toHaveLength(6);
    expect(result.data.state.round.currentShellIndex).toBe(0);
    expect(result.data.state.round.ejectedShells).toEqual([]);
    expect(result.data.room.players[0]!.hp).toBe(4);
    expect(result.data.room.players[1]!.hp).toBe(4);
    expect(result.data.room.players[0]!.inventory).toHaveLength(2);
    expect(result.data.room.players[1]!.inventory).toHaveLength(2);
    expect(result.data.room.players[2]!.hp).toBe(0);
    expect(result.data.room.players[2]!.inventory).toEqual([]);
    expect(result.data.room.players.every((p) => !p.skipNextTurn)).toBe(true);
    expect(result.data.state.turn.sawActive).toBe(false);
    expect(result.data.state.turn.skipNextPlayer).toBe(false);
    expect(result.data.state.turn.shotCount).toBe(0);
    expect(result.data.state.turn.direction).toBe(-1);
    expect(result.data.state.turn.currentPlayerId).toBe(p1);
    expect(result.data.state.lastAction).toBeNull();
  });

  it('uses third-round HP and falls back to host/first living player for turn order', () => {
    const { state, room } = roundEndFixture({ itemsPerRound: 0, firstPlayerId: p3 });
    const secondRoundState: GameState = {
      ...state,
      round: { ...state.round, roundNumber: 2 },
    };
    const hostDead: Room = {
      ...room,
      players: room.players.map((p) => (p.id === p1 ? { ...p, hp: 0 } : p)),
    };
    const result = startNextRound({
      state: secondRoundState,
      room: hostDead,
      gameConfig: DEFAULT_GAME_CONFIG,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.state.round.roundNumber).toBe(3);
    expect(result.data.room.players[1]!.hp).toBe(5);
    expect(result.data.state.turn.currentPlayerId).toBe(p3);
  });

  it('falls back to the host when configured first player is not alive', () => {
    const { state, room } = roundEndFixture({ firstPlayerId: p3, itemsPerRound: 0 });
    const configuredDead: Room = {
      ...room,
      players: room.players.map((p) => (p.id === p3 ? { ...p, hp: 0 } : p)),
    };
    const result = startNextRound({ state, room: configuredDead, gameConfig: DEFAULT_GAME_CONFIG });
    expect(result.ok && result.data.state.turn.currentPlayerId).toBe(p1);
  });

  it('returns invalid_phase outside round_end or when fewer than two are alive', () => {
    const { state, room } = roundEndFixture();
    expect(
      startNextRound({
        state: { ...state, phase: 'playing' },
        room,
        gameConfig: DEFAULT_GAME_CONFIG,
      }),
    ).toEqual({ ok: false, error: 'invalid_phase' });
    const oneAlive: Room = {
      ...room,
      players: room.players.map((p) => (p.id === p1 ? p : { ...p, hp: 0 })),
    };
    expect(startNextRound({ state, room: oneAlive, gameConfig: DEFAULT_GAME_CONFIG })).toEqual({
      ok: false,
      error: 'invalid_phase',
    });
  });

  it('produces the same next round from the same RNG state', () => {
    const { state, room } = roundEndFixture({ itemsPerRound: 2 });
    const first = startNextRound({ state, room, gameConfig: DEFAULT_GAME_CONFIG, now: 800 });
    const second = startNextRound({ state, room, gameConfig: DEFAULT_GAME_CONFIG, now: 800 });
    expect(first).toEqual(second);
  });
});
