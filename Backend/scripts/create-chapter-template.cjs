const fs = require('node:fs');
const path = require('node:path');
const ExcelJS = require('exceljs');

const contentDirectory = path.resolve(__dirname, '../../data/content-authoring');
const schema = JSON.parse(fs.readFileSync(path.join(contentDirectory, 'chapter-schema.json'), 'utf8'));
const workbookLayout = schema['x-excel'];
const workbook = new ExcelJS.Workbook();

workbook.creator = 'English Learning App';
workbook.subject = 'English-Hebrew chapter content template';
workbook.title = 'English Chapter Template';

const columnWidths = {
  Chapter_Number: 16,
  Chapter_Name: 30,
  Level: 24,
  Description: 48,
  New_Words_Count: 20,
  Language: 16,
  Word: 24,
  Translation: 28,
  Part_Of_Speech: 20,
  Example_Sentence: 48,
  Example_Translation: 48,
  Difficulty: 14,
  Synonyms: 32,
  Pronunciation: 24,
  Sentence: 48,
  Target_Words: 32,
  Missing_Word: 22,
  Phrase: 32,
  Example: 48,
};

for (const sheetDefinition of workbookLayout.sheets) {
  const sheet = workbook.addWorksheet(sheetDefinition.name);
  sheet.getCell(workbookLayout.instructionRow, 1).value = 'INSTRUCTIONS';
  sheet.getCell(workbookLayout.instructionRow, 2).value = sheetDefinition.instruction;
  sheet.getRow(workbookLayout.instructionRow).height = 34;
  sheet.getRow(workbookLayout.instructionRow).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7F2EF' } };
    cell.font = { name: 'Aptos', size: 10, color: { argb: 'FF183A35' } };
    cell.alignment = { vertical: 'middle', wrapText: true };
  });

  const headerRow = sheet.getRow(workbookLayout.headerRow);
  headerRow.values = sheetDefinition.columns;
  headerRow.height = 32;
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF176B62' } };
    cell.font = { name: 'Aptos', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = { bottom: { style: 'medium', color: { argb: 'FF0E514A' } } };
  });

  sheetDefinition.columns.forEach((column, index) => {
    sheet.getColumn(index + 1).width = columnWidths[column] ?? Math.max(18, Math.min(column.length + 8, 42));
  });

  sheet.views = [{ state: 'frozen', ySplit: workbookLayout.headerRow }];
  sheet.autoFilter = {
    from: { row: workbookLayout.headerRow, column: 1 },
    to: { row: workbookLayout.headerRow, column: sheetDefinition.columns.length },
  };

  const validationRangeEnd = 1048576;
  sheetDefinition.columns.forEach((column, index) => {
    const columnLetter = sheet.getColumn(index + 1).letter;
    const range = `${columnLetter}${workbookLayout.firstDataRow}:${columnLetter}${validationRangeEnd}`;

    if (column === 'Difficulty') {
      sheet.dataValidations.add(range, {
        type: 'whole',
        operator: 'between',
        formulae: [workbookLayout.validation.difficulty.minimum, workbookLayout.validation.difficulty.maximum],
        allowBlank: false,
        showErrorMessage: true,
        errorTitle: 'Invalid difficulty',
        error: 'Enter a whole number from 1 to 3.',
      });
    }

    if (column === 'Language') {
      sheet.dataValidations.add(range, {
        type: 'list',
        formulae: [`"${workbookLayout.validation.language.join(',')}"`],
        allowBlank: false,
        showErrorMessage: true,
        errorTitle: 'Invalid language',
        error: 'Choose en-he.',
      });
    }

    if (column === 'Part_Of_Speech') {
      sheet.dataValidations.add(range, {
        type: 'list',
        formulae: [`"${workbookLayout.validation.partOfSpeech.join(',')}"`],
        allowBlank: false,
        showErrorMessage: true,
        errorTitle: 'Invalid part of speech',
        error: 'Choose a value from the approved list.',
      });
    }

    if (column === 'Chapter_Number' || column === 'New_Words_Count') {
      sheet.dataValidations.add(range, {
        type: 'whole',
        operator: 'greaterThanOrEqual',
        formulae: [1],
        allowBlank: false,
        showErrorMessage: true,
        errorTitle: 'Invalid number',
        error: 'Enter a whole number greater than zero.',
      });
    }
  });
}

const templatePath = path.join(contentDirectory, 'English_Chapter_Template.xlsx');
workbook.xlsx.writeFile(templatePath).then(() => {
  console.log(`Created ${templatePath}`);
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});