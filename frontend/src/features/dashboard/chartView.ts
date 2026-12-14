export const CHART_VIEWS = [
  'horizontal',
  'ranked',
  'vertical',
  'pie',
] as const;

export type ChartView = (typeof CHART_VIEWS)[number];

export const CHART_VIEW_LABELS: Record<ChartView, string> = {
  horizontal: 'Barras horizontais',
  ranked: 'Lista ranqueada',
  vertical: 'Barras verticais',
  pie: 'Rosca',
};

export const DEFAULT_CHART_VIEW: ChartView = 'horizontal';

const STORAGE_PREFIX = 'sost_chart_view.';
const PIE_MAX_CATEGORIES = 5;

export function isChartView(value: string): value is ChartView {
  return (CHART_VIEWS as readonly string[]).includes(value);
}

export function chartViewsForCount(count: number): ChartView[] {
  const views: ChartView[] = ['horizontal', 'ranked', 'vertical'];
  if (count > 0 && count <= PIE_MAX_CATEGORIES) {
    views.push('pie');
  }
  return views;
}

export function chartViewStorageKey(chartId: string): string {
  return `${STORAGE_PREFIX}${chartId}`;
}

export function readChartView(
  chartId: string,
  allowed: readonly ChartView[],
  storage: Pick<Storage, 'getItem'> | null = globalThis.localStorage,
): ChartView {
  if (!storage) return DEFAULT_CHART_VIEW;
  try {
    const stored = storage.getItem(chartViewStorageKey(chartId));
    if (stored && isChartView(stored) && allowed.includes(stored)) {
      return stored;
    }
  } catch {
    return DEFAULT_CHART_VIEW;
  }
  return DEFAULT_CHART_VIEW;
}

export function writeChartView(
  chartId: string,
  view: ChartView,
  storage: Pick<Storage, 'setItem'> | null = globalThis.localStorage,
): void {
  if (!storage) return;
  try {
    storage.setItem(chartViewStorageKey(chartId), view);
  } catch {
    /* preferência local é opcional */
  }
}
