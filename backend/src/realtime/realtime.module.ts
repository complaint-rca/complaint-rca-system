import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module';
import { RealtimeService } from './realtime.service';

@Module({
  imports: [ConfigModule],
  providers: [RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
