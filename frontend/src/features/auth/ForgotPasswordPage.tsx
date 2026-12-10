import type { FormEvent } from 'react';
import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ButtonSpinner } from '../../components/feedback/ButtonSpinner';
import { useToast } from '../../components/feedback/ToastContext';
import { TextField } from '../../components/forms/TextField';
import { api } from '../../lib/api';
import { getZodFieldErrors } from '../../lib/formErrors';
import { forgotPasswordSchema } from '../../lib/formSchemas';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthContext';

export function ForgotPasswordPage() {
  const { user, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await api<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: parsed.data.email }),
      });
      toast.info(result.message);
      navigate('/reset-password', {
        replace: false,
        state: { email: parsed.data.email },
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Falha ao solicitar redefinição',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <form className="card login-card stack" onSubmit={onSubmit} noValidate>
        <div>
          <h1>Esqueci a senha</h1>
          <p className="muted">
            Informe o e-mail da sua conta. Se ele estiver cadastrado, enviaremos
            um código de verificação.
          </p>
        </div>
        <TextField
          id="forgot-email"
          label="E-mail"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          placeholder="Digite seu e-mail"
          required
          error={fieldErrors.email}
        />
        <button
          className="btn"
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? (
            <ButtonSpinner label="Enviando…" />
          ) : (
            <>
              <KeyRound size={16} strokeWidth={2} aria-hidden />
              Enviar código
            </>
          )}
        </button>
        <p className="muted">
          Lembrou a senha? <Link to="/login">Entrar</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
