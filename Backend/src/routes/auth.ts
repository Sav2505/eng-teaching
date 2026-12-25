import { UserRole } from '@prisma/client';
import { Router, type Response } from 'express';
import { hashPassword, verifyPassword } from '../auth/password';
import { requireAuth } from '../auth/middleware';
import { createAuthSession, hashToken, sessionCookieName, sessionCookieOptions } from '../auth/session';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';

export const authRouter = Router();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizedEmail(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const email = value.trim().toLowerCase();
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return undefined;
  return email;
}

function setSessionCookie(response: Response, token: string) {
  response.cookie(sessionCookieName, token, sessionCookieOptions);
}

authRouter.post('/login', asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body)) {
    response.status(400).json({ error: 'Invalid request.' });
    return;
  }

  const email = normalizedEmail(body.email);
  const password = body.password;
  if (!email || typeof password !== 'string' || password.length < 1 || password.length > 256) {
    response.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    response.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = await createAuthSession(user.id);
  setSessionCookie(response, token);
  response.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
}));

authRouter.post('/accept-invitation', asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body)) {
    response.status(400).json({ error: 'Invalid request.' });
    return;
  }

  const token = body.token;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const password = body.password;
  if (typeof token !== 'string' || token.length < 32 || name.length < 2 || name.length > 120 || typeof password !== 'string' || password.length < 12 || password.length > 256) {
    response.status(400).json({ error: 'A valid invitation, name, and password of at least 12 characters are required.' });
    return;
  }

  const tokenHash = hashToken(token);
  const invitation = await prisma.userInvitation.findUnique({ where: { tokenHash } });
  if (!invitation || invitation.acceptedAt || invitation.expiresAt <= new Date()) {
    response.status(400).json({ error: 'This invitation is invalid or has expired.' });
    return;
  }

  const existingUser = await prisma.user.findUnique({ where: { email: invitation.email } });
  if (existingUser) {
    response.status(409).json({ error: 'An account already exists for this invitation.' });
    return;
  }

  const user = await prisma.$transaction(async (transaction) => {
    const createdUser = await transaction.user.create({
      data: {
        email: invitation.email,
        name,
        passwordHash: await hashPassword(password),
        role: invitation.role,
      },
    });
    await transaction.userInvitation.update({
      where: { id: invitation.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    return createdUser;
  });

  const sessionToken = await createAuthSession(user.id);
  setSessionCookie(response, sessionToken);
  response.status(201).json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
}));

authRouter.post('/logout', asyncHandler(async (request, response) => {
  const token = request.cookies?.[sessionCookieName];
  if (typeof token === 'string') {
    await prisma.authSession.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  response.clearCookie(sessionCookieName, { ...sessionCookieOptions, maxAge: undefined });
  response.status(204).end();
}));

authRouter.get('/me', requireAuth, (request, response) => {
  response.json({ user: request.user });
});
