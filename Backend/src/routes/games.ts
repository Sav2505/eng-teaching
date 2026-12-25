import { GameType } from '@prisma/client';
import { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import { prisma } from '../database/prisma';
import { LearningRequestError, recordLearningAnswer } from '../learning/answerService';
import { buildGameSessionContent, createGameSession, listGames } from '../learning/gameService';
import { asyncHandler } from '../middleware/asyncHandler';

export const gamesRouter = Router();
gamesRouter.use(requireAuth);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

gamesRouter.get('/', (_request, response) => {
  response.json({ games: listGames() });
});

gamesRouter.post('/sessions', asyncHandler(async (request, response) => {
  if (!isRecord(request.body) || !isUuid(request.body.learningSessionId) || typeof request.body.gameType !== 'string') {
    response.status(400).json({ error: 'A valid learningSessionId and gameType are required.' });
    return;
  }
  const gameType = Object.values(GameType).find((value) => value === request.body.gameType);
  if (!gameType) {
    response.status(400).json({ error: 'Unknown game type.' });
    return;
  }
  response.status(201).json(await createGameSession(request.user!.id, request.body.learningSessionId, gameType));
}));

gamesRouter.get('/sessions/:gameSessionId', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.gameSessionId)) {
    response.status(400).json({ error: 'Invalid game session id.' });
    return;
  }
  response.json(await buildGameSessionContent(request.user!.id, request.params.gameSessionId));
}));

gamesRouter.post('/sessions/:gameSessionId/answer', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.gameSessionId) || !isRecord(request.body)
    || !isUuid(request.body.questionWordSenseId)
    || !isUuid(request.body.selectedWordSenseId)
    || typeof request.body.responseTimeMs !== 'number') {
    response.status(400).json({ error: 'Invalid game answer payload.' });
    return;
  }

  const game = await prisma.gameSession.findFirst({
    where: { id: request.params.gameSessionId, userId: request.user!.id, completedAt: null },
    select: { id: true, gameType: true, learningSessionId: true },
  });
  if (!game?.learningSessionId) throw new LearningRequestError('Active game session not found.', 404);

  const content = await buildGameSessionContent(request.user!.id, game.id);
  let isAllowedQuestion = false;
  let isAllowedOption = false;
  if (game.gameType === GameType.MEMORY) {
    isAllowedQuestion = content.pairs.some((pair) => pair.id === request.body.questionWordSenseId);
    isAllowedOption = content.pairs.some((pair) => pair.id === request.body.selectedWordSenseId);
  } else {
    const question = content.questions.find((item) => item.wordSenseId === request.body.questionWordSenseId);
    isAllowedQuestion = Boolean(question);
    isAllowedOption = Boolean(question?.options.some((option) => option.id === request.body.selectedWordSenseId));
  }
  if (!isAllowedQuestion || !isAllowedOption) {
    response.status(400).json({ error: 'The answer does not belong to this game round.' });
    return;
  }

  const isCorrect = request.body.questionWordSenseId === request.body.selectedWordSenseId;
  const result = await recordLearningAnswer({
    userId: request.user!.id,
    learningSessionId: game.learningSessionId,
    wordSenseId: request.body.questionWordSenseId,
    isCorrect,
    responseTimeMs: request.body.responseTimeMs,
    exerciseType: game.gameType,
    gameSessionId: game.id,
    gameType: game.gameType,
  });
  response.json({ isCorrect, ...result });
}));

gamesRouter.post('/sessions/:gameSessionId/complete', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.gameSessionId)) {
    response.status(400).json({ error: 'Invalid game session id.' });
    return;
  }
  const game = await prisma.gameSession.findFirst({ where: { id: request.params.gameSessionId, userId: request.user!.id } });
  if (!game) {
    response.status(404).json({ error: 'Game session not found.' });
    return;
  }
  if (game.completedAt) {
    response.status(409).json({ error: 'Game session is already complete.' });
    return;
  }
  const completed = await prisma.gameSession.update({ where: { id: game.id }, data: { completedAt: new Date() } });
  const answerCount = await prisma.gameAnswer.count({ where: { gameSessionId: game.id } });
  response.json({ gameSessionId: completed.id, score: completed.score, answerCount, completedAt: completed.completedAt });
}));
