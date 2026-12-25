export type SelfAssessment = 'KNOWN' | 'MEDIUM' | 'UNKNOWN' | null;

export interface WordLearningProgress {
  selfAssessment: SelfAssessment;
  correctCount: number;
  incorrectCount: number;
  attemptCount: number;
  successStreak: number;
  sessionCount: number;
  mastery: number;
  lastPracticedAt: Date | null;
  nextReviewAt: Date | null;
  successfulExerciseTypes: string[];
}

export interface PracticeWordCandidate {
  id: string;
  chapterId: string;
  isNew: boolean;
  difficulty: number;
  progress?: WordLearningProgress | null;
}

const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value));

export function calculateMastery(progress: WordLearningProgress): number {
  const accuracy = progress.attemptCount === 0 ? 0 : progress.correctCount / progress.attemptCount;
  const consistency = clamp(progress.successStreak / 5, 0, 1);
  const exposure = clamp(progress.sessionCount / 4, 0, 1);
  const exerciseDiversity = clamp(progress.successfulExerciseTypes.length / 3, 0, 1);
  const assessment = progress.selfAssessment === 'KNOWN' ? 1 : progress.selfAssessment === 'MEDIUM' ? 0.55 : progress.selfAssessment === 'UNKNOWN' ? 0.15 : 0.4;

  const score = clamp(accuracy * 0.45 + consistency * 0.2 + exposure * 0.15 + exerciseDiversity * 0.1 + assessment * 0.1, 0, 1);
  const hasRepeatedEvidence = progress.attemptCount >= 4
    && progress.sessionCount >= 2
    && progress.successStreak >= 3
    && progress.successfulExerciseTypes.length >= 2;
  return hasRepeatedEvidence ? score : Math.min(score, 0.69);
}

export function calculateNextReviewAt(
  progress: Pick<WordLearningProgress, 'selfAssessment' | 'successStreak' | 'mastery'>,
  isCorrect: boolean,
  now = new Date(),
): Date {
  const delayMinutes = !isCorrect
    ? 10
    : progress.selfAssessment === 'UNKNOWN'
      ? 60 * 12
      : progress.selfAssessment === 'MEDIUM'
        ? 60 * 24
        : [60 * 24, 60 * 48, 60 * 96, 60 * 168, 60 * 336, 60 * 720][clamp(progress.successStreak - 1, 0, 5)];

  const masteryFactor = progress.mastery >= 0.8 ? 1.5 : progress.mastery < 0.3 ? 0.75 : 1;
  return new Date(now.getTime() + delayMinutes * masteryFactor * 60_000);
}

export function calculatePriority(candidate: PracticeWordCandidate, now = new Date()): number {
  const progress = candidate.progress;
  if (!progress) return candidate.isNew ? 70 + candidate.difficulty : 35 + candidate.difficulty;

  let score = candidate.isNew ? 45 : 20;
  if (progress.selfAssessment === 'UNKNOWN') score += 36;
  if (progress.selfAssessment === 'MEDIUM') score += 18;
  if (progress.nextReviewAt && progress.nextReviewAt <= now) {
    const overdueDays = Math.max(0, (now.getTime() - progress.nextReviewAt.getTime()) / 86_400_000);
    score += 28 + Math.min(overdueDays, 14);
  }
  if (progress.attemptCount > 0) {
    score += ((progress.incorrectCount / progress.attemptCount) * 24);
  }
  score += Math.max(0, 0.7 - progress.mastery) * 24;
  score += candidate.difficulty * 2;
  if (progress.lastPracticedAt) {
    score += Math.min(Math.max(0, (now.getTime() - progress.lastPracticedAt.getTime()) / 86_400_000), 10);
  } else {
    score += 8;
  }
  return score;
}

function takeTop(
  source: PracticeWordCandidate[],
  count: number,
  selectedIds: Set<string>,
  now: Date,
): PracticeWordCandidate[] {
  return source
    .filter((candidate) => !selectedIds.has(candidate.id))
    .sort((left, right) => calculatePriority(right, now) - calculatePriority(left, now))
    .slice(0, count);
}

export function selectPracticeWords(
  candidates: PracticeWordCandidate[],
  currentChapterId: string,
  sessionSize: number,
  now = new Date(),
): PracticeWordCandidate[] {
  const targetSize = clamp(Math.floor(sessionSize), 1, candidates.length);
  if (targetSize === 0) return [];

  const newWords = candidates.filter((candidate) => candidate.chapterId === currentChapterId && candidate.isNew);
  const weakWords = candidates.filter((candidate) => candidate.progress?.selfAssessment === 'UNKNOWN' || (candidate.progress?.mastery ?? 0) < 0.4);
  const previousChapterWords = candidates.filter((candidate) => candidate.chapterId !== currentChapterId && !weakWords.some((weak) => weak.id === candidate.id));

  const newTarget = Math.round(targetSize * 0.6);
  const previousTarget = Math.round(targetSize * 0.25);
  const weakTarget = Math.max(0, targetSize - newTarget - previousTarget);
  const selected: PracticeWordCandidate[] = [];
  const selectedIds = new Set<string>();

  for (const [source, count] of [[newWords, newTarget], [previousChapterWords, previousTarget], [weakWords, weakTarget]] as const) {
    const chosen = takeTop(source, count, selectedIds, now);
    chosen.forEach((candidate) => selectedIds.add(candidate.id));
    selected.push(...chosen);
  }

  if (selected.length < targetSize) {
    const fallback = takeTop(candidates, targetSize - selected.length, selectedIds, now);
    selected.push(...fallback);
  }
  return selected;
}

export function defaultSessionSize(newWordCount: number, averageDifficulty: number): number {
  if (newWordCount <= 0) return 0;
  const scale = Math.ceil(Math.sqrt(newWordCount) * 2 + clamp(averageDifficulty - 1, 0, 2));
  return clamp(scale, Math.min(5, newWordCount), Math.min(12, newWordCount));
}
