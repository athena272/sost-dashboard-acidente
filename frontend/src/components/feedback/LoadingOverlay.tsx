import { createPortal } from 'react-dom';
import { Spinner } from './Spinner';

type LoadingOverlayProps = {
  open: boolean;
  message?: string;
};

/** Full-viewport blocking overlay while a mutation is in progress. */
export function LoadingOverlay({
  open,
  message = 'Carregando…',
}: LoadingOverlayProps) {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="loading-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-labelledby="loading-overlay-label"
    >
      <div className="loading-overlay-panel">
        <Spinner size="md" label="" />
        <p id="loading-overlay-label">{message}</p>
      </div>
    </div>,
    document.body,
  );
}
