import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { z } from 'zod';

function loadLocalEnv() {
  if (process.env.DATABASE_URL) return;
  if (existsSync('.env')) process.loadEnvFile('.env');
}

const environment = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DEMO_MODE: z.enum(['true', 'false']).default('false'),
  APP_ORIGIN: z.url({ protocol: /^https?$/ }).default('http://localhost:3000'),
  SESSION_SECRET: z.string().min(1).optional(),
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
});

export class AppConfig {
  readonly databaseUrl: string;
  readonly demo: boolean;
  readonly origin: string;
  readonly sessionSecret: string;
  readonly host: string;
  readonly port: number;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    if (env === process.env) loadLocalEnv();
    const settings = environment.parse(env);
    this.demo = settings.DEMO_MODE === 'true';
    this.databaseUrl = settings.DATABASE_URL;
    this.origin = new URL(settings.APP_ORIGIN).origin;
    this.host = settings.HOST;
    this.port = settings.PORT;

    // Fail before opening a connection or running any demo SQL.
    if (this.demo) {
      const { hostname, pathname } = new URL(this.databaseUrl);
      if (
        !['db', 'localhost', '127.0.0.1'].includes(hostname) ||
        pathname !== '/rca_demo'
      ) {
        throw new Error('Demo requires an isolated local rca_demo database');
      }
    } else if (!settings.SESSION_SECRET) {
      throw new Error('Missing SESSION_SECRET');
    }
    this.sessionSecret =
      settings.SESSION_SECRET ?? randomBytes(32).toString('hex');
  }
}
