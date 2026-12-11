import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ACCIDENT_TYPE_LABELS,
  AccidentType,
  acronymLabel,
} from '@sost/shared';
import { sortImportRowsForReview } from './importPreviewHelpers';
import type { ClassifiedImportRow, ImportPreviewData } from './importTypes';
import { IMPORT_STATUS_LABELS } from './importTypes';

type Props = {
  rows: ClassifiedImportRow[];
  onToggle: (clientRowId: string, selected: boolean) => void;
  onRemove: (clientRowId: string) => void;
  onChange: (clientRowId: string, patch: Partial<ImportPreviewData>) => void;
};

function statusClass(status: ClassifiedImportRow['status']): string {
  switch (status) {
    case 'new':
      return 'import-status import-status--new';
    case 'duplicate_cat':
      return 'import-status import-status--dup';
    case 'invalid':
      return 'import-status import-status--invalid';
    case 'soft_duplicate':
      return 'import-status import-status--soft';
    default:
      return 'import-status';
  }
}

export function ImportPreviewTable({
  rows,
  onToggle,
  onRemove,
  onChange,
}: Props) {
  const topScrollRef = useRef<HTMLDivElement>(null);
  const bottomScrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const syncingScroll = useRef(false);
  const [scrollWidth, setScrollWidth] = useState(0);

  const displayRows = sortImportRowsForReview(rows);

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;

    const updateWidth = () => {
      setScrollWidth(table.scrollWidth);
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(table);
    return () => observer.disconnect();
  }, [displayRows.length]);

  useEffect(() => {
    const top = topScrollRef.current;
    const bottom = bottomScrollRef.current;
    if (!top || !bottom) return;

    const syncFrom = (source: HTMLDivElement, target: HTMLDivElement) => {
      if (syncingScroll.current) return;
      syncingScroll.current = true;
      target.scrollLeft = source.scrollLeft;
      syncingScroll.current = false;
    };

    const onTopScroll = () => syncFrom(top, bottom);
    const onBottomScroll = () => syncFrom(bottom, top);
    top.addEventListener('scroll', onTopScroll, { passive: true });
    bottom.addEventListener('scroll', onBottomScroll, { passive: true });
    return () => {
      top.removeEventListener('scroll', onTopScroll);
      bottom.removeEventListener('scroll', onBottomScroll);
    };
  }, [displayRows.length]);

  if (!rows.length) {
    return <p className="muted">Nenhuma linha elegível na planilha.</p>;
  }

  return (
    <div className="card import-preview-table">
      <div
        className="import-preview-scroll-x import-preview-scroll-x--top"
        ref={topScrollRef}
        aria-hidden="true"
      >
        <div
          className="import-preview-scroll-x-spacer"
          style={{ width: scrollWidth || undefined }}
        />
      </div>
      <div className="table-wrap import-preview-scroll-x" ref={bottomScrollRef}>
        <table ref={tableRef}>
          <thead>
            <tr>
              <th scope="col" className="col-include" title="Incluir na importação">
                <span className="visually-hidden">Incluir</span>
                <span aria-hidden="true">✓</span>
              </th>
              <th scope="col" className="col-line" title="Linha na planilha">
                #
              </th>
              <th scope="col" className="col-status">
                Status
              </th>
              <th scope="col">{acronymLabel('CAT')}</th>
              <th scope="col">Vítima</th>
              <th scope="col">Empresa</th>
              <th scope="col" className="col-date">
                Data
              </th>
              <th scope="col" className="col-year">
                Ano
              </th>
              <th scope="col" className="col-type">
                Tipo
              </th>
              <th scope="col" className="col-actions">
                <span className="visually-hidden">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row) => {
              const locked = row.status === 'duplicate_cat';
              return (
                <tr key={row.clientRowId}>
                  <td className="col-include">
                    <input
                      type="checkbox"
                      checked={row.selected}
                      disabled={locked}
                      aria-label={`Incluir linha ${row.spreadsheetRowNumber}`}
                      onChange={(e) =>
                        onToggle(row.clientRowId, e.target.checked)
                      }
                    />
                  </td>
                  <td className="col-line">{row.spreadsheetRowNumber}</td>
                  <td className="col-status">
                    <span className={statusClass(row.status)}>
                      {IMPORT_STATUS_LABELS[row.status]}
                    </span>
                    {row.warnings.length ? (
                      <div className="muted import-row-hint">
                        {row.warnings.join(' · ')}
                      </div>
                    ) : null}
                    {row.errors.length ? (
                      <div className="error import-row-hint">
                        {row.errors.join(' · ')}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <input
                      value={row.data.catNumber ?? ''}
                      disabled={locked}
                      aria-label={`CAT linha ${row.spreadsheetRowNumber}`}
                      onChange={(e) =>
                        onChange(row.clientRowId, {
                          catNumber: e.target.value || undefined,
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      value={row.data.victimName ?? ''}
                      disabled={locked}
                      aria-label={`Vítima linha ${row.spreadsheetRowNumber}`}
                      onChange={(e) =>
                        onChange(row.clientRowId, {
                          victimName: e.target.value || undefined,
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      value={row.data.company ?? ''}
                      disabled={locked}
                      aria-label={`Empresa linha ${row.spreadsheetRowNumber}`}
                      onChange={(e) =>
                        onChange(row.clientRowId, {
                          company: e.target.value || undefined,
                        })
                      }
                    />
                  </td>
                  <td className="col-date">
                    <input
                      type="date"
                      value={row.data.accidentDate ?? ''}
                      disabled={locked}
                      aria-label={`Data linha ${row.spreadsheetRowNumber}`}
                      onChange={(e) =>
                        onChange(row.clientRowId, {
                          accidentDate: e.target.value || undefined,
                        })
                      }
                    />
                  </td>
                  <td className="col-year">
                    <input
                      inputMode="numeric"
                      value={row.data.emissionYear?.toString() ?? ''}
                      disabled={locked}
                      aria-label={`Ano linha ${row.spreadsheetRowNumber}`}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        onChange(row.clientRowId, {
                          emissionYear:
                            raw === '' ? undefined : Number.parseInt(raw, 10),
                        });
                      }}
                    />
                  </td>
                  <td className="col-type">
                    <select
                      value={row.data.accidentType ?? ''}
                      disabled={locked}
                      aria-label={`Tipo linha ${row.spreadsheetRowNumber}`}
                      onChange={(e) =>
                        onChange(row.clientRowId, {
                          accidentType: (e.target.value ||
                            undefined) as AccidentType | undefined,
                        })
                      }
                    >
                      <option value="">Selecione</option>
                      {Object.values(AccidentType).map((type) => (
                        <option key={type} value={type}>
                          {ACCIDENT_TYPE_LABELS[type]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="col-actions">
                    <button
                      type="button"
                      className="btn danger-outline"
                      disabled={locked}
                      onClick={() => onRemove(row.clientRowId)}
                    >
                      Remover
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
