import type { Server, Socket } from 'socket.io';
import type { PlayerId, RoomId } from '@buckshot/types';
import type { ClientToServerEvents, ServerToClientEvents } from './events';

/** Server-to-server events are not currently used. */
export interface InterServerEvents {}

export interface SocketData {
  playerId?: PlayerId;
  roomId?: RoomId;
  sessionToken?: string;
}

export type TypedServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type TypedServerSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

/** Client socket generic order is reversed: Socket<ServerToClientEvents, ClientToServerEvents>. */
export type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
