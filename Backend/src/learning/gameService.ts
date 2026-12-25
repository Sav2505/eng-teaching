import { GameType } from '@prisma/client';
import { prisma } from '../database/prisma';
import { LearningRequestError } from './answerService';
import { buildGameOptions, type GameChoice } from './gameEngine';

const gameCatalog = [
  { type: GameType.MEMORY, name: 'Memory', description: 'Match English words with their Hebrew meanings.' },
  { type: GameType.TARGET_SHOOTING, name: 'Target Shooting', description: 'Choose the correct meaning among moving targets.' },
  { type: GameType.BASKETBALL, name: 'Basketball', description: 'Shoot the ball into the basket with the correct meaning.' },
  { type: GameType.SENTENCE_COMPLETION, name: 'Sentence Completion', description: 'Fill a missing word using chapter sentences.' },
];

function sessionWordIds(checkpoint: unknown): string[] {
  if (typeof checkpoint !== 'object' || checkpoint === null || Array.isArray(checkpoint)) return [];
  const values = (checkpoint as Record<string, unknown>).wordSenseIds;
  return Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : [];
}

function hideMissingWord(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sentence.replace(new RegExp(`\\b${escaped}\\b`, 'i'), '______');
}

function publicOptions(correctChoice: GameChoice, choices: GameChoice[]) {
  return buildGameOptions(correctChoice, choices).map(({ id, translation }) => ({ id, translation }));
}

export function listGames() {
  return gameCatalog;
}

export async function buildGameSessionContent(userId: string, gameSessionId: string) {
  const gameSession = await prisma.gameSession.findFirst({
    where: { id: gameSessionId, userId },
    include: {
      learningSession: { include: { chapter: true } },
      answers: { select: { wordSenseId: true, isCorrect: true } },
    },
  });
  if (!gameSession || !gameSession.learningSession) throw new LearningRequestError('Game session not found.', 404);

  const ids = sessionWordIds(gameSession.learningSession.checkpoint);
  if (ids.length === 0) throw new LearningRequestError('Learning session has no selected vocabulary.', 409);

  const [sessionSenses, chapterSenses] = await Promise.all([
    prisma.wordSense.findMany({ where: { id: { in: ids } }, include: { word: true } }),
    prisma.wordSense.findMany({
      where: {
        chapterLinks: { some: { chapterId: gameSession.learningSession.chapterId } },
        id: { notIn: ids },
      },
      include: { word: true, progress: { where: { userId } } },
      take: 50,
    }),
  ]);
  const sensesById = new Map(sessionSenses.map((sense) => [sense.id, sense]));
  const orderedSenses = ids.flatMap((id) => {
    const sense = sensesById.get(id);
    return sense ? [sense] : [];
  });
  const choices: GameChoice[] = [
    ...sessionSenses.map((sense) => ({
      id: sense.id,
      translation: sense.translation,
      partOfSpeech: sense.partOfSpeech,
      difficulty: sense.difficulty,
      hasBeenSeen: true,
    })),
    ...chapterSenses.map((sense) => ({
      id: sense.id,
      translation: sense.translation,
      partOfSpeech: sense.partOfSpeech,
      difficulty: sense.difficulty,
      hasBeenSeen: sense.progress.length > 0,
    })),
  ];

  if (gameSession.gameType === GameType.MEMORY) {
    return {
      gameSession,
      chapter: gameSession.learningSession.chapter,
      pairs: orderedSenses.map((sense) => ({ id: sense.id, word: sense.word.lemma, translation: sense.translation })),
      questions: [],
    };
  }

  if (gameSession.gameType === GameType.SENTENCE_COMPLETION) {
    const sentences = await prisma.sentence.findMany({
      where: {
        chapterId: gameSession.learningSession.chapterId,
        wordLinks: { some: { isMissing: true, wordSenseId: { in: ids } } },
      },
      include: {
        wordLinks: {
          where: { isMissing: true },
          include: { wordSense: { include: { word: true } } },
        },
      },
      take: ids.length,
    });
    const questions = sentences.flatMap((sentence) => {
      const target = sentence.wordLinks[0]?.wordSense;
      if (!target || !ids.includes(target.id)) return [];
      const correctChoice = choices.find((choice) => choice.id === target.id);
      if (!correctChoice) return [];
      return [{
        wordSenseId: target.id,
        sentence: hideMissingWord(sentence.text, target.word.lemma),
        sentenceTranslation: sentence.translation,
        options: publicOptions(correctChoice, choices),
      }];
    });
    if (questions.length === 0) throw new LearningRequestError('This chapter has no sentence-completion exercises for the current session.', 409);
    return { gameSession, chapter: gameSession.learningSession.chapter, pairs: [], questions };
  }

  const questions = orderedSenses.map((sense) => {
    const correctChoice = choices.find((choice) => choice.id === sense.id)!;
    return {
      wordSenseId: sense.id,
      word: sense.word.lemma,
      options: publicOptions(correctChoice, choices),
    };
  });
  return { gameSession, chapter: gameSession.learningSession.chapter, pairs: [], questions };
}

export async function createGameSession(userId: string, learningSessionId: string, gameType: GameType) {
  const learningSession = await prisma.userSessionProgress.findFirst({
    where: { id: learningSessionId, userId, status: 'IN_PROGRESS' },
  });
  if (!learningSession) throw new LearningRequestError('Active learning session not found.', 404);
  if (gameType === GameType.SENTENCE_COMPLETION) {
    const ids = sessionWordIds(learningSession.checkpoint);
    const sentenceCount = await prisma.sentence.count({
      where: { chapterId: learningSession.chapterId, wordLinks: { some: { isMissing: true, wordSenseId: { in: ids } } } },
    });
    if (sentenceCount === 0) throw new LearningRequestError('This chapter has no sentence-completion exercises for these words.', 409);
  }
  const gameSession = await prisma.gameSession.create({
    data: { userId, learningSessionId, gameType },
  });
  return buildGameSessionContent(userId, gameSession.id);
}
