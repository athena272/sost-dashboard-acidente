/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from './ConfirmDialog';

afterEach(() => {
  cleanup();
});

describe('ConfirmDialog', () => {
  it('renders nothing when closed', () => {
    render(
      <ConfirmDialog
        open={false}
        title="Excluir?"
        onConfirm={() => undefined}
        onCancel={() => undefined}
      />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows title, description and footer actions when open', () => {
    render(
      <ConfirmDialog
        open
        title="Excluir usuário?"
        description="Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
        cancelLabel="Voltar"
        onConfirm={() => undefined}
        onCancel={() => undefined}
      />,
    );
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Excluir usuário?' }),
    ).toBeTruthy();
    expect(
      within(dialog).getByText('Esta ação não pode ser desfeita.'),
    ).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Excluir' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Voltar' })).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'Fechar' })).toBeNull();
  });

  it('calls onConfirm and onCancel', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Confirmar"
        confirmLabel="Sim"
        cancelLabel="Não"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Sim' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(within(dialog).getByRole('button', { name: 'Não' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('blocks cancel and confirm while busy', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Excluir?"
        busy
        confirmLabel="Excluir"
        cancelLabel="Voltar"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    const dialog = screen.getByRole('dialog');
    const confirmButton = within(dialog).getByRole('button', {
      name: 'Aguarde…',
    }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);
    await user.click(within(dialog).getByRole('button', { name: 'Voltar' }));
    expect(onCancel).not.toHaveBeenCalled();
    await user.click(confirmButton);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows error message when provided', () => {
    render(
      <ConfirmDialog
        open
        title="Excluir?"
        error="Falha ao excluir"
        onConfirm={() => undefined}
        onCancel={() => undefined}
      />,
    );
    expect(screen.getByText('Falha ao excluir')).toBeTruthy();
  });
});
