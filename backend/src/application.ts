import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { NextFunction, Response } from 'express';
import { AppModule } from './app.module';
import { SessionService } from './auth/session.service';
import type { ClientRequest } from './common/request';
import { AppConfig } from './config/app.config';
import { RealtimeService } from './realtime/realtime.service';

export async function createApplication() {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  const { origin } = app.get(AppConfig);
  const sessions = app.get(SessionService).middleware;
  app.enableCors({ origin, credentials: true });
  app.use((req: ClientRequest, res: Response, next: NextFunction) => {
    req.requestId = randomUUID();
    res.setHeader('Cache-Control', 'no-store');
    if (
      req.method === 'POST' &&
      (req.headers.origin !== origin || req.headers['x-rca'] !== '1')
    ) {
      return res.status(403).json({ message: 'คำขอไม่ถูกต้อง' });
    }
    next();
  });
  app.use(sessions);
  app.get(RealtimeService).attach(app.getHttpServer() as Server, sessions);
  app.enableShutdownHooks();
  return app;
}
