import { AccidentType } from '@sost/shared';
import type {
  ClassifiedImportRow,
  ImportCommitRow,
  ImportPreviewData,
  ImportRowStatus,
} from './importTypes';

export function countSelected(rows: ClassifiedImportRow[]): number {
  return rows.filter((row) => row.selected).length;
}

export function canCommitImport(rows: ClassifiedImportRow[]): boolean {
  return rows.some((row) => row.selected && row.status !== 'duplicate_cat');
}

export function toggleRowSelected(
  rows: ClassifiedImportRow[],
  clientRowId: string,
  selected: boolean,
): ClassifiedImportRow[] {
  return rows.map((row) => {
    if (row.clientRowId !== clientRowId) return row;
    if (row.status === 'duplicate_cat') {
      return { ...row, selected: false };
    }
    return { ...row, selected };
  });
}

export function removeImportRow(
  rows: ClassifiedImportRow[],
  clientRowId: string,
): ClassifiedImportRow[] {
  return rows.filter((row) => row.clientRowId !== clientRowId);
}

export function updateImportRowData(
  rows: ClassifiedImportRow[],
  clientRowId: string,
  patch: Partial<ImportPreviewData>,
): ClassifiedImportRow[] {
  return rows.map((row) => {
    if (row.clientRowId !== clientRowId) return row;
    if (row.status === 'duplicate_cat') return row;
    const data = { ...row.data, ...patch };
    const errors = validateImportPreviewData(data);
    const nextStatus: ImportRowStatus =
      errors.length > 0
        ? 'invalid'
        : row.status === 'soft_duplicate'
          ? 'soft_duplicate'
          : 'new';
    return {
      ...row,
      data,
      errors,
      status: nextStatus,
      selected: errors.length > 0 ? false : row.selected || nextStatus === 'new',
    };
  });
}

export function validateImportPreviewData(data: ImportPreviewData): string[] {
  const errors: string[] = [];
  if (!data.company?.trim()) errors.push('Informe a empresa');
  if (!data.victimName?.trim() || data.victimName.trim().length < 2) {
    errors.push('Informe o nome da vítima (mín. 2 caracteres)');
  }
  if (!data.accidentDate?.trim()) errors.push('Informe a data do acidente');
  if (
    data.emissionYear === undefined ||
    data.emissionYear === null ||
    !Number.isInteger(data.emissionYear)
  ) {
    errors.push('Informe o ano de emissão');
  }
  if (!data.accidentType) errors.push('Informe o tipo do acidente');
  return errors;
}

export function selectedRowsToCommitPayload(
  rows: ClassifiedImportRow[],
): ImportCommitRow[] {
  return rows
    .filter((row) => row.selected && row.status !== 'duplicate_cat')
    .filter((row) => validateImportPreviewData(row.data).length === 0)
    .map((row) => ({
      ...row.data,
      company: row.data.company!.trim(),
      victimName: row.data.victimName!.trim(),
      accidentDate: row.data.accidentDate!,
      emissionYear: row.data.emissionYear!,
      accidentType: row.data.accidentType as AccidentType,
      clientRowId: row.clientRowId,
    }));
}

export function summarizeSelection(rows: ClassifiedImportRow[]): {
  selected: number;
  duplicateLocked: number;
  invalidSelected: number;
} {
  return {
    selected: countSelected(rows),
    duplicateLocked: rows.filter((r) => r.status === 'duplicate_cat').length,
    invalidSelected: rows.filter((r) => r.selected && r.status === 'invalid')
      .length,
  };
}

/** Review order: actionable rows first, then invalid, then locked duplicates. */
const REVIEW_STATUS_ORDER: Record<ImportRowStatus, number> = {
  new: 0,
  soft_duplicate: 1,
  invalid: 2,
  duplicate_cat: 3,
};

export function sortImportRowsForReview(
  rows: ClassifiedImportRow[],
): ClassifiedImportRow[] {
  return [...rows].sort((a, b) => {
    const byStatus =
      REVIEW_STATUS_ORDER[a.status] - REVIEW_STATUS_ORDER[b.status];
    if (byStatus !== 0) return byStatus;
    return a.spreadsheetRowNumber - b.spreadsheetRowNumber;
  });
}
