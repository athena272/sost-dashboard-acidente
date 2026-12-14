/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { RankedChartList } from './RankedChartList';

afterEach(() => {
  cleanup();
});

describe('RankedChartList', () => {
  it('shows the full category name and count', () => {
    render(
      <RankedChartList
        data={[
          { name: 'Laboratório de Analises Clínicas', count: 3 },
          { name: 'Via Pública', count: 1 },
        ]}
      />,
    );

    expect(
      screen.getByText('Laboratório de Analises Clínicas'),
    ).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Via Pública')).toBeTruthy();
  });
});
