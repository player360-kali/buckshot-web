import { describe, expect, it } from 'bun:test';
import { asItemId, asPlayerId, asRoomId, asShellId, DEFAULT_GAME_CONFIG } from '@buckshot/types';
import type { GameState, Item, Player, PlayerId, Room, RoomConfig } from '@buckshot/types';
import { applyTurnAction } from '../apply-turn-action';
import { getItemDefinition, isItemType, ITEMS } from '../item-definitions';
import { createRng } from '../rng';
import { createGameState } from '../state';

const a = asPlayerId('a');
const b = asPlayerId('b');
const c = asPlayerId('c');
const item = (id: string, type: Item['type']): Item => ({ id: asItemId(id), type });

function fixture(
  options: {
    types?: ('live' | 'blank')[];
    hp?: number;
    maxHp?: number;
    ids?: PlayerId[];
    actorItems?: Item[];
    targetItems?: Item[];
    rngState?: number;
  } = {},
): { state: GameState; room: Room } {
  const ids = options.ids ?? [a, b, c];
  const hp = options.hp ?? 2;
  const config: RoomConfig = {
    maxPlayers: 3,
    pin: '123456',
    startingHp: hp,
    shellsPerRound: options.types?.length ?? 4,
    liveRatio: 0.5,
    itemsPerRound: 2,
    maxItemsPerPlayer: 8,
    turnOrder: 'clockwise',
    turnTimeoutMs: 30_000,
    firstPlayerId: null,
  };
  const created = createGameState({
    roomId: asRoomId('items'),
    config,
    gameConfig: DEFAULT_GAME_CONFIG,
    players: ids.map((id, i): Player => ({
      id,
      name: `Player ${i}`,
      hp,
      maxHp: options.maxHp ?? hp,
      inventory: [],
      isHost: i === 0,
      isConnected: true,
      skipNextTurn: false,
    })),
    firstPlayerId: ids[0]!,
    seed: 17,
    now: 10,
  });
  const shells =
    options.types?.map((type, i) => ({ id: asShellId(`s${i}`), type })) ??
    created.state.round.shells;
  const state: GameState = {
    ...created.state,
    rngState: options.rngState ?? createRng(17),
    round: { ...created.state.round, shells },
  };
  return {
    state,
    room: {
      id: state.roomId,
      pin: config.pin,
      hostId: ids[0]!,
      players: created.players.map((player, index) => ({
        ...player,
        maxHp: options.maxHp ?? player.maxHp,
        inventory:
          index === 0 ? (options.actorItems ?? []) : index === 1 ? (options.targetItems ?? []) : [],
      })),
      phase: 'playing',
      config,
      createdAt: 10,
      updatedAt: 10,
    },
  };
}

function useItem(
  state: GameState,
  room: Room,
  actorPlayerId: PlayerId,
  used: Item,
  target: { player?: PlayerId; item?: Item['id'] } = {},
) {
  return applyTurnAction({
    state,
    room,
    actorPlayerId,
    action: {
      type: 'use_item',
      itemId: used.id,
      itemType: used.type,
      ...(target.player === undefined ? {} : { targetPlayerId: target.player }),
      ...(target.item === undefined ? {} : { targetItemId: target.item }),
    },
    now: 50,
  });
}

describe('item definitions', () => {
  it('defines every item and supports lookup', () => {
    expect(Object.keys(ITEMS)).toHaveLength(11);
    expect(isItemType('beer')).toBe(true);
    expect(isItemType('invalid')).toBe(false);
    expect(getItemDefinition('adrenaline').requiresTarget).toBe(true);
  });
});

