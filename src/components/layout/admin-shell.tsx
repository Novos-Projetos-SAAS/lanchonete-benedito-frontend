"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  ChevronRight,
  ClipboardList,
  Home,
  MailPlus,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  ReceiptText,
  UtensilsCrossed,
  ScrollText,
  Search,
  Settings,
  ShoppingBasket,
  Store,
  UserRound,
  UsersRound,
} from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { useAuth } from "@/features/auth/auth-provider";
import { isWaiter, waiterHome } from "@/features/auth/waiter";
import { WaiterReadyCount } from "@/features/attendance/waiter-ready-count";
import { Button, Drawer, Skeleton } from "@/components/ui";
import "./admin-sidebar.css";

const nav = [
  { href: "/admin", label: "Início", icon: Home, permission: "dashboard.visualizar", exact: true },
  { href: "/admin/pedidos", label: "Pedidos", icon: ClipboardList, permission: "pedidos.listar" },
  { href: "/admin/pedidos/novo", label: "Novo pedido", icon: PlusCircle, permission: "pedidos.criar" },
  { href: "/admin/mesas", label: "Mesas", icon: Store, permission: "mesas.listar" },
  { href: "/admin/comandas", label: "Comandas", icon: ReceiptText, permission: "comandas.listar" },
  { href: "/admin/cozinha", label: "Cozinha", icon: UtensilsCrossed, permission: "comandas.listar" },
  { href: "/admin/caixa", label: "Caixa", icon: ReceiptText, permission: "caixa.listar" },
  { href: "/admin/produtos", label: "Produtos", icon: ShoppingBasket, permission: "produtos.listar" },
  { href: "/admin/categorias", label: "Categorias", icon: BookOpen, permission: "categorias.listar" },
  { href: "/admin/paes", label: "Pães", icon: Boxes, permission: "paes.listar" },
  { href: "/admin/adicionais", label: "Adicionais", icon: PlusCircle, permission: "adicionais.listar" },
  { href: "/admin/metodos-pagamento", label: "Pagamentos", icon: ReceiptText, permission: "metodos_pagamento.listar" },
  { href: "/admin/loja", label: "Loja", icon: Store, permission: "loja.visualizar" },
  { href: "/admin/usuarios", label: "Equipe", icon: UsersRound, permission: "usuarios.listar" },
  { href: "/admin/convites", label: "Convites", icon: MailPlus, permission: "convites.listar" },
  { href: "/admin/relatorios", label: "Relatórios", icon: BarChart3, permission: "relatorios.visualizar" },
  { href: "/admin/logs", label: "Auditoria", icon: ScrollText, permission: "logs.listar" },
  { href: "/admin/notificacoes", label: "Avisos", icon: Bell, permission: "notificacoes.receber" },
  { href: "/admin/impressoes", label: "Impressões", icon: ReceiptText, permission: "impressoes.listar" },
  { href: "/admin/perfil", label: "Meu perfil", icon: UserRound },
];

const mobilePrimaryHrefs = new Set([
  "/admin",
  "/admin/pedidos",
  "/admin/pedidos/novo",
  "/admin/impressoes",
]);

const bottomPrimary = nav.filter((item) => mobilePrimaryHrefs.has(item.href));
const waiterPrimary = nav.filter((item) => [waiterHome, "/admin/comandas", "/admin/cozinha"].includes(item.href));

