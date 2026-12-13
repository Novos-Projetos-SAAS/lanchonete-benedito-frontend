import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminShell } from "./admin-shell";

const authState = vi.hoisted(() => ({ role: "admin", permissions: [] as string[], unavailable: false, refetch: vi.fn() }));
const routerState = vi.hoisted(() => ({ pathname: "/admin", replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => routerState.pathname,
  useRouter: () => ({ replace: routerState.replace }),
}));
vi.mock("@/features/attendance/kitchen-ready-count", () => ({ KitchenReadyCount: () => null }));

vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({
    user: authState.unavailable ? null : { id: "1", nome: "Castro Pires", nivel: authState.role, permissoes: authState.permissions },
    unavailable: authState.unavailable,
    refetch: authState.refetch,
    loading: false,
    hasPermission: (permission: string) => authState.permissions.includes("*") || authState.permissions.includes(permission),
  }),
}));

describe("AdminShell mobile", () => {
  beforeEach(() => {
    routerState.pathname = "/admin";
    routerState.replace.mockReset();
    authState.role = "admin";
    authState.unavailable = false;
  });

  it("mantém o painel protegido e permite tentar novamente quando a API está indisponível", async () => {
    authState.unavailable = true;
    render(<AdminShell><p>Conteúdo protegido</p></AdminShell>);
    expect(screen.queryByText("Conteúdo protegido")).not.toBeInTheDocument();
    expect(routerState.replace).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(authState.refetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["admin", ["*"], ["Produtos", "Equipe", "Meu perfil"]],
    ["atendente", ["dashboard.visualizar", "pedidos.listar", "pedidos.criar", "notificacoes.receber"], ["Avisos", "Meu perfil"]],
    ["entregador", ["pedidos.listar"], ["Meu perfil"]],
  ])("abre Mais para %s sem redirecionar ao perfil", async (role, permissions, expectedLinks) => {
    authState.role = role;
    authState.permissions = permissions;
    render(<AdminShell><p>Conteúdo</p></AdminShell>);
    const more = screen.getByRole("button", { name: "Mais" });
    expect(more).not.toHaveAttribute("href");
    await userEvent.click(more);
    expect(screen.getByRole("heading", { name: "Mais opções" })).toBeInTheDocument();
    const moreNav = within(screen.getByRole("navigation", { name: "Outros módulos administrativos" }));
    for (const label of expectedLinks) expect(moreNav.getByRole("link", { name: label })).toBeInTheDocument();
  });

  it.each(["admin", "garcom", "atendente"])("prioriza Mesas, Comandas e Cozinha no mobile para %s", (role) => {
    authState.role = role;
    authState.permissions = ["mesas.listar", "comandas.listar"];
    routerState.pathname = "/admin/mesas";
    render(<AdminShell><p>Conteúdo</p></AdminShell>);
    const mobileNav = within(screen.getByRole("navigation", { name: "Navegação principal do painel" }));
    expect(mobileNav.getAllByRole("link").map((link) => link.textContent)).toEqual(["Mesas", "Comandas", "Cozinha"]);
  });

  it("mostra atendimento somente com permissoes correspondentes", () => {
    authState.permissions = ["mesas.listar"];
    const { rerender } = render(<AdminShell><p>Conteúdo</p></AdminShell>);
    const mobileNav = within(screen.getByRole("navigation", { name: "Navegação principal do painel" }));
    expect(mobileNav.getByRole("link", { name: "Mesas" })).toBeInTheDocument();
    expect(mobileNav.queryByRole("link", { name: "Comandas" })).not.toBeInTheDocument();
    authState.permissions = ["comandas.listar"];
    routerState.pathname = "/admin/comandas/10";
    rerender(<AdminShell><p>Conteúdo</p></AdminShell>);
    expect(mobileNav.getByRole("link", { name: "Comandas" })).toHaveAttribute("aria-current", "page");
    expect(mobileNav.queryByRole("link", { name: "Mesas" })).not.toBeInTheDocument();
  });

  it("marca somente Novo pedido na rota de criação e Pedidos no detalhe", () => {
    authState.permissions = ["pedidos.listar", "pedidos.criar"];
    routerState.pathname = "/admin/pedidos/novo";
    const { rerender } = render(<AdminShell><p>Conteúdo</p></AdminShell>);
    expect(screen.getAllByRole("link", { name: "Novo pedido" }).every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    expect(screen.getAllByRole("link", { name: "Pedidos" }).every((link) => !link.hasAttribute("aria-current"))).toBe(true);

    routerState.pathname = "/admin/pedidos/123";
    rerender(<AdminShell><p>Detalhe</p></AdminShell>);
    expect(screen.getAllByRole("link", { name: "Pedidos" }).every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    expect(screen.getAllByRole("link", { name: "Novo pedido" }).every((link) => !link.hasAttribute("aria-current"))).toBe(true);
  });
});
