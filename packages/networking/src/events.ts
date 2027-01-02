import type {
  DisconnectReason,
  GameState,
  Player,
  PlayerId,
  PublicEvent,
  Room,
  RoomConfig,
  RoomId,
  SecretEvent,
  TurnAction,
} from '@buckshot/types';
import type { AckError, AckResponse } from './errors';

export interface RoomCreatePayload {
  name: string;
  config?: Partial<RoomConfig>;
}

export interface RoomCreateAckData {
  roomId: RoomId;
  pin: string;
  playerId: PlayerId;
  sessionToken: string;
  room: Room;
}

export interface RoomJoinPayload {
  name: string;
  pin: string;
}

export interface RoomJoinAckData {
  roomId: RoomId;
  playerId: PlayerId;
  sessionToken: string;
  room: Room;
  gameState: GameState | null;
}

export interface RoomReadyPayload {
  ready: boolean;
}

export interface RoomUpdateConfigPayload {
  config: Partial<RoomConfig>;
}

export interface RoomStatePayload {
  room: Room;
  gameState: GameState | null;
  readyPlayerIds: PlayerId[];
  you: { playerId: PlayerId; isHost: boolean };
}

export interface RoomPlayerJoinedPayload {
  player: Player;
  room: Room;
  readyPlayerIds: PlayerId[];
}

export interface RoomPlayerLeftPayload {
  playerId: PlayerId;
  reason: DisconnectReason;
  room: Room;
  readyPlayerIds: PlayerId[];
}

export interface RoomHostChangedPayload {
  newHostId: PlayerId;
  room: Room;
}

export interface RoomConfigUpdatedPayload {
  config: RoomConfig;
  room: Room;
}

export interface RoomReadyChangedPayload {
  playerId: PlayerId;
  ready: boolean;
  readyPlayerIds: PlayerId[];
}

export interface WaitingPlayer {
  playerId: PlayerId;
  reason: 'loading' | 'disconnected';
  /** Time left until the host is asked to kick. */
  kickInMs: number;
}

export interface GamePresencePayload {
  waiting: WaitingPlayer[];
}

export interface GameKickPayload {
  targetPlayerId: PlayerId;
}

export interface GameActionPayload {
  actionId: string;
  action: TurnAction;
}

export interface GameActionResultPayload {
  actionId: string;
  actorPlayerId: PlayerId;
  publicEvents: PublicEvent[];
  state: GameState;
  room: Room;
}

export interface GameSecretPayload {
  events: SecretEvent[];
}

export interface GameStateSyncPayload {
  state: GameState;
  room: Room;
  readyPlayerIds: PlayerId[];
  you: { playerId: PlayerId; isHost: boolean };
}

export interface GameRoundStartedPayload {
  roundNumber: number;
  state: GameState;
  room: Room;
  readyPlayerIds: PlayerId[];
}

export interface GameEndPayload {
  winnerId: PlayerId;
  state: GameState;
  room: Room;
}

export interface SessionResumePayload {
  sessionToken: string;
}

export interface SessionResumeAckData {
  playerId: PlayerId;
  roomId: RoomId;
  isHost: boolean;
}

export interface SessionResumedPayload {
  state: GameState;
  room: Room;
  readyPlayerIds: PlayerId[];
  you: { playerId: PlayerId; isHost: boolean };
}

export interface SessionKickedPayload {
  reason: string;
}

export interface PongPayload {
  serverTime: number;
}

export interface ErrorPayload {
  code: AckError;
  message: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: RoomCreatePayload,
    ack: (response: AckResponse<RoomCreateAckData>) => void,
  ) => void;
  'room:join': (
    payload: RoomJoinPayload,
    ack: (response: AckResponse<RoomJoinAckData>) => void,
  ) => void;
  'room:leave': (ack: (response: AckResponse<void>) => void) => void;
  'room:ready': (payload: RoomReadyPayload, ack: (response: AckResponse<void>) => void) => void;
  'room:start': (ack: (response: AckResponse<void>) => void) => void;
  'room:update_config': (
    payload: RoomUpdateConfigPayload,
    ack: (response: AckResponse<void>) => void,
  ) => void;
  'game:action': (payload: GameActionPayload, ack: (response: AckResponse<void>) => void) => void;
  'game:loaded': () => void;
  /** The gun holder is looking at this seat (null: nobody). */
  'game:aim': (payload: { seat: string | null }) => void;
  'game:kick': (payload: GameKickPayload, ack: (response: AckResponse<void>) => void) => void;
  'session:resume': (
    payload: SessionResumePayload,
    ack: (response: AckResponse<SessionResumeAckData>) => void,
  ) => void;
  ping: (ack: (response: PongPayload) => void) => void;
}

export interface ServerToClientEvents {
  'room:state': (payload: RoomStatePayload) => void;
  'room:player_joined': (payload: RoomPlayerJoinedPayload) => void;
  'room:player_left': (payload: RoomPlayerLeftPayload) => void;
  'room:host_changed': (payload: RoomHostChangedPayload) => void;
  'room:config_updated': (payload: RoomConfigUpdatedPayload) => void;
  'room:ready_changed': (payload: RoomReadyChangedPayload) => void;
  'game:action_result': (payload: GameActionResultPayload) => void;
  'game:secret': (payload: GameSecretPayload) => void;
  'game:state_sync': (payload: GameStateSyncPayload) => void;
  'game:round_started': (payload: GameRoundStartedPayload) => void;
  'game:end': (payload: GameEndPayload) => void;
  'game:presence': (payload: GamePresencePayload) => void;
  'game:aim': (payload: { playerId: PlayerId; seat: string | null }) => void;
  'session:resumed': (payload: SessionResumedPayload) => void;
  'session:kicked': (payload: SessionKickedPayload) => void;
  error: (payload: ErrorPayload) => void;
}