export function isAdminNavActive(
  pathname: string,
  item: { href: string; exact?: boolean },
) {
  if (item.href === "/admin/pedidos/novo") return pathname === item.href;
  if (item.href === "/admin/pedidos") {
    return (
      pathname === item.href ||
      (pathname.startsWith(`${item.href}/`) && pathname !== "/admin/pedidos/novo")
    );
  }
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, unavailable, refetch, hasPermission } = useAuth();
  const waiter = isWaiter(user);
  const home = waiter ? waiterHome : "/admin";
  const returningHome = waiter && pathname === "/admin";

  // Recolhida por padrão. O mesmo botão alterna entre os dois estados.
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user && !unavailable) {
      router.replace(`/admin/login?retorno=${encodeURIComponent(pathname)}`);
    }
    if (returningHome) router.replace(waiterHome);
  }, [loading, pathname, returningHome, router, unavailable, user]);

  if (unavailable) {
    return (
      <main className="container route-loading">
        <p role="alert">Não foi possível verificar sua sessão. Confira a conexão e tente novamente.</p>
        <Button onClick={() => void refetch()}>Tentar novamente</Button>
      </main>
    );
  }

  if (loading || !user || returningHome) {
    return (
      <main className="container route-loading" aria-busy="true">
        <Skeleton className="skeleton--title" />
        <Skeleton className="skeleton--hero" />
      </main>
    );
  }

  const visible = nav.filter((item) => !item.permission || hasPermission(item.permission)
    || (item.href === "/admin/metodos-pagamento" && hasPermission("pagamentos.listar")));
  const sidebarItems = visible.filter((item) => item.href !== "/admin/perfil");
  const current = [...nav].reverse().find((item) => isAdminNavActive(pathname, item));
  const primary = waiter ? waiterPrimary : bottomPrimary;
  const primaryHrefs = new Set(primary.map((item) => item.href));
  const moreItems = visible.filter((item) => !primaryHrefs.has(item.href) && (!waiter || item.href !== "/admin/perfil"));
  const moreActive = moreItems.some((item) => isAdminNavActive(pathname, item));

  return (
    <div
      className="admin-shell admin-shell--workspace"
      data-sidebar-expanded={sidebarExpanded ? "true" : "false"}
    >
      <aside className="admin-sidebar">
        <div className="admin-sidebar__brand-row">
          <BrandMark href={home} />
          <button
            type="button"
            className="admin-sidebar__toggle"
            aria-label={sidebarExpanded ? "Recolher menu lateral" : "Expandir menu lateral"}
            title={sidebarExpanded ? "Recolher menu lateral" : "Expandir menu lateral"}
            aria-expanded={sidebarExpanded}
            aria-controls="admin-sidebar-nav"
            onClick={() => setSidebarExpanded((expanded) => !expanded)}
          >
            {sidebarExpanded ? <PanelLeftClose aria-hidden /> : <PanelLeftOpen aria-hidden />}
          </button>
        </div>

        <nav
          id="admin-sidebar-nav"
          className="admin-nav"
          aria-label="Módulos administrativos"
        >
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                className="admin-nav__link"
                href={item.href}
                key={item.href}
                aria-label={item.label}
                title={sidebarExpanded ? undefined : item.label}
                aria-current={isAdminNavActive(pathname, item) ? "page" : undefined}
              >
                <Icon aria-hidden />
                <span className="admin-nav__text" aria-hidden={!sidebarExpanded}>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          className="admin-sidebar__profile"
          href="/admin/perfil"
          aria-label={`Meu perfil: ${user.nome}`}
          title={sidebarExpanded ? undefined : "Meu perfil"}
          aria-current={pathname === "/admin/perfil" ? "page" : undefined}
        >
          <UserRound aria-hidden />
          <span className="admin-sidebar__profile-text" aria-hidden={!sidebarExpanded}>Meu perfil</span>
        </Link>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__context">
            <small>Castro Pires</small>
            <strong>{current?.label || "Operação"}</strong>
          </div>

          {hasPermission("produtos.listar") && (
            <form
              className="admin-header-search"
              action="/admin/produtos"
              onSubmit={(event) => {
                event.preventDefault();
                const value = String(
                  new FormData(event.currentTarget).get("busca") || "",
                ).trim();
                router.push(
                  `/admin/produtos${value ? `?busca=${encodeURIComponent(value)}` : ""}`,
                );
              }}
            >
              <label htmlFor="admin-header-search" className="sr-only">
                Buscar no catálogo
              </label>
              <Search aria-hidden />
              <input
                id="admin-header-search"
                name="busca"
                type="search"
                placeholder="Buscar no catálogo…"
              />
              <button type="submit" aria-label="Pesquisar produtos">
                <ChevronRight aria-hidden />
              </button>
            </form>
          )}

          <div className="admin-topbar__account">
            {hasPermission("loja.visualizar") && (
              <Link
                className="icon-button"
                aria-label="Configurações da loja"
                title="Configurações da loja"
                href="/admin/loja"
              >
                <Settings aria-hidden />
              </Link>
            )}
            <Link className="admin-user" href="/admin/perfil">
              <span className="admin-user__avatar" aria-hidden>
                {user.nome
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")}
              </span>
              <span className="admin-user__info">
                <strong>{user.nome}</strong>
                <small>Meu perfil</small>
              </span>
            </Link>
          </div>
        </header>
        <main id="conteudo-principal">{children}</main>
      </div>

      <nav className="admin-bottom-nav" aria-label="Navegação principal do painel">
        {primary
          .filter((item) => !item.permission || hasPermission(item.permission))
          .map((item) => {
            const Icon = item.icon;
            return (
              <Link
                href={item.href}
                key={item.href}
                aria-current={isAdminNavActive(pathname, item) ? "page" : undefined}
              >
                <Icon aria-hidden />
                {item.label}
                {waiter && item.href === "/admin/cozinha" && <WaiterReadyCount />}
              </Link>
            );
          })}
        {(!waiter || moreItems.length > 0) && <Drawer
          open={moreOpen}
          onOpenChange={setMoreOpen}
          trigger={
            <button type="button" aria-current={moreActive ? "page" : undefined}>
              <MoreHorizontal aria-hidden />
              Mais
            </button>
          }
          title="Mais opções"
          description="Acesse os demais módulos disponíveis para o seu perfil."
        >
          <nav className="admin-more-nav" aria-label="Outros módulos administrativos">
            {moreItems.length ? (
              moreItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    href={item.href}
                    key={item.href}
                    aria-current={isAdminNavActive(pathname, item) ? "page" : undefined}
                    onClick={() => setMoreOpen(false)}
                  >
                    <Icon aria-hidden />
                    <span>{item.label}</span>
                  </Link>
                );
              })
            ) : (
              <p className="muted">Seu perfil não possui outros módulos disponíveis.</p>
            )}
          </nav>
        </Drawer>}
      </nav>
    </div>
  );
}
