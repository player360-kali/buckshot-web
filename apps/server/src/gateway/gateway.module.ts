import { Module } from '@nestjs/common';
import { GameGateway } from './game.gateway';
import { RoomService } from '../room/room.service';
import { SessionService } from '../session/session.service';
import { GameService } from '../game/game.service';
import { TurnTimerService } from '../game/turn-timer.service';

@Module({
  providers: [GameGateway, RoomService, SessionService, GameService, TurnTimerService],
})
export class GameModule {}
