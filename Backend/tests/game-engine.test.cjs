const assert = require('node:assert/strict');
const test = require('node:test');
const { buildGameOptions } = require('../src/learning/gameEngine.ts');

test('distractors prefer similar part of speech and difficulty without duplicate translations', () => {
  const correct = { id: 'correct', translation: 'לשפר', partOfSpeech: 'verb', difficulty: 2, hasBeenSeen: true };
  const pool = [
    { id: 'noun', translation: 'התקדמות', partOfSpeech: 'noun', difficulty: 2, hasBeenSeen: true },
    { id: 'verb', translation: 'להחליט', partOfSpeech: 'verb', difficulty: 2, hasBeenSeen: true },
    { id: 'other', translation: 'חלון', partOfSpeech: 'noun', difficulty: 1, hasBeenSeen: false },
    { id: 'duplicate', translation: 'לשפר', partOfSpeech: 'verb', difficulty: 2, hasBeenSeen: false },
  ];
  const options = buildGameOptions(correct, pool, 4);
  assert.equal(options.length, 4);
  assert.equal(options.filter((option) => option.isCorrect).length, 1);
  assert.equal(new Set(options.map((option) => option.translation)).size, options.length);
  assert.ok(options.some((option) => option.id === 'verb'));
});
