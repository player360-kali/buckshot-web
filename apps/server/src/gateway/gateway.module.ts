import { Module } from '@nestjs/common';
import { GameGateway } from './game.gateway';
import { RoomService } from '../room/room.service';
import { SessionService } from '../session/session.service';
import { GameService } from '../game/game.service';

@Module({
  providers: [GameGateway, RoomService, SessionService, GameService],
})
export class GameModule {}
