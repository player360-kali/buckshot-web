import type { GameState, PlayerId, RoomId } from '@buckshot/types';
import { toPublicState } from '@buckshot/game-core';
import type { ServerToClientEvents, TypedServer } from '@buckshot/networking';
import { RoomService } from '../room/room.service';
import { SessionService } from '../session/session.service';
import { GameService } from '../game/game.service';
import { Injectable } from '@nestjs/common';

type ServerEvent = keyof ServerToClientEvents;
type EventPayload<E extends ServerEvent> = Parameters<ServerToClientEvents[E]>[0];

@Injectable()
export class RoomEvents {
  /** Set by the gateway once Socket.IO is up. */
  server!: TypedServer;

  constructor(
    private readonly roomService: RoomService,
    private readonly sessionService: SessionService,
    private readonly gameService: GameService,
  ) {}

  broadcast<E extends ServerEvent>(
    roomId: RoomId,
    event: E,
    payload: EventPayload<E>,
    exceptSocketId?: string,
  ): void {
    const sockets = this.roomService.getSocketsForRoom(roomId);
    if (!sockets) return;
    const safe =
      payload && typeof payload === 'object' && 'state' in payload
        ? { ...payload, state: toPublicState(payload.state as GameState) }
        : payload;
    for (const socketId of sockets.values()) {
      if (socketId === exceptSocketId) continue;
      const target = this.server.sockets.sockets.get(socketId);
      if (!target) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (target.emit as any)(event, safe);
    }
  }

  presence(roomId: RoomId): void {
    this.broadcast(roomId, 'game:presence', {
      waiting: this.gameService.getWaiting(roomId),
    });
  }

  migrateHost(roomId: RoomId): void {
    const newHostId = this.roomService.migrateHost(roomId);
    const room = this.roomService.getRoom(roomId)?.room;
    if (newHostId && room) this.broadcast(roomId, 'room:host_changed', { newHostId, room });
  }

  removeFromGame(roomId: RoomId, playerId: PlayerId, reason: string): boolean {
    const result = this.gameService.eliminate(roomId, playerId);
    if (!result) return false;
    const socketId = this.roomService.getSocketsForRoom(roomId)?.get(playerId);
    const target = socketId ? this.server.sockets.sockets.get(socketId) : undefined;
    this.roomService.detachSocket(roomId, playerId);
    this.roomService.setConnected(roomId, playerId, false);
    this.sessionService.removeByPlayer(playerId);
    if (target) {
      target.emit('session:kicked', { reason });
      target.leave(roomId);
      delete target.data.playerId;
      delete target.data.roomId;
      delete target.data.sessionToken;
    }
    if (this.roomService.getRoom(roomId)?.room.hostId === playerId) this.migrateHost(roomId);
    const room = this.roomService.getRoom(roomId)!.room;
    this.broadcast(roomId, 'game:action_result', { ...result, room });
    const winner = room.players.find((player) => player.hp > 0);
    if (result.state.phase === 'game_end' && winner) {
      this.broadcast(roomId, 'game:end', { winnerId: winner.id, state: result.state, room });
    }
    this.presence(roomId);
    return true;
  }
}
