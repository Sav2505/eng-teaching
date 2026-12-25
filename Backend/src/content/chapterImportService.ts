import { createHash } from 'node:crypto';
import { ChapterStatus, Prisma } from '@prisma/client';
import type { ChapterPackage } from '@english-learning/shared/interfaces/content/chapter';
import { prisma } from '../database/prisma';
import { normalizeContentText, parseChapterWorkbook, type ImportIssue } from './workbookParser';

export interface ChapterImportPreview {
  valid: boolean;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  chapter: ChapterPackage;
  workbookFingerprint: string;
  contentFingerprint: string;
  stableKey?: string;
  canonicalLevel?: string;
  existingChapter?: {
    id: string;
    status: ChapterStatus;
    contentVersion: number;
    sourceHash: string | null;
  };
  unchanged: boolean;
  counts: {
    words: number;
    sentences: number;
    phrases: number;
  };
}

export class ChapterImportError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'ChapterImportError';
  }
}

const hash = (value: Buffer | string) => createHash('sha256').update(value).digest('hex');

export async function previewChapterWorkbook(buffer: Buffer): Promise<ChapterImportPreview> {
  let parsed;
  try {
    parsed = await parseChapterWorkbook(buffer);
  } catch {
    throw new ChapterImportError('The uploaded file is not a readable Excel workbook.', 422);
  }
  const errors = [...parsed.errors];
  const warnings = [...parsed.warnings];
  const workbookFingerprint = hash(buffer);
  const contentFingerprint = hash(JSON.stringify(parsed.chapter));

  const preview: ChapterImportPreview = {
    valid: false,
    errors,
    warnings,
    chapter: parsed.chapter,
    workbookFingerprint,
    contentFingerprint,
    unchanged: false,
    counts: {
      words: parsed.chapter.words.length,
      sentences: parsed.chapter.sentences.length,
      phrases: parsed.chapter.phrases.length,
    },
  };

  if (errors.length > 0) return preview;

  const levels = await prisma.level.findMany({ where: { isActive: true } });
  const requestedLevel = normalizeContentText(parsed.chapter.chapterInfo.Level);
  const level = levels.find((candidate) =>
    normalizeContentText(candidate.name) === requestedLevel || normalizeContentText(candidate.code) === requestedLevel,
  );
  if (!level) {
    errors.push({ sheet: 'Chapter_Info', row: parsed.sourceRows.chapterInfo, field: 'Level', message: 'Learning level is not active in the database.' });
    return preview;
  }

  const stableKey = `${normalizeContentText(level.code)}:${parsed.chapter.chapterInfo.Chapter_Number}`;
  const existingChapter = await prisma.chapter.findUnique({
    where: { stableKey },
    select: { id: true, status: true, contentVersion: true, sourceHash: true },
  });
  preview.stableKey = stableKey;
  preview.canonicalLevel = level.name;
  preview.existingChapter = existingChapter ?? undefined;
  preview.unchanged = existingChapter?.sourceHash === contentFingerprint;

  const chapterWordsBySpelling = new Map<string, number>();
  parsed.chapter.words.forEach((word, index) => {
    const key = normalizeContentText(word.Word);
    chapterWordsBySpelling.set(key, (chapterWordsBySpelling.get(key) ?? 0) + 1);
    if (chapterWordsBySpelling.get(key)! > 1) return;

    const matchingWordSense = parsed.chapter.words.find((candidate, candidateIndex) =>
      candidateIndex !== index
      && normalizeContentText(candidate.Word) === key
      && normalizeContentText(candidate.Translation) === normalizeContentText(word.Translation)
      && candidate.Part_Of_Speech === word.Part_Of_Speech,
    );
    if (matchingWordSense) return;
  });

  const allReferencedWords = new Set<string>();
  parsed.chapter.words.forEach((word) => allReferencedWords.add(normalizeContentText(word.Word)));
  parsed.chapter.sentences.forEach((sentence) => {
    sentence.Target_Words.split('|').map(normalizeContentText).filter(Boolean).forEach((word) => allReferencedWords.add(word));
  });

  const existingWords = await prisma.word.findMany({
    where: { language: 'en', normalizedLemma: { in: [...allReferencedWords] } },
    include: { senses: true },
  });
  const existingWordsByLemma = new Map(existingWords.map((word) => [word.normalizedLemma, word]));

  parsed.chapter.words.forEach((word, index) => {
    const normalizedLemma = normalizeContentText(word.Word);
    const existingWord = existingWordsByLemma.get(normalizedLemma);
    if (!existingWord) return;

    const exactSense = existingWord.senses.some((sense) =>
      normalizeContentText(sense.translation) === normalizeContentText(word.Translation)
      && sense.partOfSpeech === word.Part_Of_Speech,
    );
    if (!exactSense) {
      warnings.push({
        sheet: 'Words',
        row: parsed.sourceRows.words[index],
        field: 'Word',
        message: 'This spelling already exists with another meaning. Confirm that adding this sense is intentional.',
      });
    }
  });

  parsed.chapter.sentences.forEach((sentence, index) => {
    const targets = sentence.Target_Words.split('|').map(normalizeContentText).filter(Boolean);
    for (const target of targets) {
      const chapterMatches = parsed.chapter.words.filter((word) => normalizeContentText(word.Word) === target);
      if (chapterMatches.length > 1) {
        errors.push({ sheet: 'Sentences', row: parsed.sourceRows.sentences[index], field: 'Target_Words', message: `The target '${target}' refers to multiple word senses in this chapter.` });
        continue;
      }

      const existingWord = existingWordsByLemma.get(target);
      if (chapterMatches.length === 0 && !existingWord) {
        errors.push({ sheet: 'Sentences', row: parsed.sourceRows.sentences[index], field: 'Target_Words', message: `The target '${target}' is not in this chapter or the vocabulary database.` });
      } else if (chapterMatches.length === 0 && existingWord && existingWord.senses.length !== 1) {
        errors.push({ sheet: 'Sentences', row: parsed.sourceRows.sentences[index], field: 'Target_Words', message: `The target '${target}' has multiple database meanings and cannot be resolved from its spelling alone.` });
      }
    }
  });

  preview.valid = errors.length === 0;
  return preview;
}

