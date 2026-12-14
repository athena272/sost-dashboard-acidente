type RankedChartItem = {
  name: string;
  count: number;
};

export function RankedChartList({ data }: { data: RankedChartItem[] }) {
  const maxCount = data.reduce(
    (current, item) => Math.max(current, item.count),
    0,
  );

  if (data.length === 0) {
    return <p className="muted">Sem dados para o período.</p>;
  }

  return (
    <ol className="ranked-chart-list">
      {data.map((item) => {
        const width = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
        return (
          <li key={item.name} className="ranked-chart-item">
            <div className="ranked-chart-meta">
              <span className="ranked-chart-name">{item.name}</span>
              <span className="ranked-chart-count">{item.count}</span>
            </div>
            <div className="ranked-chart-track" aria-hidden>
              <div
                className="ranked-chart-bar"
                style={{ width: `${width}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
