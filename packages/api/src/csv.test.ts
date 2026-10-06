import { describe, expect, it } from 'vitest';
import { BOM, toCsv } from './csv.ts';

describe('toCsv', () => {
  it('writes a BOM, semicolons and CRLF so French Excel opens it as is', () => {
    const csv = toCsv(['a', 'b'], [['1', '2']]);
    expect(csv).toBe(BOM + 'a;b\r\n1;2\r\n');
  });

  it('quotes fields with separators, quotes or line breaks', () => {
    const csv = toCsv(['q'], [['Il a dit "joindre"; oui'], ['deux\nlignes']]);
    expect(csv).toBe(BOM + 'q\r\n"Il a dit ""joindre""; oui"\r\n"deux\nlignes"\r\n');
  });

  it('neutralises spreadsheet formulas typed as a joke', () => {
    const csv = toCsv(['q'], [['=HYPERLINK("x")'], ['+1'], ['-2'], ['@SUM(A1)'], ['ok']]);
    expect(csv.split('\r\n').slice(1, -1)).toEqual([
      `"'=HYPERLINK(""x"")"`,
      "'+1",
      "'-2",
      "'@SUM(A1)",
      'ok',
    ]);
  });

  it('writes numbers and empty values', () => {
    expect(toCsv(['n', 'e'], [[3.5, null]])).toBe(BOM + 'n;e\r\n3,5;\r\n');
  });
});
