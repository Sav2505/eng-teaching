import type { RequestHandler } from 'express';
import type {} from '../types/express';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';
import { hashToken, sessionCookieName } from './session';

export const requireAuth = asyncHandler(async (request, response, next) => {
  const token = request.cookies?.[sessionCookieName];
  if (typeof token !== 'string' || token.length < 32) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const session = await prisma.authSession.findFirst({
    where: {
      tokenHash: hashToken(token),
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { user: true },
  });

  if (!session) {
    response.clearCookie(sessionCookieName, { path: '/' });
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  request.user = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
  };
  request.authSessionId = session.id;
  next();
});

export function requireRole(role: 'ADMIN' | 'USER'): RequestHandler {
  return (request, response, next) => {
    if (!request.user) {
      response.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (request.user.role !== role && request.user.role !== 'ADMIN') {
      response.status(403).json({ error: 'Insufficient permissions.' });
      return;
    }

    next();
  };
}
