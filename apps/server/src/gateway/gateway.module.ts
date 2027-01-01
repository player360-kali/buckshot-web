import { Module } from '@nestjs/common';
import { GameGateway } from './game.gateway';
import { LobbyGateway } from './lobby.gateway';
import { RoomEvents } from './room-events.service';
import { RoomService } from '../room/room.service';
import { SessionService } from '../session/session.service';
import { GameService } from '../game/game.service';

@Module({
  providers: [GameGateway, LobbyGateway, RoomEvents, RoomService, SessionService, GameService],
})
export class GameModule {}
