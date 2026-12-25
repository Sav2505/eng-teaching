export interface GameChoice {
  id: string;
  translation: string;
  partOfSpeech: string;
  difficulty: number;
  hasBeenSeen: boolean;
}

export interface GameOption {
  id: string;
  translation: string;
  isCorrect: boolean;
}

function normalizeTranslation(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('he-IL');
}

export function buildGameOptions(correct: GameChoice, pool: GameChoice[], optionCount = 4): GameOption[] {
  const usedTranslations = new Set([normalizeTranslation(correct.translation)]);
  const distractors = pool
    .filter((candidate) => candidate.id !== correct.id)
    .sort((left, right) => {
      const leftScore = Number(left.partOfSpeech === correct.partOfSpeech) * 4
        + Number(left.difficulty === correct.difficulty) * 2
        + Number(left.hasBeenSeen);
      const rightScore = Number(right.partOfSpeech === correct.partOfSpeech) * 4
        + Number(right.difficulty === correct.difficulty) * 2
        + Number(right.hasBeenSeen);
      return rightScore - leftScore;
    })
    .filter((candidate) => {
      const key = normalizeTranslation(candidate.translation);
      if (!key || usedTranslations.has(key)) return false;
      usedTranslations.add(key);
      return true;
    })
    .slice(0, Math.max(0, optionCount - 1));

  const options: GameOption[] = [
    { id: correct.id, translation: correct.translation, isCorrect: true },
    ...distractors.map((distractor) => ({ id: distractor.id, translation: distractor.translation, isCorrect: false })),
  ];
  for (let index = options.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [options[index], options[swapIndex]] = [options[swapIndex], options[index]];
  }
  return options;
}
