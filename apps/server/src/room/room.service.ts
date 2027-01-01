import { Injectable } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import {
  asPlayerId,
  asRoomId,
  type Player,
  type PlayerId,
  type Room,
  type RoomConfig,
  type RoomId,
} from '@buckshot/types';
import { DEFAULT_ROOM_CONFIG } from './room-defaults';
import type { RoomState } from './room.types';

export interface CreateRoomResult {
  room: Room;
  hostId: PlayerId;
}

export type JoinRoomError = 'room_not_found' | 'room_full' | 'room_not_joinable';
export type JoinRoomResult =
  { ok: true; room: Room; player: Player } | { ok: false; error: JoinRoomError };

export interface RemovePlayerResult {
  room: Room;
  newHostId: PlayerId | null;
  roomDeleted: boolean;
}

export type StartGameError = 'not_host' | 'not_enough_players' | 'game_already_started' | 'players_not_ready';
export type StartGameOutcome = { ok: true; room: Room } | { ok: false; error: StartGameError };

@Injectable()
export class RoomService {
  private readonly roomsById = new Map<RoomId, RoomState>();
  private readonly roomsByPin = new Map<string, RoomId>();

  createRoom(hostName: string, overrides?: Partial<RoomConfig>): CreateRoomResult {
    const pin = this.generatePin();
    const roomId = asRoomId(randomUUID());
    const hostId = asPlayerId(randomUUID());
    const now = Date.now();
    const host: Player = {
      id: hostId,
      name: hostName,
      hp: 0,
      maxHp: 0,
      inventory: [],
      isHost: true,
      isConnected: true,
      skipNextTurn: false,
    };
    const room: Room = {
      id: roomId,
      pin,
      hostId,
      players: [host],
      phase: 'lobby',
      config: this.buildConfig(overrides, pin),
      createdAt: now,
      updatedAt: now,
    };
    this.roomsById.set(roomId, {
      room,
      readyPlayerIds: new Set(),
      gameState: null,
      socketsByPlayerId: new Map(),
      processedActionIds: new Set(),
      loadedPlayerIds: new Set(),
      waitingSince: new Map(),
    });
    this.roomsByPin.set(pin, roomId);
    return { room, hostId };
  }

  joinRoom(name: string, pin: string): JoinRoomResult {
    const roomId = this.roomsByPin.get(pin);
    const state = roomId ? this.roomsById.get(roomId) : undefined;
    if (!state) return { ok: false, error: 'room_not_found' };
    if (state.room.phase !== 'lobby') return { ok: false, error: 'room_not_joinable' };
    if (state.room.players.length >= state.room.config.maxPlayers) {
      return { ok: false, error: 'room_full' };
    }
    const player: Player = {
      id: asPlayerId(randomUUID()),
      name,
      hp: 0,
      maxHp: 0,
      inventory: [],
      isHost: false,
      isConnected: true,
      skipNextTurn: false,
    };
    state.room = {
      ...state.room,
      players: [...state.room.players, player],
      updatedAt: Date.now(),
    };
    return { ok: true, room: state.room, player };
  }

  getRoom(roomId: RoomId): RoomState | undefined {
    return this.roomsById.get(roomId);
  }

  findPlayer(roomId: RoomId, playerId: PlayerId): Player | undefined {
    return this.roomsById.get(roomId)?.room.players.find((player) => player.id === playerId);
  }

  attachSocket(roomId: RoomId, playerId: PlayerId, socketId: string): void {
    this.roomsById.get(roomId)?.socketsByPlayerId.set(playerId, socketId);
  }

  detachSocket(roomId: RoomId, playerId: PlayerId): void {
    this.roomsById.get(roomId)?.socketsByPlayerId.delete(playerId);
  }

  getSocketsForRoom(roomId: RoomId): Map<PlayerId, string> | undefined {
    return this.roomsById.get(roomId)?.socketsByPlayerId;
  }

  setConnected(roomId: RoomId, playerId: PlayerId, connected: boolean): Room | null {
    const state = this.roomsById.get(roomId);
    if (!state || !state.room.players.some((player) => player.id === playerId)) return null;
    state.room = {
      ...state.room,
      players: state.room.players.map((player) =>
        player.id === playerId ? { ...player, isConnected: connected } : player,
      ),
      updatedAt: Date.now(),
    };
    return state.room;
  }

