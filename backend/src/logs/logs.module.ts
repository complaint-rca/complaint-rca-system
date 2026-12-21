import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { LogsController } from './logs.controller';
import { LogsService } from './logs.service';
import { HttpExceptionFilter } from './http-exception.filter';

@Module({
  imports: [DatabaseModule, RealtimeModule],
  controllers: [LogsController],
  providers: [
    LogsService,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
  exports: [LogsService],
})
export class LogsModule {}
