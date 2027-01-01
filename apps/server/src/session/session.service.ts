import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { PlayerId, RoomId } from '@buckshot/types';

export interface SessionData {
  playerId: PlayerId;
  roomId: RoomId;
  socketId: string;
  createdAt: number;
  lastSeenAt: number;
}

@Injectable()
export class SessionService {
  private readonly sessionsByToken = new Map<string, SessionData>();
  private readonly tokensBySocket = new Map<string, string>();

  createSession(playerId: PlayerId, roomId: RoomId, socketId: string): string {
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    this.sessionsByToken.set(token, {
      playerId,
      roomId,
      socketId,
      createdAt: now,
      lastSeenAt: now,
    });
    this.tokensBySocket.set(socketId, token);
    return token;
  }

  getByToken(token: string): SessionData | undefined {
    const session = this.sessionsByToken.get(token);
    if (session) session.lastSeenAt = Date.now();
    return session;
  }

  getBySocket(socketId: string): { token: string; session: SessionData } | undefined {
    const token = this.tokensBySocket.get(socketId);
    if (!token) return undefined;
    const session = this.sessionsByToken.get(token);
    return session ? { token, session } : undefined;
  }

  updateSocket(token: string, newSocketId: string): void {
    const session = this.sessionsByToken.get(token);
    if (!session) return;
    this.tokensBySocket.delete(session.socketId);
    session.socketId = newSocketId;
    session.lastSeenAt = Date.now();
    this.tokensBySocket.set(newSocketId, token);
  }

  removeBySocket(socketId: string): SessionData | undefined {
    const token = this.tokensBySocket.get(socketId);
    if (!token) return undefined;
    const session = this.sessionsByToken.get(token);
    this.tokensBySocket.delete(socketId);
    if (session) this.sessionsByToken.delete(token);
    return session;
  }

  removeByPlayer(playerId: PlayerId): void {
    for (const [token, session] of this.sessionsByToken) {
      if (session.playerId === playerId) this.removeByToken(token);
    }
  }

  removeByToken(token: string): void {
    const session = this.sessionsByToken.get(token);
    if (!session) return;
    this.tokensBySocket.delete(session.socketId);
    this.sessionsByToken.delete(token);
  }
}
