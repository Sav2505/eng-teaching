import { WordSelfAssessment } from '@prisma/client';
import { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';

export const vocabularyRouter = Router();
vocabularyRouter.use(requireAuth);

const statusValues: Record<string, WordSelfAssessment> = {
  KNOWN: WordSelfAssessment.KNOWN,
  MEDIUM: WordSelfAssessment.MEDIUM,
  UNKNOWN: WordSelfAssessment.UNKNOWN,
};

function parseLimit(value: unknown): number {
  const limit = typeof value === 'string' ? Number(value) : 50;
  return Number.isInteger(limit) ? Math.min(100, Math.max(1, limit)) : 50;
}

vocabularyRouter.get('/due', asyncHandler(async (request, response) => {
  const words = await prisma.userWordProgress.findMany({
    where: { userId: request.user!.id, nextReviewAt: { lte: new Date() } },
    include: { wordSense: { include: { word: true, chapterLinks: { include: { chapter: { include: { level: true } } } } } } },
    orderBy: [{ nextReviewAt: 'asc' }, { mastery: 'asc' }],
    take: parseLimit(request.query.limit),
  });
  response.json({ words });
}));

vocabularyRouter.get('/', asyncHandler(async (request, response) => {
  const search = typeof request.query.search === 'string' ? request.query.search.trim().slice(0, 100) : '';
  const normalizedSearch = search.normalize('NFKC').toLocaleLowerCase('en-US');
  const status = typeof request.query.status === 'string' ? statusValues[request.query.status.toUpperCase()] : undefined;
  if (request.query.status && !status) {
    response.status(400).json({ error: 'Status must be KNOWN, MEDIUM, or UNKNOWN.' });
    return;
  }
  const wordSenses = await prisma.wordSense.findMany({
    where: {
      chapterLinks: { some: { chapter: { status: 'PUBLISHED', isEnabled: true, level: { isActive: true } } } },
      ...(status ? { progress: { some: { userId: request.user!.id, selfAssessment: status } } } : {}),
      ...(search ? {
        OR: [
          { word: { normalizedLemma: { contains: normalizedSearch } } },
          { translation: { contains: search } },
        ],
      } : {}),
    },
    include: {
      word: true,
      chapterLinks: { where: { chapter: { status: 'PUBLISHED', isEnabled: true } }, include: { chapter: { include: { level: true } } } },
      progress: { where: { userId: request.user!.id } },
    },
    orderBy: [{ word: { lemma: 'asc' } }, { translation: 'asc' }],
    take: parseLimit(request.query.limit),
  });
  const words = wordSenses.map((wordSense) => {
    const progress = wordSense.progress[0];
    return {
      wordSenseId: wordSense.id,
      selfAssessment: progress?.selfAssessment ?? null,
      mastery: progress?.mastery ?? 0,
      nextReviewAt: progress?.nextReviewAt ?? null,
      wordSense: {
        word: wordSense.word,
        translation: wordSense.translation,
        partOfSpeech: wordSense.partOfSpeech,
        exampleSentence: wordSense.exampleSentence,
        chapterLinks: wordSense.chapterLinks,
      },
    };
  });
  response.json({ words });
}));

vocabularyRouter.patch('/:wordSenseId/progress', asyncHandler(async (request, response) => {
  const wordSenseId = request.params.wordSenseId;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(wordSenseId)) {
    response.status(400).json({ error: 'Invalid word id.' });
    return;
  }
  const body: unknown = request.body;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    response.status(400).json({ error: 'Invalid progress update.' });
    return;
  }
  const values = body as Record<string, unknown>;
  const status = typeof values.selfAssessment === 'string' ? statusValues[values.selfAssessment.toUpperCase()] : undefined;
  const confidence = values.confidence;
  if (!status || (confidence !== undefined && (typeof confidence !== 'number' || !Number.isInteger(confidence) || confidence < 1 || confidence > 5))) {
    response.status(400).json({ error: 'A valid selfAssessment and optional confidence from 1 to 5 are required.' });
    return;
  }

  const wordSense = await prisma.wordSense.findUnique({ where: { id: wordSenseId }, select: { id: true } });
  if (!wordSense) {
    response.status(404).json({ error: 'Word not found.' });
    return;
  }
  const nextReviewAt = status === WordSelfAssessment.UNKNOWN
    ? new Date(Date.now() + 30 * 60_000)
    : status === WordSelfAssessment.MEDIUM
      ? new Date(Date.now() + 24 * 60 * 60_000)
      : new Date(Date.now() + 3 * 24 * 60 * 60_000);
  const progress = await prisma.userWordProgress.upsert({
    where: { userId_wordSenseId: { userId: request.user!.id, wordSenseId } },
    create: { userId: request.user!.id, wordSenseId, selfAssessment: status, confidence: confidence as number | undefined, nextReviewAt },
    update: { selfAssessment: status, confidence: confidence as number | undefined, nextReviewAt },
  });
  await prisma.userLearningEvent.create({
    data: { userId: request.user!.id, wordSenseId, eventType: 'SELF_ASSESSMENT', details: { selfAssessment: status } },
  });
  response.json({ progress });
}));
