import {
  Injectable,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import { z } from 'zod';
import type { User } from '../common/request';
import { Database } from '../database/database.service';

export const loginSchema = z.strictObject({
  email: z.email().max(150),
  password: z.string().min(1).max(128),
});

@Injectable()
export class AuthService {
  private readonly attempts = new Map<
    string,
    { count: number; until: number }
  >();
  constructor(private readonly db: Database) {}

  async authenticate(
    input: z.infer<typeof loginSchema>,
    ip: string,
  ): Promise<User> {
    this.checkRateLimit(ip);
    const [account] = await this.db.query<(User & { password_hash: string })[]>(
      'SELECT email, name, role, password_hash FROM users WHERE email=$1 AND active',
      [input.email.toLowerCase()],
    );
    if (!account || !(await verify(account.password_hash, input.password))) {
      throw new UnauthorizedException('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    }
    this.attempts.delete(ip);
    const { name, email, role } = account;
    return { name, email, role };
  }

  private checkRateLimit(ip: string) {
    const now = Date.now();
    const previous = this.attempts.get(ip);
    const limit =
      previous && previous.until > now
        ? previous
        : { count: 0, until: now + 60000 };
    this.attempts.set(ip, limit);
    if (++limit.count > 15)
      throw new HttpException('ลองใหม่ในอีกหนึ่งนาที', HttpStatus.TOO_MANY_REQUESTS);
  }
}
