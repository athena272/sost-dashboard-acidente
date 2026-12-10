/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ButtonSpinner } from './ButtonSpinner';
import { LoadingMessage } from './LoadingMessage';
import { Spinner } from './Spinner';

describe('Spinner feedback', () => {
  it('renders Spinner with accessible label', () => {
    render(<Spinner label="Processando" />);
    expect(screen.getByRole('status', { name: 'Processando' })).toBeTruthy();
  });

  it('renders ButtonSpinner label text', () => {
    render(<ButtonSpinner label="Salvando…" />);
    expect(screen.getByText('Salvando…')).toBeTruthy();
  });

  it('renders LoadingMessage with default text', () => {
    render(<LoadingMessage />);
    expect(screen.getByText('Carregando…')).toBeTruthy();
  });
});
