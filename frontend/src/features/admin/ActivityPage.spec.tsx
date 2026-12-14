/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActivityAction, ROLE_LABELS, UserRole } from '@sost/shared';
import { api } from '../../lib/api';
import { ActivityPage } from './ActivityPage';

vi.mock('../../lib/api', () => ({
  api: vi.fn(),
}));

const mockedApi = vi.mocked(api);

const PAGE = {
  items: [
    {
      _id: 'login-1',
      action: ActivityAction.AuthLogin,
      entityType: 'user',
      entityId: 'user-admin',
      actorUsername: 'admin',
      details: { role: UserRole.Admin },
      createdAt: '2026-12-14T13:33:05.000Z',
    },
    {
      _id: 'delete-1',
      action: ActivityAction.UserDelete,
      entityType: 'user',
      entityId: 'user-44',
      actorUsername: 'admin',
      details: {
        targetUsername: 'user_44',
        targetRole: UserRole.Viewer,
        targetName: 'Tânia Mariane Ana Rodrigues',
      },
      createdAt: '2026-12-10T23:07:19.000Z',
    },
  ],
  total: 2,
  page: 1,
  totalPages: 1,
};

afterEach(() => {
  cleanup();
  mockedApi.mockReset();
});

describe('ActivityPage details column', () => {
  it('replaces raw JSON with a Portuguese summary and expands one row at a time', async () => {
    const user = userEvent.setup();
    mockedApi.mockResolvedValue(PAGE);
    render(<ActivityPage />);

    expect(
      await screen.findByText(`Perfil: ${ROLE_LABELS[UserRole.Admin]}`),
    ).toBeTruthy();
    expect(screen.queryByText('{"role":"admin"}')).toBeNull();
    expect(
      screen.getByText(
        `Usuário: user_44 · Perfil: ${ROLE_LABELS[UserRole.Viewer]} · Nome: Tânia Mariane Ana Rodrigues`,
      ),
    ).toBeTruthy();

    const expandButtons = screen.getAllByRole('button', { name: 'Ver detalhes' });
    await user.click(expandButtons[0]);

    expect(screen.getByRole('button', { name: 'Ocultar detalhes' })).toBeTruthy();
    expect(screen.getByText('Perfil')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Ver detalhes' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Ver detalhes' }));
    expect(screen.getByText('Nome')).toBeTruthy();
    expect(screen.getByText('Tânia Mariane Ana Rodrigues')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Ocultar detalhes' })).toHaveLength(
      1,
    );
    expect(document.getElementById('activity-details-login-1')).toBeNull();
    expect(document.getElementById('activity-details-delete-1')).toBeTruthy();
  });

  it('collapses the open row after a new filter load', async () => {
    const user = userEvent.setup();
    mockedApi.mockResolvedValue(PAGE);
    render(<ActivityPage />);

    await screen.findByText(`Perfil: ${ROLE_LABELS[UserRole.Admin]}`);
    await user.click(screen.getAllByRole('button', { name: 'Ver detalhes' })[0]);
    expect(screen.getByRole('button', { name: 'Ocultar detalhes' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Filtrar' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Ocultar detalhes' })).toBeNull();
    });
    expect(screen.getAllByRole('button', { name: 'Ver detalhes' })).toHaveLength(2);
  });
});
