const assert = require('node:assert/strict');
const test = require('node:test');
const {
  calculateMastery,
  calculateNextReviewAt,
  calculatePriority,
  defaultSessionSize,
  selectPracticeWords,
} = require('../src/learning/learningEngine.ts');

const now = new Date('2026-12-25T12:00:00.000Z');
const progress = (overrides = {}) => ({
  selfAssessment: 'MEDIUM',
  correctCount: 2,
  incorrectCount: 2,
  attemptCount: 4,
  successStreak: 1,
  sessionCount: 2,
  mastery: 0.4,
  lastPracticedAt: new Date('2026-12-23T12:00:00.000Z'),
  nextReviewAt: new Date('2026-12-24T12:00:00.000Z'),
  successfulExerciseTypes: ['MEMORY'],
  ...overrides,
});

test('one success cannot establish high mastery without repeated and varied evidence', () => {
  const oneSuccess = progress({ correctCount: 1, incorrectCount: 0, attemptCount: 1, successStreak: 1, sessionCount: 1, successfulExerciseTypes: ['MEMORY'] });
  assert.ok(calculateMastery(oneSuccess) <= 0.69);
  const established = progress({ selfAssessment: 'KNOWN', correctCount: 8, incorrectCount: 0, attemptCount: 8, successStreak: 8, sessionCount: 4, successfulExerciseTypes: ['MEMORY', 'QUIZ', 'SENTENCE'] });
  assert.ok(calculateMastery(established) > 0.8);
});

test('incorrect answers are scheduled sooner and weak words get higher priority', () => {
  const weak = { id: 'weak', chapterId: 'old', isNew: false, difficulty: 2, progress: progress({ selfAssessment: 'UNKNOWN', incorrectCount: 4, correctCount: 0 }) };
  const known = { id: 'known', chapterId: 'old', isNew: false, difficulty: 1, progress: progress({ selfAssessment: 'KNOWN', mastery: 0.9, nextReviewAt: new Date('2027-01-20T00:00:00.000Z') }) };
  assert.ok(calculatePriority(weak, now) > calculatePriority(known, now));
  const due = calculateNextReviewAt(progress(), false, now);
  assert.equal(due.getTime() - now.getTime(), 10 * 60_000);
});

test('practice selection deduplicates words and mixes new, previous, and weak vocabulary', () => {
  const candidates = [
    ...Array.from({ length: 8 }, (_, index) => ({ id: `new-${index}`, chapterId: 'current', isNew: true, difficulty: 1 })),
    { id: 'previous', chapterId: 'old', isNew: false, difficulty: 2, progress: progress({ selfAssessment: 'MEDIUM' }) },
    { id: 'weak', chapterId: 'older', isNew: false, difficulty: 3, progress: progress({ selfAssessment: 'UNKNOWN', mastery: 0.1 }) },
  ];
  const selected = selectPracticeWords(candidates, 'current', 5, now);
  assert.equal(selected.length, 5);
  assert.equal(new Set(selected.map((word) => word.id)).size, 5);
  assert.ok(selected.some((word) => word.id === 'weak'));
  assert.ok(selected.some((word) => word.id === 'previous'));
  assert.ok(selected.filter((word) => word.chapterId === 'current').length >= 2);
});

test('session sizing changes with chapter size and difficulty', () => {
  assert.ok(defaultSessionSize(25, 3) > defaultSessionSize(5, 1));
  assert.ok(defaultSessionSize(100, 3) <= 12);
});
