import { Controller, Get, Query, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../common/request';
import { LogsService, logSearch } from './logs.service';

@Controller('api/logs')
export class LogsController {
  constructor(private readonly logs: LogsService) {}

  @Get()
  list(@Query() query: unknown, @Req() req: AuthenticatedRequest) {
    return this.logs.search(logSearch.parse(query), req.session.user);
  }
}
