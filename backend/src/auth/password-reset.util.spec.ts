import {
  generatePasswordResetCode,
  hashPasswordResetCode,
  normalizeEmail,
} from './password-reset.util';

describe('password-reset.util', () => {
  it('normalizes email to trimmed lowercase', () => {
    expect(normalizeEmail('  Admin@Example.COM ')).toBe('admin@example.com');
  });

  it('generates a 6-digit numeric code', () => {
    const code = generatePasswordResetCode();
    expect(code).toMatch(/^\d{6}$/);
  });

  it('hashes codes deterministically with sha256 hex', () => {
    const a = hashPasswordResetCode('123456');
    const b = hashPasswordResetCode('123456');
    const c = hashPasswordResetCode('654321');
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
    expect(a).not.toBe(c);
  });
});
