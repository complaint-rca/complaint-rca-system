import { Injectable, OnModuleDestroy } from '@nestjs/common';
import pgSession from 'connect-pg-simple';
import session from 'express-session';
import { promisify } from 'node:util';
import type { ClientRequest, User } from '../common/request';
import { RealtimeService } from '../realtime/realtime.service';
import { AppConfig } from '../config/app.config';

const SESSION_LIFETIME = 8 * 60 * 60 * 1000;

@Injectable()
export class SessionService implements OnModuleDestroy {
  private readonly store: pgSession.PGStore;
  readonly middleware: ReturnType<typeof session>;

  constructor(
    config: AppConfig,
    private readonly realtime: RealtimeService,
  ) {
    const Store = pgSession(session);
    this.store = new Store({ conString: config.databaseUrl });
    this.middleware = session({
      name: 'rca.sid',
      secret: config.sessionSecret,
      saveUninitialized: false,
      resave: false,
      store: this.store,
      cookie: {
        httpOnly: true,
        sameSite: 'strict',
        secure: !config.demo,
        maxAge: SESSION_LIFETIME,
      },
    });
  }

  async start(req: ClientRequest, user: User) {
    const previousId = req.sessionID;
    await promisify(req.session.regenerate.bind(req.session))();
    this.realtime.disconnect(previousId);
    req.session.user = user;
  }

  async end(req: ClientRequest) {
    const id = req.sessionID;
    await promisify(req.session.destroy.bind(req.session))();
    this.realtime.disconnect(id);
  }

  onModuleDestroy() {
    this.store.close();
  }
}
