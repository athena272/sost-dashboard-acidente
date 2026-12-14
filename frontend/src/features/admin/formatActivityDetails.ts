import { ROLE_LABELS, UserRole } from '@sost/shared';

export type ActivityDetailEntry = {
  key: string;
  label: string;
  value: string;
};

const DETAIL_LABELS: Record<string, string> = {
  role: 'Perfil',
  catNumber: 'Nº da CAT',
  victimName: 'Vítima',
  inserted: 'Inseridos',
  skippedDuplicate: 'Duplicatas ignoradas',
  failed: 'Falhas',
  requested: 'Enviados',
  previousRole: 'Perfil anterior',
  newRole: 'Novo perfil',
  targetRole: 'Perfil',
  hadEmail: 'Já tinha e-mail',
  targetUsername: 'Usuário',
  targetName: 'Nome',
  message: 'Mensagem',
  name: 'Nome',
};

const ROLE_KEYS = new Set(['role', 'previousRole', 'newRole', 'targetRole']);

/** Keys come from persisted logs; `Object.hasOwn` avoids matching `constructor`. */
function lookup<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function isUserRole(value: string): value is UserRole {
  return (Object.values(UserRole) as string[]).includes(value);
}

function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === '';
}

function formatRole(value: unknown): string {
  if (typeof value !== 'string') {
    return formatPlainValue(value);
  }
  return isUserRole(value) ? ROLE_LABELS[value] : value;
}

function formatPlainValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'sim' : 'não';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function formatValue(key: string, value: unknown): string {
  if (ROLE_KEYS.has(key)) return formatRole(value);
  return formatPlainValue(value);
}

export function getActivityDetailEntries(
  details: Record<string, unknown> | null | undefined,
): ActivityDetailEntry[] {
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return [];
  }

  return Object.entries(details)
    .filter(([, value]) => !isEmptyValue(value))
    .map(([key, value]) => ({
      key,
      label: lookup(DETAIL_LABELS, key) ?? key,
      value: formatValue(key, value),
    }))
    .filter((entry) => entry.value !== '');
}

export function formatActivityDetailsSummary(
  details: Record<string, unknown> | null | undefined,
): string {
  const entries = getActivityDetailEntries(details);
  if (entries.length === 0) return '—';
  return entries.map((entry) => `${entry.label}: ${entry.value}`).join(' · ');
}

export function activityDetailsPanelId(itemId: string): string {
  return `activity-details-${itemId}`;
}
