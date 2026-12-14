/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ROLE_LABELS, UserRole } from '@sost/shared';
import { ActivityDetailsCell } from './ActivityDetailsCell';
import { activityDetailsPanelId } from './formatActivityDetails';

afterEach(() => {
  cleanup();
});

describe('ActivityDetailsCell', () => {
  it('shows an em dash when the event has no details', () => {
    render(
      <ActivityDetailsCell
        itemId="log-1"
        details={{}}
        expanded={false}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver detalhes' })).toBeNull();
  });

  it('shows the Portuguese summary and toggles expansion from the button', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <ActivityDetailsCell
        itemId="log-2"
        details={{ role: UserRole.Admin }}
        expanded={false}
        onToggle={onToggle}
      />,
    );

    expect(
      screen.getByText(`Perfil: ${ROLE_LABELS[UserRole.Admin]}`),
    ).toBeTruthy();
    expect(screen.queryByText('{"role":"admin"}')).toBeNull();

    const button = screen.getByRole('button', { name: 'Ver detalhes' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe(
      activityDetailsPanelId('log-2'),
    );

    await user.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('labels the open state as hide details', () => {
    render(
      <ActivityDetailsCell
        itemId="log-3"
        details={{ catNumber: 'CAT-9', victimName: 'Lia' }}
        expanded
        onToggle={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Ocultar detalhes' }).getAttribute(
        'aria-expanded',
      ),
    ).toBe('true');
    expect(screen.getByText('Nº da CAT')).toBeTruthy();
    expect(screen.getByText('CAT-9')).toBeTruthy();
    expect(screen.getByText('Vítima')).toBeTruthy();
    expect(screen.getByText('Lia')).toBeTruthy();
  });
});