describe('item effects', () => {
  it('beer ejects the shell and advances the turn', () => {
    const beer = item('beer', 'beer');
    const { state, room } = fixture({ types: ['blank', 'live'], actorItems: [beer] });
    const result = useItem(state, room, a, beer);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.state.round.currentShellIndex).toBe(1);
    expect(result.data.state.round.ejectedShells[0]?.type).toBe('blank');
    expect(result.data.state.turn.currentPlayerId).toBe(b);
    expect(result.data.room.players[0]!.inventory).toEqual([]);
  });

  it('magnifying glass privately reveals the current shell and keeps the turn', () => {
    const glass = item('glass', 'magnifying_glass');
    const { state, room } = fixture({ types: ['live', 'blank'], actorItems: [glass] });
    const result = useItem(state, room, a, glass);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.secretEvents).toEqual([
      { targetPlayerId: a, type: 'shell_revealed', data: { shellType: 'live' } },
    ]);
    expect(result.data.state.turn.currentPlayerId).toBe(a);
  });

  it('cigarettes heal one HP up to max and keep the turn', () => {
    const cigs = item('cigs', 'cigarettes');
    const { state, room } = fixture({ actorItems: [cigs] });
    const hurt = { ...room, players: room.players.map((p) => (p.id === a ? { ...p, hp: 1 } : p)) };
    const healed = useItem(state, hurt, a, cigs);
    expect(healed.ok && healed.data.room.players[0]!.hp).toBe(2);
    expect(healed.ok && healed.data.state.turn.currentPlayerId).toBe(a);
    const capped = useItem(state, room, a, cigs);
    expect(capped.ok && capped.data.room.players[0]!.hp).toBe(2);
  });

  it('saw persists through blanks and is consumed by the next live shot', () => {
    const saw = item('saw', 'hand_saw');
    const { state, room } = fixture({
      types: ['blank', 'live', 'blank'],
      hp: 3,
      actorItems: [saw],
    });
    const activated = useItem(state, room, a, saw);
    expect(activated.ok).toBe(true);
    if (!activated.ok) return;
    expect(activated.data.state.turn.sawActive).toBe(true);
    const blank = applyTurnAction({
      state: activated.data.state,
      room: activated.data.room,
      actorPlayerId: a,
      action: { type: 'shoot_self' },
      now: 51,
    });
    expect(blank.ok).toBe(true);
    if (!blank.ok) return;
    expect(blank.data.state.turn.sawActive).toBe(true);
    const live = applyTurnAction({
      state: blank.data.state,
      room: blank.data.room,
      actorPlayerId: a,
      action: { type: 'shoot_opponent', targetPlayerId: b },
      now: 52,
    });
    expect(live.ok).toBe(true);
    if (!live.ok) return;
    expect(live.data.room.players[1]!.hp).toBe(1);
    expect(live.data.state.turn.sawActive).toBe(false);
  });

  it('handcuffs and jammer mark players to skip, then consume the skip on turn advance', () => {
    const cuffs = item('cuffs', 'handcuffs');
    const { state, room } = fixture({ actorItems: [cuffs] });
    const used = useItem(state, room, a, cuffs, { player: b });
    expect(used.ok && used.data.room.players[1]!.skipNextTurn).toBe(true);
    expect(used.ok && used.data.state.turn.currentPlayerId).toBe(a);
    if (!used.ok) return;
    const beer = item('beer', 'beer');
    const beerRoom = {
      ...used.data.room,
      players: used.data.room.players.map((p) => (p.id === a ? { ...p, inventory: [beer] } : p)),
    };
    const advanced = useItem(used.data.state, beerRoom, a, beer);
    expect(advanced.ok && advanced.data.state.turn.currentPlayerId).toBe(c);
    expect(advanced.ok && advanced.data.room.players[1]!.skipNextTurn).toBe(false);

    const jammer = item('jammer', 'jammer');
    const another = fixture({ actorItems: [jammer] });
    const jammed = useItem(another.state, another.room, a, jammer, { player: c });
    expect(jammed.ok && jammed.data.room.players[2]!.skipNextTurn).toBe(true);
  });

  it('inverter flips the current shell without advancing', () => {
    const inverter = item('inv', 'inverter');
    const { state, room } = fixture({ types: ['live', 'blank'], actorItems: [inverter] });
    const result = useItem(state, room, a, inverter);
    expect(result.ok && result.data.state.round.shells[0]!.type).toBe('blank');
    expect(result.ok && result.data.state.turn.currentPlayerId).toBe(a);
  });

  it('burner phone sends a private future shell reveal', () => {
    const phone = item('phone', 'burner_phone');
    const { state, room } = fixture({
      types: ['blank', 'live', 'blank', 'live'],
      actorItems: [phone],
    });
    const result = useItem(state, room, a, phone);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.secretEvents).toEqual([
      {
        targetPlayerId: a,
        type: 'shell_position_revealed',
        data: { position: 2, shellType: 'blank' },
      },
    ]);
  });

  it('expired medicine has deterministic heal and harm outcomes', () => {
    const med = item('med', 'expired_medicine');
    const good = fixture({ hp: 2, maxHp: 3, actorItems: [med], rngState: createRng(7) });
    const healed = useItem(good.state, good.room, a, med);
    expect(healed.ok && healed.data.room.players[0]!.hp).toBe(3);
    const bad = fixture({ hp: 2, actorItems: [med], rngState: createRng(1) });
    const harmed = useItem(bad.state, bad.room, a, med);
    expect(harmed.ok && harmed.data.room.players[0]!.hp).toBe(1);

    const lethal = item('lethal-med', 'expired_medicine');
    const twoPlayers = fixture({
      ids: [a, b],
      hp: 1,
      actorItems: [lethal],
      rngState: createRng(1),
    });
    const eliminated = useItem(twoPlayers.state, twoPlayers.room, a, lethal);
    expect(eliminated.ok && eliminated.data.state.phase).toBe('game_end');
    expect(eliminated.ok && eliminated.data.room.phase).toBe('game_end');
  });

  it('adrenaline steals and uses beer, handcuffs, and medicine', () => {
    const adrenaline = item('adrenaline', 'adrenaline');
    const beer = item('stolen-beer', 'beer');
    const beerFixture = fixture({
      types: ['blank', 'live'],
      actorItems: [adrenaline],
      targetItems: [beer],
    });
    const beerResult = useItem(beerFixture.state, beerFixture.room, a, adrenaline, {
      player: b,
      item: beer.id,
    });
    expect(beerResult.ok).toBe(true);
    if (!beerResult.ok) return;
    expect(beerResult.data.state.round.currentShellIndex).toBe(1);
    expect(beerResult.data.state.turn.currentPlayerId).toBe(b);
    expect(beerResult.data.room.players[0]!.inventory).toEqual([]);
    expect(beerResult.data.room.players[1]!.inventory).toEqual([]);

    const cuffs = item('stolen-cuffs', 'handcuffs');
    const cuffsFixture = fixture({ actorItems: [adrenaline], targetItems: [cuffs] });
    const cuffResult = useItem(cuffsFixture.state, cuffsFixture.room, a, adrenaline, {
      player: b,
      item: cuffs.id,
    });
    expect(cuffResult.ok && cuffResult.data.room.players[1]!.skipNextTurn).toBe(true);

    const med = item('stolen-med', 'expired_medicine');
    const medFixture = fixture({
      hp: 1,
      maxHp: 3,
      actorItems: [adrenaline],
      targetItems: [med],
      rngState: createRng(7),
    });
    const medResult = useItem(medFixture.state, medFixture.room, a, adrenaline, {
      player: b,
      item: med.id,
    });
    expect(medResult.ok && medResult.data.room.players[0]!.hp).toBe(3);
  });

  it('remote reverses direction with more than two alive and has no effect with two', () => {
    const remote = item('remote', 'remote');
    const three = fixture({ actorItems: [remote] });
    const result = useItem(three.state, three.room, a, remote);
    expect(result.ok && result.data.state.turn.direction).toBe(-1);
    const two = fixture({ ids: [a, b], actorItems: [remote] });
    const noChange = useItem(two.state, two.room, a, remote);
    expect(noChange.ok && noChange.data.state.turn.direction).toBe(1);
  });
});

