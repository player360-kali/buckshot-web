import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@buckshot/networking";

export type WebSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const socket: WebSocket = io({
  path: "/socket.io",
  transports: ["websocket"],
  autoConnect: false,
  withCredentials: true,
});
