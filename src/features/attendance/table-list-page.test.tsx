import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { DiningTable } from "@/types/attendance";
import { OpenTabDialog, TableListPage } from "./table-list-page";

const mocks = vi.hoisted(() => ({ open: vi.fn(), tables: vi.fn(), push: vi.fn(), role: "garcom", canManage: false, canViewTab: true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { nivel: mocks.role },
    hasPermission: (permission: string) =>
      (mocks.canManage && permission === "mesas.gerenciar") ||
      (mocks.canViewTab && permission === "comandas.listar") ||
      ["mesas.listar", "comandas.abrir"].includes(permission),
  }),
}));
vi.mock("@/services/attendance-service", () => ({
  attendanceService: { open: mocks.open, tables: mocks.tables },
}));
vi.mock("./attendance-connection", () => ({ AttendanceConnection: () => null }));

const mesa: DiningTable = {
  id: "12",
  numero: "12",
  nome: null,
  ativo: true,
  situacao: "LIVRE",
  comanda_id: null,
};
const longTableName = "Varanda coberta perto da entrada principal, lado da janela";
const occupied: DiningTable = {
  ...mesa,
  id: "2",
  numero: "2",
  nome: longTableName,
  situacao: "OCUPADA",
  comanda_id: "3",
  comanda_total: "0.00",
};

beforeEach(() => {
  mocks.role = "garcom";
  mocks.canManage = false;
  mocks.canViewTab = true;
  mocks.open.mockReset().mockResolvedValue({ id: "42" });
  mocks.tables.mockReset().mockResolvedValue({
    items: [occupied, mesa],
    pagination: { page: 1, total_pages: 1, total: 2, limit: 20 },
  });
});

it.each([
  { typed: "  Ana  ", expected: "Ana" },
  { typed: "", expected: null },
])("abre mesa para garçom com nome do cliente igual a $expected", async ({ typed, expected }) => {
  const client = new QueryClient();
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <OpenTabDialog target={mesa} onClose={onClose} />
    </QueryClientProvider>,
  );

  const customerName = screen.getByRole("textbox", { name: "Nome do cliente" });
  expect(customerName).not.toBeRequired();
  fireEvent.change(customerName, { target: { value: typed } });
  fireEvent.click(screen.getByRole("button", { name: "Abrir mesa" }));

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(mocks.open).toHaveBeenCalledExactlyOnceWith({
    chave: expect.any(String),
    mesa_id: "12",
    cliente_nome: expected,
  });
});

it("mostra o spinner durante o envio e reutiliza a tentativa depois de uma falha", async () => {
  const pending = Promise.withResolvers<{ id: string }>();
  mocks.open.mockImplementationOnce(() => pending.promise);
  const onClose = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><OpenTabDialog target={mesa} onClose={onClose} /></QueryClientProvider>);

  const open = screen.getByRole("button", { name: "Abrir mesa" });
  fireEvent.click(open);

  expect(open).toBeDisabled();
  expect(open).toHaveAttribute("aria-busy", "true");
  expect(open.querySelector(".spin")).not.toBeNull();
  expect(screen.queryByText(/Envio não confirmado/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  const firstAttempt = mocks.open.mock.calls[0][0];

  pending.reject(new Error("Conexão interrompida"));
  const retry = await screen.findByRole("button", { name: "Repetir envio" });
  expect(retry).toBeEnabled();
  fireEvent.click(retry);

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(mocks.open).toHaveBeenCalledTimes(2);
  expect(mocks.open).toHaveBeenNthCalledWith(2, firstAttempt);
});

it.each([
  { role: "admin", canManage: true },
  { role: "garcom", canManage: false },
])("usa a mesma grade e abertura rápida para $role", async ({ role, canManage }) => {
  Object.assign(mocks, { role, canManage });
  render(<QueryClientProvider client={new QueryClient()}><TableListPage /></QueryClientProvider>);

  fireEvent.click(screen.getByRole("button", { name: "Buscar mesa" }));
  expect(screen.getByRole("searchbox", { name: "Buscar mesa" })).toBeVisible();
  const table = await screen.findByRole("button", { name: "Mesa 12 · Livre" });
  expect(table).toHaveClass("attendance-table");
  expect(Boolean(screen.queryByRole("button", { name: "Editar mesa 12" }))).toBe(canManage);
  fireEvent.click(table);
  expect(screen.getByRole("heading", { name: "Abrir mesa 12" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Nome do cliente" })).not.toBeRequired();
});

it("exibe o total da mesa ocupada e abre o balcão diretamente", async () => {
  render(<QueryClientProvider client={new QueryClient()}><TableListPage /></QueryClientProvider>);

  const link = await screen.findByRole("link", { name: /Mesa 02.*Comanda #3.*R\$\s*0,00/ });
  expect(link).toHaveAttribute("href", "/admin/comandas/3");
  expect(screen.getByText("2 de 2 mesas cadastradas")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Balcão.*Venda direta/ }));
  expect(screen.getByRole("heading", { name: "Abrir comanda de balcão" })).toBeInTheDocument();
  const name = screen.getByRole("textbox", { name: "Nome do cliente" });
  expect(name).toBeRequired();
  fireEvent.change(name, { target: { value: "Cliente balcão" } });
  fireEvent.click(screen.getByRole("button", { name: "Abrir comanda" }));
  await waitFor(() => expect(mocks.open).toHaveBeenCalledExactlyOnceWith({
    chave: expect.any(String),
    mesa_id: null,
    cliente_nome: "Cliente balcão",
  }));
});

it("limita o nome opcional no formulário e resume nomes antigos no cartão", async () => {
  mocks.canManage = true;
  render(<QueryClientProvider client={new QueryClient()}><TableListPage /></QueryClientProvider>);

  const name = await screen.findByText(`${longTableName.slice(0, 49)}…`);
  expect(name).toHaveClass("attendance-table-custom-name");
  expect(name).toHaveAttribute("title", longTableName);
  fireEvent.click(screen.getByRole("button", { name: "Editar mesa 02" }));
  expect(screen.getByRole("textbox", { name: "Nome opcional" })).toHaveAttribute("maxlength", "50");
});

it("oculta o total de quem pode consultar a mesa mas não a comanda", async () => {
  mocks.canViewTab = false;
  render(<QueryClientProvider client={new QueryClient()}><TableListPage /></QueryClientProvider>);

  expect(await screen.findByRole("button", { name: /Mesa 02.*Ocupada/ })).toBeDisabled();
  expect(screen.queryByText("Comanda #3")).not.toBeInTheDocument();
  expect(screen.queryByText(/R\$\s*0,00/)).not.toBeInTheDocument();
});
