import { useEffect, useState } from 'react';
import { Inbox } from 'lucide-react';
import {
  EDITOR_REQUEST_STATUS_LABELS,
  EditorRequestStatus,
  ROLE_LABELS,
  UserRole,
} from '@sost/shared';
import { ClearFiltersButton } from '../../components/ClearFiltersButton';
import { ButtonSpinner } from '../../components/feedback/ButtonSpinner';
import { LoadingMessage } from '../../components/feedback/LoadingMessage';
import { useToast } from '../../components/feedback/ToastContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { api } from '../../lib/api';
import {
  DEFAULT_ADMIN_REQUESTS_STATUS,
  buildAdminRequestsParams,
} from './adminRequestsFilters';

type PopulatedUser = {
  _id?: string;
  name?: string;
  username?: string;
};

type EditorRequest = {
  _id: string;
  username: string;
  userId?: string | PopulatedUser;
  status: EditorRequestStatus;
  message?: string;
  createdAt?: string;
};

function applicantName(item: EditorRequest) {
  if (item.userId && typeof item.userId === 'object') {
    return item.userId.name?.trim() || '—';
  }
  return '—';
}

export function AdminRequestsPage() {
  const toast = useToast();
  const [items, setItems] = useState<EditorRequest[]>([]);
  const [status, setStatus] = useState<string>(DEFAULT_ADMIN_REQUESTS_STATUS);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<{
    id: string;
    kind: 'approve' | 'reject';
  } | null>(null);

  async function load(nextStatus = status) {
    setLoading(true);
    setError('');
    try {
      const params = buildAdminRequestsParams(nextStatus);
      const result = await api<EditorRequest[]>(`/editor-requests?${params}`);
      setItems(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  function clearFilters() {
    setStatus(DEFAULT_ADMIN_REQUESTS_STATUS);
  }

  async function approve(id: string) {
    setActing({ id, kind: 'approve' });
    try {
      await api(`/editor-requests/${id}/approve`, { method: 'POST' });
      await load();
      toast.success('Solicitação aprovada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao aprovar');
    } finally {
      setActing(null);
    }
  }

  async function reject(id: string) {
    setActing({ id, kind: 'reject' });
    try {
      await api(`/editor-requests/${id}/reject`, { method: 'POST' });
      await load();
      toast.success('Solicitação rejeitada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao rejeitar');
    } finally {
      setActing(null);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        icon={Inbox}
        title={`Pedidos de ${ROLE_LABELS[UserRole.Editor]}`}
        description={
          <p className="muted">
            Aprove ou rejeite solicitações de Visualizadores que precisam cadastrar e
            alterar registros.
          </p>
        }
      />

      <div className="card toolbar">
        <div className="toolbar-controls">
          <div className="field">
            <label htmlFor="admin-requests-status">Status</label>
            <select
              id="admin-requests-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Todos</option>
              {Object.values(EditorRequestStatus).map((value) => (
                <option key={value} value={value}>
                  {EDITOR_REQUEST_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <button
            className="btn secondary"
            type="button"
            onClick={() => void load()}
          >
            Atualizar
          </button>
          <ClearFiltersButton onClick={clearFilters} />
        </div>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {loading ? <LoadingMessage /> : null}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>Usuário</th>
              <th>Status</th>
              <th>Mensagem</th>
              <th>Data</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id}>
                <td>{applicantName(item)}</td>
                <td>{item.username}</td>
                <td>{EDITOR_REQUEST_STATUS_LABELS[item.status]}</td>
                <td>{item.message ?? '—'}</td>
                <td>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString('pt-BR')
                    : '—'}
                </td>
                <td>
                  {item.status === EditorRequestStatus.Pending ? (
                    <div className="actions">
                      <button
                        className="btn"
                        type="button"
                        disabled={acting?.id === item._id}
                        aria-busy={
                          acting?.id === item._id && acting.kind === 'approve'
                        }
                        onClick={() => void approve(item._id)}
                      >
                        {acting?.id === item._id &&
                        acting.kind === 'approve' ? (
                          <ButtonSpinner label="Aprovando…" />
                        ) : (
                          'Aprovar'
                        )}
                      </button>
                      <button
                        className="btn danger"
                        type="button"
                        disabled={acting?.id === item._id}
                        aria-busy={
                          acting?.id === item._id && acting.kind === 'reject'
                        }
                        onClick={() => void reject(item._id)}
                      >
                        {acting?.id === item._id && acting.kind === 'reject' ? (
                          <ButtonSpinner label="Rejeitando…" />
                        ) : (
                          'Rejeitar'
                        )}
                      </button>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && items.length === 0 ? (
          <p className="muted">Nenhuma solicitação neste filtro.</p>
        ) : null}
      </div>
    </div>
  );
}
