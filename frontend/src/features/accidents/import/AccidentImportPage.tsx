import { useState, type FormEvent } from 'react';
import { FileUp } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { acronymLabel } from '@sost/shared';
import { LoadingMessage } from '../../../components/feedback/LoadingMessage';
import { LoadingOverlay } from '../../../components/feedback/LoadingOverlay';
import { useToast } from '../../../components/feedback/ToastContext';
import { PageHeader } from '../../../components/layout/PageHeader';
import { api } from '../../../lib/api';
import {
  IMPORT_COMMIT_USER_ERROR,
  IMPORT_PREVIEW_USER_ERROR,
  toUserFacingImportError,
} from '../../../lib/userFacingApiError';
import { ImportPreviewTable } from './ImportPreviewTable';
import {
  canCommitImport,
  countSelected,
  removeImportRow,
  selectedRowsToCommitPayload,
  toggleRowSelected,
  updateImportRowData,
} from './importPreviewHelpers';
import type {
  ClassifiedImportRow,
  ImportCommitResponse,
  ImportPreviewData,
  ImportPreviewResponse,
} from './importTypes';

type Step = 'upload' | 'review';

export function AccidentImportPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ClassifiedImportRow[]>([]);
  const [summary, setSummary] = useState<ImportPreviewResponse['summary'] | null>(
    null,
  );
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);

  async function onPreview(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError('Selecione um arquivo .xlsx');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const body = new FormData();
      body.append('file', file);
      const preview = await api<ImportPreviewResponse>('/accidents/import/preview', {
        method: 'POST',
        body,
      });
      setRows(preview.rows);
      setSummary(preview.summary);
      setStep('review');
      if (preview.summary.parseErrors.length) {
        toast.info(
          `${preview.summary.parseErrors.length} aviso(s) ao ler a planilha.`,
        );
      }
    } catch (err) {
      console.error('[SOST] Falha ao analisar planilha', err);
      setError(toUserFacingImportError(err, IMPORT_PREVIEW_USER_ERROR));
    } finally {
      setLoading(false);
    }
  }

  async function onCommit() {
    const payload = selectedRowsToCommitPayload(rows);
    if (!payload.length) {
      setError('Selecione ao menos um registro válido para importar');
      return;
    }
    setCommitting(true);
    setError('');
    try {
      const result = await api<ImportCommitResponse>('/accidents/import/commit', {
        method: 'POST',
        body: JSON.stringify({ rows: payload }),
      });
      const parts = [
        `${result.inserted} inserido(s)`,
        result.skippedDuplicate
          ? `${result.skippedDuplicate} duplicata(s) ignorada(s)`
          : null,
        result.failed ? `${result.failed} falha(s)` : null,
      ].filter(Boolean);
      toast.success(`Importação concluída: ${parts.join(', ')}.`);
      navigate('/accidents');
    } catch (err) {
      console.error('[SOST] Falha ao confirmar importação', err);
      setError(toUserFacingImportError(err, IMPORT_COMMIT_USER_ERROR));
    } finally {
      setCommitting(false);
    }
  }

  function onToggle(clientRowId: string, selected: boolean) {
    setRows((current) => toggleRowSelected(current, clientRowId, selected));
  }

  function onRemove(clientRowId: string) {
    setRows((current) => removeImportRow(current, clientRowId));
  }

  function onChange(clientRowId: string, patch: Partial<ImportPreviewData>) {
    setRows((current) => updateImportRowData(current, clientRowId, patch));
  }

  function resetUpload() {
    setStep('upload');
    setRows([]);
    setSummary(null);
    setError('');
  }

  return (
    <div className="stack import-page">
      <PageHeader
        icon={FileUp}
        title="Importar planilha"
        description={
          <p className="muted">
            Envie a planilha de {acronymLabel('CAT')} (mesmo formato do seed). O
            sistema destaca novos registros e bloqueia duplicatas de Nº da CAT
            antes de você confirmar.
          </p>
        }
      />

      <div className="actions">
        <Link className="btn secondary" to="/accidents">
          Voltar à lista
        </Link>
      </div>

      {error ? <p className="error">{error}</p> : null}

      {step === 'upload' ? (
        <form className="card stack" onSubmit={(e) => void onPreview(e)}>
          <div className="field">
            <label htmlFor="import-file">Arquivo .xlsx</label>
            <input
              id="import-file"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="muted">
              Aba esperada: Relatórios_CAT. Limite 5 MB. Apenas novos registros
              serão adicionados.
            </p>
          </div>
          <div className="actions">
            <button className="btn" type="submit" disabled={!file || loading}>
              Analisar planilha
            </button>
          </div>
          {loading ? <LoadingMessage message="Analisando planilha…" /> : null}
        </form>
      ) : null}

      {step === 'review' && summary ? (
        <div className="stack">
          <div className="card stack">
            <h2>Revisão antes de importar</h2>
            <p className="muted">
              {summary.total} linha(s) lidas · {summary.newCount} nova(s) ·{' '}
              {summary.duplicateCatCount} CAT duplicada(s) ·{' '}
              {summary.softDuplicateCount} possível(is) duplicata(s) ·{' '}
              {summary.invalidCount} inválida(s)
              {summary.parseSkipped
                ? ` · ${summary.parseSkipped} linha(s) ignorada(s) no parse`
                : ''}
            </p>
            <p>
              Selecionados para importar:{' '}
              <strong>{countSelected(rows)}</strong>
            </p>
            <div className="actions">
              <button
                type="button"
                className="btn secondary"
                onClick={resetUpload}
                disabled={committing}
              >
                Escolher outro arquivo
              </button>
              <button
                type="button"
                className="btn"
                disabled={!canCommitImport(rows) || committing}
                onClick={() => void onCommit()}
              >
                Confirmar importação
              </button>
            </div>
          </div>

          <ImportPreviewTable
            rows={rows}
            onToggle={onToggle}
            onRemove={onRemove}
            onChange={onChange}
          />
        </div>
      ) : null}

      <LoadingOverlay open={committing} message="Importando…" />
    </div>
  );
}
