/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChartCard } from './ChartCard';
import { chartViewStorageKey } from './chartView';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const sectorData = [
  { name: 'Laboratório de Analises Clínicas', count: 3 },
  { name: 'Via Pública', count: 2 },
];

describe('ChartCard', () => {
  it('starts on horizontal bars and persists a new view for that card', async () => {
    const user = userEvent.setup();
    render(
      <ChartCard
        chartId="bySector"
        title="Por setor"
        data={sectorData}
        onAudit={vi.fn()}
      />,
    );

    const select = screen.getByLabelText('Visualização') as HTMLSelectElement;
    expect(select.value).toBe('horizontal');
    expect(select.id).toBe('chart-view-bySector');
    expect(select.name).toBe('chart-view-bySector');
    expect(screen.getByText('Visualização').getAttribute('for')).toBe(
      'chart-view-bySector',
    );
    expect(screen.getByText('Auditoria').getAttribute('for')).toBe(
      'chart-audit-bySector',
    );
    expect(
      screen.getByRole('button', {
        name: 'Auditoria: Como chegamos nisto',
      }),
    ).toBeTruthy();

    await user.selectOptions(select, 'ranked');
    expect(select.value).toBe('ranked');
    expect(localStorage.getItem(chartViewStorageKey('bySector'))).toBe('ranked');
    expect(
      screen.getByText('Laboratório de Analises Clínicas'),
    ).toBeTruthy();
  });

  it('restores the stored view on the next render', () => {
    localStorage.setItem(chartViewStorageKey('bySex'), 'pie');
    render(
      <ChartCard
        chartId="bySex"
        title="Por sexo"
        data={[
          { name: 'Feminino', count: 4 },
          { name: 'Masculino', count: 2 },
        ]}
        onAudit={vi.fn()}
      />,
    );

    expect(
      (screen.getByLabelText('Visualização') as HTMLSelectElement).value,
    ).toBe('pie');
  });
});
