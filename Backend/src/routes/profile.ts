import { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';

export const profileRouter = Router();
profileRouter.use(requireAuth);

const studyModes = new Set(['CARDS', 'GAMES', 'MIXED']);
const dailyGoalOptions = new Set([5, 10, 15, 20, 30, 45, 60]);

profileRouter.get('/', asyncHandler(async (request, response) => {
  const profile = await prisma.user.findUnique({
    where: { id: request.user!.id },
    select: { id: true, email: true, name: true, role: true, dailyGoalMinutes: true, preferredStudyMode: true, createdAt: true },
  });
  if (!profile) {
    response.status(404).json({ error: 'Profile not found.' });
    return;
  }
  response.json({ profile });
}));

profileRouter.patch('/preferences', asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    response.status(400).json({ error: 'Invalid preference update.' });
    return;
  }
  const values = body as Record<string, unknown>;
  const data: { dailyGoalMinutes?: number; preferredStudyMode?: string } = {};
  if (values.dailyGoalMinutes !== undefined) {
    if (typeof values.dailyGoalMinutes !== 'number' || !dailyGoalOptions.has(values.dailyGoalMinutes)) {
      response.status(400).json({ error: 'Daily goal must be one of 5, 10, 15, 20, 30, 45, or 60 minutes.' });
      return;
    }
    data.dailyGoalMinutes = values.dailyGoalMinutes;
  }
  if (values.preferredStudyMode !== undefined) {
    if (typeof values.preferredStudyMode !== 'string' || !studyModes.has(values.preferredStudyMode)) {
      response.status(400).json({ error: 'Study mode must be CARDS, GAMES, or MIXED.' });
      return;
    }
    data.preferredStudyMode = values.preferredStudyMode;
  }
  if (Object.keys(data).length === 0) {
    response.status(400).json({ error: 'Provide at least one supported preference.' });
    return;
  }

  const profile = await prisma.user.update({
    where: { id: request.user!.id },
    data,
    select: { id: true, email: true, name: true, role: true, dailyGoalMinutes: true, preferredStudyMode: true },
  });
  response.json({ profile });
}));