describe('item validation', () => {
  it('rejects missing items, spoofed types, and invalid targets', () => {
    const beer = item('beer-a', 'beer');
    const base = fixture({ actorItems: [beer] });
    expect(useItem(base.state, base.room, a, item('missing', 'beer'))).toEqual({
      ok: false,
      error: 'item_not_in_inventory',
    });
    expect(
      applyTurnAction({
        state: base.state,
        room: base.room,
        actorPlayerId: a,
        action: { type: 'use_item', itemId: beer.id, itemType: 'jammer', targetPlayerId: b },
        now: 50,
      }),
    ).toEqual({ ok: false, error: 'invalid_target' });

    const cuffs = item('cuffs', 'handcuffs');
    const cuffsFixture = fixture({ actorItems: [cuffs] });
    expect(useItem(cuffsFixture.state, cuffsFixture.room, a, cuffs)).toEqual({
      ok: false,
      error: 'item_requires_target',
    });
    const deadRoom = {
      ...cuffsFixture.room,
      players: cuffsFixture.room.players.map((p) => (p.id === b ? { ...p, hp: 0 } : p)),
    };
    expect(useItem(cuffsFixture.state, deadRoom, a, cuffs, { player: b })).toEqual({
      ok: false,
      error: 'invalid_target',
    });

    const adrenaline = item('ad', 'adrenaline');
    const adrenalineFixture = fixture({ actorItems: [adrenaline] });
    expect(
      useItem(adrenalineFixture.state, adrenalineFixture.room, a, adrenaline, { player: b }),
    ).toEqual({ ok: false, error: 'invalid_target' });
    expect(
      useItem(adrenalineFixture.state, adrenalineFixture.room, a, adrenaline, {
        player: b,
        item: asItemId('missing'),
      }),
    ).toEqual({ ok: false, error: 'invalid_target' });
    const stolenAdrenaline = item('ad-target', 'adrenaline');
    const targetFixture = fixture({ actorItems: [adrenaline], targetItems: [stolenAdrenaline] });
    expect(
      useItem(targetFixture.state, targetFixture.room, a, adrenaline, {
        player: b,
        item: stolenAdrenaline.id,
      }),
    ).toEqual({ ok: false, error: 'item_not_targetable' });
  });
});
