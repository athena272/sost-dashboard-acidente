import { ApiError } from './api';

const TECHNICAL_VALIDATION_PATTERN =
  /(?:^|,\s*)(?:rows\.\d+\.)?[a-zA-Z][\w.]* must |should not exist|must be |must match |must be shorter|must be longer|must be an? |each value in/i;

export const IMPORT_COMMIT_USER_ERROR =
  'Não foi possível concluir a importação porque alguns dados da planilha não puderam ser validados. Analise o arquivo novamente. Se o problema continuar, anote o horário e peça ajuda ao suporte.';

export const IMPORT_PREVIEW_USER_ERROR =
  'Não foi possível analisar a planilha. Confira se o arquivo está no formato esperado e tente de novo. Se o problema continuar, anote o horário e peça ajuda ao suporte.';

export function isTechnicalValidationMessage(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  return TECHNICAL_VALIDATION_PATTERN.test(text);
}

export function toUserFacingImportError(
  err: unknown,
  fallback: string,
): string {
  if (err instanceof ApiError && err.status === 0) {
    return err.message;
  }
  if (err instanceof Error && isTechnicalValidationMessage(err.message)) {
    return fallback;
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}
