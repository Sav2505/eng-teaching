import { GameType, WordSelfAssessment } from '@prisma/client';
import { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';
import { recordLearningAnswer, LearningRequestError } from '../learning/answerService';
import { completeLearningSession, getLearningSession, startLearningSession, type SessionMode } from '../learning/sessionService';

export const learningRouter = Router();
learningRouter.use(requireAuth);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

learningRouter.get('/overview', asyncHandler(async (request, response) => {
  const userId = request.user!.id;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const [chapters, wordsLearned, wordsDue, recentEvents, sessionCount, profile, todayEvents] = await Promise.all([
    prisma.chapter.findMany({
      where: { status: 'PUBLISHED', isEnabled: true, level: { isActive: true } },
      include: {
        level: true,
        _count: { select: { words: true } },
        userProgress: { where: { userId }, take: 1 },
      },
      orderBy: [{ level: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
    }),
    prisma.userWordProgress.count({ where: { userId, attemptCount: { gt: 0 } } }),
    prisma.userWordProgress.count({ where: { userId, nextReviewAt: { lte: new Date() } } }),
    prisma.userLearningEvent.findMany({ where: { userId, createdAt: { gte: new Date(Date.now() - 45 * 86_400_000) } }, orderBy: { createdAt: 'desc' }, select: { createdAt: true }, take: 100 }),
    prisma.userSessionProgress.count({ where: { userId, status: 'COMPLETED' } }),
    prisma.user.findUnique({ where: { id: userId }, select: { dailyGoalMinutes: true } }),
    prisma.userLearningEvent.findMany({ where: { userId, createdAt: { gte: todayStart } }, select: { details: true } }),
  ]);
  const currentChapter = chapters.find((chapter) => !chapter.userProgress[0]?.completedAt) ?? chapters[0] ?? null;
  const uniqueDays = new Set(recentEvents.map((event) => event.createdAt.toISOString().slice(0, 10)));
  let streak = 0;
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  if (!uniqueDays.has(day.toISOString().slice(0, 10))) day.setUTCDate(day.getUTCDate() - 1);
  while (uniqueDays.has(day.toISOString().slice(0, 10))) {
    streak += 1;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  response.json({
    currentChapter,
    totalChapters: chapters.length,
    completedChapters: chapters.filter((chapter) => Boolean(chapter.userProgress[0]?.completedAt)).length,
    wordsLearned,
    wordsDue,
    completedSessions: sessionCount,
    streak,
    dailyGoalMinutes: profile?.dailyGoalMinutes ?? 10,
    todayMinutes: Math.floor(todayEvents.reduce((total, event) => {
      const details = event.details;
      if (typeof details !== 'object' || details === null || Array.isArray(details)) return total;
      const responseTimeMs = (details as Record<string, unknown>).responseTimeMs;
      return total + (typeof responseTimeMs === 'number' ? responseTimeMs : 0);
    }, 0) / 60_000),
  });
}));

learningRouter.post('/sessions', asyncHandler(async (request, response) => {
  if (!isRecord(request.body) || !isUuid(request.body.chapterId)) {
    response.status(400).json({ error: 'A valid chapterId is required.' });
    return;
  }
  const mode = request.body.mode;
  if (mode !== 'CARDS' && mode !== 'GAMES' && mode !== 'MIXED') {
    response.status(400).json({ error: 'Mode must be CARDS, GAMES, or MIXED.' });
    return;
  }
  const requestedSize = request.body.size;
  if (requestedSize !== undefined && typeof requestedSize !== 'number') {
    response.status(400).json({ error: 'Session size must be numeric.' });
    return;
  }
  const result = await startLearningSession({
    userId: request.user!.id,
    chapterId: request.body.chapterId,
    mode: mode as SessionMode,
    requestedSize: requestedSize as number | undefined,
  });
  response.status(201).json(result);
}));

learningRouter.get('/sessions/:sessionId', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.sessionId)) {
    response.status(400).json({ error: 'Invalid session id.' });
    return;
  }
  response.json(await getLearningSession(request.user!.id, request.params.sessionId));
}));

learningRouter.post('/sessions/:sessionId/complete', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.sessionId)) {
    response.status(400).json({ error: 'Invalid session id.' });
    return;
  }
  response.json(await completeLearningSession(request.user!.id, request.params.sessionId));
}));

learningRouter.post('/answer', asyncHandler(async (request, response) => {
  if (!isRecord(request.body)
    || !isUuid(request.body.sessionId)
    || !isUuid(request.body.wordSenseId)
    || typeof request.body.isCorrect !== 'boolean'
    || typeof request.body.responseTimeMs !== 'number'
    || typeof request.body.exerciseType !== 'string'
    || request.body.exerciseType.length > 40) {
    response.status(400).json({ error: 'Invalid answer payload.' });
    return;
  }
  const assessmentValues: Record<string, WordSelfAssessment> = {
    KNOWN: WordSelfAssessment.KNOWN,
    MEDIUM: WordSelfAssessment.MEDIUM,
    UNKNOWN: WordSelfAssessment.UNKNOWN,
  };
  const assessment = request.body.selfAssessment === undefined
    ? undefined
    : typeof request.body.selfAssessment === 'string' ? assessmentValues[request.body.selfAssessment] : undefined;
  if (request.body.selfAssessment !== undefined && !assessment) {
    response.status(400).json({ error: 'Invalid selfAssessment value.' });
    return;
  }
  const confidence = request.body.confidence;
  if (confidence !== undefined && (typeof confidence !== 'number' || !Number.isInteger(confidence) || confidence < 1 || confidence > 5)) {
    response.status(400).json({ error: 'Confidence must be an integer from 1 to 5.' });
    return;
  }

  const gameType = typeof request.body.gameType === 'string'
    ? Object.values(GameType).find((value) => value === request.body.gameType)
    : undefined;
  if (request.body.gameType !== undefined && !gameType) {
    response.status(400).json({ error: 'Unknown game type.' });
    return;
  }

  const result = await recordLearningAnswer({
    userId: request.user!.id,
    learningSessionId: request.body.sessionId,
    wordSenseId: request.body.wordSenseId,
    isCorrect: request.body.isCorrect,
    responseTimeMs: request.body.responseTimeMs,
    exerciseType: request.body.exerciseType,
    selfAssessment: assessment,
    confidence: confidence as number | undefined,
    gameSessionId: isUuid(request.body.gameSessionId) ? request.body.gameSessionId : undefined,
    gameType,
  });
  response.json(result);
}));
