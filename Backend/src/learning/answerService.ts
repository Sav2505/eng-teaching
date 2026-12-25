import { Prisma, WordSelfAssessment } from '@prisma/client';
import type { GameType } from '@prisma/client';
import { prisma } from '../database/prisma';
import { calculateMastery, calculateNextReviewAt, type WordLearningProgress } from './learningEngine';

export interface RecordAnswerInput {
  userId: string;
  learningSessionId: string;
  wordSenseId: string;
  isCorrect: boolean;
  responseTimeMs: number;
  exerciseType: string;
  selfAssessment?: WordSelfAssessment;
  confidence?: number;
  gameSessionId?: string;
  gameType?: GameType;
}

export class LearningRequestError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'LearningRequestError';
  }
}

interface SessionCheckpoint {
  wordSenseIds: string[];
  answeredWordSenseIds: string[];
  currentIndex: number;
  correctCount: number;
  incorrectCount: number;
}

function readStringArray(value: Prisma.JsonValue | null | undefined): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

function readCheckpoint(value: Prisma.JsonValue | null): SessionCheckpoint {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { wordSenseIds: [], answeredWordSenseIds: [], currentIndex: 0, correctCount: 0, incorrectCount: 0 };
  }
  const record = value as Prisma.JsonObject;
  const strings = (input: Prisma.JsonValue | undefined) => Array.isArray(input) ? input.filter((entry): entry is string => typeof entry === 'string') : [];
  const number = (input: Prisma.JsonValue | undefined) => typeof input === 'number' ? input : 0;
  return {
    wordSenseIds: strings(record.wordSenseIds),
    answeredWordSenseIds: strings(record.answeredWordSenseIds),
    currentIndex: number(record.currentIndex),
    correctCount: number(record.correctCount),
    incorrectCount: number(record.incorrectCount),
  };
}

