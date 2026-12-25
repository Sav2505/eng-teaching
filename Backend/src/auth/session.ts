import { createHash, randomBytes } from 'node:crypto';
import { environment } from '../config/environment';
import { prisma } from '../database/prisma';

export const sessionCookieName = 'english_learning_session';
export const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;

export function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createAuthSession(userId: string): Promise<string> {
  const token = createOpaqueToken();
  await prisma.authSession.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + sessionLifetimeMs),
    },
  });
  return token;
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: environment.cookieSecure,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: sessionLifetimeMs,
};
