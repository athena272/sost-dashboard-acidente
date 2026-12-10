import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

describe('MailService', () => {
  let configValues: Record<string, string | undefined>;
  let service: MailService;
  let sendMailMock: jest.Mock;

  beforeEach(() => {
    configValues = {};
    sendMailMock = jest.fn().mockResolvedValue({ messageId: 'msg_1' });

    const config = {
      get: (key: string) => configValues[key],
    } as ConfigService;

    service = new MailService(config);
    jest.spyOn(service, 'createTransporter').mockReturnValue({
      sendMail: sendMailMock,
    } as never);
  });

  function withSmtp() {
    configValues.SMTP_USER = 'alerts@gmail.com';
    configValues.SMTP_PASS = 'app-password';
  }

  it('does not call SMTP when credentials are missing', async () => {
    configValues.ADMIN_NOTIFICATION_EMAILS = 'admin@example.com';

    await service.notifyNewEditorRequest({
      username: 'viewer1',
      name: 'Maria',
    });

    expect(service.createTransporter).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('does not call SMTP when recipient list is empty', async () => {
    withSmtp();
    configValues.ADMIN_NOTIFICATION_EMAILS = ' , ';

    await service.notifyNewEditorRequest({
      username: 'viewer1',
      name: 'Maria',
    });

    expect(service.createTransporter).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('sends HTML email to parsed recipient list', async () => {
    withSmtp();
    configValues.MAIL_FROM = 'SOST <alerts@gmail.com>';
    configValues.ADMIN_NOTIFICATION_EMAILS =
      'guilhermera272@gmail.com, other@example.com';

    await service.notifyNewEditorRequest({
      username: 'viewer1',
      name: 'Maria Silva',
      message: 'preciso cadastrar',
      requestId: 'req1',
    });

    expect(service.createTransporter).toHaveBeenCalledWith({
      host: 'smtp.gmail.com',
      port: 587,
      user: 'alerts@gmail.com',
      pass: 'app-password',
    });
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'SOST <alerts@gmail.com>',
        to: 'guilhermera272@gmail.com, other@example.com',
        subject: 'SOST — Novo pedido de Editor: viewer1',
        html: expect.stringContaining('Novo pedido de Editor'),
        text: expect.stringContaining('Usuário: viewer1'),
      }),
    );
  });

  it('defaults MAIL_FROM to SMTP_USER when unset', async () => {
    withSmtp();
    configValues.ADMIN_NOTIFICATION_EMAILS = 'admin@example.com';

    await service.notifyNewEditorRequest({
      username: 'viewer1',
      name: 'Maria',
    });

    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'SOST Dashboard <alerts@gmail.com>',
      }),
    );
  });

  it('swallows thrown errors without throwing', async () => {
    withSmtp();
    configValues.ADMIN_NOTIFICATION_EMAILS = 'admin@example.com';
    sendMailMock.mockRejectedValue(new Error('network down'));

    await expect(
      service.notifyNewEditorRequest({
        username: 'viewer1',
        name: 'Maria',
      }),
    ).resolves.toBeUndefined();
  });

  describe('sendPasswordResetCode', () => {
    it('returns false when SMTP credentials are missing', async () => {
      const ok = await service.sendPasswordResetCode({
        to: 'user@example.com',
        username: 'viewer1',
        code: '123456',
        expiresInMinutes: 15,
      });

      expect(ok).toBe(false);
      expect(sendMailMock).not.toHaveBeenCalled();
    });

    it('sends OTP email to the account holder', async () => {
      withSmtp();
      configValues.MAIL_FROM = 'SOST <alerts@gmail.com>';

      const ok = await service.sendPasswordResetCode({
        to: 'user@example.com',
        username: 'viewer1',
        code: '482193',
        expiresInMinutes: 15,
      });

      expect(ok).toBe(true);
      expect(sendMailMock).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'SOST <alerts@gmail.com>',
          to: 'user@example.com',
          subject: 'SOST — Código para redefinir sua senha',
          html: expect.stringContaining('482193'),
          text: expect.stringContaining('482193'),
        }),
      );
    });

    it('returns false on SMTP error', async () => {
      withSmtp();
      sendMailMock.mockRejectedValue(new Error('auth failed'));

      const ok = await service.sendPasswordResetCode({
        to: 'user@example.com',
        username: 'viewer1',
        code: '123456',
        expiresInMinutes: 15,
      });

      expect(ok).toBe(false);
    });
  });
});
