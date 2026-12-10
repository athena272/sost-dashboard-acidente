import { describe, expect, it } from 'vitest';
import { AccidentType } from '@sost/shared';
import {
  accidentFormSchema,
  adminUserEmailSchema,
  editorRequestSchema,
  forgotPasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from './formSchemas';

describe('loginSchema', () => {
  it('rejects empty credentials', () => {
    const result = loginSchema.safeParse({ username: '', password: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path[0] === 'username')).toBe(
        true,
      );
      expect(result.error.issues.some((i) => i.path[0] === 'password')).toBe(
        true,
      );
    }
  });

  it('accepts valid credentials', () => {
    const result = loginSchema.safeParse({
      username: 'admin',
      password: 'secret',
    });
    expect(result.success).toBe(true);
  });
});

describe('registerSchema', () => {
  it('requires username min 3, email and password min 6', () => {
    const result = registerSchema.safeParse({
      username: 'ab',
      email: 'not-an-email',
      password: '123',
    });
    expect(result.success).toBe(false);
  });

  it('accepts valid register payload', () => {
    const result = registerSchema.safeParse({
      username: 'novo',
      email: 'novo@example.com',
      password: 'senha12',
      name: 'Novo',
    });
    expect(result.success).toBe(true);
  });
});

describe('forgotPasswordSchema', () => {
  it('rejects invalid email', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'x' }).success).toBe(false);
  });

  it('accepts a valid email', () => {
    expect(
      forgotPasswordSchema.safeParse({ email: 'user@example.com' }).success,
    ).toBe(true);
  });
});

describe('adminUserEmailSchema', () => {
  it('rejects empty email', () => {
    expect(adminUserEmailSchema.safeParse({ email: '' }).success).toBe(false);
  });

  it('accepts a valid email', () => {
    expect(
      adminUserEmailSchema.safeParse({ email: 'admin@example.com' }).success,
    ).toBe(true);
  });
});

describe('resetPasswordSchema', () => {
  it('requires matching passwords and a 6-digit code', () => {
    const result = resetPasswordSchema.safeParse({
      email: 'user@example.com',
      code: '12',
      newPassword: 'senha12',
      confirmPassword: 'outra',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a valid reset payload', () => {
    const result = resetPasswordSchema.safeParse({
      email: 'user@example.com',
      code: '482193',
      newPassword: 'senha12',
      confirmPassword: 'senha12',
    });
    expect(result.success).toBe(true);
  });
});

describe('profileSchema', () => {
  it('requires a valid email', () => {
    expect(profileSchema.safeParse({ name: 'A', email: '' }).success).toBe(
      false,
    );
  });

  it('accepts name and email', () => {
    expect(
      profileSchema.safeParse({
        name: 'Maria',
        email: 'maria@example.com',
      }).success,
    ).toBe(true);
  });
});

const validAccident = {
  company: 'EBSERH',
  victimName: 'Maria Silva',
  accidentDate: '2024-03-10',
  emissionYear: '2024',
  accidentType: AccidentType.Typical,
};

describe('accidentFormSchema', () => {
  it('rejects empty form', () => {
    const result = accidentFormSchema.safeParse({
      company: '',
      victimName: '',
      accidentDate: '',
      emissionYear: '',
      accidentType: '',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const keys = result.error.issues.map((i) => i.path[0]);
      expect(keys).toEqual(
        expect.arrayContaining([
          'company',
          'victimName',
          'accidentDate',
          'emissionYear',
          'accidentType',
        ]),
      );
    }
  });

  it('rejects form with only company/year defaults (pre-filled empty create)', () => {
    const result = accidentFormSchema.safeParse({
      company: 'EBSERH',
      victimName: '',
      accidentDate: '',
      emissionYear: String(new Date().getFullYear()),
      accidentType: '',
    });
    expect(result.success).toBe(false);
  });

  it('requires victim name with at least 2 characters', () => {
    const result = accidentFormSchema.safeParse({
      ...validAccident,
      victimName: 'A',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('vítima');
    }
  });

  it('accepts a minimal valid accident', () => {
    const result = accidentFormSchema.safeParse(validAccident);
    expect(result.success).toBe(true);
  });
});

describe('editorRequestSchema', () => {
  it('requires name with at least 2 characters', () => {
    const result = editorRequestSchema.safeParse({ name: 'A' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('nome');
    }
  });

  it('accepts name and optional message', () => {
    const result = editorRequestSchema.safeParse({
      name: 'Maria Silva',
      message: 'Preciso cadastrar CATs',
    });
    expect(result.success).toBe(true);
  });
});
