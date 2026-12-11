import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  UserRole,
} from '@sost/shared';
import { ClearFiltersButton } from '../../components/ClearFiltersButton';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { LoadingMessage } from '../../components/feedback/LoadingMessage';
import { LoadingOverlay } from '../../components/feedback/LoadingOverlay';
import { useToast } from '../../components/feedback/ToastContext';
import { SearchField } from '../../components/forms/SearchField';
import { TextField } from '../../components/forms/TextField';
import { PageHeader } from '../../components/layout/PageHeader';
import { PaginationBar } from '../../components/pagination/PaginationBar';
import { PaginationSummary } from '../../components/pagination/PaginationSummary';
import { api } from '../../lib/api';
import { getZodFieldErrors } from '../../lib/formErrors';
import { adminUserEmailSchema } from '../../lib/formSchemas';
import {
  DEFAULT_USERS_LIST_FILTERS,
  buildUsersListParams,
  type UsersListFilters,
} from './usersListFilters';

type UserItem = {
  _id?: string;
  id?: string;
  username: string;
  role: UserRole;
  name?: string;
  email?: string;
  createdAt?: string;
};

type ListResponse = {
  items: UserItem[];
  total: number;
  page: number;
  totalPages: number;
};

type PendingConfirm =
  | { kind: 'delete'; user: UserItem }
  | { kind: 'role'; user: UserItem; nextRole: UserRole };

