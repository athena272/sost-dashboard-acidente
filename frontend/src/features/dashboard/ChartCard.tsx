import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatsAuditButton } from './StatsAuditDialog';
import { CategoryAxisTick } from './CategoryAxisTick';
import {
  categoryAxisWidth,
  charsForAxisWidth,
  chartHeightForCategories,
  chartHeightForVerticalBars,
  maxWrappedLineCount,
  VERTICAL_BAR_TICK_ANGLE,
  verticalCategoryAxisHeight,
} from './chartAxis';
import {
  CHART_COLORS,
  chartAxisTick,
  chartGridProps,
  chartTooltipStyle,
} from './chartTheme';
import {
  CHART_VIEW_LABELS,
  chartViewsForCount,
  readChartView,
  writeChartView,
  type ChartView,
} from './chartView';
import { RankedChartList } from './RankedChartList';

const PIE_COLORS = [
  CHART_COLORS.brand,
  CHART_COLORS.chart2,
  CHART_COLORS.chart3,
  CHART_COLORS.brandDark,
  '#5b6b78',
];

type ChartCardItem = {
  name: string;
  count: number;
};

export function ChartCard({
  chartId,
  title,
  data,
  onAudit,
}: {
  chartId: string;
  title: string;
  data: ChartCardItem[];
  onAudit: () => void;
}) {
  const visibleData = data.slice(0, 10);
  const allowedViews = useMemo(
    () => chartViewsForCount(visibleData.length),
    [visibleData.length],
  );
  const [view, setView] = useState<ChartView>(() =>
    readChartView(chartId, allowedViews),
  );
  const activeView = allowedViews.includes(view) ? view : 'horizontal';
  const axisWidth = categoryAxisWidth(visibleData.map((item) => item.name));
  const lineCount = maxWrappedLineCount(
    visibleData.map((item) => item.name),
    charsForAxisWidth(axisWidth),
  );
  const visibleLabels = visibleData.map((item) => item.name);
  const verticalAxisHeight = verticalCategoryAxisHeight(visibleLabels);
  const chartHeight =
    activeView === 'vertical'
      ? chartHeightForVerticalBars(visibleLabels)
      : chartHeightForCategories(visibleData.length, lineCount);
  const selectId = `chart-view-${chartId}`;
  const auditButtonId = `chart-audit-${chartId}`;

  function changeView(nextView: ChartView) {
    setView(nextView);
    writeChartView(chartId, nextView);
  }

  function renderChart(chartView: ChartView) {
    if (chartView === 'vertical') {
      return (
        <BarChart
          data={visibleData}
          margin={{ left: 8, right: 12, bottom: 8 }}
        >
          <CartesianGrid {...chartGridProps} />
          <XAxis
            dataKey="name"
            interval={0}
            height={verticalAxisHeight}
            tick={
              <CategoryAxisTick
                textAnchor="end"
                angle={VERTICAL_BAR_TICK_ANGLE}
              />
            }
          />
          <YAxis allowDecimals={false} tick={chartAxisTick} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Bar
            dataKey="count"
            name="Quantidade"
            fill={CHART_COLORS.brand}
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      );
    }

    if (chartView === 'pie') {
      return (
        <PieChart>
          <Tooltip contentStyle={chartTooltipStyle} />
          <Pie
            data={visibleData}
            dataKey="count"
            nameKey="name"
            innerRadius={48}
            outerRadius={84}
            paddingAngle={2}
          >
            {visibleData.map((item, index) => (
              <Cell
                key={item.name}
                fill={PIE_COLORS[index % PIE_COLORS.length]}
              />
            ))}
          </Pie>
        </PieChart>
      );
    }

    return (
      <BarChart data={visibleData} layout="vertical" margin={{ left: 8 }}>
        <CartesianGrid {...chartGridProps} />
        <XAxis type="number" allowDecimals={false} tick={chartAxisTick} />
        <YAxis
          type="category"
          dataKey="name"
          width={axisWidth}
          tick={<CategoryAxisTick />}
        />
        <Tooltip contentStyle={chartTooltipStyle} />
        <Bar
          dataKey="count"
          name="Quantidade"
          fill={CHART_COLORS.brand}
          radius={[0, 6, 6, 0]}
        />
      </BarChart>
    );
  }

  return (
    <div className="card stack chart-card">
      <div className="kpi-head">
        <h2>{title}</h2>
        <div className="chart-card-actions">
          <div className="chart-action">
            <label className="chart-action-label" htmlFor={selectId}>
              Visualização
            </label>
            <select
              id={selectId}
              name={selectId}
              className="chart-view-select"
              value={activeView}
              onChange={(event) => changeView(event.target.value as ChartView)}
            >
              {allowedViews.map((option) => (
                <option key={option} value={option}>
                  {CHART_VIEW_LABELS[option]}
                </option>
              ))}
            </select>
          </div>
          <div className="chart-action">
            <label className="chart-action-label" htmlFor={auditButtonId}>
              Auditoria
            </label>
            <StatsAuditButton
              id={auditButtonId}
              ariaLabel="Auditoria: Como chegamos nisto"
              onClick={onAudit}
            />
          </div>
        </div>
      </div>

      {activeView === 'ranked' ? (
        <RankedChartList data={visibleData} />
      ) : (
        <div style={{ width: '100%', height: chartHeight }}>
          <ResponsiveContainer>{renderChart(activeView)}</ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
