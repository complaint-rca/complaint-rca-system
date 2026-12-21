import type { Request } from 'express';

export type User = {
  email: string;
  name: string;
  role: 'AGENT' | 'OWNER' | 'ADMIN';
};

declare module 'express-session' {
  interface SessionData {
    user?: User;
  }
}

export type ClientRequest = Request & { requestId: string };
export type AuthenticatedRequest = ClientRequest & { session: { user: User } };