export function UsersPage() {
  const toast = useToast();
  const [data, setData] = useState<ListResponse | null>(null);
  const [q, setQ] = useState(DEFAULT_USERS_LIST_FILTERS.q);
  const [role, setRole] = useState(DEFAULT_USERS_LIST_FILTERS.role);
  const [createdFrom, setCreatedFrom] = useState(
    DEFAULT_USERS_LIST_FILTERS.createdFrom,
  );
  const [createdTo, setCreatedTo] = useState(
    DEFAULT_USERS_LIST_FILTERS.createdTo,
  );
  const [sortBy, setSortBy] = useState(DEFAULT_USERS_LIST_FILTERS.sortBy);
  const [sortDir, setSortDir] = useState(DEFAULT_USERS_LIST_FILTERS.sortDir);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [updatingAction, setUpdatingAction] = useState<'role' | 'delete' | null>(
    null,
  );
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null,
  );
  const [confirmError, setConfirmError] = useState('');
  const [emailTarget, setEmailTarget] = useState<UserItem | null>(null);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailFieldErrors, setEmailFieldErrors] = useState<
    Record<string, string>
  >({});
  const [savingEmail, setSavingEmail] = useState(false);

  async function load(
    nextPage = page,
    overrides?: Partial<UsersListFilters>,
  ) {
    setLoading(true);
    setError('');
    try {
      const filters: UsersListFilters = {
        q: overrides?.q ?? q,
        role: overrides?.role ?? role,
        createdFrom: overrides?.createdFrom ?? createdFrom,
        createdTo: overrides?.createdTo ?? createdTo,
        sortBy: overrides?.sortBy ?? sortBy,
        sortDir: overrides?.sortDir ?? sortDir,
      };
      const params = buildUsersListParams(nextPage, filters);
      const result = await api<ListResponse>(`/users?${params}`);
      setData(result);
      setPage(nextPage);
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
    setQ(DEFAULT_USERS_LIST_FILTERS.q);
    setRole(DEFAULT_USERS_LIST_FILTERS.role);
    setCreatedFrom(DEFAULT_USERS_LIST_FILTERS.createdFrom);
    setCreatedTo(DEFAULT_USERS_LIST_FILTERS.createdTo);
    setSortBy(DEFAULT_USERS_LIST_FILTERS.sortBy);
    setSortDir(DEFAULT_USERS_LIST_FILTERS.sortDir);
    void load(1, DEFAULT_USERS_LIST_FILTERS);
  }

  function openEmailDialog(user: UserItem) {
    setEmailTarget(user);
    setEmailDraft(user.email ?? '');
    setEmailFieldErrors({});
  }

  function closeEmailDialog() {
    if (savingEmail) return;
    setEmailTarget(null);
    setEmailDraft('');
    setEmailFieldErrors({});
  }

  function openRoleConfirm(user: UserItem, nextRole: UserRole) {
    setConfirmError('');
    setPendingConfirm({ kind: 'role', user, nextRole });
  }

  function openDeleteConfirm(user: UserItem) {
    if (user.role === UserRole.Admin) return;
    setConfirmError('');
    setPendingConfirm({ kind: 'delete', user });
  }

  function closeConfirmDialog() {
    if (updatingId) return;
    setPendingConfirm(null);
    setConfirmError('');
  }

  async function confirmPendingAction() {
    if (!pendingConfirm) return;
    const { user } = pendingConfirm;
    const id = user.id ?? user._id;
    if (!id) return;

    setUpdatingId(id);
    setUpdatingAction(pendingConfirm.kind);
    setConfirmError('');
    try {
      if (pendingConfirm.kind === 'role') {
        await api(`/users/${id}/role`, {
          method: 'PATCH',
          body: JSON.stringify({ role: pendingConfirm.nextRole }),
        });
        await load(page);
        toast.success(
          `Perfil de ${user.username} alterado para ${ROLE_LABELS[pendingConfirm.nextRole]}.`,
        );
      } else {
        await api(`/users/${id}`, { method: 'DELETE' });
        await load(page);
        toast.success(`Usuário ${user.username} excluído.`);
      }
      setPendingConfirm(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : pendingConfirm.kind === 'delete'
            ? 'Falha ao excluir usuário'
            : 'Falha ao alterar perfil';
      setConfirmError(message);
      toast.error(message);
    } finally {
      setUpdatingId(null);
      setUpdatingAction(null);
    }
  }

  async function saveUserEmail(event: FormEvent) {
    event.preventDefault();
    if (!emailTarget) return;
    const id = emailTarget.id ?? emailTarget._id;
    if (!id) return;

    const parsed = adminUserEmailSchema.safeParse({ email: emailDraft });
    if (!parsed.success) {
      setEmailFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }
    setEmailFieldErrors({});
    setSavingEmail(true);
    try {
      await api(`/users/${id}/email`, {
        method: 'PATCH',
        body: JSON.stringify({ email: parsed.data.email }),
      });
      await load(page);
      toast.success(
        emailTarget.email
          ? `E-mail de ${emailTarget.username} atualizado.`
          : `E-mail de ${emailTarget.username} cadastrado.`,
      );
      setEmailTarget(null);
      setEmailDraft('');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Falha ao salvar e-mail',
      );
    } finally {
      setSavingEmail(false);
    }
  }

  const busy = Boolean(updatingId) || savingEmail;
  const overlayMessage = savingEmail
    ? 'Salvando e-mail…'
    : updatingAction === 'delete'
      ? 'Excluindo…'
      : 'Atualizando…';

  return (
    <div className="stack">
      <PageHeader
        icon={Users}
        title="Usuários"
        description={
          <p className="muted">
            Busque e gerencie perfis Visualizador e Editor de registros. O{' '}
            {ROLE_LABELS[UserRole.Admin]} não pode ser rebaixado nem excluído por
            esta tela. Cadastre ou altere e-mails para recuperação de senha, ou
            exclua contas quando necessário.
          </p>
        }
      />

      <div className="card toolbar">
        <div className="toolbar-search">
          <div className="field">
            <label htmlFor="users-search">Busca</label>
            <SearchField
              id="users-search"
              value={q}
              onChange={setQ}
              placeholder="Digite o usuário, o nome ou o e-mail"
              aria-label="Buscar por usuário, nome ou e-mail"
            />
          </div>
        </div>
        <div className="toolbar-controls">
          <div className="field">
            <label htmlFor="users-role">Perfil</label>
            <select
              id="users-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="">Todos</option>
              {Object.values(UserRole).map((value) => (
                <option key={value} value={value}>
                  {ROLE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="users-created-from">Criado de</label>
            <input
              id="users-created-from"
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="users-created-to">Criado até</label>
            <input
              id="users-created-to"
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="users-sort-by">Ordenar por</label>
            <select
              id="users-sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="createdAt">Data de criação</option>
              <option value="username">Usuário</option>
              <option value="role">Perfil</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="users-sort-dir">Direção</label>
            <select
              id="users-sort-dir"
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value)}
            >
              <option value="desc">Decrescente</option>
              <option value="asc">Crescente</option>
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
            summaryLabel="usuário(s)"
          />
          <table>
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil</th>
                <th>Criado em</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => {
                const id = item.id ?? item._id ?? item.username;
                return (
                  <tr key={id}>
                    <td>{item.username}</td>
                    <td>{item.name ?? '—'}</td>
                    <td>{item.email ?? '—'}</td>
                    <td>
                      <strong>{ROLE_LABELS[item.role]}</strong>
                      <div className="muted">{ROLE_DESCRIPTIONS[item.role]}</div>
                    </td>
                    <td>
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString('pt-BR')
                        : '—'}
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          className="btn secondary"
                          type="button"
                          disabled={busy}
                          onClick={() => openEmailDialog(item)}
                        >
                          Definir e-mail
                        </button>
                        {item.role === UserRole.Viewer ? (
                          <button
                            className="btn secondary"
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              openRoleConfirm(item, UserRole.Editor)
                            }
                          >
                            Tornar Editor de registros
                          </button>
                        ) : null}
                        {item.role === UserRole.Editor ? (
                          <button
                            className="btn secondary"
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              openRoleConfirm(item, UserRole.Viewer)
                            }
                          >
                            Tornar Visualizador
                          </button>
                        ) : null}
                        {item.role !== UserRole.Admin ? (
                          <button
                            className="btn danger"
                            type="button"
                            disabled={busy}
                            onClick={() => openDeleteConfirm(item)}
                          >
                            Excluir
                          </button>
                        ) : null}
                      </div>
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
            summaryLabel="usuário(s)"
            onPageChange={(next) => void load(next)}
          />
        </div>
      ) : null}

      {emailTarget ? (
        <div
          className="dialog-backdrop"
          role="presentation"
          onClick={closeEmailDialog}
        >
          <div
            className="dialog card stack"
            role="dialog"
            aria-modal="true"
            aria-labelledby="define-email-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dialog-header">
              <div>
                <h2 id="define-email-title">Definir e-mail</h2>
                <p className="muted">
                  Usuário <strong>{emailTarget.username}</strong>
                  {emailTarget.name ? ` (${emailTarget.name})` : ''}. O e-mail é
                  usado na recuperação de senha.
                </p>
              </div>
              <button
                className="btn secondary"
                type="button"
                disabled={savingEmail}
                onClick={closeEmailDialog}
              >
                Fechar
              </button>
            </div>
            <form className="stack" onSubmit={(e) => void saveUserEmail(e)} noValidate>
              <TextField
                id="admin-user-email"
                label="E-mail"
                type="email"
                value={emailDraft}
                onChange={setEmailDraft}
                autoComplete="email"
                placeholder="Digite o e-mail do usuário"
                required
                error={emailFieldErrors.email}
              />
              <div className="actions">
                <button className="btn" type="submit" disabled={savingEmail}>
                  Salvar e-mail
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  disabled={savingEmail}
                  onClick={closeEmailDialog}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.kind === 'delete'
            ? `Excluir ${pendingConfirm.user.username}?`
            : pendingConfirm?.kind === 'role'
              ? `Alterar perfil de ${pendingConfirm.user.username}?`
              : ''
        }
        description={
          pendingConfirm?.kind === 'delete' ? (
            <>
              Esta ação remove a conta de{' '}
              <strong>{pendingConfirm.user.username}</strong> e não pode ser
              desfeita.
            </>
          ) : pendingConfirm?.kind === 'role' ? (
            <>
              O perfil passará de{' '}
              <strong>{ROLE_LABELS[pendingConfirm.user.role]}</strong> para{' '}
              <strong>{ROLE_LABELS[pendingConfirm.nextRole]}</strong>.
            </>
          ) : null
        }
        confirmLabel={
          pendingConfirm?.kind === 'delete' ? 'Excluir' : 'Alterar perfil'
        }
        cancelLabel="Voltar"
        tone={pendingConfirm?.kind === 'delete' ? 'danger' : 'default'}
        busy={Boolean(updatingId)}
        error={confirmError}
        onConfirm={() => void confirmPendingAction()}
        onCancel={closeConfirmDialog}
      />

      <LoadingOverlay open={busy} message={overlayMessage} />
    </div>
  );
}
