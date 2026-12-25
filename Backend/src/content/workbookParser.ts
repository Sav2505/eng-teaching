import Ajv2020 from 'ajv/dist/2020';
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import type { ErrorObject } from 'ajv';
import type { ChapterPackage } from '@english-learning/shared/interfaces/content/chapter';

export interface ImportIssue {
  sheet: string;
  row?: number;
  field?: string;
  message: string;
}

export interface ParsedWorkbook {
  chapter: ChapterPackage;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  sourceRows: {
    chapterInfo: number;
    words: number[];
    sentences: number[];
    phrases: number[];
  };
}

interface SheetDefinition {
  name: string;
  columns: string[];
  instruction: string;
}

const contentDirectory = path.resolve(__dirname, '../../../data/content-authoring');
const schema = JSON.parse(fs.readFileSync(path.join(contentDirectory, 'chapter-schema.json'), 'utf8'));
const excelLayout = schema['x-excel'] as {
  instructionRow: number;
  headerRow: number;
  firstDataRow: number;
  sheets: SheetDefinition[];
  validation: { listDelimiter: string };
};
const validator = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
const numericFields = new Set(['Chapter_Number', 'New_Words_Count', 'Difficulty']);
const normalizer = (value: string) => value.normalize('NFKC').trim().toLocaleLowerCase('en-US');

function isBlank(value: ExcelJS.CellValue): boolean {
  return value === null || value === undefined || value === '';
}

function readCellValue(cell: ExcelJS.Cell, sheet: string, row: number, field: string, errors: ImportIssue[]): unknown {
  const value = cell.value;
  if (isBlank(value)) return '';

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (numericFields.has(field) && trimmed.length > 0) {
      const numericValue = Number(trimmed);
      return Number.isFinite(numericValue) ? numericValue : value;
    }
    return trimmed;
  }

  if (typeof value === 'number' || typeof value === 'boolean') return value;

  errors.push({ sheet, row, field, message: 'Formula and rich-text cells are not supported. Enter a plain value.' });
  return '';
}

function rowHasContent(sheet: ExcelJS.Worksheet, rowNumber: number, columnCount: number): boolean {
  const row = sheet.getRow(rowNumber);
  return Array.from({ length: columnCount }, (_, index) => !isBlank(row.getCell(index + 1).value)).some(Boolean);
}

function readRecords(sheet: ExcelJS.Worksheet, definition: SheetDefinition, errors: ImportIssue[]): { records: Record<string, unknown>[]; rows: number[] } {
  const headers = definition.columns.map((_, index) => String(sheet.getRow(excelLayout.headerRow).getCell(index + 1).value ?? '').trim());
  if (JSON.stringify(headers) !== JSON.stringify(definition.columns)) {
    errors.push({ sheet: definition.name, row: excelLayout.headerRow, message: 'Column names or order do not match the official template.' });
    return { records: [], rows: [] };
  }

  if (sheet.model.merges.length > 0) {
    errors.push({ sheet: definition.name, message: 'Merged cells are not allowed.' });
  }

  const records: Record<string, unknown>[] = [];
  const rows: number[] = [];
  for (let rowNumber = excelLayout.firstDataRow; rowNumber <= sheet.rowCount; rowNumber += 1) {
    if (!rowHasContent(sheet, rowNumber, definition.columns.length)) continue;

    const record: Record<string, unknown> = {};
    definition.columns.forEach((column, index) => {
      const value = readCellValue(sheet.getRow(rowNumber).getCell(index + 1), definition.name, rowNumber, column, errors);
      if ((column === 'Synonyms' || column === 'Pronunciation') && value === '') return;
      record[column] = value;
    });
    records.push(record);
    rows.push(rowNumber);
  }
  return { records, rows };
}