  /** Hands the host role to another connected player. Returns the new host id. */
  migrateHost(roomId: RoomId): PlayerId | null {
    const state = this.roomsById.get(roomId);
    if (!state) return null;
    const next = state.room.players.find(
      (player) => player.isConnected && player.id !== state.room.hostId,
    );
    if (!next) return null;
    state.room = {
      ...state.room,
      hostId: next.id,
      players: state.room.players.map((player) => ({ ...player, isHost: player.id === next.id })),
      updatedAt: Date.now(),
    };
    return next.id;
  }

  removePlayer(roomId: RoomId, playerId: PlayerId): RemovePlayerResult | null {
    const state = this.roomsById.get(roomId);
    if (!state || !state.room.players.some((player) => player.id === playerId)) return null;
    const remaining = state.room.players.filter((player) => player.id !== playerId);
    state.readyPlayerIds.delete(playerId);
    state.socketsByPlayerId.delete(playerId);
    if (remaining.length === 0) {
      this.roomsById.delete(roomId);
      this.roomsByPin.delete(state.room.pin);
      return { room: { ...state.room, players: [] }, newHostId: null, roomDeleted: true };
    }

    const hostLeft = state.room.hostId === playerId;
    const newHostId = hostLeft ? remaining[0]!.id : null;
    const players = hostLeft
      ? remaining.map((player) => ({ ...player, isHost: player.id === newHostId }))
      : remaining;
    state.room = {
      ...state.room,
      players,
      ...(newHostId === null ? {} : { hostId: newHostId }),
      updatedAt: Date.now(),
    };
    return { room: state.room, newHostId, roomDeleted: false };
  }

  setReady(roomId: RoomId, playerId: PlayerId, ready: boolean): PlayerId[] | null {
    const state = this.roomsById.get(roomId);
    if (!state || state.room.phase !== 'lobby') return null;
    if (!state.room.players.some((player) => player.id === playerId)) return null;
    if (ready) state.readyPlayerIds.add(playerId);
    else state.readyPlayerIds.delete(playerId);
    return [...state.readyPlayerIds];
  }

  updateConfig(
    roomId: RoomId,
    partial: Partial<RoomConfig>,
  ): { config: RoomConfig; room: Room } | null {
    const state = this.roomsById.get(roomId);
    if (!state || state.room.phase !== 'lobby') return null;
    const current = state.room.config;
    const config: RoomConfig = {
      maxPlayers: partial.maxPlayers ?? current.maxPlayers,
      pin: current.pin,
      startingHp: partial.startingHp ?? current.startingHp,
      shellsPerRound: partial.shellsPerRound ?? current.shellsPerRound,
      liveRatio: partial.liveRatio ?? current.liveRatio,
      itemsPerRound: partial.itemsPerRound ?? current.itemsPerRound,
      maxItemsPerPlayer: partial.maxItemsPerPlayer ?? current.maxItemsPerPlayer,
      turnOrder: partial.turnOrder ?? current.turnOrder,
      turnTimeoutMs: partial.turnTimeoutMs ?? current.turnTimeoutMs,
      firstPlayerId:
        partial.firstPlayerId === undefined ? current.firstPlayerId : partial.firstPlayerId,
    };
    state.room = { ...state.room, config, updatedAt: Date.now() };
    return { config, room: state.room };
  }

  canStartGame(roomId: RoomId, callerPlayerId: PlayerId): StartGameOutcome {
    const state = this.roomsById.get(roomId);
    if (!state) return { ok: false, error: 'game_already_started' };
    if (state.room.hostId !== callerPlayerId) return { ok: false, error: 'not_host' };
    if (state.room.phase !== 'lobby') return { ok: false, error: 'game_already_started' };
    if (state.room.players.length < 2) return { ok: false, error: 'not_enough_players' };
    const waiting = state.room.players.some(
      (player) => player.id !== callerPlayerId && !state.readyPlayerIds.has(player.id),
    );
    if (waiting) return { ok: false, error: 'players_not_ready' };
    state.room = { ...state.room, phase: 'starting', updatedAt: Date.now() };
    return { ok: true, room: state.room };
  }

  private buildConfig(overrides: Partial<RoomConfig> | undefined, pin: string): RoomConfig {
    return {
      ...DEFAULT_ROOM_CONFIG,
      ...overrides,
      pin,
      firstPlayerId: overrides?.firstPlayerId ?? DEFAULT_ROOM_CONFIG.firstPlayerId,
    };
  }

  private generatePin(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      const pin = String(randomInt(100_000, 1_000_000));
      if (!this.roomsByPin.has(pin)) return pin;
    }
    throw new Error('Could not generate unique PIN after 100 attempts');
  }
}
