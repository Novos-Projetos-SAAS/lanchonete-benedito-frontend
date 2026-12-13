"use client";

import { useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, ErrorState } from "@/components/ui";
import { apiErrorMessage } from "@/lib/api-errors";
import { ApiError } from "@/lib/api-client";
import type { Pagination } from "@/types/domain";
import type { TableState, TabStatus } from "@/types/attendance";
import styles from "./attendance-styles";

export const tableLabels: Record<TableState, string> = { LIVRE: "Livre", OCUPADA: "Ocupada", FECHANDO: "Fechando", INATIVA: "Inativa" };
export const tabLabels: Record<TabStatus, string> = { ABERTA: "Aberta", AGUARDANDO_PAGAMENTO: "Aguardando pagamento", PAGA: "Paga", CANCELADA: "Cancelada" };

export function StateTag({ state }: { state: TableState | TabStatus }) {
  const labels = { ...tableLabels, ...tabLabels };
  return <span className={styles.stateTag} data-state={state}>{labels[state]}</span>;
}

export function AttendancePager({ pagination, onPage }: { pagination?: Pagination; onPage: (page: number) => void }) {
  if (!pagination || pagination.total_pages <= 1) return null;
  return <nav aria-label="Paginação" className={styles.actions}>
    <Button type="button" variant="secondary" disabled={pagination.page <= 1} onClick={() => onPage(pagination.page - 1)}>Anterior</Button>
    <span>Página {pagination.page} de {pagination.total_pages}</span>
    <Button type="button" variant="secondary" disabled={pagination.page >= pagination.total_pages} onClick={() => onPage(pagination.page + 1)}>Próxima</Button>
  </nav>;
}

export function QueryPanel({ pending, failed, retry, children }: { pending: boolean; failed: boolean; retry: () => void; children: ReactNode }) {
  if (pending) return <p role="status">Carregando atendimento…</p>;
  if (failed) return <ErrorState title="Não foi possível consultar o atendimento" description="Confira sua conexão e as permissões." action={<Button type="button" variant="secondary" onClick={retry}>Tentar novamente</Button>} />;
  return <>{children}</>;
}

export function useAttendanceAction() {
  const client = useQueryClient();
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function run<T>(action: () => Promise<T>, onSuccess?: (result: T) => void, onError?: (cause: unknown) => void) {
    if (busy.current) return;
    busy.current = true; setSaving(true); setError("");
    try {
      const result = await action();
      onSuccess?.(result);
      await client.invalidateQueries({ queryKey: ["attendance"] });
    } catch (cause) {
      setError(apiErrorMessage(cause));
      onError?.(cause);
      if (cause instanceof ApiError && cause.status === 409) await client.invalidateQueries({ queryKey: ["attendance"] });
    } finally { busy.current = false; setSaving(false); }
  }
  return { saving, error: saving ? "" : error, setError, run };
}

export function definitiveRejection(cause: unknown) {
  return cause instanceof ApiError && [400, 404, 409, 422].includes(cause.status);
}

export function ActionError({ message }: { message: string }) {
  return message ? <p className={styles.error} role="alert">{message}</p> : null;
}
