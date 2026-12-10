import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { ActivityAction, UserRole } from '@sost/shared';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { MailService } from '../mail/mail.service';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import {
  FORGOT_PASSWORD_GENERIC_MESSAGE,
  PASSWORD_RESET_MAX_ATTEMPTS,
  hashPasswordResetCode,
} from './password-reset.util';

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: {
    findByUsername: jest.Mock;
    findByEmail: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    toPublic: jest.Mock;
    setPasswordReset: jest.Mock;
    clearPasswordReset: jest.Mock;
    incrementPasswordResetAttempts: jest.Mock;
    updatePassword: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock };
  let activityLogs: { record: jest.Mock };
  let mailService: { sendPasswordResetCode: jest.Mock };

  beforeEach(async () => {
    usersService = {
      findByUsername: jest.fn(),
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      toPublic: jest.fn((user) => ({
        id: user.id,
        username: user.username,
        role: user.role,
        email: user.email,
        name: user.name,
      })),
      setPasswordReset: jest.fn().mockResolvedValue(undefined),
      clearPasswordReset: jest.fn().mockResolvedValue(undefined),
      incrementPasswordResetAttempts: jest.fn().mockResolvedValue(undefined),
      updatePassword: jest.fn().mockResolvedValue(undefined),
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('token-123'),
    };
    activityLogs = {
      record: jest.fn().mockResolvedValue(undefined),
    };
    mailService = {
      sendPasswordResetCode: jest.fn().mockResolvedValue(true),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
        { provide: ActivityLogsService, useValue: activityLogs },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  it('returns token for valid credentials', async () => {
    const passwordHash = await bcrypt.hash('admin123', 10);
    usersService.findByUsername.mockResolvedValue({
      id: '1',
      username: 'admin',
      passwordHash,
      role: UserRole.Admin,
      email: 'admin@example.com',
    });

    const result = await authService.login({
      username: 'admin',
      password: 'admin123',
    });

    expect(result.accessToken).toBe('token-123');
    expect(result.user.username).toBe('admin');
    expect(result.user.role).toBe(UserRole.Admin);
  });

  it('rejects invalid password', async () => {
    const passwordHash = await bcrypt.hash('admin123', 10);
    usersService.findByUsername.mockResolvedValue({
      id: '1',
      username: 'admin',
      passwordHash,
      role: UserRole.Admin,
    });

    await expect(
      authService.login({ username: 'admin', password: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('registers always as viewer with email', async () => {
    usersService.findByUsername.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue(null);
    usersService.create.mockResolvedValue({
      id: '2',
      username: 'novo',
      role: UserRole.Viewer,
      email: 'novo@example.com',
      name: 'Novo',
    });

    const result = await authService.register({
      username: 'novo',
      email: 'novo@example.com',
      password: 'senha123',
      name: 'Novo',
    });

    expect(usersService.create).toHaveBeenCalledWith({
      username: 'novo',
      email: 'novo@example.com',
      password: 'senha123',
      role: UserRole.Viewer,
      name: 'Novo',
    });
    expect(result.user.role).toBe(UserRole.Viewer);
  });

  it('rejects register when email is taken', async () => {
    usersService.findByUsername.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue({ id: '9' });

    await expect(
      authService.register({
        username: 'novo',
        email: 'taken@example.com',
        password: 'senha123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  describe('forgotPassword', () => {
    it('returns generic message when email is unknown', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      const result = await authService.forgotPassword({
        email: 'missing@example.com',
      });

      expect(result.message).toBe(FORGOT_PASSWORD_GENERIC_MESSAGE);
      expect(usersService.setPasswordReset).not.toHaveBeenCalled();
      expect(mailService.sendPasswordResetCode).not.toHaveBeenCalled();
    });

    it('stores hashed OTP and sends email when user exists', async () => {
      usersService.findByEmail.mockResolvedValue({
        id: '1',
        username: 'viewer1',
        email: 'viewer@example.com',
      });

      const result = await authService.forgotPassword({
        email: 'viewer@example.com',
      });

      expect(result.message).toBe(FORGOT_PASSWORD_GENERIC_MESSAGE);
      expect(usersService.setPasswordReset).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({
          passwordResetCodeHash: expect.any(String),
          passwordResetExpiresAt: expect.any(Date),
          passwordResetAttempts: 0,
          passwordResetSentAt: expect.any(Date),
        }),
      );
      expect(mailService.sendPasswordResetCode).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'viewer@example.com',
          username: 'viewer1',
          code: expect.stringMatching(/^\d{6}$/),
          expiresInMinutes: 15,
        }),
      );
    });

    it('skips resend during cooldown', async () => {
      usersService.findByEmail.mockResolvedValue({
        id: '1',
        username: 'viewer1',
        email: 'viewer@example.com',
        passwordResetSentAt: new Date(),
      });

      await authService.forgotPassword({ email: 'viewer@example.com' });

      expect(usersService.setPasswordReset).not.toHaveBeenCalled();
      expect(mailService.sendPasswordResetCode).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const code = '482193';

    it('updates password when code is valid', async () => {
      usersService.findByEmail.mockResolvedValue({
        id: '1',
        username: 'viewer1',
        email: 'viewer@example.com',
        passwordResetCodeHash: hashPasswordResetCode(code),
        passwordResetExpiresAt: new Date(Date.now() + 60_000),
        passwordResetAttempts: 0,
      });

      const result = await authService.resetPassword({
        email: 'viewer@example.com',
        code,
        newPassword: 'novaSenha1',
      });

      expect(result.message).toBe('Senha redefinida com sucesso');
      expect(usersService.updatePassword).toHaveBeenCalledWith('1', 'novaSenha1');
      expect(activityLogs.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: ActivityAction.AuthPasswordReset,
          entityId: '1',
        }),
      );
    });

    it('rejects wrong code and increments attempts', async () => {
      usersService.findByEmail.mockResolvedValue({
        id: '1',
        username: 'viewer1',
        email: 'viewer@example.com',
        passwordResetCodeHash: hashPasswordResetCode(code),
        passwordResetExpiresAt: new Date(Date.now() + 60_000),
        passwordResetAttempts: 0,
      });

      await expect(
        authService.resetPassword({
          email: 'viewer@example.com',
          code: '000000',
          newPassword: 'novaSenha1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(usersService.incrementPasswordResetAttempts).toHaveBeenCalledWith(
        '1',
      );
      expect(usersService.updatePassword).not.toHaveBeenCalled();
    });

    it('rejects expired code', async () => {
      usersService.findByEmail.mockResolvedValue({
        id: '1',
        username: 'viewer1',
        email: 'viewer@example.com',
        passwordResetCodeHash: hashPasswordResetCode(code),
        passwordResetExpiresAt: new Date(Date.now() - 1_000),
        passwordResetAttempts: 0,
      });

      await expect(
        authService.resetPassword({
          email: 'viewer@example.com',
          code,
          newPassword: 'novaSenha1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('clears reset after max attempts', async () => {
      usersService.findByEmail.mockResolvedValue({
        id: '1',
        username: 'viewer1',
        email: 'viewer@example.com',
        passwordResetCodeHash: hashPasswordResetCode(code),
        passwordResetExpiresAt: new Date(Date.now() + 60_000),
        passwordResetAttempts: PASSWORD_RESET_MAX_ATTEMPTS,
      });

      await expect(
        authService.resetPassword({
          email: 'viewer@example.com',
          code,
          newPassword: 'novaSenha1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(usersService.clearPasswordReset).toHaveBeenCalledWith('1');
      expect(usersService.updatePassword).not.toHaveBeenCalled();
    });
  });
});
