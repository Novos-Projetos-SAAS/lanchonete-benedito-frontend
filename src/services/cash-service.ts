import { apiRequest } from "@/lib/api-client";
import type { PaginatedData } from "@/types/api";
import type { CashShift, CashSummary, CashMovement, CashReportRow, CashOpenInput, CashMoveInput, CashCloseInput } from "@/types/cash";

const root = "/admin/caixa";
const path = (id: string) => `${root}/${encodeURIComponent(id)}`;
const pageQuery = (page: number) => `page=${page}&limit=20`;
const post = <T>(url: string, body: unknown) => apiRequest<T>(url, { method: "POST", body, csrf: true });
export const cashService = {
  current: () => apiRequest<CashSummary | null>(`${root}/atual`),
  history: (page: number) => apiRequest<PaginatedData<CashShift>>(`${root}?${pageQuery(page)}&status=FECHADO`),
  detail: (id: string) => apiRequest<CashSummary>(path(id)),
  movements: (id: string, page: number) => apiRequest<PaginatedData<CashMovement>>(`${path(id)}/movimentos?${pageQuery(page)}`),
  report: (from: string, to: string) => apiRequest<CashReportRow[]>(`${root}/relatorio?${new URLSearchParams({ data_inicio: from, data_fim: to })}`),
  open: (body: CashOpenInput) => post<CashSummary>(root, body),
  move: (id: string, body: CashMoveInput) => post<CashSummary>(`${path(id)}/movimentos`, body),
  close: (id: string, body: CashCloseInput) => post<CashSummary>(`${path(id)}/fechar`, body),
};
