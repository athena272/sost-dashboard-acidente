import { createHash, randomInt } from 'crypto';

export const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
export const PASSWORD_RESET_MAX_ATTEMPTS = 5;
export const PASSWORD_RESET_COOLDOWN_MS = 60 * 1000;

export const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'Se o e-mail estiver cadastrado, enviamos um código de verificação.';

export function generatePasswordResetCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export function hashPasswordResetCode(code: string): string {
  return createHash('sha256').update(code.trim()).digest('hex');
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
