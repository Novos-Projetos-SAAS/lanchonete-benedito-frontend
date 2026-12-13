import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { DiningTable } from "@/types/attendance";
import { OpenTabDialog, TableListPage } from "./table-list-page";

const mocks = vi.hoisted(() => ({ open: vi.fn(), tables: vi.fn(), push: vi.fn(), role: "garcom", canManage: false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { nivel: mocks.role },
    hasPermission: (permission: string) =>
      (mocks.canManage && permission === "mesas.gerenciar") || ["mesas.listar", "comandas.abrir", "comandas.listar"].includes(permission),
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

beforeEach(() => {
  mocks.role = "garcom";
  mocks.canManage = false;
  mocks.open.mockReset().mockResolvedValue({ id: "42" });
  mocks.tables.mockReset().mockResolvedValue({ items: [mesa] });
});

it.each([
  { typed: "  Ana  ", expected: "Ana" },
  { typed: "", expected: null },
])("abre mesa para garçom com nome do cliente igual a $expected", async ({ typed, expected }) => {
  const client = new QueryClient();
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <OpenTabDialog mesa={mesa} onClose={onClose} />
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

it.each([
  { role: "admin", canManage: true },
  { role: "garcom", canManage: false },
])("usa a mesma grade e abertura rápida para $role", async ({ role, canManage }) => {
  Object.assign(mocks, { role, canManage });
  render(<QueryClientProvider client={new QueryClient()}><TableListPage /></QueryClientProvider>);

  expect(screen.getByRole("searchbox", { name: "Buscar mesa" })).toBeInTheDocument();
  const table = await screen.findByRole("button", { name: "Mesa 12 · Livre" });
  expect(table).toHaveClass("attendance-table");
  expect(Boolean(screen.queryByRole("button", { name: "Editar mesa 12" }))).toBe(canManage);
  fireEvent.click(table);
  expect(screen.getByRole("heading", { name: "Abrir mesa 12" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Nome do cliente" })).not.toBeRequired();
});
