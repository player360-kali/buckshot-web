import { Logger } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type {
  OnGatewayConnection,
  OnGatewayDisconnect,
} from "@nestjs/websockets";
import type { GameState, PlayerId, RoomConfig, RoomId } from "@buckshot/types";
import { toPublicState } from "@buckshot/game-core";
import {
  fail,
  GameActionPayloadSchema,
  GameKickPayloadSchema,
  ok,
  RoomCreatePayloadSchema,
  RoomJoinPayloadSchema,
  RoomReadyPayloadSchema,
  RoomUpdateConfigPayloadSchema,
  SessionResumePayloadSchema,
} from "@buckshot/networking";
import type {
  AckResponse,
  GameActionResultPayload,
  GameEndPayload,
  GameRoundStartedPayload,
  GameSecretPayload,
  PongPayload,
  RoomCreateAckData,
  RoomJoinAckData,
  RoomStatePayload,
  ServerToClientEvents,
  SessionResumeAckData,
  TypedServer,
  TypedServerSocket,
} from "@buckshot/networking";
import { RoomService } from "../room/room.service";
import { SessionService } from "../session/session.service";
import { GameService } from "../game/game.service";

type ServerEvent = keyof ServerToClientEvents;
type EventPayload<E extends ServerEvent> = Parameters<
  ServerToClientEvents[E]
