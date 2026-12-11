import type {
  AccidentStatus,
  AccidentType,
  Sex,
} from '@sost/shared';

export type ImportRowStatus =
  | 'new'
  | 'duplicate_cat'
  | 'invalid'
  | 'soft_duplicate';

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

export type ImportPreviewResponse = {
  rows: ClassifiedImportRow[];
  summary: {
    total: number;
    newCount: number;
    duplicateCatCount: number;
    invalidCount: number;
    softDuplicateCount: number;
    parseSkipped: number;
    parseErrors: string[];
  };
};

export type ImportCommitResponse = {
  inserted: number;
  skippedDuplicate: number;
  failed: number;
  errors: string[];
};

export type ImportCommitRow = ImportPreviewData & {
  company: string;
  victimName: string;
  accidentDate: string;
  emissionYear: number;
  accidentType: AccidentType;
  clientRowId?: string;
};

export const IMPORT_STATUS_LABELS: Record<ImportRowStatus, string> = {
  new: 'Novo',
  duplicate_cat: 'CAT duplicada',
  invalid: 'Inválido',
  soft_duplicate: 'Possível duplicata',
};
