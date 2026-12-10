/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoadingOverlay } from './LoadingOverlay';

describe('LoadingOverlay', () => {
  it('renders nothing when closed', () => {
    render(<LoadingOverlay open={false} message="Salvando…" />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('renders a full-screen overlay with the message when open', () => {
    render(<LoadingOverlay open message="Entrando…" />);
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toBeTruthy();
    expect(screen.getByText('Entrando…')).toBeTruthy();
  });
});
