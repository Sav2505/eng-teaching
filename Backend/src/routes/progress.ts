import { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';

export const progressRouter = Router();
progressRouter.use(requireAuth);

progressRouter.get('/overview', asyncHandler(async (request, response) => {
  const userId = request.user!.id;
  const [wordStats, chapterStats, dueWords, correctAnswers, totalAnswers] = await Promise.all([
    prisma.userWordProgress.aggregate({ where: { userId }, _count: { _all: true }, _avg: { mastery: true } }),
    prisma.userChapterProgress.findMany({ where: { userId }, select: { completedAt: true, mastery: true } }),
    prisma.userWordProgress.count({ where: { userId, nextReviewAt: { lte: new Date() } } }),
    prisma.gameAnswer.count({ where: { userId, isCorrect: true } }),
    prisma.gameAnswer.count({ where: { userId } }),
  ]);
  response.json({
    wordsTracked: wordStats._count._all,
    averageMastery: wordStats._avg.mastery ?? 0,
    dueWords,
    completedChapters: chapterStats.filter((chapter) => Boolean(chapter.completedAt)).length,
    chapterProgress: chapterStats,
    gameAccuracy: totalAnswers === 0 ? 0 : correctAnswers / totalAnswers,
    gameAnswers: totalAnswers,
  });
}));

progressRouter.get('/chapters', asyncHandler(async (request, response) => {
  const chapters = await prisma.userChapterProgress.findMany({
    where: { userId: request.user!.id },
    include: { chapter: { include: { level: true, _count: { select: { words: true } } } } },
    orderBy: { updatedAt: 'desc' },
  });
  response.json({ chapters });
}));

progressRouter.get('/words', asyncHandler(async (request, response) => {
  const words = await prisma.userWordProgress.findMany({
    where: { userId: request.user!.id },
    include: { wordSense: { include: { word: true } } },
    orderBy: [{ mastery: 'asc' }, { incorrectCount: 'desc' }],
    take: 20,
  });
  response.json({ words });
}));
