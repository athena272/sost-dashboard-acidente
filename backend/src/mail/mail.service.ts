import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { parseNotificationEmails } from './parse-notification-emails';
import {
  buildNewEditorRequestEmail,
  type NewEditorRequestEmailInput,
} from './templates/new-editor-request.email';
import {
  buildPasswordResetEmail,
  type PasswordResetEmailInput,
} from './templates/password-reset.email';

export type NotifyNewEditorRequestInput = NewEditorRequestEmailInput & {
  requestId?: string;
};

export type SendPasswordResetCodeInput = PasswordResetEmailInput & {
  to: string;
};

type SmtpCredentials = {
  host: string;
  port: number;
  user: string;
  pass: string;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService) {}

  private smtpCredentials(): SmtpCredentials | null {
    const user = this.config.get<string>('SMTP_USER')?.trim();
    const pass = this.config.get<string>('SMTP_PASS')?.trim();
    if (!user || !pass) {
      return null;
    }

    const host =
      this.config.get<string>('SMTP_HOST')?.trim() || 'smtp.gmail.com';
    const portRaw = this.config.get<string>('SMTP_PORT')?.trim();
    const port = portRaw ? Number(portRaw) : 587;

    return {
      host,
      port: Number.isFinite(port) && port > 0 ? port : 587,
      user,
      pass,
    };
  }

  private mailFrom(user: string): string {
    const configured = this.config.get<string>('MAIL_FROM')?.trim();
    if (configured) {
      return configured;
    }
    return `SOST Dashboard <${user}>`;
  }

  /**
   * Sends an HTML alert when a viewer requests the Editor role.
   * No-ops when SMTP credentials or ADMIN_NOTIFICATION_EMAILS are missing.
   * Never throws — email failure must not break request creation.
   */
  async notifyNewEditorRequest(
    input: NotifyNewEditorRequestInput,
  ): Promise<void> {
    const smtp = this.smtpCredentials();
    const recipients = parseNotificationEmails(
      this.config.get<string>('ADMIN_NOTIFICATION_EMAILS'),
    );

    if (!smtp || recipients.length === 0) {
      this.logger.debug(
        'Skipping editor-request email: SMTP credentials or ADMIN_NOTIFICATION_EMAILS not configured',
      );
      return;
    }

    const { subject, html, text } = buildNewEditorRequestEmail(input);

    try {
      const transporter = this.createTransporter(smtp);
      await transporter.sendMail({
        from: this.mailFrom(smtp.user),
        to: recipients.join(', '),
        subject,
        html,
        text,
      });

      this.logger.log(
        `Editor-request email sent to ${recipients.length} recipient(s) (requestId=${input.requestId ?? 'n/a'})`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Failed to send editor-request email (requestId=${input.requestId ?? 'n/a'}): ${message}`,
      );
    }
  }

  /**
   * Sends the password-reset OTP to the account holder.
   * Returns false when SMTP is not configured or delivery fails — never throws.
   */
  async sendPasswordResetCode(
    input: SendPasswordResetCodeInput,
  ): Promise<boolean> {
    const smtp = this.smtpCredentials();
    const to = input.to.trim();

    if (!smtp || !to) {
      this.logger.warn(
        'Skipping password-reset email: SMTP credentials missing or empty recipient',
      );
      return false;
    }

    const { subject, html, text } = buildPasswordResetEmail({
      username: input.username,
      code: input.code,
      expiresInMinutes: input.expiresInMinutes,
    });

    try {
      const transporter = this.createTransporter(smtp);
      await transporter.sendMail({
        from: this.mailFrom(smtp.user),
        to,
        subject,
        html,
        text,
      });

      this.logger.log(`Password-reset email sent to ${to}`);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Failed to send password-reset email to ${to}: ${message}`);
      return false;
    }
  }

  /** Exposed for tests — override via spy. */
  createTransporter(smtp: SmtpCredentials): Transporter {
    return nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });
  }
}
