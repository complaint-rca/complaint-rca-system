import { Database } from '../database/database.service';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ClientRequest } from '../common/request';

export const Public = Reflector.createDecorator<boolean>();

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext) {
    if (this.reflector.get(Public, context.getHandler())) return true;
    const req = context.switchToHttp().getRequest<ClientRequest>();
    if (!req.session?.user)
      throw new UnauthorizedException('กรุณาเข้าสู่ระบบอีกครั้ง');
    const [user] = await this.db.query<(typeof req.session.user)[]>(
      'SELECT name,email,role FROM users WHERE email=$1 AND active AND role=$2',
      [req.session.user.email, req.session.user.role],
    );
    if (!user) throw new UnauthorizedException('กรุณาเข้าสู่ระบบอีกครั้ง');
    req.session.user = user;
    return true;
  }
}
