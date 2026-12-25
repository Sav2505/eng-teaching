const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const Ajv2020 = require('ajv/dist/2020').default;
const ExcelJS = require('exceljs');
const { parseChapterWorkbook } = require('../src/content/workbookParser.ts');

const contentDirectory = path.resolve(__dirname, '../../data/content-authoring');
const schema = JSON.parse(fs.readFileSync(path.join(contentDirectory, 'chapter-schema.json'), 'utf8'));
const workbookPath = path.join(contentDirectory, 'English_Chapter_Template.xlsx');
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validateChapter = ajv.compile(schema);

const validChapter = {
  chapterInfo: {
    Chapter_Number: 1,
    Chapter_Name: 'At home',
    Level: 'Beginner',
    Description: 'Words for common places and objects around the home.',
    New_Words_Count: 1,
    Language: 'en-he',
  },
  words: [{
    Word: 'room',
    Translation: 'חדר',
    Part_Of_Speech: 'noun',
    Example_Sentence: 'This room is bright.',
    Example_Translation: 'החדר הזה מואר.',
    Difficulty: 1,
  }],
  sentences: [],
  phrases: [],
};

async function createWorkbookBuffer(missingWord = 'room') {
  const workbook = new ExcelJS.Workbook();
  for (const definition of schema['x-excel'].sheets) {
    const sheet = workbook.addWorksheet(definition.name);
    sheet.addRow(['INSTRUCTIONS', definition.instruction]);
    sheet.addRow(definition.columns);
    if (definition.name === 'Chapter_Info') {
      sheet.addRow([1, 'At home', 'Beginner', 'Words for common places around the home.', 1, 'en-he']);
    } else if (definition.name === 'Words') {
      sheet.addRow(['room', 'חדר', 'noun', 'This room is bright.', 'החדר הזה מואר.', 1, '', '']);
    } else if (definition.name === 'Sentences') {
      sheet.addRow(['I clean my room.', 'אני מנקה את החדר שלי.', 'room', 1, missingWord]);
      sheet.addRow(['The room is bright.', 'החדר מואר.', 'room', 1, 'room']);
    }
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

test('chapter schema accepts valid content and optional word fields', () => {
  assert.equal(validateChapter(validChapter), true, JSON.stringify(validateChapter.errors));
});

test('chapter schema rejects invalid language and difficulty', () => {
  const invalidChapter = structuredClone(validChapter);
  invalidChapter.chapterInfo.Language = 'en-fr';
  invalidChapter.words[0].Difficulty = 4;
  assert.equal(validateChapter(invalidChapter), false);
});

test('Excel template matches declared sheets, headers, rows, and validations', async () => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(workbookPath);
  const definitions = schema['x-excel'].sheets;

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), definitions.map((sheet) => sheet.name));
  for (const [index, definition] of definitions.entries()) {
    const sheet = workbook.worksheets[index];
    assert.deepEqual(sheet.getRow(schema['x-excel'].headerRow).values.slice(1), definition.columns);
    assert.equal(sheet.getCell(schema['x-excel'].instructionRow, 1).value, 'INSTRUCTIONS');
    assert.equal(sheet.views[0].ySplit, schema['x-excel'].headerRow);
  }

  const chapterInfo = workbook.getWorksheet('Chapter_Info');
  assert.ok(Object.values(chapterInfo.dataValidations.model).some((rule) => rule.type === 'whole' && rule.operator === 'greaterThanOrEqual'));
  const words = workbook.getWorksheet('Words');
  assert.ok(Object.values(words.dataValidations.model).some((rule) => rule.type === 'whole' && rule.formulae[0] === 1 && rule.formulae[1] === 3));
});

test('workbook parser normalizes valid rows and reports the source row for invalid missing words', async () => {
  const valid = await parseChapterWorkbook(await createWorkbookBuffer());
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.chapter.chapterInfo.New_Words_Count, 1);
  assert.equal(valid.chapter.words[0].Word, 'room');
  assert.equal(valid.chapter.sentences.length, 2);

  const invalid = await parseChapterWorkbook(await createWorkbookBuffer('bathroom'));
  assert.ok(invalid.errors.some((issue) => issue.sheet === 'Sentences' && issue.row === 3 && issue.field === 'Missing_Word'));
});
