export type CsvValue = string | number | null;

/** Byte order mark: tells Excel the file is UTF-8. */
export const BOM = String.fromCharCode(0xfeff);

const FORMULA = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[";\r\n]/;

/**
 * CSV for French spreadsheets: UTF-8 BOM, ";" separator, decimal comma, CRLF.
 * Jokes are free text typed by users, so cells that would start a formula are prefixed with "'".
 */
export function toCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(cell).join(';'));
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

function cell(value: CsvValue): string {
  if (value === null) return '';
  let text = typeof value === 'number' ? String(value).replace('.', ',') : value;
  if (typeof value === 'string' && FORMULA.test(text)) text = `'${text}`;
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
