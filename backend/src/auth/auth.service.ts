import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { ActivityAction, UserRole } from '@sost/shared';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import {
  FORGOT_PASSWORD_GENERIC_MESSAGE,
  PASSWORD_RESET_COOLDOWN_MS,
  PASSWORD_RESET_MAX_ATTEMPTS,
  PASSWORD_RESET_TTL_MS,
  generatePasswordResetCode,
  hashPasswordResetCode,
  normalizeEmail,
} from './password-reset.util';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly activityLogs: ActivityLogsService,
    private readonly mailService: MailService,
  ) {}

  private async issueToken(user: {
    id: string;
    username: string;
    role: UserRole;
    email?: string;
    name?: string;
  }) {
    const payload = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };
    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: this.usersService.toPublic(user as never),
    };
  }

  async register(dto: RegisterDto) {
    const existing = await this.usersService.findByUsername(dto.username);
    if (existing) {
      throw new ConflictException('Nome de usuário já está em uso');
    }

    const email = normalizeEmail(dto.email);
    const emailTaken = await this.usersService.findByEmail(email);
    if (emailTaken) {
      throw new ConflictException('E-mail já está em uso');
    }

    const user = await this.usersService.create({
      username: dto.username,
      email,
      password: dto.password,
      role: UserRole.Viewer,
      name: dto.name,
    });

    await this.activityLogs.record({
      action: ActivityAction.AuthRegister,
      entityType: 'user',
      entityId: user.id,
      actorUserId: user.id,
      actorUsername: user.username,
      details: { role: user.role },
    });

    return this.issueToken({
      id: user.id,
      username: user.username,
      role: user.role,
      email: user.email,
      name: user.name,
    });
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByUsername(dto.username);
    if (!user) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    await this.activityLogs.record({
      action: ActivityAction.AuthLogin,
      entityType: 'user',
      entityId: user.id,
      actorUserId: user.id,
      actorUsername: user.username,
      details: { role: user.role },
    });

    return this.issueToken({
      id: user.id,
      username: user.username,
      role: user.role ?? UserRole.Viewer,
      email: user.email,
      name: user.name,
    });
  }

  /**
   * Always returns the same message (anti-enumeration).
   * When the email exists, stores a hashed OTP and attempts delivery via Resend.
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const email = normalizeEmail(dto.email);
    const user = await this.usersService.findByEmail(email);

    if (user) {
      const sentAt = user.passwordResetSentAt
        ? new Date(user.passwordResetSentAt).getTime()
        : 0;
      const withinCooldown = Date.now() - sentAt < PASSWORD_RESET_COOLDOWN_MS;

      if (!withinCooldown) {
        const code = generatePasswordResetCode();
        const now = new Date();
        await this.usersService.setPasswordReset(user.id, {
          passwordResetCodeHash: hashPasswordResetCode(code),
          passwordResetExpiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MS),
          passwordResetAttempts: 0,
          passwordResetSentAt: now,
        });

        await this.mailService.sendPasswordResetCode({
          to: email,
          username: user.username,
          code,
          expiresInMinutes: Math.round(PASSWORD_RESET_TTL_MS / 60_000),
        });
      }
    }

    return { message: FORGOT_PASSWORD_GENERIC_MESSAGE };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const email = normalizeEmail(dto.email);
    const user = await this.usersService.findByEmail(email);
    const invalidMessage = 'Código inválido ou expirado';

    if (
      !user?.passwordResetCodeHash ||
      !user.passwordResetExpiresAt ||
      new Date(user.passwordResetExpiresAt).getTime() < Date.now()
    ) {
      throw new BadRequestException(invalidMessage);
    }

    const attempts = user.passwordResetAttempts ?? 0;
    if (attempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
      await this.usersService.clearPasswordReset(user.id);
      throw new BadRequestException(invalidMessage);
    }

    const codeHash = hashPasswordResetCode(dto.code);
    if (codeHash !== user.passwordResetCodeHash) {
      await this.usersService.incrementPasswordResetAttempts(user.id);
      throw new BadRequestException(invalidMessage);
    }

    await this.usersService.updatePassword(user.id, dto.newPassword);

    await this.activityLogs.record({
      action: ActivityAction.AuthPasswordReset,
      entityType: 'user',
      entityId: user.id,
      actorUserId: user.id,
      actorUsername: user.username,
      details: {},
    });

    return { message: 'Senha redefinida com sucesso' };
  }

  async me(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException();
    }
    return this.usersService.toPublic(user);
  }
}
