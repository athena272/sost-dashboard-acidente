import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import {
  ACTIVITY_ACTION_LABELS,
  ActivityAction,
} from '@sost/shared';
import { ClearFiltersButton } from '../../components/ClearFiltersButton';
import { LoadingMessage } from '../../components/feedback/LoadingMessage';
import { SearchField } from '../../components/forms/SearchField';
import { PageHeader } from '../../components/layout/PageHeader';
import { PaginationBar } from '../../components/pagination/PaginationBar';
import { PaginationSummary } from '../../components/pagination/PaginationSummary';
import { api } from '../../lib/api';
import { ActivityDetailsCell } from './ActivityDetailsCell';
import {
  DEFAULT_ACTIVITY_LIST_FILTERS,
  buildActivityListParams,
  type ActivityListFilters,
} from './activityListFilters';

type ActivityItem = {
  _id: string;
  action: ActivityAction;
  entityType: string;
  entityId?: string;
  actorUsername: string;
  details?: Record<string, unknown>;
  createdAt?: string;
};

type ListResponse = {
  items: ActivityItem[];
  total: number;
  page: number;
  totalPages: number;
};

export function ActivityPage() {
  const [data, setData] = useState<ListResponse | null>(null);
  const [q, setQ] = useState(DEFAULT_ACTIVITY_LIST_FILTERS.q);
  const [action, setAction] = useState(DEFAULT_ACTIVITY_LIST_FILTERS.action);
  const [createdFrom, setCreatedFrom] = useState(
    DEFAULT_ACTIVITY_LIST_FILTERS.createdFrom,
  );
  const [createdTo, setCreatedTo] = useState(
    DEFAULT_ACTIVITY_LIST_FILTERS.createdTo,
  );
  const [sortDir, setSortDir] = useState(DEFAULT_ACTIVITY_LIST_FILTERS.sortDir);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function load(
    nextPage = page,
    overrides?: Partial<ActivityListFilters>,
  ) {
    setLoading(true);
    setError('');
    try {
      const filters: ActivityListFilters = {
        q: overrides?.q ?? q,
        action: overrides?.action ?? action,
        createdFrom: overrides?.createdFrom ?? createdFrom,
        createdTo: overrides?.createdTo ?? createdTo,
        sortDir: overrides?.sortDir ?? sortDir,
      };
      const params = buildActivityListParams(nextPage, filters);
      const result = await api<ListResponse>(`/activity-logs?${params}`);
      setData(result);
      setPage(nextPage);
      setExpandedId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clearFilters() {
    setQ(DEFAULT_ACTIVITY_LIST_FILTERS.q);
    setAction(DEFAULT_ACTIVITY_LIST_FILTERS.action);
    setCreatedFrom(DEFAULT_ACTIVITY_LIST_FILTERS.createdFrom);
    setCreatedTo(DEFAULT_ACTIVITY_LIST_FILTERS.createdTo);
    setSortDir(DEFAULT_ACTIVITY_LIST_FILTERS.sortDir);
    void load(1, DEFAULT_ACTIVITY_LIST_FILTERS);
  }

  return (
    <div className="stack">
      <PageHeader
        icon={History}
        title="Histórico de atividades"
        description={
          <p className="muted">
            Log das ações relevantes do sistema (login, cadastros, alterações de perfil e acidentes).
          </p>
        }
      />

      <div className="card toolbar">
        <div className="toolbar-search">
          <div className="field">
            <label htmlFor="activity-search">Busca</label>
            <SearchField
              id="activity-search"
              value={q}
              onChange={setQ}
              placeholder="Digite usuário, ação ou entidade"
              aria-label="Buscar no histórico de atividades"
            />
          </div>
        </div>
        <div className="toolbar-controls">
          <div className="field">
            <label htmlFor="activity-action">Ação</label>
            <select
              id="activity-action"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            >
              <option value="">Todas</option>
              {Object.values(ActivityAction).map((value) => (
                <option key={value} value={value}>
                  {ACTIVITY_ACTION_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="activity-created-from">De</label>
            <input
              id="activity-created-from"
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="activity-created-to">Até</label>
            <input
              id="activity-created-to"
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="activity-sort-dir">Ordenação</label>
            <select
              id="activity-sort-dir"
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value)}
            >
              <option value="desc">Mais recentes</option>
              <option value="asc">Mais antigas</option>
            </select>
          </div>
          <button className="btn" type="button" onClick={() => void load(1)}>
            Filtrar
          </button>
          <ClearFiltersButton onClick={clearFilters} />
        </div>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {loading ? <LoadingMessage /> : null}

      {data ? (
        <div className="card table-wrap">
          <PaginationSummary
            className="pagination-summary-top"
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            summaryLabel="evento(s)"
          />
          <table className="activity-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Ação</th>
                <th>Usuário</th>
                <th>Entidade</th>
                <th>Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, index) => {
                const expanded = expandedId === item._id;
                return (
                  <tr
                    key={item._id}
                    className={
                      index % 2 === 1
                        ? 'activity-data-row is-alt'
                        : 'activity-data-row'
                    }
                  >
                    <td>
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString('pt-BR')
                        : '—'}
                    </td>
                    <td>
                      {ACTIVITY_ACTION_LABELS[item.action] ?? item.action}
                    </td>
                    <td>{item.actorUsername}</td>
                    <td>
                      {item.entityType}
                      {item.entityId ? ` · ${item.entityId}` : ''}
                    </td>
                    <td>
                      <ActivityDetailsCell
                        itemId={item._id}
                        details={item.details}
                        expanded={expanded}
                        onToggle={() =>
                          setExpandedId(expanded ? null : item._id)
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <PaginationBar
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            summaryLabel="evento(s)"
            onPageChange={(next) => void load(next)}
          />
        </div>
      ) : null}
    </div>
  );
}