>[0];

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(GameGateway.name);

  @WebSocketServer()
  server!: TypedServer;

  constructor(
    private readonly roomService: RoomService,
    private readonly sessionService: SessionService,
    private readonly gameService: GameService,
  ) {}

  handleConnection(socket: TypedServerSocket): void {
    this.logger.log(`connected: ${socket.id}`);
  }

  handleDisconnect(socket: TypedServerSocket): void {
    this.logger.log(`disconnected: ${socket.id}`);
    const found = this.sessionService.getBySocket(socket.id);
    if (!found) return;
    const { roomId, playerId } = found.session;
    this.roomService.detachSocket(roomId, playerId);
    const roomState = this.roomService.getRoom(roomId);
    const phase = roomState?.room.phase ?? "lobby";
    if (phase === "playing" || phase === "starting") {
      const room = this.roomService.setConnected(roomId, playerId, false);
      if (!room) return;
      this.gameService.markUnloaded(roomId, playerId);
      if (room.hostId === playerId) this.migrateHost(roomId);
      this.broadcastToRoom(roomId, "room:player_left", {
        playerId,
        reason: "client_disconnect",
        room,
        readyPlayerIds: [
          ...(this.roomService.getRoom(roomId)?.readyPlayerIds ?? []),
        ],
      });
      this.broadcastPresence(roomId);
      return;
    }

    this.sessionService.removeBySocket(socket.id);
    const result = this.roomService.removePlayer(roomId, playerId);
    if (!result || result.roomDeleted) return;
    this.broadcastToRoom(roomId, "room:player_left", {
      playerId,
      reason: "client_disconnect",
      room: result.room,
      readyPlayerIds: [
        ...(this.roomService.getRoom(roomId)?.readyPlayerIds ?? []),
      ],
    });
    if (result.newHostId) {
      this.broadcastToRoom(roomId, "room:host_changed", {
        newHostId: result.newHostId,
        room: result.room,
      });
    }
  }

  @SubscribeMessage("ping")
  handlePing(): PongPayload {
    return { serverTime: Date.now() };
  }

  @SubscribeMessage("room:create")
  handleRoomCreate(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<RoomCreateAckData> {
    const parsed = RoomCreatePayloadSchema.safeParse(payload);
    if (!parsed.success) return fail("invalid_payload", parsed.error.message);
    if (socket.data.playerId) return fail("already_in_room");

    try {
      const { room, hostId } = this.roomService.createRoom(
        parsed.data.name,
        parsed.data.config as Partial<RoomConfig> | undefined,
      );
      const sessionToken = this.sessionService.createSession(
        hostId,
        room.id,
        socket.id,
      );
      socket.data.playerId = hostId;
      socket.data.roomId = room.id;
      socket.data.sessionToken = sessionToken;
      socket.join(room.id);
      this.roomService.attachSocket(room.id, hostId, socket.id);
      const statePayload: RoomStatePayload = {
        room,
        gameState: null,
        readyPlayerIds: [],
        you: { playerId: hostId, isHost: true },
      };
      socket.emit("room:state", statePayload);
      return ok({
        roomId: room.id,
        pin: room.pin,
        playerId: hostId,
        sessionToken,
        room,
      });
    } catch (error) {
      this.logger.error("room:create failed", error);
      return fail(
        "internal_error",
        error instanceof Error ? error.message : "unknown",
      );
    }
  }

  @SubscribeMessage("room:join")
  handleRoomJoin(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<RoomJoinAckData> {
    const parsed = RoomJoinPayloadSchema.safeParse(payload);
    if (!parsed.success) return fail("invalid_payload", parsed.error.message);
    if (socket.data.playerId) return fail("already_in_room");
    try {
      const result = this.roomService.joinRoom(
        parsed.data.name,
        parsed.data.pin,
      );
      if (!result.ok) return fail(result.error);
      const sessionToken = this.sessionService.createSession(
        result.player.id,
        result.room.id,
        socket.id,
      );
      socket.data.playerId = result.player.id;
      socket.data.roomId = result.room.id;
      socket.data.sessionToken = sessionToken;
      socket.join(result.room.id);
      this.roomService.attachSocket(
        result.room.id,
        result.player.id,
        socket.id,
      );
      const readyPlayerIds = [
        ...(this.roomService.getRoom(result.room.id)?.readyPlayerIds ?? []),
      ];
      socket.emit("room:state", {
        room: result.room,
        gameState: null,
        readyPlayerIds,
        you: { playerId: result.player.id, isHost: false },
      });
      this.broadcastToRoom(
        result.room.id,
        "room:player_joined",
        {
          player: result.player,
          room: result.room,
          readyPlayerIds,
        },
        socket.id,
      );
      return ok({
        roomId: result.room.id,
        playerId: result.player.id,
        sessionToken,
        room: result.room,
        gameState: null,
      });
    } catch (error) {
      this.logger.error("room:join failed", error);
      return fail(
        "internal_error",
        error instanceof Error ? error.message : "unknown",
      );
    }
  }

  @SubscribeMessage("room:leave")
  handleRoomLeave(
    @ConnectedSocket() socket: TypedServerSocket,
  ): AckResponse<void> {
    const found = this.sessionService.getBySocket(socket.id);
    if (!found) return ok(undefined);
    const { roomId, playerId } = found.session;
    const roomState = this.roomService.getRoom(roomId);
    const phase = roomState?.room.phase ?? "lobby";
    if (phase === "playing" || phase === "starting") {
      this.removeFromGame(roomId, playerId, "left the game");
      delete socket.data.playerId;
      delete socket.data.roomId;
      delete socket.data.sessionToken;
      socket.leave(roomId);
      return ok(undefined);
    }

    socket.leave(roomId);
    this.roomService.detachSocket(roomId, playerId);
    this.sessionService.removeBySocket(socket.id);
    const result = this.roomService.removePlayer(roomId, playerId);
    delete socket.data.playerId;
    delete socket.data.roomId;
    delete socket.data.sessionToken;
    if (result && !result.roomDeleted) {
      this.broadcastToRoom(roomId, "room:player_left", {
        playerId,
        reason: "client_disconnect",
        room: result.room,
        readyPlayerIds: [
          ...(this.roomService.getRoom(roomId)?.readyPlayerIds ?? []),
        ],
      });
      if (result.newHostId) {
        this.broadcastToRoom(roomId, "room:host_changed", {
          newHostId: result.newHostId,
          room: result.room,
        });
      }
    }
    return ok(undefined);
  }

  @SubscribeMessage("room:ready")
  handleRoomReady(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<void> {
    const parsed = RoomReadyPayloadSchema.safeParse(payload);
    if (!parsed.success) return fail("invalid_payload", parsed.error.message);
    const roomId = socket.data.roomId;
    const playerId = socket.data.playerId;
    if (!roomId || !playerId) return fail("invalid_session");
    const readyPlayerIds = this.roomService.setReady(
      roomId,
      playerId,
      parsed.data.ready,
    );
    if (!readyPlayerIds) return fail("room_not_joinable");
    this.broadcastToRoom(roomId, "room:ready_changed", {
      playerId,
      ready: parsed.data.ready,
      readyPlayerIds,
    });
    return ok(undefined);
  }

  @SubscribeMessage("room:update_config")
  handleRoomUpdateConfig(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<void> {
    const parsed = RoomUpdateConfigPayloadSchema.safeParse(payload);
    if (!parsed.success) return fail("invalid_payload", parsed.error.message);
    const roomId = socket.data.roomId;
    const playerId = socket.data.playerId;
    if (!roomId || !playerId) return fail("invalid_session");
    const state = this.roomService.getRoom(roomId);
    if (!state) return fail("room_not_found");
    if (state.room.hostId !== playerId) return fail("not_host");
    if (state.room.phase !== "lobby") return fail("game_already_started");
    const result = this.roomService.updateConfig(
      roomId,
      parsed.data.config as Partial<RoomConfig>,
    );
    if (!result) return fail("room_not_found");
    this.broadcastToRoom(roomId, "room:config_updated", {
      config: result.config,
      room: result.room,
    });
    return ok(undefined);
  }

  @SubscribeMessage("room:start")
  handleRoomStart(
    @ConnectedSocket() socket: TypedServerSocket,
  ): AckResponse<void> {
    const roomId = socket.data.roomId;
    const playerId = socket.data.playerId;
    if (!roomId || !playerId) return fail("invalid_session");
    if (!this.roomService.getRoom(roomId)) return fail("room_not_found");
    const result = this.roomService.canStartGame(roomId, playerId);
    if (!result.ok) return fail(result.error);
    const started = this.gameService.startGame(roomId);
    if (!started) return fail("internal_error", "failed to start game");
    const readyPlayerIds = [
      ...(this.roomService.getRoom(roomId)?.readyPlayerIds ?? []),
    ];
    for (const [recipientId, socketId] of this.roomService.getSocketsForRoom(
      roomId,
    ) ?? []) {
      const recipient = this.server.sockets.sockets.get(socketId);
      recipient?.emit("room:state", {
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
    this.broadcastToRoom(roomId, "game:round_started", startedPayload);
    this.broadcastPresence(roomId);
    return ok(undefined);
  }

  @SubscribeMessage("game:action")
  handleGameAction(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<void> {
    const parsed = GameActionPayloadSchema.safeParse(payload);
    if (!parsed.success) return fail("invalid_payload", parsed.error.message);

    const roomId = socket.data.roomId;
    const playerId = socket.data.playerId;
    if (!roomId || !playerId) return fail("invalid_session");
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
    this.broadcastToRoom(roomId, "game:action_result", resultPayload);

    if (result.secretEvents.length > 0) {
      const socketsByPlayer = this.roomService.getSocketsForRoom(roomId);
      if (socketsByPlayer) {
        for (const secret of result.secretEvents) {
          const targetSocketId = socketsByPlayer.get(secret.targetPlayerId);
          if (!targetSocketId) continue;
          const target = this.server.sockets.sockets.get(targetSocketId);
          if (!target) continue;
          const secretPayload: GameSecretPayload = { events: [secret] };
          target.emit("game:secret", secretPayload);
        }
      }
    }

    if (result.newState.phase === "round_end") {
      const next = this.gameService.tryStartNextRound(roomId);
      if (next) {
        const readyPlayerIds = [
          ...(this.roomService.getRoom(roomId)?.readyPlayerIds ?? []),
        ];
        const nextRoundPayload: GameRoundStartedPayload = {
          roundNumber: next.roundNumber,
          state: next.state,
          room: next.room,
          readyPlayerIds,
        };
        this.broadcastToRoom(roomId, "game:round_started", nextRoundPayload);
      }
    } else if (result.newState.phase === "game_end") {
      const winner = result.newRoom.players.find((player) => player.hp > 0);
      if (winner) {
        const gameEndPayload: GameEndPayload = {
          winnerId: winner.id,
          state: result.newState,
          room: result.newRoom,
        };
        this.broadcastToRoom(roomId, "game:end", gameEndPayload);
      }
    }
    return ok(undefined);
  }

  @SubscribeMessage("game:loaded")
  handleGameLoaded(@ConnectedSocket() socket: TypedServerSocket): void {
    const { roomId, playerId } = socket.data;
    if (!roomId || !playerId) return;
    this.gameService.markLoaded(roomId, playerId);
    this.broadcastPresence(roomId);
  }

  @SubscribeMessage("game:kick")
  handleKick(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<void> {
    const parsed = GameKickPayloadSchema.safeParse(payload);
    if (!parsed.success) return fail("invalid_payload", parsed.error.message);
    const { roomId, playerId } = socket.data;
    if (!roomId || !playerId) return fail("invalid_session");
    const state = this.roomService.getRoom(roomId);
    if (state?.room.hostId !== playerId) return fail("not_host");
    const targetId = parsed.data.targetPlayerId as PlayerId;
    if (targetId === playerId) return fail("invalid_target");
    // A waiting player gets the grace period; an idle, connected one does not.
    const waiting = this.gameService.getWaiting(roomId).find((w) => w.playerId === targetId);
    if (waiting && waiting.kickInMs > 0) return fail("kick_too_early");
    return this.removeFromGame(roomId, targetId, "kicked by host")
      ? ok(undefined)
      : fail("invalid_target");
  }

  private removeFromGame(roomId: RoomId, playerId: PlayerId, reason: string): boolean {
    const result = this.gameService.eliminate(roomId, playerId);
    if (!result) return false;
    const socketId = this.roomService.getSocketsForRoom(roomId)?.get(playerId);
    const target = socketId ? this.server.sockets.sockets.get(socketId) : undefined;
    this.roomService.detachSocket(roomId, playerId);
    this.roomService.setConnected(roomId, playerId, false);
    this.sessionService.removeByPlayer(playerId);
    if (target) {
      target.emit("session:kicked", { reason });
      target.leave(roomId);
      delete target.data.playerId;
      delete target.data.roomId;
      delete target.data.sessionToken;
    }
    if (this.roomService.getRoom(roomId)?.room.hostId === playerId) this.migrateHost(roomId);
    const room = this.roomService.getRoom(roomId)!.room;
    this.broadcastToRoom(roomId, "game:action_result", { ...result, room });
    const winner = room.players.find((player) => player.hp > 0);
    if (result.state.phase === "game_end" && winner) {
      this.broadcastToRoom(roomId, "game:end", { winnerId: winner.id, state: result.state, room });
    }
    this.broadcastPresence(roomId);
    return true;
  }

  private migrateHost(roomId: RoomId): void {
    const newHostId = this.roomService.migrateHost(roomId);
    const room = this.roomService.getRoom(roomId)?.room;
    if (newHostId && room) this.broadcastToRoom(roomId, "room:host_changed", { newHostId, room });
  }

  private broadcastPresence(roomId: RoomId): void {
    this.broadcastToRoom(roomId, "game:presence", {
      waiting: this.gameService.getWaiting(roomId),
    });
  }

  @SubscribeMessage("session:resume")
  handleSessionResume(
    @ConnectedSocket() socket: TypedServerSocket,
    @MessageBody() payload: unknown,
  ): AckResponse<SessionResumeAckData> {
    const parsed = SessionResumePayloadSchema.safeParse(payload);
    if (!parsed.success) return fail("invalid_payload", parsed.error.message);
    if (socket.data.playerId) return fail("already_in_room");
    const token = parsed.data.sessionToken;
    const session = this.sessionService.getByToken(token);
    if (!session) return fail("invalid_session");
    const roomState = this.roomService.getRoom(session.roomId);
    if (!roomState) {
      this.sessionService.removeByToken(token);
      return fail("room_not_found");
    }

    const oldSocketId = session.socketId;
    this.sessionService.updateSocket(token, socket.id);
    socket.data.playerId = session.playerId;
    socket.data.roomId = session.roomId;
    socket.data.sessionToken = token;
    socket.join(session.roomId);
    this.roomService.attachSocket(session.roomId, session.playerId, socket.id);
    const room = this.roomService.setConnected(
      session.roomId,
      session.playerId,
      true,
    );
    if (oldSocketId !== socket.id) {
      this.server.sockets.sockets.get(oldSocketId)?.disconnect(true);
    }
    if (!room) return fail("room_not_found");
    socket.emit("room:state", {
      room,
      gameState: roomState.gameState && toPublicState(roomState.gameState),
      readyPlayerIds: [...roomState.readyPlayerIds],
      you: {
        playerId: session.playerId,
        isHost: room.hostId === session.playerId,
      },
    });
    if (roomState.gameState) {
      socket.emit("game:state_sync", {
        state: toPublicState(roomState.gameState),
        room,
        readyPlayerIds: [...roomState.readyPlayerIds],
        you: {
          playerId: session.playerId,
          isHost: room.hostId === session.playerId,
        },
      });
    }
    this.broadcastPresence(session.roomId);
    return ok({
      playerId: session.playerId,
      roomId: session.roomId,
      isHost: room.hostId === session.playerId,
    });
  }

  private broadcastToRoom<E extends ServerEvent>(
    roomId: RoomId,
    event: E,
    payload: EventPayload<E>,
    exceptSocketId?: string,
  ): void {
    const sockets = this.roomService.getSocketsForRoom(roomId);
    if (!sockets) return;
    const safe =
      payload && typeof payload === "object" && "state" in payload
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
}
