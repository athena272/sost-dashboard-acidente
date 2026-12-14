import {
  activityDetailsPanelId,
  formatActivityDetailsSummary,
  getActivityDetailEntries,
} from './formatActivityDetails';

type ActivityDetailsCellProps = {
  itemId: string;
  details?: Record<string, unknown>;
  expanded: boolean;
  onToggle: () => void;
};

export function ActivityDetailsCell({
  itemId,
  details,
  expanded,
  onToggle,
}: ActivityDetailsCellProps) {
  const entries = getActivityDetailEntries(details);
  if (entries.length === 0) {
    return <span className="muted">—</span>;
  }

  const summary = formatActivityDetailsSummary(details);

  return (
    <div className="activity-details-cell">
      <p className="activity-details-summary" title={summary}>
        {summary}
      </p>
      <button
        type="button"
        className="btn secondary activity-details-toggle"
        aria-expanded={expanded}
        aria-controls={activityDetailsPanelId(itemId)}
        onClick={onToggle}
      >
        {expanded ? 'Ocultar detalhes' : 'Ver detalhes'}
      </button>
      {expanded ? (
        <ActivityDetailsPanel itemId={itemId} details={details} />
      ) : null}
    </div>
  );
}

type ActivityDetailsPanelProps = {
  itemId: string;
  details?: Record<string, unknown>;
};

function ActivityDetailsPanel({
  itemId,
  details,
}: ActivityDetailsPanelProps) {
  const entries = getActivityDetailEntries(details);
  if (entries.length === 0) return null;

  return (
    <dl id={activityDetailsPanelId(itemId)} className="activity-details-list">
      {entries.map((entry) => (
        <div key={entry.key} className="activity-detail-item">
          <dt>{entry.label}</dt>
          <dd>{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}
