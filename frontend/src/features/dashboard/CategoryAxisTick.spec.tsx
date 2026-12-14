/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { CategoryAxisTick } from './CategoryAxisTick';

afterEach(() => {
  cleanup();
});

describe('CategoryAxisTick', () => {
  it('wraps a long label onto two lines and keeps the full name in the SVG title', () => {
    const { container } = render(
      <svg>
        <CategoryAxisTick
          x={10}
          y={20}
          width={120}
          payload={{ value: 'Laboratório de Analises Clínicas' }}
        />
      </svg>,
    );

    const lines = [...container.querySelectorAll('tspan')].map(
      (node) => node.textContent,
    );
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('Laboratório de Analises Clínicas');
    expect(container.querySelector('text')?.getAttribute('width')).toBeNull();
    expect(container.querySelector('title')?.textContent).toBe(
      'Laboratório de Analises Clínicas',
    );
  });

  it('shows the full label when it fits the axis width', () => {
    const { container } = render(
      <svg>
        <CategoryAxisTick
          x={0}
          y={0}
          width={168}
          payload={{ value: 'Via Pública' }}
        />
      </svg>,
    );

    expect(container.querySelector('text')?.textContent).toBe('Via Pública');
  });

  it('keeps a vertical-bar label on one rotated line', () => {
    const { container } = render(
      <svg>
        <CategoryAxisTick
          x={40}
          y={12}
          angle={-90}
          textAnchor="end"
          payload={{ value: 'Técnica em Enfermagem' }}
        />
      </svg>,
    );

    const text = container.querySelector('text');
    expect(text?.getAttribute('transform')).toBe('rotate(-90)');
    expect(text?.textContent).toBe('Técnica em Enfermagem');
    expect(container.querySelectorAll('tspan')).toHaveLength(1);
  });
});
