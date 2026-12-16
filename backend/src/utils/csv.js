// CSV cells that a spreadsheet cannot weaponise.
//
// Two separate problems, both solved here:
//  1. quoting — a comma, quote or newline inside a value shifts every later column;
//  2. formula injection — a cell whose first visible character is = + - @ is
//     *executed* by Excel, LibreOffice and Sheets, even when quoted.
//
// One implementation, because the sales report and the product report must behave
// identically. A second copy would drift the moment one of them is fixed.

// A plain number is never a formula, and must stay a number in the sheet:
// prefixing it would turn 1160 into text and break every SUM() over the column.
const NUMERIC_CELL = /^-?\d+(\.\d+)?$/;

// A formula only needs to be the first thing a spreadsheet *sees*, so leading
// whitespace must not hide it: " =1+1" and "\t@SUM(1+1)" are as dangerous as
// "=1+1" once an importer trims the cell.
const FORMULA_AFTER_SPACE = /^[ \t\r\n]*[=+\-@]/;

// A leading TAB or CR corrupts the row structure even without a formula.
const LEADING_CONTROL = /^[\t\r]/;

const csvCell = (value) => {
  if (value === null || value === undefined) return '';

  let text = String(value);

  if (
    !NUMERIC_CELL.test(text) &&
    (FORMULA_AFTER_SPACE.test(text) || LEADING_CONTROL.test(text))
  ) {
    text = `'${text}`;
  }

  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const csvRow = (cells) => cells.map(csvCell).join(',');

/** Builds the whole document, with a trailing newline spreadsheets expect. */
const csvDocument = (header, rows) => [csvRow(header), ...rows.map(csvRow)].join('\n');

module.exports = { csvCell, csvRow, csvDocument };
