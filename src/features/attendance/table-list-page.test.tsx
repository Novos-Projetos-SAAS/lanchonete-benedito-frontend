import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { DiningTable } from "@/types/attendance";
import { OpenTabDialog } from "./table-list-page";

const mocks = vi.hoisted(() => ({ open: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { nivel: "garcom" },
    hasPermission: (permission: string) =>
      ["mesas.listar", "comandas.abrir", "comandas.listar"].includes(permission),
  }),
}));
vi.mock("@/services/attendance-service", () => ({
  attendanceService: { open: mocks.open },
}));

const mesa: DiningTable = {
  id: "12",
  numero: "12",
  nome: null,
  ativo: true,
  situacao: "LIVRE",
  comanda_id: null,
};

it.each([
  { typed: "  Ana  ", expected: "Ana" },
  { typed: "", expected: null },
])("abre mesa para garçom com nome do cliente igual a $expected", async ({ typed, expected }) => {
  mocks.open.mockReset().mockResolvedValue({ id: "42" });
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
