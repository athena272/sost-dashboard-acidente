import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { ClipboardPen, FilePlus, FileText } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { acronymLabel } from "@sost/shared";
import { ButtonSpinner } from "../../components/feedback/ButtonSpinner";
import { LoadingMessage } from "../../components/feedback/LoadingMessage";
import { useToast } from "../../components/feedback/ToastContext";
import { PageHeader } from "../../components/layout/PageHeader";
import { api } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";
import { AccidentFormFields } from "./AccidentFormFields";
import {
  Accident,
  accidentToForm,
  emptyForm,
  formToPayload,
  AccidentFormValues,
} from "./types";
import { validateAccidentForm } from "./validateAccidentForm";

export function AccidentFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { canWriteAccidents } = useAuth();
  const readOnly = isEdit && !canWriteAccidents;
  const [form, setForm] = useState<AccidentFormValues>(emptyForm());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<Accident>(`/accidents/${id}`)
      .then((accident) => setForm(accidentToForm(accident)))
      .catch((err) => {
        const message = err instanceof Error ? err.message : "Erro";
        setError(message);
        toast.error(message);
      })
      .finally(() => setLoading(false));
    // toast is stable from ToastProvider
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (readOnly) return;
    setError("");
    const validation = validateAccidentForm(form);
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setError(validation.message);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const payload = formToPayload(form);
      if (isEdit && id) {
        await api(`/accidents/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await api("/accidents", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      navigate("/accidents");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingMessage />;

  const formIcon = readOnly ? FileText : isEdit ? ClipboardPen : FilePlus;

  return (
    <form className="stack" onSubmit={onSubmit} noValidate>
      <PageHeader
        icon={formIcon}
        title={`${readOnly ? "Detalhes" : isEdit ? "Editar" : "Novo"} registro de ${acronymLabel("CAT")}`}
        description={
          <p className="muted">
            {readOnly
              ? `Consulta do registro (perfil Visualizador não altera ${acronymLabel("CAT")}).`
              : `Cadastro organizado de acidentes do ${acronymLabel("SOST")}. Campos marcados como (obrigatório) precisam ser preenchidos.`}
          </p>
        }
      />
      <fieldset className="card form-fieldset" disabled={readOnly}>
        <AccidentFormFields
          value={form}
          onChange={(next) => {
            setForm(next);
            if (Object.keys(fieldErrors).length > 0) {
              setFieldErrors({});
              setError("");
            }
          }}
          errors={fieldErrors}
        />
      </fieldset>
      {error ? <p className="error">{error}</p> : null}
      <div className="actions">
        {readOnly ? null : (
          <button
            className="btn"
            type="submit"
            disabled={saving}
            aria-busy={saving}
          >
            {saving ? <ButtonSpinner label="Salvando…" /> : "Salvar"}
          </button>
        )}
        <Link className="btn secondary" to="/accidents">
          {readOnly ? "Voltar" : "Cancelar"}
        </Link>
      </div>
    </form>
  );
}