export async function recordLearningAnswer(input: RecordAnswerInput) {
  if (!Number.isInteger(input.responseTimeMs) || input.responseTimeMs < 0 || input.responseTimeMs > 300_000) {
    throw new LearningRequestError('Response time must be between 0 and 300000 milliseconds.', 400);
  }

  return prisma.$transaction(async (transaction) => {
    const session = await transaction.userSessionProgress.findFirst({
      where: { id: input.learningSessionId, userId: input.userId },
    });
    if (!session || session.status !== 'IN_PROGRESS') {
      throw new LearningRequestError('Learning session was not found or is already complete.', 404);
    }

    const checkpoint = readCheckpoint(session.checkpoint);
    if (!checkpoint.wordSenseIds.includes(input.wordSenseId)) {
      throw new LearningRequestError('This word is not part of the current learning session.', 400);
    }

    const existing = await transaction.userWordProgress.findUnique({
      where: { userId_wordSenseId: { userId: input.userId, wordSenseId: input.wordSenseId } },
    });
    const now = new Date();
    const assessedStatus = input.selfAssessment ?? existing?.selfAssessment ?? null;
    const nextCorrectCount = (existing?.correctCount ?? 0) + Number(input.isCorrect);
    const nextIncorrectCount = (existing?.incorrectCount ?? 0) + Number(!input.isCorrect);
    const nextAttemptCount = (existing?.attemptCount ?? 0) + 1;
    const nextSuccessStreak = input.isCorrect ? (existing?.successStreak ?? 0) + 1 : 0;
    const nextSessionCount = (existing?.sessionCount ?? 0) + Number(!checkpoint.answeredWordSenseIds.includes(input.wordSenseId));
    const successfulExerciseTypes = [...new Set([
      ...readStringArray(existing?.successfulExerciseTypes),
      ...(input.isCorrect ? [input.exerciseType] : []),
    ])];

    const progressForMastery: WordLearningProgress = {
      selfAssessment: assessedStatus,
      correctCount: nextCorrectCount,
      incorrectCount: nextIncorrectCount,
      attemptCount: nextAttemptCount,
      successStreak: nextSuccessStreak,
      sessionCount: nextSessionCount,
      mastery: existing?.mastery ?? 0,
      lastPracticedAt: now,
      nextReviewAt: existing?.nextReviewAt ?? null,
      successfulExerciseTypes,
    };
    const mastery = calculateMastery(progressForMastery);
    const nextReviewAt = calculateNextReviewAt({ selfAssessment: assessedStatus, successStreak: nextSuccessStreak, mastery }, input.isCorrect, now);

    const progress = await transaction.userWordProgress.upsert({
      where: { userId_wordSenseId: { userId: input.userId, wordSenseId: input.wordSenseId } },
      create: {
        userId: input.userId,
        wordSenseId: input.wordSenseId,
        selfAssessment: assessedStatus,
        correctCount: nextCorrectCount,
        incorrectCount: nextIncorrectCount,
        attemptCount: nextAttemptCount,
        sessionCount: nextSessionCount,
        lastPracticedAt: now,
        lastCorrectAt: input.isCorrect ? now : null,
        successStreak: nextSuccessStreak,
        confidence: input.confidence,
        successfulExerciseTypes,
        nextReviewAt,
        mastery,
      },
      update: {
        selfAssessment: assessedStatus,
        correctCount: nextCorrectCount,
        incorrectCount: nextIncorrectCount,
        attemptCount: nextAttemptCount,
        sessionCount: nextSessionCount,
        lastPracticedAt: now,
        lastCorrectAt: input.isCorrect ? now : existing?.lastCorrectAt,
        successStreak: nextSuccessStreak,
        confidence: input.confidence ?? existing?.confidence,
        successfulExerciseTypes,
        nextReviewAt,
        mastery,
      },
    });

    const updatedCheckpoint: SessionCheckpoint = {
      ...checkpoint,
      answeredWordSenseIds: [...new Set([...checkpoint.answeredWordSenseIds, input.wordSenseId])],
      currentIndex: Math.min(checkpoint.wordSenseIds.length, new Set([...checkpoint.answeredWordSenseIds, input.wordSenseId]).size),
      correctCount: checkpoint.correctCount + Number(input.isCorrect),
      incorrectCount: checkpoint.incorrectCount + Number(!input.isCorrect),
    };
    await transaction.userSessionProgress.update({
      where: { id: session.id },
      data: { checkpoint: updatedCheckpoint as unknown as Prisma.InputJsonValue },
    });

    const chapterWord = await transaction.chapterWord.findUnique({
      where: { chapterId_wordSenseId: { chapterId: session.chapterId, wordSenseId: input.wordSenseId } },
    });
    const priorExposure = await transaction.userLearningEvent.findFirst({
      where: { userId: input.userId, chapterId: session.chapterId, wordSenseId: input.wordSenseId, eventType: 'WORD_EXPOSED' },
      select: { id: true },
    });
    if (!priorExposure) {
      await transaction.userLearningEvent.create({
        data: { userId: input.userId, chapterId: session.chapterId, wordSenseId: input.wordSenseId, eventType: 'WORD_EXPOSED' },
      });
    }

    await transaction.userLearningEvent.create({
      data: {
        userId: input.userId,
        chapterId: session.chapterId,
        wordSenseId: input.wordSenseId,
        eventType: input.isCorrect ? 'ANSWER_CORRECT' : 'ANSWER_INCORRECT',
        details: {
          exerciseType: input.exerciseType,
          responseTimeMs: input.responseTimeMs,
          sessionId: session.id,
          selfAssessment: assessedStatus,
        } as Prisma.InputJsonValue,
      },
    });

    await transaction.userChapterProgress.upsert({
      where: { userId_chapterId: { userId: input.userId, chapterId: session.chapterId } },
      create: {
        userId: input.userId,
        chapterId: session.chapterId,
        startedAt: session.startedAt,
        newWordsSeen: Number(!priorExposure && chapterWord?.isNew === true),
        practiceCorrect: Number(input.isCorrect),
        practiceIncorrect: Number(!input.isCorrect),
      },
      update: {
        newWordsSeen: { increment: Number(!priorExposure && chapterWord?.isNew === true) },
        practiceCorrect: { increment: Number(input.isCorrect) },
        practiceIncorrect: { increment: Number(!input.isCorrect) },
      },
    });

    if (input.gameSessionId) {
      const game = await transaction.gameSession.findFirst({
        where: { id: input.gameSessionId, userId: input.userId, completedAt: null, learningSessionId: session.id },
      });
      if (!game || !input.gameType || game.gameType !== input.gameType) {
        throw new LearningRequestError('Game session was not found or does not match the answer.', 404);
      }
      await transaction.gameAnswer.create({
        data: {
          userId: input.userId,
          gameSessionId: game.id,
          wordSenseId: input.wordSenseId,
          isCorrect: input.isCorrect,
          responseTimeMs: input.responseTimeMs,
          attemptNumber: nextAttemptCount,
          details: { exerciseType: input.exerciseType } as Prisma.InputJsonValue,
        },
      });
      if (input.isCorrect) {
        await transaction.gameSession.update({ where: { id: game.id }, data: { score: { increment: 10 } } });
      }
    }

    return { progress, sessionId: session.id, chapterId: session.chapterId };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
