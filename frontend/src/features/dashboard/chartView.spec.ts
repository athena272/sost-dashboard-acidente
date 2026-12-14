import { describe, expect, it } from 'vitest';
import {
  chartViewStorageKey,
  chartViewsForCount,
  readChartView,
  writeChartView,
} from './chartView';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem(key: string) {
      return Object.hasOwn(data, key) ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
  };
}

describe('chartViewsForCount', () => {
  it('offers the ranked and bar views for every ranking card', () => {
    expect(chartViewsForCount(10)).toEqual([
      'horizontal',
      'ranked',
      'vertical',
    ]);
  });

  it('adds the donut view only when there are few categories', () => {
    expect(chartViewsForCount(3)).toContain('pie');
    expect(chartViewsForCount(6)).not.toContain('pie');
  });
});

describe('chart view preference', () => {
  it('returns the default view when nothing is stored', () => {
    expect(readChartView('bySector', chartViewsForCount(8), memoryStorage())).toBe(
      'horizontal',
    );
  });

  it('restores a stored view that is still allowed', () => {
    const storage = memoryStorage({
      [chartViewStorageKey('bySector')]: 'ranked',
    });
    expect(readChartView('bySector', chartViewsForCount(8), storage)).toBe(
      'ranked',
    );
  });

  it('ignores a stored pie view when the card no longer allows it', () => {
    const storage = memoryStorage({
      [chartViewStorageKey('bySector')]: 'pie',
    });
    expect(readChartView('bySector', chartViewsForCount(8), storage)).toBe(
      'horizontal',
    );
  });

  it('persists the chosen view for that card only', () => {
    const storage = memoryStorage();
    writeChartView('bySector', 'ranked', storage);
    writeChartView('bySex', 'pie', storage);
    expect(readChartView('bySector', chartViewsForCount(8), storage)).toBe(
      'ranked',
    );
    expect(readChartView('bySex', chartViewsForCount(2), storage)).toBe('pie');
  });
});