function medianDifficulty(chapter: ChapterPackage): number {
  const values = chapter.words.map((word) => word.Difficulty).sort((left, right) => left - right);
  const middle = Math.floor(values.length / 2);
  return values.length % 2 === 0 ? Math.round((values[middle - 1] + values[middle]) / 2) : values[middle];
}

function senseKey(word: string, translation: string, partOfSpeech: string): string {
  const identity = `${normalizeContentText(word)}|${normalizeContentText(translation)}|${partOfSpeech}`;
  return `en:${normalizeContentText(word)}:${hash(identity).slice(0, 32)}`;
}

export async function publishChapterWorkbook(
  buffer: Buffer,
  expectedFingerprint: string,
  replaceExisting: boolean,
  confirmWarnings: boolean,
) {
  const preview = await previewChapterWorkbook(buffer);
  if (preview.workbookFingerprint !== expectedFingerprint) {
    throw new ChapterImportError('The uploaded file differs from the file that was previewed. Preview it again before publishing.', 409);
  }
  if (!preview.valid || !preview.stableKey || !preview.canonicalLevel) {
    throw new ChapterImportError('The workbook contains blocking validation errors.', 422);
  }
  if (preview.warnings.length > 0 && !confirmWarnings) {
    throw new ChapterImportError('Review and explicitly confirm the warnings before publishing.', 422);
  }
  if (preview.existingChapter && !preview.unchanged && !replaceExisting) {
    throw new ChapterImportError('A chapter with this level and number already exists. Confirm replacement explicitly.', 409);
  }

  return prisma.$transaction(async (transaction) => {
    const level = await transaction.level.findFirst({
      where: { isActive: true, name: preview.canonicalLevel },
    });
    if (!level) throw new ChapterImportError('The learning level is no longer active.', 409);

    const existingChapter = await transaction.chapter.findUnique({ where: { stableKey: preview.stableKey! } });
    if (existingChapter?.sourceHash === preview.contentFingerprint) {
      return { chapterId: existingChapter.id, unchanged: true, contentVersion: existingChapter.contentVersion };
    }
    if (existingChapter && !replaceExisting) {
      throw new ChapterImportError('A chapter with this level and number already exists. Confirm replacement explicitly.', 409);
    }

    const info = preview.chapter.chapterInfo;
    const chapterData = {
      stableKey: preview.stableKey!,
      levelId: level.id,
      number: info.Chapter_Number,
      name: info.Chapter_Name.trim(),
      description: info.Description.trim(),
      difficulty: medianDifficulty(preview.chapter),
      sortOrder: info.Chapter_Number,
      status: ChapterStatus.PUBLISHED,
      isEnabled: true,
      sourceHash: preview.contentFingerprint,
      publishedAt: new Date(),
    };

    let chapterId: string;
    let contentVersion: number;
    const previousLinkIsNew = new Map<string, boolean>();
    if (existingChapter) {
      const previousLinks = await transaction.chapterWord.findMany({
        where: { chapterId: existingChapter.id },
        select: { wordSenseId: true, isNew: true },
      });
      previousLinks.forEach((link) => previousLinkIsNew.set(link.wordSenseId, link.isNew));
      await transaction.chapterWord.deleteMany({ where: { chapterId: existingChapter.id } });
      await transaction.sentence.deleteMany({ where: { chapterId: existingChapter.id } });
      await transaction.chapterPhrase.deleteMany({ where: { chapterId: existingChapter.id } });
      const updated = await transaction.chapter.update({
        where: { id: existingChapter.id },
        data: { ...chapterData, contentVersion: { increment: 1 } },
      });
      chapterId = updated.id;
      contentVersion = updated.contentVersion;
    } else {
      const created = await transaction.chapter.create({ data: chapterData });
      chapterId = created.id;
      contentVersion = created.contentVersion;
    }

    const sensesBySpelling = new Map<string, Array<{ id: string; word: string }>>();
    for (const [index, word] of preview.chapter.words.entries()) {
      const normalizedLemma = normalizeContentText(word.Word);
      const vocabularyWord = await transaction.word.upsert({
        where: { language_normalizedLemma: { language: 'en', normalizedLemma } },
        create: { language: 'en', lemma: word.Word.trim(), normalizedLemma },
        update: {},
      });
      const currentSenseKey = senseKey(word.Word, word.Translation, word.Part_Of_Speech);
      const wordSense = await transaction.wordSense.upsert({
        where: { senseKey: currentSenseKey },
        create: {
          wordId: vocabularyWord.id,
          senseKey: currentSenseKey,
          translation: word.Translation.trim(),
          partOfSpeech: word.Part_Of_Speech,
          exampleSentence: word.Example_Sentence.trim(),
          exampleTranslation: word.Example_Translation.trim(),
          difficulty: word.Difficulty,
          synonyms: word.Synonyms?.split('|').map((synonym) => synonym.trim()).filter(Boolean) ?? [],
          pronunciation: word.Pronunciation?.trim() || null,
        },
        update: {
          translation: word.Translation.trim(),
          partOfSpeech: word.Part_Of_Speech,
          exampleSentence: word.Example_Sentence.trim(),
          exampleTranslation: word.Example_Translation.trim(),
          difficulty: word.Difficulty,
          synonyms: word.Synonyms?.split('|').map((synonym) => synonym.trim()).filter(Boolean) ?? [],
          pronunciation: word.Pronunciation?.trim() || null,
        },
      });
      const otherChapterLinks = await transaction.chapterWord.count({
        where: { wordSenseId: wordSense.id, chapterId: { not: chapterId } },
      });
      const isNew = otherChapterLinks === 0 ? previousLinkIsNew.get(wordSense.id) ?? true : false;
      await transaction.chapterWord.create({
        data: { chapterId, wordSenseId: wordSense.id, sortOrder: index + 1, isNew },
      });
      const linked = sensesBySpelling.get(normalizedLemma) ?? [];
      linked.push({ id: wordSense.id, word: word.Word });
      sensesBySpelling.set(normalizedLemma, linked);
    }

    for (const sentence of preview.chapter.sentences) {
      const createdSentence = await transaction.sentence.create({
        data: {
          chapterId,
          text: sentence.Sentence.trim(),
          translation: sentence.Translation.trim(),
          difficulty: sentence.Difficulty,
        },
      });
      const targetLinks: Array<{ sentenceId: string; wordSenseId: string; isMissing: boolean }> = [];
      const targets = sentence.Target_Words.split('|').map((value) => value.trim()).filter(Boolean);
      for (const target of targets) {
        const normalizedTarget = normalizeContentText(target);
        let matches = sensesBySpelling.get(normalizedTarget);
        if (!matches) {
          const existingWord = await transaction.word.findUnique({
            where: { language_normalizedLemma: { language: 'en', normalizedLemma: normalizedTarget } },
            include: { senses: true },
          });
          matches = existingWord?.senses.map((sense) => ({ id: sense.id, word: existingWord.lemma })) ?? [];
        }
        if (!matches || matches.length !== 1) {
          throw new ChapterImportError(`Could not resolve target word '${target}' to one word sense.`, 422);
        }
        targetLinks.push({
          sentenceId: createdSentence.id,
          wordSenseId: matches[0].id,
          isMissing: normalizeContentText(sentence.Missing_Word) === normalizedTarget,
        });
      }
      if (targetLinks.length > 0) await transaction.sentenceWord.createMany({ data: targetLinks });
    }

    for (const [index, phrase] of preview.chapter.phrases.entries()) {
      const normalizedText = normalizeContentText(phrase.Phrase);
      const storedPhrase = await transaction.phrase.upsert({
        where: { language_normalizedText: { language: 'en-he', normalizedText } },
        create: {
          language: 'en-he',
          text: phrase.Phrase.trim(),
          normalizedText,
          translation: phrase.Translation.trim(),
          example: phrase.Example.trim(),
          exampleTranslation: phrase.Example_Translation.trim(),
        },
        update: {
          text: phrase.Phrase.trim(),
          translation: phrase.Translation.trim(),
          example: phrase.Example.trim(),
          exampleTranslation: phrase.Example_Translation.trim(),
        },
      });
      await transaction.chapterPhrase.create({
        data: { chapterId, phraseId: storedPhrase.id, sortOrder: index + 1 },
      });
    }

    return { chapterId, unchanged: false, contentVersion };
  }, {
    maxWait: 15_000,
    timeout: 60_000,
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  });
}
