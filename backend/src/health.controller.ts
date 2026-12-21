import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/session.guard';
import { AppConfig } from './config/app.config';
import { Database } from './database/database.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly db: Database,
    private readonly config: AppConfig,
  ) {}

  @Get()
  @Public(true)
  async health() {
    await this.db.query('SELECT 1 FROM users LIMIT 1');
    return { status: 'ok', demo: this.config.demo };
  }
}
