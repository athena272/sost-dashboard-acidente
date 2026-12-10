import { buildPasswordResetEmail } from './templates/password-reset.email';

describe('buildPasswordResetEmail', () => {
  it('builds subject, html and plain text with the code', () => {
    const email = buildPasswordResetEmail({
      username: 'viewer1',
      code: '482193',
      expiresInMinutes: 15,
    });

    expect(email.subject).toBe('SOST — Código para redefinir sua senha');
    expect(email.html).toContain('482193');
    expect(email.html).toContain('viewer1');
    expect(email.html).toContain('15 minutos');
    expect(email.text).toContain('482193');
    expect(email.text).toContain('viewer1');
  });

  it('escapes HTML in username', () => {
    const email = buildPasswordResetEmail({
      username: '<script>x</script>',
      code: '000000',
      expiresInMinutes: 15,
    });

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
  });
});
