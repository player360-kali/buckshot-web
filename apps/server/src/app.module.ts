import { Module } from '@nestjs/common';
import { GameModule } from './gateway/gateway.module';

@Module({
  imports: [GameModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
