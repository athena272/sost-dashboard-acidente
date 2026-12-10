import type { FormEvent } from 'react';
import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { ButtonSpinner } from '../../components/feedback/ButtonSpinner';
import { useToast } from '../../components/feedback/ToastContext';
import { PasswordField } from '../../components/forms/PasswordField';
import { TextField } from '../../components/forms/TextField';
import { api } from '../../lib/api';
import { getZodFieldErrors } from '../../lib/formErrors';
import { resetPasswordSchema } from '../../lib/formSchemas';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthContext';

type ResetLocationState = {
  email?: string;
};

export function ResetPasswordPage() {
  const { user, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const initialEmail =
    (location.state as ResetLocationState | null)?.email?.trim() ?? '';

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = resetPasswordSchema.safeParse({
      email,
      code,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await api<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: parsed.data.email,
          code: parsed.data.code,
          newPassword: parsed.data.newPassword,
        }),
      });
      toast.success(result.message);
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Falha ao redefinir a senha',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <form className="card login-card stack" onSubmit={onSubmit} noValidate>
        <div>
          <h1>Nova senha</h1>
          <p className="muted">
            Digite o código de 6 dígitos enviado ao seu e-mail e escolha uma nova
            senha.
          </p>
        </div>
        <TextField
          id="reset-email"
          label="E-mail"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          placeholder="Digite seu e-mail"
          required
          error={fieldErrors.email}
        />
        <TextField
          id="reset-code"
          label="Código"
          value={code}
          onChange={setCode}
          autoComplete="one-time-code"
          inputMode="numeric"
          placeholder="000000"
          required
          error={fieldErrors.code}
        />
        <PasswordField
          id="reset-new-password"
          label="Nova senha"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          placeholder="Mínimo de 6 caracteres"
          required
          error={fieldErrors.newPassword}
        />
        <PasswordField
          id="reset-confirm-password"
          label="Confirmar senha"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          placeholder="Repita a nova senha"
          required
          error={fieldErrors.confirmPassword}
        />
        <button
          className="btn"
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? (
            <ButtonSpinner label="Salvando…" />
          ) : (
            <>
              <ShieldCheck size={16} strokeWidth={2} aria-hidden />
              Redefinir senha
            </>
          )}
        </button>
        <p className="muted">
          Não recebeu o código?{' '}
          <Link to="/forgot-password">Solicitar novamente</Link>
        </p>
        <p className="muted">
          <Link to="/login">Voltar ao login</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
