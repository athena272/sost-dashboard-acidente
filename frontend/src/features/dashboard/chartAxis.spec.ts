import { describe, expect, it } from 'vitest';
import {
  CATEGORY_AXIS_MAX_WIDTH,
  CATEGORY_AXIS_MIN_WIDTH,
  CATEGORY_CHART_MIN_HEIGHT,
  CATEGORY_ROW_HEIGHT_WRAPPED,
  categoryAxisWidth,
  charsForAxisWidth,
  chartHeightForCategories,
  chartHeightForVerticalBars,
  maxWrappedLineCount,
  verticalCategoryAxisHeight,
  wrapAxisLabelLines,
} from './chartAxis';

describe('wrapAxisLabelLines', () => {
  it('keeps a short label on a single line', () => {
    expect(wrapAxisLabelLines('Via Pública', 20)).toEqual(['Via Pública']);
  });

  it('wraps a long label on word boundaries without cutting words', () => {
    expect(
      wrapAxisLabelLines('Laboratório de Analises Clínicas', 18),
    ).toEqual(['Laboratório de', 'Analises Clínicas']);
  });

  it('keeps a long unbreakable word intact', () => {
    expect(wrapAxisLabelLines('Hemodinâmica', 6)).toEqual(['Hemodinâmica']);
  });

  it('returns no lines for an empty label', () => {
    expect(wrapAxisLabelLines('   ', 8)).toEqual([]);
  });
});

describe('charsForAxisWidth', () => {
  it('fits fewer characters in a narrower axis', () => {
    expect(charsForAxisWidth(72)).toBeLessThan(charsForAxisWidth(168));
  });
});

describe('categoryAxisWidth', () => {
  it('stays at the minimum width for short labels', () => {
    expect(categoryAxisWidth(['M', 'F'])).toBe(CATEGORY_AXIS_MIN_WIDTH);
  });

  it('sizes the axis so long labels can wrap without exceeding the maximum', () => {
    const medium = categoryAxisWidth(['Enfermaria 5', 'Via Pública']);
    const long = categoryAxisWidth([
      'Laboratório de Analises Clínicas',
      'Escada saindo anexo',
    ]);

    expect(medium).toBeGreaterThan(CATEGORY_AXIS_MIN_WIDTH);
    expect(long).toBeGreaterThanOrEqual(medium);
    expect(long).toBeLessThanOrEqual(CATEGORY_AXIS_MAX_WIDTH);
    expect(categoryAxisWidth(['A'.repeat(80)])).toBe(CATEGORY_AXIS_MAX_WIDTH);

    const wrappedWidth = categoryAxisWidth([
      'Escada móvel arsenal centro cirúrgico',
    ]);
    const lines = wrapAxisLabelLines(
      'Escada móvel arsenal centro cirúrgico',
      charsForAxisWidth(wrappedWidth),
    );
    expect(lines.length).toBeLessThanOrEqual(2);
    expect(lines.join(' ')).toBe('Escada móvel arsenal centro cirúrgico');
  });
});

describe('maxWrappedLineCount', () => {
  it('detects when any label needs a second line', () => {
    expect(maxWrappedLineCount(['UTI', 'Via Pública'], 20)).toBe(1);
    expect(
      maxWrappedLineCount(['Laboratório de Analises Clínicas'], 18),
    ).toBe(2);
  });
});

describe('chartHeightForCategories', () => {
  it('keeps the current minimum height for few categories', () => {
    expect(chartHeightForCategories(0)).toBe(CATEGORY_CHART_MIN_HEIGHT);
    expect(chartHeightForCategories(3)).toBe(CATEGORY_CHART_MIN_HEIGHT);
  });

  it('grows when there are enough categories to crowd the ticks', () => {
    expect(chartHeightForCategories(10)).toBeGreaterThan(
      CATEGORY_CHART_MIN_HEIGHT,
    );
  });

  it('uses a taller row when labels wrap to two lines', () => {
    expect(chartHeightForCategories(10, 2)).toBe(
      10 * CATEGORY_ROW_HEIGHT_WRAPPED + 36,
    );
    expect(chartHeightForCategories(10, 2)).toBeGreaterThan(
      chartHeightForCategories(10, 1),
    );
  });
});

describe('verticalCategoryAxisHeight', () => {
  it('grows with the longest vertical-bar label so rotated names stay visible', () => {
    expect(verticalCategoryAxisHeight(['UTI'])).toBeLessThan(
      verticalCategoryAxisHeight(['Laboratório de Analises Clínicas']),
    );
  });

  it('makes the vertical chart taller when labels need more room', () => {
    expect(
      chartHeightForVerticalBars(['Laboratório de Analises Clínicas']),
    ).toBeGreaterThan(chartHeightForVerticalBars(['UTI']));
  });
});
