import {
  AccidentStatus,
  AccidentType,
  Sex,
} from '@sost/shared';

function normalizeText(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  return text.length ? text : undefined;
}

export function normalizeAccidentType(value: unknown): AccidentType | undefined {
  const text = normalizeText(value);
  if (!text) return undefined;

  const key = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

  if (key.includes('doenca')) return AccidentType.OccupationalDisease;
  if (key.includes('trajeto')) return AccidentType.Commute;
  if (key.includes('tipic') || key.includes('typical')) return AccidentType.Typical;

  return undefined;
}

export function normalizeSex(value: unknown): Sex | undefined {
  const text = normalizeText(value);
  if (!text) return undefined;
  const key = text.toLowerCase();
  if (key.startsWith('m')) return Sex.Male;
  if (key.startsWith('f')) return Sex.Female;
  return Sex.Other;
}

export function normalizeStatus(value: unknown): AccidentStatus {
  const text = normalizeText(value);
  if (!text) return AccidentStatus.Unknown;

  const key = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

  if (key.includes('arquiv') || key.includes('aquiv')) return AccidentStatus.Archive;
  if (key.includes('acompanh')) return AccidentStatus.FollowUp;
  if (key.includes('parte')) return AccidentStatus.PartiallyAttended;
  if (key.includes('atendid')) return AccidentStatus.Attended;
  return AccidentStatus.Unknown;
}

export function toOptionalDate(value: unknown): Date | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function toOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatClockTime(
  hours: number,
  minutes: number,
  seconds: number,
): string | undefined {
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    !Number.isInteger(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return undefined;
  }
  if (seconds === 0) {
    return `${pad2(hours)}:${pad2(minutes)}`;
  }
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

function clockFromDate(value: Date): string | undefined {
  if (Number.isNaN(value.getTime())) return undefined;
  return formatClockTime(
    value.getHours(),
    value.getMinutes(),
    value.getSeconds(),
  );
}

function clockFromExcelFraction(value: number): string | undefined {
  if (!Number.isFinite(value) || value < 0 || value >= 1) return undefined;
  const totalSeconds = Math.round(value * 24 * 60 * 60) % (24 * 60 * 60);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return formatClockTime(hours, minutes, seconds);
}

function clockFromText(text: string): string | undefined {
  const clockMatch = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (clockMatch) {
    return formatClockTime(
      Number(clockMatch[1]),
      Number(clockMatch[2]),
      clockMatch[3] === undefined ? 0 : Number(clockMatch[3]),
    );
  }

  const isoMatch = text.match(/T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (isoMatch) {
    return formatClockTime(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      isoMatch[3] === undefined ? 0 : Number(isoMatch[3]),
    );
  }

  const embeddedClock = text.match(/\b(\d{2}):(\d{2}):(\d{2})\b/);
  if (embeddedClock) {
    return formatClockTime(
      Number(embeddedClock[1]),
      Number(embeddedClock[2]),
      Number(embeddedClock[3]),
    );
  }

  return undefined;
}

/**
 * Normaliza hora do acidente vinda do formulário, Excel (Date/serial) ou
 * `Date.toString()`. Resultado curto o bastante para o MaxLength(50) do DTO.
 */
export function normalizeAccidentTime(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;

  if (value instanceof Date) {
    return clockFromDate(value);
  }

  if (typeof value === 'number') {
    return clockFromExcelFraction(value);
  }

  const text = String(value).trim();
  if (!text) return undefined;

  const fromText = clockFromText(text);
  if (fromText) return fromText;

  if (text.length <= 50) return text;
  return undefined;
}

export function isLikelyGarbageRow(row: {
  company?: string;
  catNumber?: string;
  victimName?: string;
  accidentType?: AccidentType;
}): boolean {
  if (!row.catNumber && !row.victimName) return true;
  if (row.company && /^\d+$/.test(row.company)) return true;
  if (row.company && ['obs:', 'media mes', 'média mês', 'i', 'l'].includes(row.company.toLowerCase())) {
    return true;
  }
  return false;
}

export { normalizeText };