function sentenceHasMissingWord(sentence: string, missingWord: string): boolean {
  const normalizePhrase = (value: string) => ` ${normalizer(value).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const normalizedSentence = normalizePhrase(sentence);
  const normalizedMissingWord = normalizePhrase(missingWord);
  return normalizedMissingWord.trim().length > 0 && normalizedSentence.includes(normalizedMissingWord);
}

function addSchemaErrors(errors: ErrorObject[], sourceRows: ParsedWorkbook['sourceRows'], target: ImportIssue[]) {
  for (const error of errors) {
    const segments = error.instancePath.split('/').filter(Boolean);
    let sheet = 'Chapter_Info';
    let row: number | undefined = sourceRows.chapterInfo;
    let field = segments.at(-1);

    if (segments[0] === 'words') {
      sheet = 'Words';
      row = sourceRows.words[Number(segments[1])];
    } else if (segments[0] === 'sentences') {
      sheet = 'Sentences';
      row = sourceRows.sentences[Number(segments[1])];
    } else if (segments[0] === 'phrases') {
      sheet = 'Phrases';
      row = sourceRows.phrases[Number(segments[1])];
    } else if (segments[0] === 'chapterInfo') {
      sheet = 'Chapter_Info';
      field = segments.at(-1);
    }

    const missingProperty = (error.params as { missingProperty?: string }).missingProperty;
    target.push({
      sheet,
      row,
      field: missingProperty ?? field,
      message: `${error.message ?? 'Schema validation failed'}${missingProperty ? `: ${missingProperty}` : ''}`,
    });
  }
}

export async function parseChapterWorkbook(buffer: Buffer): Promise<ParsedWorkbook> {
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const expectedNames = excelLayout.sheets.map((sheet) => sheet.name);
  const actualNames = workbook.worksheets.map((sheet) => sheet.name);
  if (JSON.stringify(actualNames) !== JSON.stringify(expectedNames)) {
    errors.push({ sheet: 'Workbook', message: `Expected sheets in this order: ${expectedNames.join(', ')}.` });
  }

  const parsedSheets = new Map<string, { records: Record<string, unknown>[]; rows: number[] }>();
  for (const definition of excelLayout.sheets) {
    const sheet = workbook.getWorksheet(definition.name);
    if (!sheet) {
      errors.push({ sheet: definition.name, message: 'Required worksheet is missing.' });
      parsedSheets.set(definition.name, { records: [], rows: [] });
      continue;
    }
    parsedSheets.set(definition.name, readRecords(sheet, definition, errors));
  }

  const chapterRows = parsedSheets.get('Chapter_Info')!;
  if (chapterRows.records.length !== 1) {
    errors.push({ sheet: 'Chapter_Info', message: 'Exactly one chapter information row is required.' });
  }

  const chapterInfo = chapterRows.records[0] ?? {};
  const wordRows = parsedSheets.get('Words')!;
  const sentenceRows = parsedSheets.get('Sentences')!;
  const phraseRows = parsedSheets.get('Phrases')!;
  const chapter: ChapterPackage = {
    chapterInfo: chapterInfo as unknown as ChapterPackage['chapterInfo'],
    words: wordRows.records as unknown as ChapterPackage['words'],
    sentences: sentenceRows.records as unknown as ChapterPackage['sentences'],
    phrases: phraseRows.records as unknown as ChapterPackage['phrases'],
  };

  if (validator(chapter) === false) {
    addSchemaErrors(validator.errors ?? [], {
      chapterInfo: chapterRows.rows[0] ?? excelLayout.firstDataRow,
      words: wordRows.rows,
      sentences: sentenceRows.rows,
      phrases: phraseRows.rows,
    }, errors);
  }

  if (chapter.words.length > 0 && Number.isInteger(chapter.chapterInfo.New_Words_Count)) {
    if (chapter.words.length !== chapter.chapterInfo.New_Words_Count) {
      errors.push({ sheet: 'Chapter_Info', row: chapterRows.rows[0], field: 'New_Words_Count', message: `Expected ${chapter.words.length}, found ${chapter.chapterInfo.New_Words_Count}.` });
    }
    const minimumSentences = 2 * Math.ceil(chapter.words.length / 5);
    if (chapter.sentences.length < minimumSentences) {
      errors.push({ sheet: 'Sentences', message: `At least ${minimumSentences} practice sentences are required for ${chapter.words.length} new words.` });
    }
  }

  const wordRowsBySpelling = new Map<string, Array<{ word: string; translation: string; partOfSpeech: string; row: number }>>();
  chapter.words.forEach((word, index) => {
    const key = normalizer(word.Word);
    const rows = wordRowsBySpelling.get(key) ?? [];
    const duplicateSense = rows.some((existing) => normalizer(existing.translation) === normalizer(word.Translation) && existing.partOfSpeech === word.Part_Of_Speech);
    if (duplicateSense) {
      errors.push({ sheet: 'Words', row: wordRows.rows[index], field: 'Word', message: 'This word sense is duplicated in the chapter.' });
    } else if (rows.length > 0) {
      warnings.push({ sheet: 'Words', row: wordRows.rows[index], field: 'Word', message: 'This spelling appears with a different meaning or part of speech; review that it is an intentional separate sense.' });
    }
    rows.push({ word: word.Word, translation: word.Translation, partOfSpeech: word.Part_Of_Speech, row: wordRows.rows[index] });
    wordRowsBySpelling.set(key, rows);
  });

  chapter.sentences.forEach((sentence, index) => {
    const targetWords = sentence.Target_Words.split(excelLayout.validation.listDelimiter).map(normalizer).filter(Boolean);
    const missingWord = normalizer(sentence.Missing_Word);
    if (!targetWords.includes(missingWord)) {
      errors.push({ sheet: 'Sentences', row: sentenceRows.rows[index], field: 'Missing_Word', message: 'Missing_Word must be one of the sentence Target_Words.' });
    }
    if (!sentenceHasMissingWord(sentence.Sentence, sentence.Missing_Word)) {
      errors.push({ sheet: 'Sentences', row: sentenceRows.rows[index], field: 'Missing_Word', message: 'Missing_Word must appear as a complete word or phrase in Sentence.' });
    }
  });

  return {
    chapter,
    errors,
    warnings,
    sourceRows: {
      chapterInfo: chapterRows.rows[0] ?? excelLayout.firstDataRow,
      words: wordRows.rows,
      sentences: sentenceRows.rows,
      phrases: phraseRows.rows,
    },
  };
}

export function normalizeContentText(value: string): string {
  return normalizer(value);
}
