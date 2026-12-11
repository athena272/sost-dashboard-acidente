import { describe, expect, it } from 'vitest';
import { AccidentType } from '@sost/shared';
import {
  canCommitImport,
  countSelected,
  removeImportRow,
  selectedRowsToCommitPayload,
  sortImportRowsForReview,
  toggleRowSelected,
  updateImportRowData,
} from './importPreviewHelpers';
import type { ClassifiedImportRow } from './importTypes';

function row(
  overrides: Partial<ClassifiedImportRow> & { clientRowId: string },
): ClassifiedImportRow {
  return {
    spreadsheetRowNumber: 2,
    status: 'new',
    selected: true,
    errors: [],
    warnings: [],
    data: {
      company: 'EBSERH',
      victimName: 'Maria Teste',
      accidentDate: '2024-06-01',
      emissionYear: 2024,
      accidentType: AccidentType.Typical,
      catNumber: 'NEW-1',
    },
    ...overrides,
  };
}

describe('importPreviewHelpers', () => {
  it('counts selected rows', () => {
    const rows = [
      row({ clientRowId: 'a', selected: true }),
      row({ clientRowId: 'b', selected: false }),
    ];
    expect(countSelected(rows)).toBe(1);
  });

  it('does not allow selecting duplicate_cat rows', () => {
    const rows = [
      row({
        clientRowId: 'dup',
        status: 'duplicate_cat',
        selected: false,
      }),
    ];
    const next = toggleRowSelected(rows, 'dup', true);
    expect(next[0].selected).toBe(false);
  });

  it('removes a row by clientRowId', () => {
    const rows = [
      row({ clientRowId: 'keep' }),
      row({ clientRowId: 'drop' }),
    ];
    expect(removeImportRow(rows, 'drop')).toHaveLength(1);
  });

  it('marks edited row invalid when required field cleared', () => {
    const rows = [row({ clientRowId: 'edit' })];
    const next = updateImportRowData(rows, 'edit', { victimName: '' });
    expect(next[0].status).toBe('invalid');
    expect(next[0].selected).toBe(false);
    expect(next[0].errors.length).toBeGreaterThan(0);
  });

  it('builds commit payload only from valid selected rows', () => {
    const rows = [
      row({ clientRowId: 'ok' }),
      row({
        clientRowId: 'dup',
        status: 'duplicate_cat',
        selected: false,
      }),
      row({
        clientRowId: 'bad',
        status: 'invalid',
        selected: false,
        data: { company: 'EBSERH' },
      }),
    ];
    const payload = selectedRowsToCommitPayload(rows);
    expect(payload).toHaveLength(1);
    expect(payload[0].clientRowId).toBe('ok');
    expect(payload[0].company).toBe('EBSERH');
  });

  it('canCommitImport requires at least one selectable row', () => {
    expect(
      canCommitImport([
        row({
          clientRowId: 'dup',
          status: 'duplicate_cat',
          selected: false,
        }),
      ]),
    ).toBe(false);
    expect(canCommitImport([row({ clientRowId: 'ok' })])).toBe(true);
  });

  it('sorts new and soft duplicates before invalid and locked duplicates', () => {
    const sorted = sortImportRowsForReview([
      row({
        clientRowId: 'dup',
        status: 'duplicate_cat',
        selected: false,
        spreadsheetRowNumber: 2,
      }),
      row({
        clientRowId: 'bad',
        status: 'invalid',
        selected: false,
        spreadsheetRowNumber: 10,
        data: { company: 'EBSERH' },
      }),
      row({
        clientRowId: 'new-late',
        status: 'new',
        spreadsheetRowNumber: 374,
      }),
      row({
        clientRowId: 'soft',
        status: 'soft_duplicate',
        spreadsheetRowNumber: 50,
      }),
      row({
        clientRowId: 'new-early',
        status: 'new',
        spreadsheetRowNumber: 20,
      }),
    ]);

    expect(sorted.map((r) => r.clientRowId)).toEqual([
      'new-early',
      'new-late',
      'soft',
      'bad',
      'dup',
    ]);
  });
});
