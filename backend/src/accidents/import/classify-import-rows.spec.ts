import { AccidentType } from '@sost/shared';
import {
  classifyImportRows,
  softDuplicateKey,
  toDateKey,
  validateRequiredImportFields,
  type ImportParsedRow,
} from './classify-import-rows';

function baseRow(overrides: Partial<ImportParsedRow> = {}): ImportParsedRow {
  return {
    company: 'EBSERH',
    victimName: 'Maria Silva',
    accidentDate: new Date('2024-06-15T12:00:00.000Z'),
    emissionYear: 2024,
    accidentType: AccidentType.Typical,
    ...overrides,
  };
}

describe('classifyImportRows', () => {
  it('marks valid rows with new CAT as new and selected', () => {
    const rows = classifyImportRows(
      [baseRow({ catNumber: '2024.100.001-0/01' })],
      { existingCatNumbers: new Set(), softDuplicateKeys: new Set() },
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('new');
    expect(rows[0].selected).toBe(true);
    expect(rows[0].data.accidentDate).toBe('2024-06-15');
  });

  it('marks CAT already in DB as duplicate_cat and unselected', () => {
    const rows = classifyImportRows(
      [baseRow({ catNumber: '2024.100.001-0/01' })],
      {
        existingCatNumbers: new Set(['2024.100.001-0/01']),
        softDuplicateKeys: new Set(),
      },
    );
    expect(rows[0].status).toBe('duplicate_cat');
    expect(rows[0].selected).toBe(false);
  });

  it('marks second occurrence of same CAT in file as duplicate_cat', () => {
    const rows = classifyImportRows(
      [
        baseRow({ catNumber: 'DUP-1', victimName: 'Ana Primeira' }),
        baseRow({ catNumber: 'DUP-1', victimName: 'Bruno Segundo' }),
      ],
      { existingCatNumbers: new Set(), softDuplicateKeys: new Set() },
    );
    expect(rows[0].status).toBe('new');
    expect(rows[1].status).toBe('duplicate_cat');
    expect(rows[1].selected).toBe(false);
  });

  it('marks missing required fields as invalid', () => {
    const rows = classifyImportRows(
      [baseRow({ company: undefined, accidentType: undefined })],
      { existingCatNumbers: new Set(), softDuplicateKeys: new Set() },
    );
    expect(rows[0].status).toBe('invalid');
    expect(rows[0].selected).toBe(false);
    expect(rows[0].errors.length).toBeGreaterThan(0);
  });

  it('marks soft duplicate when no CAT and name+date already exist', () => {
    const key = softDuplicateKey('Maria Silva', '2024-06-15');
    expect(key).toBeTruthy();
    const rows = classifyImportRows(
      [baseRow({ catNumber: undefined })],
      {
        existingCatNumbers: new Set(),
        softDuplicateKeys: new Set([key!]),
      },
    );
    expect(rows[0].status).toBe('soft_duplicate');
    expect(rows[0].selected).toBe(true);
    expect(rows[0].warnings[0]).toMatch(/Possível duplicata/);
  });
});

describe('validateRequiredImportFields', () => {
  it('requires company, victim, date, year and type', () => {
    expect(validateRequiredImportFields({})).toEqual(
      expect.arrayContaining([
        'Informe a empresa',
        'Informe o nome da vítima (mín. 2 caracteres)',
        'Informe a data do acidente',
        'Informe o ano de emissão',
        'Informe o tipo do acidente',
      ]),
    );
  });
});

describe('toDateKey', () => {
  it('keeps YYYY-MM-DD strings intact', () => {
    expect(toDateKey('2024-06-15')).toBe('2024-06-15');
    expect(toDateKey('2024-06-15T00:00:00.000Z')).toBe('2024-06-15');
  });

  it('uses local calendar day for Date instances', () => {
    const local = new Date(2024, 5, 15, 0, 0, 0);
    expect(toDateKey(local)).toBe('2024-06-15');
  });
});
