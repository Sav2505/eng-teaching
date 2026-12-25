import { LearningSessionStatus, Prisma } from '@prisma/client';
import type { ChapterPackage } from '@english-learning/shared/interfaces/content/chapter';
import { prisma } from '../database/prisma';
import { LearningRequestError } from './answerService';
import {
  calculatePriority,
  defaultSessionSize,
  selectPracticeWords,
  type PracticeWordCandidate,
  type WordLearningProgress,
} from './learningEngine';

export type SessionMode = 'CARDS' | 'GAMES' | 'MIXED';

function toLearningProgress(progress: {
  selfAssessment: 'KNOWN' | 'MEDIUM' | 'UNKNOWN' | null;
  correctCount: number;
  incorrectCount: number;
  attemptCount: number;
  successStreak: number;
  sessionCount: number;
  mastery: number;
  lastPracticedAt: Date | null;
  nextReviewAt: Date | null;
  successfulExerciseTypes: Prisma.JsonValue;
} | null): WordLearningProgress | null {
  if (!progress) return null;
  return {
    ...progress,
    successfulExerciseTypes: Array.isArray(progress.successfulExerciseTypes)
      ? progress.successfulExerciseTypes.filter((value): value is string => typeof value === 'string')
      : [],
  };
}

export async function startLearningSession(input: {
  userId: string;
  chapterId: string;
  mode: SessionMode;
  requestedSize?: number;
}) {
  const chapters = await prisma.chapter.findMany({
    where: { status: 'PUBLISHED', isEnabled: true, level: { isActive: true } },
    include: { level: true },
    orderBy: [{ level: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
  });
  const currentChapter = chapters.find((chapter) => chapter.id === input.chapterId);
  if (!currentChapter) throw new LearningRequestError('Chapter is not available.', 404);
  const currentChapterIndex = chapters.findIndex((chapter) => chapter.id === currentChapter.id);
  if (currentChapterIndex > 0) {
    const previousChapter = chapters[currentChapterIndex - 1];
    const previousProgress = await prisma.userChapterProgress.findUnique({
      where: { userId_chapterId: { userId: input.userId, chapterId: previousChapter.id } },
      select: { completedAt: true },
    });
    if (!previousProgress?.completedAt) {
      throw new LearningRequestError('Complete the previous chapter before starting this one.', 403);
    }
  }

  const eligibleChapters = chapters.filter((chapter) =>
    chapter.level.sortOrder < currentChapter.level.sortOrder
    || (chapter.levelId === currentChapter.levelId && chapter.sortOrder <= currentChapter.sortOrder),
  );
  const eligibleChapterIds = eligibleChapters.map((chapter) => chapter.id);
  const links = await prisma.chapterWord.findMany({
    where: { chapterId: { in: eligibleChapterIds } },
    include: {
      chapter: { include: { level: true } },
      wordSense: {
        include: {
          word: true,
          progress: { where: { userId: input.userId } },
        },
      },
    },
    orderBy: [{ chapter: { level: { sortOrder: 'asc' } } }, { chapter: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
  });

  const candidateBySense = new Map<string, PracticeWordCandidate>();
  for (const link of links) {
    const sense = link.wordSense;
    const previousCandidate = candidateBySense.get(sense.id);
    const progress = toLearningProgress(sense.progress[0] ?? null);
    const candidate: PracticeWordCandidate = {
      id: sense.id,
      chapterId: link.chapterId,
      isNew: link.isNew,
      difficulty: sense.difficulty,
      progress,
    };
    if (!previousCandidate || link.chapterId === currentChapter.id) {
      candidateBySense.set(sense.id, candidate);
    }
  }

  const candidates = [...candidateBySense.values()];
  const newWords = candidates.filter((candidate) => candidate.chapterId === currentChapter.id && candidate.isNew);
  const averageDifficulty = newWords.length > 0
    ? newWords.reduce((sum, word) => sum + word.difficulty, 0) / newWords.length
    : 1;
  const defaultSize = defaultSessionSize(newWords.length, averageDifficulty);
  const sessionSize = input.requestedSize ?? defaultSize;
  if (!Number.isInteger(sessionSize) || sessionSize < 1 || sessionSize > 20) {
    throw new LearningRequestError('Session size must be an integer between 1 and 20.', 400);
  }
  const selectedWords = selectPracticeWords(candidates, currentChapter.id, sessionSize, new Date());
  if (selectedWords.length === 0) throw new LearningRequestError('No available vocabulary for this session.', 409);

  const maxSession = await prisma.userSessionProgress.aggregate({
    where: { userId: input.userId, chapterId: input.chapterId },
    _max: { sessionNo: true },
  });
  const sessionNo = (maxSession._max.sessionNo ?? 0) + 1;
  const checkpoint = {
    wordSenseIds: selectedWords.map((word) => word.id),
    answeredWordSenseIds: [],
    currentIndex: 0,
    correctCount: 0,
    incorrectCount: 0,
  } satisfies Prisma.InputJsonObject;

  const session = await prisma.$transaction(async (transaction) => {
    const createdSession = await transaction.userSessionProgress.create({
      data: {
        userId: input.userId,
        chapterId: input.chapterId,
        sessionNo,
        mode: input.mode,
        status: LearningSessionStatus.IN_PROGRESS,
        checkpoint,
      },
    });
    await transaction.userChapterProgress.upsert({
      where: { userId_chapterId: { userId: input.userId, chapterId: input.chapterId } },
      create: { userId: input.userId, chapterId: input.chapterId, startedAt: new Date() },
      update: { startedAt: new Date() },
    });
    return createdSession;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  const selectedById = new Map(selectedWords.map((word) => [word.id, word]));
  const details = links
    .filter((link) => selectedById.has(link.wordSenseId))
    .reduce((map, link) => {
      if (!map.has(link.wordSenseId)) map.set(link.wordSenseId, link.wordSense);
      return map;
    }, new Map<string, (typeof links)[number]['wordSense']>());
  return {
    session,
    chapter: { id: currentChapter.id, number: currentChapter.number, name: currentChapter.name, level: currentChapter.level.name },
    words: selectedWords
      .sort((left, right) => calculatePriority(right, new Date()) - calculatePriority(left, new Date()))
      .map((candidate) => {
        const sense = details.get(candidate.id)!;
        return {
          id: sense.id,
          word: sense.word.lemma,
          translation: sense.translation,
          partOfSpeech: sense.partOfSpeech,
          exampleSentence: sense.exampleSentence,
          exampleTranslation: sense.exampleTranslation,
          pronunciation: sense.pronunciation,
          difficulty: sense.difficulty,
        };
      }),
  };
}

export async function getLearningSession(userId: string, sessionId: string) {
  const session = await prisma.userSessionProgress.findFirst({
    where: { id: sessionId, userId },
    include: { chapter: { include: { level: true } } },
  });
  if (!session) throw new LearningRequestError('Learning session not found.', 404);
  const checkpoint = session.checkpoint as Prisma.JsonObject | null;
  const wordSenseIds = Array.isArray(checkpoint?.wordSenseIds)
    ? checkpoint.wordSenseIds.filter((value): value is string => typeof value === 'string')
    : [];
  const wordSenses = await prisma.wordSense.findMany({ where: { id: { in: wordSenseIds } }, include: { word: true } });
  const byId = new Map(wordSenses.map((sense) => [sense.id, sense]));
  return {
    session,
    chapter: session.chapter,
    words: wordSenseIds.flatMap((id) => {
      const sense = byId.get(id);
      return sense ? [{
        id: sense.id,
        word: sense.word.lemma,
        translation: sense.translation,
        partOfSpeech: sense.partOfSpeech,
        exampleSentence: sense.exampleSentence,
        exampleTranslation: sense.exampleTranslation,
        pronunciation: sense.pronunciation,
        difficulty: sense.difficulty,
      }] : [];
    }),
  };
}

export async function completeLearningSession(userId: string, sessionId: string) {
  const session = await prisma.userSessionProgress.findFirst({ where: { id: sessionId, userId } });
  if (!session) throw new LearningRequestError('Learning session not found.', 404);
  if (session.status === LearningSessionStatus.COMPLETED) {
    throw new LearningRequestError('Learning session is already complete.', 409);
  }

  await prisma.userSessionProgress.update({
    where: { id: session.id },
    data: { status: LearningSessionStatus.COMPLETED, completedAt: new Date() },
  });

  const [chapter, newWordLinks, completedSessions, progressRows, chapterProgress] = await Promise.all([
    prisma.chapter.findUnique({ where: { id: session.chapterId }, select: { id: true, name: true, number: true } }),
    prisma.chapterWord.findMany({ where: { chapterId: session.chapterId, isNew: true }, select: { wordSenseId: true } }),
    prisma.userSessionProgress.count({ where: { userId, chapterId: session.chapterId, status: LearningSessionStatus.COMPLETED } }),
    prisma.userWordProgress.findMany({ where: { userId, wordSenseId: { in: (await prisma.chapterWord.findMany({ where: { chapterId: session.chapterId, isNew: true }, select: { wordSenseId: true } })).map((word) => word.wordSenseId) } } }),
    prisma.userChapterProgress.findUnique({ where: { userId_chapterId: { userId, chapterId: session.chapterId } } }),
  ]);
  const masteredWords = progressRows.filter((progress) => progress.mastery >= 0.75 && progress.attemptCount >= 4 && progress.sessionCount >= 2).length;
  const requiredMasteredWords = Math.ceil(newWordLinks.length * 0.8);
  const requiredSessions = Math.max(2, Math.ceil(newWordLinks.length / 12));
  const chapterCompleted = newWordLinks.length > 0
    && (chapterProgress?.newWordsSeen ?? 0) >= newWordLinks.length
    && masteredWords >= requiredMasteredWords
    && completedSessions >= requiredSessions;

  if (chapterCompleted) {
    await prisma.userChapterProgress.update({
      where: { userId_chapterId: { userId, chapterId: session.chapterId } },
      data: { completedAt: new Date(), mastery: masteredWords / newWordLinks.length },
    });
  }

  const checkpoint = session.checkpoint as { correctCount?: number; incorrectCount?: number } | null;
  return {
    chapter,
    sessionId,
    chapterCompleted,
    completedSessions,
    newWordsTotal: newWordLinks.length,
    newWordsSeen: chapterProgress?.newWordsSeen ?? 0,
    masteredWords,
    correctAnswers: checkpoint?.correctCount ?? 0,
    incorrectAnswers: checkpoint?.incorrectCount ?? 0,
    wordsToReview: progressRows.filter((progress) => progress.mastery < 0.7).length,
  };
}
