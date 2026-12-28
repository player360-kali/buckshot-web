import { Injectable, Logger } from '@nestjs/common';
import type { RoomId } from '@buckshot/types';

export type TurnTimeoutCallback = (roomId: RoomId) => void;

@Injectable()
export class TurnTimerService {
  private readonly logger = new Logger(TurnTimerService.name);
  private readonly timers = new Map<RoomId, NodeJS.Timeout>();

  startTimer(roomId: RoomId, durationMs: number, callback: TurnTimeoutCallback): void {
    this.cancelTimer(roomId);
    const timer = setTimeout(() => {
      this.timers.delete(roomId);
      try {
        callback(roomId);
      } catch (error) {
        this.logger.error(
          'turn timeout callback failed for room ' + roomId,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }, durationMs);
    this.timers.set(roomId, timer);
    this.logger.log('timer started for room ' + roomId + ' (' + durationMs + 'ms)');
  }

  cancelTimer(roomId: RoomId): void {
    const timer = this.timers.get(roomId);
    if (!timer) return;
    clearTimeout(timer);
    this.timers.delete(roomId);
    this.logger.log('timer cancelled for room ' + roomId);
  }

  hasTimer(roomId: RoomId): boolean {
    return this.timers.has(roomId);
  }

  cancelAll(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }
}
