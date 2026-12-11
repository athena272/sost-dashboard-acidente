import type { ReactNode } from 'react';

type ConfirmDialogProps = {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Bloqueia fechar/confirmar enquanto a ação assíncrona roda. */
  busy?: boolean;
  /** Erro da última tentativa, exibido no diálogo. */
  error?: string;
  /** `danger` para exclusões; `default` para alterações reversíveis. */
  tone?: 'danger' | 'default';
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Modal de confirmação dedicado (sem “Fechar” redundante no cabeçalho).
 * Quem abre decide quando fechar (em geral após sucesso).
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  busy = false,
  error,
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  function handleCancel() {
    if (busy) return;
    onCancel();
  }

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onClick={handleCancel}
    >
      <div
        className="dialog dialog--confirm card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={description ? 'confirm-dialog-description' : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="confirm-dialog-body">
          <h2 id="confirm-dialog-title">{title}</h2>
          {description ? (
            <p id="confirm-dialog-description" className="muted">
              {description}
            </p>
          ) : null}
          {error ? <p className="error">{error}</p> : null}
        </div>
        <div className="confirm-dialog-actions">
          <button
            className="btn secondary"
            type="button"
            disabled={busy}
            onClick={handleCancel}
          >
            {cancelLabel}
          </button>
          <button
            className={tone === 'danger' ? 'btn danger' : 'btn'}
            type="button"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Aguarde…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
