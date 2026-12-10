import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export type ToastItem = {
  id: string;
  variant: ToastVariant;
  message: string;
};

type ToastViewportProps = {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
};

const VARIANT_ICON = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
} as const;

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-viewport" aria-label="Notificações">
      {toasts.map((toast) => {
        const Icon = VARIANT_ICON[toast.variant];
        const live = toast.variant === 'error' ? 'assertive' : 'polite';
        return (
          <div
            key={toast.id}
            className={`toast toast--${toast.variant}`}
            role="status"
            aria-live={live}
          >
            <Icon size={18} strokeWidth={2} aria-hidden className="toast-icon" />
            <p className="toast-message">{toast.message}</p>
            <button
              type="button"
              className="toast-dismiss"
              aria-label="Fechar notificação"
              onClick={() => onDismiss(toast.id)}
            >
              <X size={16} strokeWidth={2} aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
