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
  applyTurnAction,
  createGameState,
  eliminatePlayer,
  startNextRound,
} from "@buckshot/game-core";
import type {
  AckError,
  GameActionResultPayload as EliminationResult,
  WaitingPlayer,
} from "@buckshot/networking";
import { RoomService } from "../room/room.service";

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

const KICK_AFTER_MS = { loading: 60_000, disconnected: 30_000 } as const;

@Injectable()
export class GameService {
  private readonly logger = new Logger(GameService.name);
  private readonly gameConfig: GameConfig = DEFAULT_GAME_CONFIG;
  constructor(private readonly roomService: RoomService) {}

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
    roomState.loadedPlayerIds.clear();
    roomState.waitingSince.clear();
    roomState.gameState = state;
    roomState.room = {
      ...roomState.room,
      players,
      phase: "playing",
      updatedAt: now,
    };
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

    if (this.getWaiting(roomId).length > 0) {
      return { ok: false, error: "waiting_for_players" };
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
    return {
      roundNumber: result.data.state.round.roundNumber,
      state: result.data.state,
      room: result.data.room,
    };
  }

  /** Alive players the game is paused for. */
  getWaiting(roomId: RoomId): WaitingPlayer[] {
    const roomState = this.roomService.getRoom(roomId);
    if (!roomState?.gameState || roomState.gameState.phase !== "playing") return [];
    const now = Date.now();
    const waiting: WaitingPlayer[] = [];
    for (const player of roomState.room.players) {
      const reason = !player.isConnected
        ? "disconnected"
        : roomState.loadedPlayerIds.has(player.id)
          ? null
          : "loading";
      if (player.hp <= 0 || !reason) {
        roomState.waitingSince.delete(player.id);
        continue;
      }
      let since = roomState.waitingSince.get(player.id);
      if (since?.reason !== reason) {
        since = { reason, at: now };
        roomState.waitingSince.set(player.id, since);
      }
      waiting.push({
        playerId: player.id,
        reason,
        kickInMs: Math.max(0, since.at + KICK_AFTER_MS[reason] - now),
      });
    }
    return waiting;
  }

  markLoaded(roomId: RoomId, playerId: PlayerId): void {
    this.roomService.getRoom(roomId)?.loadedPlayerIds.add(playerId);
  }

  markUnloaded(roomId: RoomId, playerId: PlayerId): void {
    this.roomService.getRoom(roomId)?.loadedPlayerIds.delete(playerId);
  }

  eliminate(roomId: RoomId, playerId: PlayerId): EliminationResult | null {
    const roomState = this.roomService.getRoom(roomId);
    if (!roomState?.gameState || roomState.gameState.phase !== "playing") return null;
    const target = roomState.room.players.find((player) => player.id === playerId);
    if (!target || target.hp <= 0) return null;
    const next = eliminatePlayer(roomState.gameState, roomState.room.players, playerId);
    const now = Date.now();
    roomState.gameState = next.state;
    roomState.room = {
      ...roomState.room,
      players: next.players,
      phase: next.state.phase === "game_end" ? "game_end" : roomState.room.phase,
      updatedAt: now,
    };
    return {
      actionId: "eliminate-" + now,
      actorPlayerId: playerId,
      publicEvents: [
        { type: "player_eliminated", data: { playerId } },
        { type: "turn_changed", data: { currentPlayerId: next.state.turn.currentPlayerId } },
      ],
      state: next.state,
      room: roomState.room,
    };
  }
}
