import { Injectable, BeforeApplicationShutdown } from '@nestjs/common';
import type { Request, RequestHandler } from 'express';
import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { AppConfig } from '../config/app.config';

@Injectable()
export class RealtimeService implements BeforeApplicationShutdown {
  private readonly io: Server;

  constructor(config: AppConfig) {
    this.io = new Server({
      cors: { origin: config.origin, credentials: true },
      allowRequest: (request, done) =>
        done(null, request.headers.origin === config.origin),
    });
  }

  attach(server: HttpServer, sessions: RequestHandler) {
    this.io.attach(server);
    this.io.engine.use(sessions);
    this.io.use((socket, next) => {
      const req = socket.request as Request;
      if (!req.session?.user) return next(new Error('Unauthorized'));
      void socket.join([req.sessionID, 'user:' + req.session.user.email]);
      const timer = setTimeout(
        () => socket.disconnect(true),
        req.session.cookie.maxAge ?? 0,
      );
      socket.once('disconnect', () => clearTimeout(timer));
      next();
    });
  }

  revoke(email: string) {
    this.io.in('user:' + email).disconnectSockets(true);
  }
  disconnect(sessionId: string) {
    this.io.in(sessionId).disconnectSockets();
  }

  changed(type: string, id: string) {
    this.io.emit('changed', { type, id });
  }

  logsChanged() {
    this.io.emit('logs');
  }

  async beforeApplicationShutdown() {
    this.io.disconnectSockets(true);
    await this.io.close();
  }
}
