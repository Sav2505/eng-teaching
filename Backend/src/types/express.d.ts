import type { AuthenticatedUser } from '@english-learning/shared/interfaces/auth';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authSessionId?: string;
    }
  }
}

export {};
