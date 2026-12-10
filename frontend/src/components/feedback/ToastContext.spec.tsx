/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider, useToast } from './ToastContext';

function Probe() {
  const toast = useToast();
  return (
    <div>
      <button type="button" onClick={() => toast.success('Salvo com sucesso')}>
        success
      </button>
      <button type="button" onClick={() => toast.error('Falhou')}>
        error
      </button>
      <button type="button" onClick={() => toast.info('Aviso')}>
        info
      </button>
    </div>
  );
}

describe('ToastProvider', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows success, error and info toasts', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Probe />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'success' }));
    expect(screen.getByText('Salvo com sucesso')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'error' }));
    expect(screen.getByText('Falhou')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'info' }));
    expect(screen.getByText('Aviso')).toBeTruthy();
  });

  it('dismisses a toast when the close button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Probe />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'success' }));
    expect(screen.getByText('Salvo com sucesso')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Fechar notificação' }));
    expect(screen.queryByText('Salvo com sucesso')).toBeNull();
  });

  it('throws when useToast is used outside the provider', () => {
    expect(() => render(<Probe />)).toThrow(
      'useToast must be used within ToastProvider',
    );
  });
});
