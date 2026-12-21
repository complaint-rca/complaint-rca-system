import { z } from 'zod';
import { intake } from './command.schema';
import { suggestGroup } from './complaints/grouping';
import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../common/request';
import { LogsService } from '../logs/logs.service';
import { CommandsService } from './commands.service';
import { complaintSearch, WorkspaceService } from './workspace.service';

@Controller('api')
export class WorkflowController {
  constructor(
    private readonly workspace: WorkspaceService,
    private readonly commands: CommandsService,
    private readonly logs: LogsService,
  ) {}

  @Post('suggest')
  suggest(@Body() body: unknown) {
    return suggestGroup(
      z
        .object(intake)
        .pick({
          symptom: true,
          ordered: true,
          invoice: true,
          delivery_note: true,
          received: true,
        })
        .parse(body),
    );
  }
  @Get('complaints')
  queue(@Query() query: unknown) {
    return this.workspace.queue(complaintSearch.parse(query));
  }

  @Get('workspace')
  snapshot() {
    return this.workspace.snapshot();
  }

  @Post('commands')
  async write(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const { id, type } = await this.commands.execute(
      req.session.user,
      body,
      req.requestId,
    );
    await this.logs.record(req, 'EVENT', type);
    return { id };
  }
}
