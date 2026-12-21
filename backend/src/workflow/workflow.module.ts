import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { LogsModule } from '../logs/logs.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { ActionsService } from './actions/actions.service';
import { CommandsService } from './commands.service';
import { ComplaintsService } from './complaints/complaints.service';
import { InvestigationsService } from './investigations/investigations.service';
import { WorkflowController } from './workflow.controller';
import { WorkspaceService } from './workspace.service';

@Module({
  imports: [DatabaseModule, LogsModule, RealtimeModule],
  controllers: [WorkflowController],
  providers: [
    WorkspaceService,
    CommandsService,
    ComplaintsService,
    InvestigationsService,
    ActionsService,
  ],
})
export class WorkflowModule {}
