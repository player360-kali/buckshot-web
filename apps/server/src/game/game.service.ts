import { Injectable, Logger } from "@nestjs/common";
import { randomInt } from "node:crypto";
import {
  DEFAULT_GAME_CONFIG,
  type GameConfig,
  type GameState,
  type PlayerId,
  type PublicEvent,
  type Room,
  type RoomId,
  type SecretEvent,
  type TurnAction,
} from "@buckshot/types";
import {
  advanceTurnWithSkips,
  applyTurnAction,
  createGameState,
  startNextRound,
} from "@buckshot/game-core";
import type { AckError } from "@buckshot/networking";
import { RoomService } from "../room/room.service";
import { TurnTimerService } from "./turn-timer.service";

export interface StartGameResult {
  state: GameState;
  room: Room;
}

export interface ProcessActionResult {
  actionId: string;
  actorPlayerId: PlayerId;
  publicEvents: PublicEvent[];
  secretEvents: SecretEvent[];
  newState: GameState;
  newRoom: Room;
}

export type ProcessActionOutcome =
  | { ok: true; data: ProcessActionResult }
  | { ok: false; error: AckError; message?: string };

export interface TimeoutResult {
  actionId: string;
  actorPlayerId: PlayerId;
  publicEvents: PublicEvent[];
  newState: GameState;
  newRoom: Room;
}

const DISCONNECT_GRACE_MS = 30_000;

@Injectable()
export class GameService {
  private readonly logger = new Logger(GameService.name);
  private readonly gameConfig: GameConfig = DEFAULT_GAME_CONFIG;
  onTimeout: ((roomId: RoomId, result: TimeoutResult) => void) | null = null;

  constructor(
    private readonly roomService: RoomService,
    private readonly turnTimerService: TurnTimerService,
  ) {}

  startGame(roomId: RoomId): StartGameResult | null {
    const roomState = this.roomService.getRoom(roomId);
    if (!roomState) return null;
    if (roomState.gameState)
      return { state: roomState.gameState, room: roomState.room };

    const now = Date.now();
    const requested = roomState.room.config.firstPlayerId;
    const firstPlayerId =
      roomState.room.players.find((player) => player.id === requested)?.id ??
      roomState.room.hostId;
    const { state, players } = createGameState({
      roomId,
      config: roomState.room.config,
      gameConfig: this.gameConfig,
      players: roomState.room.players,
      firstPlayerId,
      seed: randomInt(0, 2 ** 31),
      now,
    });
    roomState.gameState = state;
    roomState.room = {
      ...roomState.room,
      players,
      phase: "playing",
      updatedAt: now,
    };
    this.resetTurnTimer(roomId);
    return { state, room: roomState.room };
  }

  processAction(
    roomId: RoomId,
    actorPlayerId: PlayerId,
    actionId: string,
    action: TurnAction,
  ): ProcessActionOutcome {
    const roomState = this.roomService.getRoom(roomId);
    if (!roomState) return { ok: false, error: "room_not_found" };
    if (!roomState.gameState) return { ok: false, error: "game_not_started" };
    if (roomState.gameState.phase !== "playing")
      return { ok: false, error: "invalid_phase" };
    if (roomState.processedActionIds.has(actionId)) {
      return { ok: false, error: "action_duplicate" };
    }

    const result = applyTurnAction({
      state: roomState.gameState,
      room: roomState.room,
      actorPlayerId,
      action,
      now: Date.now(),
    });
    if (!result.ok) return { ok: false, error: result.error };

    roomState.processedActionIds.add(actionId);
    roomState.gameState = result.data.state;
    roomState.room = result.data.room;
    this.resetTurnTimer(roomId);
    return {
      ok: true,
      data: {
        actionId,
        actorPlayerId,
        publicEvents: result.data.publicEvents,
        secretEvents: result.data.secretEvents,
        newState: result.data.state,
        newRoom: result.data.room,
      },
    };
  }

