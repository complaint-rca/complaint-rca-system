import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import type { AuthenticatedRequest, ClientRequest } from '../common/request';
import { LogsService } from '../logs/logs.service';
import { AuthService, loginSchema } from './auth.service';
import { Public } from './session.guard';
import { SessionService } from './session.service';

@Controller('api')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly logs: LogsService,
  ) {}

  @Public(true)
  @Post('login')
  async signIn(@Body() body: unknown, @Req() req: ClientRequest) {
    const user = await this.auth.authenticate(
      loginSchema.parse(body),
      req.ip ?? 'local',
    );
    await this.sessions.start(req, user);
    await this.logs.record(req, 'EVENT', 'เข้าสู่ระบบ');
    return user;
  }

  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return req.session.user;
  }

  @Post('logout')
  async logout(@Req() req: AuthenticatedRequest) {
    await this.logs.record(req, 'EVENT', 'ออกจากระบบ');
    await this.sessions.end(req);
    return { ok: true };
  }
}
