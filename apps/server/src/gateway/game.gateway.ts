import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { PlayerId } from '@buckshot/types';
import { toPublicState } from '@buckshot/game-core';
import { fail, GameActionPayloadSchema, GameKickPayloadSchema, ok } from '@buckshot/networking';
import type {
  AckResponse,
  GameActionResultPayload,
  GameEndPayload,
  GameRoundStartedPayload,
  GameSecretPayload,
  TypedServer,
  TypedServerSocket,
} from '@buckshot/networking';
import { RoomService } from '../room/room.service';
import { GameService } from '../game/game.service';
import type { OnGatewayInit } from '@nestjs/websockets';
import { RoomEvents } from './room-events.service';

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class GameGateway implements OnGatewayInit {
  @WebSocketServer()
  server!: TypedServer;

  constructor(
    private readonly roomService: RoomService,
    private readonly gameService: GameService,
    private readonly rooms: RoomEvents,
  ) {}

  afterInit(server: TypedServer): void {
    this.rooms.server = server;
  }

  @SubscribeMessage('room:start')
  handleRoomStart(@ConnectedSocket() socket: TypedServerSocket): AckResponse<void> {
    const roomId = socket.data.roomId;
    const playerId = socket.data.playerId;
    if (!roomId || !playerId) return fail('invalid_session');
    if (!this.roomService.getRoom(roomId)) return fail('room_not_found');
    const result = this.roomService.canStartGame(roomId, playerId);
    if (!result.ok) return fail(result.error);
    const started = this.gameService.startGame(roomId);
    if (!started) return fail('internal_error', 'failed to start game');
    const readyPlayerIds = [...(this.roomService.getRoom(roomId)?.readyPlayerIds ?? [])];
    for (const [recipientId, socketId] of this.roomService.getSocketsForRoom(roomId) ?? []) {
      const recipient = this.server.sockets.sockets.get(socketId);
      recipient?.emit('room:state', {
        room: started.room,
        gameState: toPublicState(started.state),
        readyPlayerIds,
        you: {
          playerId: recipientId,
          isHost: started.room.hostId === recipientId,
        },
      });
    }
    const startedPayload: GameRoundStartedPayload = {
      roundNumber: started.state.round.roundNumber,
      state: started.state,
      room: started.room,
      readyPlayerIds,
    };
    this.rooms.broadcast(roomId, 'game:round_started', startedPayload);
    this.rooms.presence(roomId);
    return ok(undefined);
  }

  @SubscribeMessage('game:action')
  handleGameAction(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<void> {
    const parsed = GameActionPayloadSchema.safeParse(payload);
    if (!parsed.success) return fail('invalid_payload', parsed.error.message);

    const roomId = socket.data.roomId;
    const playerId = socket.data.playerId;
    if (!roomId || !playerId) return fail('invalid_session');
    const outcome = this.gameService.processAction(
      roomId,
      playerId,
      parsed.data.actionId,
      parsed.data.action,
    );
    if (!outcome.ok) return fail(outcome.error, outcome.message);

    const result = outcome.data;
    const resultPayload: GameActionResultPayload = {
      actionId: result.actionId,
      actorPlayerId: result.actorPlayerId,
      publicEvents: result.publicEvents,
      state: result.newState,
      room: result.newRoom,
    };
    this.rooms.broadcast(roomId, 'game:action_result', resultPayload);

    if (result.secretEvents.length > 0) {
      const socketsByPlayer = this.roomService.getSocketsForRoom(roomId);
      if (socketsByPlayer) {
        for (const secret of result.secretEvents) {
          const targetSocketId = socketsByPlayer.get(secret.targetPlayerId);
          if (!targetSocketId) continue;
          const target = this.server.sockets.sockets.get(targetSocketId);
          if (!target) continue;
          const secretPayload: GameSecretPayload = { events: [secret] };
          target.emit('game:secret', secretPayload);
        }
      }
    }

    if (result.newState.phase === 'round_end') {
      const next = this.gameService.tryStartNextRound(roomId);
      if (next) {
        const readyPlayerIds = [...(this.roomService.getRoom(roomId)?.readyPlayerIds ?? [])];
        const nextRoundPayload: GameRoundStartedPayload = {
          roundNumber: next.roundNumber,
          state: next.state,
          room: next.room,
          readyPlayerIds,
        };
        this.rooms.broadcast(roomId, 'game:round_started', nextRoundPayload);
      }
    } else if (result.newState.phase === 'game_end') {
      const winner = result.newRoom.players.find((player) => player.hp > 0);
      if (winner) {
        const gameEndPayload: GameEndPayload = {
          winnerId: winner.id,
          state: result.newState,
          room: result.newRoom,
        };
        this.rooms.broadcast(roomId, 'game:end', gameEndPayload);
      }
    }
    return ok(undefined);
  }

  @SubscribeMessage('game:loaded')
  handleGameLoaded(@ConnectedSocket() socket: TypedServerSocket): void {
    const { roomId, playerId } = socket.data;
    if (!roomId || !playerId) return;
    this.gameService.markLoaded(roomId, playerId);
    this.rooms.presence(roomId);
  }

  /** Cosmetic relay so everyone sees where the gun points. */
  @SubscribeMessage('game:aim')
  handleAim(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: { seat?: unknown } | undefined,
  ): void {
    const { roomId, playerId } = socket.data;
    if (!roomId || !playerId) return;
    const turn = this.roomService.getRoom(roomId)?.gameState?.turn;
    if (turn?.currentPlayerId !== playerId || !turn.shotgunPickedUp) return;
    const seat = payload?.seat;
    if (seat !== null && !['N', 'E', 'S', 'W'].includes(seat as string)) return;
    this.rooms.broadcast(roomId, 'game:aim', { playerId, seat: seat as string | null }, socket.id);
  }

  @SubscribeMessage('game:kick')
  handleKick(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<void> {
    const parsed = GameKickPayloadSchema.safeParse(payload);
    if (!parsed.success) return fail('invalid_payload', parsed.error.message);
    const { roomId, playerId } = socket.data;
    if (!roomId || !playerId) return fail('invalid_session');
    const state = this.roomService.getRoom(roomId);
    if (state?.room.hostId !== playerId) return fail('not_host');
    const targetId = parsed.data.targetPlayerId as PlayerId;
    if (targetId === playerId) return fail('invalid_target');
    // A waiting player gets the grace period; an idle, connected one does not.
    const waiting = this.gameService.getWaiting(roomId).find((w) => w.playerId === targetId);
    if (waiting && waiting.kickInMs > 0) return fail('kick_too_early');
    return this.rooms.removeFromGame(roomId, targetId, 'kicked by host')
      ? ok(undefined)
      : fail('invalid_target');
  }
}