  processTimeout(roomId: RoomId): TimeoutResult | null {
    const roomState = this.roomService.getRoom(roomId);
    if (!roomState?.gameState || roomState.gameState.phase !== "playing")
      return null;
    if (roomState.room.players.filter((player) => player.hp > 0).length <= 1)
      return null;

    const previousPlayerId = roomState.gameState.turn.currentPlayerId;
    const advanced = advanceTurnWithSkips(
      roomState.gameState,
      roomState.room.players,
    );
    if (advanced.state.turn.currentPlayerId === previousPlayerId) return null;

    const now = Date.now();
    const newState = advanced.state;
    const newRoom: Room = {
      ...roomState.room,
      players: advanced.players,
      updatedAt: now,
    };
    const actionId = "timeout-" + now;
    const publicEvents: PublicEvent[] = [
      { type: "turn_timeout", data: { playerId: previousPlayerId } },
      ...advanced.skippedPlayerIds.map((playerId: string): PublicEvent => ({
        type: "player_turn_skipped",
        data: { playerId },
      })),
      {
        type: "turn_changed",
        data: { currentPlayerId: newState.turn.currentPlayerId },
      },
    ];
    roomState.gameState = newState;
    roomState.room = newRoom;
    this.resetTurnTimer(roomId);
    return {
      actionId,
      actorPlayerId: previousPlayerId,
      publicEvents,
      newState,
      newRoom,
    };
  }

  tryStartNextRound(roomId: RoomId): {
    roundNumber: number;
    state: GameState;
    room: Room;
  } | null {
    const roomState = this.roomService.getRoom(roomId);
    if (!roomState?.gameState || roomState.gameState.phase !== "round_end")
      return null;
    const result = startNextRound({
      state: roomState.gameState,
      room: roomState.room,
      gameConfig: this.gameConfig,
      now: Date.now(),
    });
    if (!result.ok) {
      this.logger.warn(
        "startNextRound failed for room " + roomId + ": " + result.error,
      );
      return null;
    }

    roomState.gameState = result.data.state;
    roomState.room = result.data.room;
    roomState.processedActionIds.clear();
    this.resetTurnTimer(roomId);
    return {
      roundNumber: result.data.state.round.roundNumber,
      state: result.data.state,
      room: result.data.room,
    };
  }

  forceSkipCurrentPlayer(roomId: RoomId): TimeoutResult | null {
    return this.processTimeout(roomId);
  }

  refreshTimer(roomId: RoomId): void {
    this.resetTurnTimer(roomId);
  }

  clearTimer(roomId: RoomId): void {
    this.turnTimerService.cancelTimer(roomId);
  }

  private resetTurnTimer(roomId: RoomId): void {
    const roomState = this.roomService.getRoom(roomId);
    if (!roomState?.gameState) {
      this.turnTimerService.cancelTimer(roomId);
      return;
    }
    if (roomState.gameState.phase !== "playing") {
      this.turnTimerService.cancelTimer(roomId);
      return;
    }
    const connectedCount = roomState.room.players.filter(
      (p) => p.isConnected && p.hp > 0,
    ).length;
    if (connectedCount === 0) {
      this.turnTimerService.cancelTimer(roomId);
      this.logger.log(`no connected players in room ${roomId}, timer paused`);
      return;
    }

    // No turn limit: the timer only runs while the current player is offline.
    const current = roomState.room.players.find(
      (player) => player.id === roomState.gameState?.turn.currentPlayerId,
    );
    if (current?.isConnected) {
      this.turnTimerService.cancelTimer(roomId);
      return;
    }
    this.turnTimerService.startTimer(roomId, DISCONNECT_GRACE_MS, (rid) => {
      this.handleTurnTimeout(rid);
    });
  }

  private handleTurnTimeout(roomId: RoomId): void {
    const outcome = this.processTimeout(roomId);
    if (!outcome) {
      this.logger.warn("turn timeout ignored for room " + roomId);
      return;
    }
    if (this.onTimeout) {
      this.onTimeout(roomId, outcome);
    } else {
      this.logger.warn(
        "turn timeout has no gateway callback for room " + roomId,
      );
    }
  }
}
