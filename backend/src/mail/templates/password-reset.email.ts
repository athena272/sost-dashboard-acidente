export type PasswordResetEmailInput = {
  username: string;
  code: string;
  expiresInMinutes: number;
};

export type BuiltEmail = {
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds a multipart email with the password-reset OTP.
 * Table layout + inline CSS for broad client compatibility.
 */
export function buildPasswordResetEmail(
  input: PasswordResetEmailInput,
): BuiltEmail {
  const username = escapeHtml(input.username.trim());
  const code = escapeHtml(input.code.trim());
  const minutes = String(input.expiresInMinutes);
  const subject = 'SOST — Código para redefinir sua senha';

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f4;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #c9d5de;">
          <tr>
            <td style="background-color:#0b5f6b;padding:20px 28px;">
              <p style="margin:0;font-size:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#d7e3ea;">SOST</p>
              <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">Redefinir senha</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#5b6b78;">
                Olá, <strong style="color:#15202b;">${username}</strong>. Use o código abaixo para criar uma nova senha. Ele expira em <strong style="color:#15202b;">${escapeHtml(minutes)} minutos</strong>.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f5f8fa;border-radius:8px;">
                <tr>
                  <td align="center" style="padding:24px 16px;">
                    <p style="margin:0 0 8px;font-size:12px;color:#5b6b78;text-transform:uppercase;letter-spacing:0.04em;">Código de verificação</p>
                    <p style="margin:0;font-size:32px;letter-spacing:0.2em;font-weight:700;color:#0b5f6b;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">${code}</p>
                  </td>
                </tr>
              </table>
              <p style="margin:24px 0 0;font-size:14px;line-height:1.5;color:#5b6b78;">
                Se você não pediu a redefinição, ignore este e-mail. Sua senha permanece a mesma.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#f5f8fa;border-top:1px solid #c9d5de;">
              <p style="margin:0;font-size:12px;color:#5b6b78;line-height:1.4;">
                Alerta automático do SOST — Dashboard de Acidentes. Não responda a este e-mail.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'SOST — Redefinir senha',
    '',
    `Olá, ${input.username.trim()}.`,
    `Seu código de verificação: ${input.code.trim()}`,
    `Ele expira em ${input.expiresInMinutes} minutos.`,
    '',
    'Se você não pediu a redefinição, ignore este e-mail.',
  ].join('\n');

  return { subject, html, text };
}
