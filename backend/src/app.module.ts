import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { LogsModule } from './logs/logs.module';
import { RealtimeModule } from './realtime/realtime.module';
import { WorkflowModule } from './workflow/workflow.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    RealtimeModule,
    LogsModule,
    AuthModule,
    WorkflowModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
