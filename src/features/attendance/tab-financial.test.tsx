import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { ConsumptionTab } from "@/types/attendance";
import { TabFinancial } from "./tab-financial";

const mocks = vi.hoisted(() => ({ paymentMethods: vi.fn(), close: vi.fn(), statement: vi.fn(), printStatement: vi.fn(), toast: vi.fn() }));
vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "1" }, hasPermission: (permission: string) => ["comandas.fechar", "impressoes.solicitar"].includes(permission) }),
}));
vi.mock("@/services/attendance-service", () => ({ attendanceService: mocks }));
vi.mock("@/components/ui/toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));

const tab: ConsumptionTab = {
  id: "18",
  mesa_id: "2",
  mesa_numero: "02",
  mesa_nome: null,
  cliente_nome: null,
  status: "AGUARDANDO_PAGAMENTO",
  total: "47.90",
  versao: 3,
  aberto_em: "2026-12-13T20:00:00Z",
  fechado_em: null,
  motivo_cancelamento: null,
};

beforeEach(() => {
  sessionStorage.clear();
  mocks.paymentMethods.mockReset().mockResolvedValue([
    { id: "1", codigo: "PIX", nome: "Pix" },
    { id: "2", codigo: "DINHEIRO", nome: "Dinheiro" },
  ]);
  mocks.close.mockReset().mockResolvedValue({ ...tab, status: "PAGA" });
  mocks.statement.mockReset().mockResolvedValue({ comanda: tab, pedidos: [], fechamento: null });
  mocks.printStatement.mockReset().mockResolvedValue({ id: "10", status: "PENDENTE" });
  mocks.toast.mockClear();
});

async function openReceipt() {
  render(<QueryClientProvider client={new QueryClient()}><TabFinancial tab={tab} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Receber e fechar" }));
  const modal = within(screen.getByRole("dialog", { name: "Receber comanda #18" }));
  await modal.findByRole("combobox", { name: "Forma de pagamento" });
  return modal;
}

it("destaca o total, calcula o troco e exige confirmação para registrar", async () => {
  const modal = await openReceipt();
  const submit = modal.getByRole("button", { name: "Registrar e fechar" });
  expect(modal.getByText("Total da comanda")).toBeVisible();
  expect(modal.getByRole("textbox", { name: "Valor do pagamento (R$)" })).toHaveValue("47,90");
  expect(submit).toBeDisabled();
  fireEvent.change(modal.getByRole("combobox", { name: "Forma de pagamento" }), { target: { value: "2" } });
  fireEvent.change(modal.getByRole("textbox", { name: "Dinheiro entregue (R$)" }), { target: { value: "50,00" } });

  expect(modal.getByText("Troco a devolver")).toBeVisible();
  expect(modal.getByText(/R\$\s*2,10/)).toBeVisible();
  expect(submit).toBeDisabled();
  fireEvent.click(modal.getByRole("checkbox", { name: /Recebi os pagamentos/ }));
  fireEvent.click(submit);

  await waitFor(() => expect(mocks.close).toHaveBeenCalledExactlyOnceWith("18", {
    chave: expect.any(String),
    versao: 3,
    pagamentos: [{ metodo_pagamento_id: "2", valor: "47.90", valor_entregue: "50.00" }],
  }));
});

it("mostra a divisão só quando solicitada e conserva todos os centavos", async () => {
  const modal = await openReceipt();
  expect(modal.queryByRole("spinbutton", { name: "Número de pessoas" })).not.toBeInTheDocument();
  fireEvent.click(modal.getByRole("button", { name: "Dividir conta" }));
  fireEvent.change(modal.getByRole("spinbutton", { name: "Número de pessoas" }), { target: { value: "3" } });
  fireEvent.click(modal.getByRole("button", { name: "Dividir em partes iguais" }));

  const amounts = modal.getAllByRole<HTMLInputElement>("textbox", { name: "Valor do pagamento (R$)" });
  expect(amounts.map((field) => field.value)).toEqual(["15,97", "15,97", "15,96"]);
  expect(modal.queryByRole("spinbutton", { name: "Número de pessoas" })).not.toBeInTheDocument();
  expect(modal.getByRole("button", { name: "Registrar e fechar" })).toBeDisabled();
});

it("só envia o extrato completo após Sim e repete com a mesma chave se houver uma falha", async () => {
  mocks.printStatement.mockRejectedValueOnce(new Error("Conexão interrompida"));
  render(<QueryClientProvider client={new QueryClient()}><TabFinancial tab={tab} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Ver extrato" }));
  const print = await screen.findByRole("button", { name: "Imprimir na impressora" });

  fireEvent.click(print);
  fireEvent.click(screen.getByRole("button", { name: "Não" }));
  expect(mocks.printStatement).not.toHaveBeenCalled();

  fireEvent.click(print);
  fireEvent.click(screen.getByRole("button", { name: "Sim" }));
  await screen.findByRole("alert");
  const [, chave] = mocks.printStatement.mock.calls[0];
  fireEvent.click(screen.getByRole("button", { name: "Sim" }));

  await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith({ tone: "success", title: "Extrato na fila de impressão" }));
  expect(mocks.printStatement).toHaveBeenCalledTimes(2);
  expect(mocks.printStatement).toHaveBeenNthCalledWith(1, tab.id, chave);
  expect(mocks.printStatement).toHaveBeenNthCalledWith(2, tab.id, chave);
});
