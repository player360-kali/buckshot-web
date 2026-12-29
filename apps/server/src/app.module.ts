import { Module } from '@nestjs/common';
import { GameModule } from './gateway/gateway.module';
import { StatusModule } from './status/status.module.js';

@Module({
  imports: [GameModule, StatusModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
