import { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';

export const chaptersRouter = Router();
chaptersRouter.use(requireAuth);

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

chaptersRouter.get('/', asyncHandler(async (request, response) => {
  const levels = await prisma.level.findMany({
    where: { isActive: true },
    include: {
      chapters: {
        where: { status: 'PUBLISHED', isEnabled: true },
        include: {
          _count: { select: { words: true } },
          userProgress: {
            where: { userId: request.user!.id },
            select: { startedAt: true, completedAt: true, newWordsSeen: true, mastery: true },
          },
        },
        orderBy: { sortOrder: 'asc' },
      },
    },
    orderBy: { sortOrder: 'asc' },
  });
  response.json({ levels });
}));

chaptersRouter.get('/:chapterId', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.chapterId)) {
    response.status(400).json({ error: 'Invalid chapter id.' });
    return;
  }
  const chapter = await prisma.chapter.findFirst({
    where: { id: request.params.chapterId, status: 'PUBLISHED', isEnabled: true },
    include: {
      level: true,
      words: {
        orderBy: { sortOrder: 'asc' },
        include: {
          wordSense: {
            include: {
              word: true,
              progress: { where: { userId: request.user!.id } },
            },
          },
        },
      },
      sentences: {
        orderBy: { createdAt: 'asc' },
        include: { wordLinks: { include: { wordSense: { include: { word: true } } } } },
      },
      phrases: { orderBy: { sortOrder: 'asc' }, include: { phrase: true } },
      userProgress: { where: { userId: request.user!.id } },
    },
  });
  if (!chapter) {
    response.status(404).json({ error: 'Chapter not found.' });
    return;
  }
  response.json({ chapter });
}));

chaptersRouter.get('/:chapterId/sessions', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.chapterId)) {
    response.status(400).json({ error: 'Invalid chapter id.' });
    return;
  }
  const sessions = await prisma.userSessionProgress.findMany({
    where: { userId: request.user!.id, chapterId: request.params.chapterId },
    include: {
      games: {
        where: { completedAt: null },
        select: { id: true, gameType: true, score: true, startedAt: true },
      },
    },
    orderBy: { sessionNo: 'desc' },
    take: 20,
  });
  response.json({ sessions });
}));

chaptersRouter.get('/:chapterId/progress', asyncHandler(async (request, response) => {
  if (!isUuid(request.params.chapterId)) {
    response.status(400).json({ error: 'Invalid chapter id.' });
    return;
  }
  const progress = await prisma.userChapterProgress.findUnique({
    where: { userId_chapterId: { userId: request.user!.id, chapterId: request.params.chapterId } },
  });
  response.json({ progress });
}));
