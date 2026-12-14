import { apiRequest } from "@/lib/api-client";
import type { PaginatedData } from "@/types/api";
import type { KitchenPrintResult } from "@/types/attendance";
import type { LocalPaymentMethod, TabCloseInput, TabPaymentReceipt, TabStatement, ConsumptionTab, DiningTable, KitchenOrder, KitchenStatus, NextKitchenStatus, LaunchTabInput, LaunchTabResult, OpenTabInput, TableInput, TableState, TabHistory, TabOrder, TabOrderDetail, TabStatus } from "@/types/attendance";

const root = "/admin";
const tabPath = (id: string) => `${root}/comandas/${encodeURIComponent(id)}`;
const orderPath = (id: string, order: string) => `${tabPath(id)}/pedidos/${encodeURIComponent(order)}`;
const query = (page: number, filter?: [string, string], search?: string) => {
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (filter?.[1]) params.set(...filter);
  if (search) params.set("busca", search);
  return `?${params.toString()}`;
};
const post = <T>(path: string, body: unknown) => apiRequest<T>(path, { method: "POST", body, csrf: true });

export const attendanceService = {
  paymentMethods: () => apiRequest<LocalPaymentMethod[]>(`${root}/comandas-metodos-pagamento`),
  thermalPdf: (id: string, width: "58" | "80") => apiRequest<Response>(`${tabPath(id)}/termico.pdf?largura=${width}`, { raw: true }),
  statement: (id: string) => apiRequest<TabStatement>(`${tabPath(id)}/extrato`),
  printStatement: (id: string, chave: string) =>
    post<{ id: string; status: string }>(`${tabPath(id)}/extrato/impressao`, { chave }),
  requestBill: (id: string, versao: number) => post<ConsumptionTab>(`${tabPath(id)}/solicitar-pagamento`, { versao }),
  reopen: (id: string, body: { versao: number; motivo: string }) => post<ConsumptionTab>(`${tabPath(id)}/reabrir`, body),
  refund: (id: string, body: { chave: string; versao: number; motivo: string; devolucao_confirmada: true }) => post<TabPaymentReceipt>(`${tabPath(id)}/estornar`, body),
  close: (id: string, body: TabCloseInput) => post<TabPaymentReceipt>(`${tabPath(id)}/fechar`, body),
  tables: (page = 1, state?: TableState | "", search?: string) => apiRequest<PaginatedData<DiningTable>>(`${root}/mesas${query(page, ["situacao", state ?? ""], search)}`),
  createTable: (body: TableInput) => post<DiningTable>(`${root}/mesas`, body),
  updateTable: (id: string, body: Partial<TableInput>) => apiRequest<DiningTable>(`${root}/mesas/${encodeURIComponent(id)}`, { method: "PATCH", body, csrf: true }),
  tabs: (page = 1, status?: TabStatus | "", search?: string) => apiRequest<PaginatedData<ConsumptionTab>>(`${root}/comandas${query(page, ["status", status ?? ""], search)}`),
  detail: (id: string) => apiRequest<ConsumptionTab>(tabPath(id)),
  open: (body: OpenTabInput) => post<ConsumptionTab>(`${root}/comandas`, body),
  transfer: (id: string, body: { mesa_id: string | null; versao: number }) => post<ConsumptionTab>(`${tabPath(id)}/transferir`, body),
  cancel: (id: string, body: { motivo: string; versao: number }) => post<ConsumptionTab>(`${tabPath(id)}/cancelar`, body),
  history: (id: string, page = 1) => apiRequest<PaginatedData<TabHistory>>(`${tabPath(id)}/historico${query(page)}`),
  orders: (id: string, page = 1) => apiRequest<PaginatedData<TabOrder>>(`${tabPath(id)}/pedidos${query(page)}`),
  order: (id: string, order: string) => apiRequest<TabOrderDetail>(orderPath(id, order)),
  launch: (id: string, body: LaunchTabInput) => post<LaunchTabResult>(`${tabPath(id)}/pedidos`, body),
  chooseKitchenPrint: (id: string, order: string, imprimir: boolean) =>
    post<KitchenPrintResult>(`${orderPath(id, order)}/impressao-cozinha`, { imprimir }),
  kitchen: (page = 1, status?: KitchenStatus | "") => apiRequest<PaginatedData<KitchenOrder>>(`${root}/cozinha/comandas${query(page, ['status', status ?? ''])}`),
  production: (id: string, order: string, body: { versao: number; versao_pedido: number; status: NextKitchenStatus }) => post<unknown>(`${orderPath(id, order)}/status`, body),
  deliver: (id: string, order: string, body: { versao: number; versao_pedido: number }) => post<unknown>(`${orderPath(id, order)}/entregar`, body),
  cancelItem: (id: string, order: string, body: { versao: number; versao_pedido: number; item_id: string; quantidade: number; motivo: string }) => post<unknown>(`${orderPath(id, order)}/cancelar-item`, body),
  cancelOrder: (id: string, order: string, body: { versao: number; versao_pedido: number; motivo: string; cozinha_ciente?: boolean }) => post<unknown>(`${orderPath(id, order)}/cancelar`, body),
};
