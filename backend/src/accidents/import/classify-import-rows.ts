import {
  AccidentStatus,
  AccidentType,
  Sex,
} from '@sost/shared';

export type ImportRowStatus =
  | 'new'
  | 'duplicate_cat'
  | 'invalid'
  | 'soft_duplicate';

export type ImportParsedRow = {
  reportNumber?: number;
  company?: string;
  catNumber?: string;
  victimName?: string;
  sex?: Sex;
  role?: string;
  accidentMonth?: string;
  sector?: string;
  employeeAllocation?: string;
  accidentDate?: Date | string;
  emissionYear?: number;
  emissionDate?: Date | string;
  accidentTime?: string;
  bodyPart?: string;
  causingAgent?: string;
  accidentType?: AccidentType;
  cid?: string;
  daysOff?: number;
  destinationSector?: string;
  subject?: string;
  seiReference?: string;
  responseDeadline?: Date | string;
  remainingDeadline?: string;
  status?: AccidentStatus;
  notes?: string;
};

export type SoftDuplicateKey = {
  victimName: string;
  accidentDateKey: string;
};

export type ClassifyImportContext = {
  existingCatNumbers: Set<string>;
  softDuplicateKeys: Set<string>;
};

export type ClassifiedImportRow = {
  clientRowId: string;
  spreadsheetRowNumber: number;
  status: ImportRowStatus;
  selected: boolean;
  errors: string[];
  warnings: string[];
  existingAccidentId?: string;
  data: ImportPreviewData;
};

/** JSON-safe preview payload (dates as YYYY-MM-DD). */
export type ImportPreviewData = {
  reportNumber?: number;
  company?: string;
  catNumber?: string;
  victimName?: string;
  sex?: Sex;
  role?: string;
  accidentMonth?: string;
  sector?: string;
  employeeAllocation?: string;
  accidentDate?: string;
  emissionYear?: number;
  emissionDate?: string;
  accidentTime?: string;
  bodyPart?: string;
  causingAgent?: string;
  accidentType?: AccidentType;
  cid?: string;
  daysOff?: number;
  destinationSector?: string;
  subject?: string;
  seiReference?: string;
  responseDeadline?: string;
  remainingDeadline?: string;
  status?: AccidentStatus;
  notes?: string;
};

export function normalizeCatNumber(value: string | undefined | null): string {
  return (value ?? '').trim();
}

function formatLocalDateKey(value: Date): string | undefined {
  if (Number.isNaN(value.getTime())) return undefined;
  // Prefer calendar day in local time so Excel date-only cells don't shift via UTC.
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, '0');
  const d = String(value.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toDateKey(value: Date | string | undefined | null): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (value instanceof Date) {
    return formatLocalDateKey(value);
  }
  const text = String(value).trim();
  if (!text) return undefined;
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const parsed = new Date(text);
  return formatLocalDateKey(parsed);
}

export function softDuplicateKey(
  victimName: string | undefined,
  accidentDate: Date | string | undefined,
): string | undefined {
  const name = (victimName ?? '').trim().toLowerCase();
  const dateKey = toDateKey(accidentDate);
  if (!name || !dateKey) return undefined;
  return `${name}|${dateKey}`;
}

function toIsoDateString(value: Date | string | undefined): string | undefined {
  return toDateKey(value);
}

export function toPreviewData(row: ImportParsedRow): ImportPreviewData {
  return {
    reportNumber: row.reportNumber,
    company: row.company,
    catNumber: row.catNumber,
    victimName: row.victimName,
    sex: row.sex,
    role: row.role,
    accidentMonth: row.accidentMonth,
    sector: row.sector,
    employeeAllocation: row.employeeAllocation,
    accidentDate: toIsoDateString(row.accidentDate),
    emissionYear: row.emissionYear,
    emissionDate: toIsoDateString(row.emissionDate),
    accidentTime: row.accidentTime,
    bodyPart: row.bodyPart,
    causingAgent: row.causingAgent,
    accidentType: row.accidentType,
    cid: row.cid,
    daysOff: row.daysOff,
    destinationSector: row.destinationSector,
    subject: row.subject,
    seiReference: row.seiReference,
    responseDeadline: toIsoDateString(row.responseDeadline),
    remainingDeadline: row.remainingDeadline,
    status: row.status,
    notes: row.notes,
  };
}

export function validateRequiredImportFields(data: ImportPreviewData): string[] {
  const errors: string[] = [];
  if (!data.company?.trim()) errors.push('Informe a empresa');
  if (!data.victimName?.trim() || data.victimName.trim().length < 2) {
    errors.push('Informe o nome da vítima (mín. 2 caracteres)');
  }
  if (!data.accidentDate) errors.push('Informe a data do acidente');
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

/**
 * Pure classification of parsed spreadsheet rows against existing DB keys.
 * Duplicate CAT in-file: first occurrence wins; later ones are duplicate_cat.
 */
export function classifyImportRows(
  rows: ImportParsedRow[],
  context: ClassifyImportContext,
  options?: { startRowNumber?: number },
): ClassifiedImportRow[] {
  const startRowNumber = options?.startRowNumber ?? 2;
  const seenInFile = new Set<string>();

  return rows.map((row, index) => {
    const spreadsheetRowNumber = startRowNumber + index;
    const clientRowId = `row-${spreadsheetRowNumber}`;
    const data = toPreviewData(row);
    const fieldErrors = validateRequiredImportFields(data);
    const cat = normalizeCatNumber(data.catNumber);
    const warnings: string[] = [];

    if (fieldErrors.length > 0) {
      return {
        clientRowId,
        spreadsheetRowNumber,
        status: 'invalid' as const,
        selected: false,
        errors: fieldErrors,
        warnings,
        data,
      };
    }

    if (cat) {
      const alreadyInDb = context.existingCatNumbers.has(cat);
      const alreadyInFile = seenInFile.has(cat);
      seenInFile.add(cat);
      if (alreadyInDb || alreadyInFile) {
        return {
          clientRowId,
          spreadsheetRowNumber,
          status: 'duplicate_cat' as const,
          selected: false,
          errors: [],
          warnings: [
            alreadyInFile
              ? 'Nº da CAT repetido nesta planilha'
              : 'Nº da CAT já cadastrado no sistema',
          ],
          data,
        };
      }
      return {
        clientRowId,
        spreadsheetRowNumber,
        status: 'new' as const,
        selected: true,
        errors: [],
        warnings,
        data,
      };
    }

    const softKey = softDuplicateKey(data.victimName, data.accidentDate);
    if (softKey && context.softDuplicateKeys.has(softKey)) {
      warnings.push(
        'Possível duplicata: mesma vítima e data do acidente já existem (sem Nº da CAT)',
      );
      return {
        clientRowId,
        spreadsheetRowNumber,
        status: 'soft_duplicate' as const,
        selected: true,
        errors: [],
        warnings,
        data,
      };
    }

    return {
      clientRowId,
      spreadsheetRowNumber,
      status: 'new' as const,
      selected: true,
      errors: [],
      warnings,
      data,
    };
  });
}
