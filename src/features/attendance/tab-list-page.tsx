"use client";

import { useDeferredValue, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, EmptyState, Field, Input, PageHeader, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { isWaiter } from "@/features/auth/waiter";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/date";
import { attendanceService } from "@/services/attendance-service";
import type { TabStatus } from "@/types/attendance";
import { AttendancePager, QueryPanel, StateTag, tabLabels } from "./attendance-shared";
import { OpenTabDialog } from "./table-list-page";
import styles from "./attendance-styles";
import { AttendanceConnection } from "./attendance-connection";

export function TabListPage() {
  const { hasPermission, user } = useAuth();
  const waiter = isWaiter(user);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TabStatus | "">("ABERTA");
  const [opening, setOpening] = useState(false);
  const [search, setSearch] = useState("");
  const term = useDeferredValue(search.trim());
  const query = useQuery({ queryKey: ["attendance", "tabs", page, status, term], queryFn: () => attendanceService.tabs(page, status, term), refetchInterval: 15000 });
  return <div className={`${styles.workspace}${waiter ? " waiter-workspace" : ""}`}>
    <PageHeader eyebrow={waiter ? undefined : "Atendimento"} title="Comandas" description={waiter ? undefined : "Consumo presencial e contas individuais."} actions={hasPermission("comandas.abrir") && <Button onClick={() => setOpening(true)}>Nova comanda</Button>} />
    <AttendanceConnection />
    {waiter && <Field label="Buscar comanda" htmlFor="tab-search"><Input id="tab-search" type="search" maxLength={100} placeholder="Número da comanda ou da mesa" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></Field>}
    <div className={waiter ? "waiter-filters" : styles.toolbar}>
      <Field label="Estado" htmlFor="tab-status"><Select id="tab-status" value={status} onChange={(e) => { setStatus(e.target.value as TabStatus | ""); setPage(1); }}><option value="">Todas</option>{Object.entries(tabLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></Field>
      <Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>
      {!waiter && hasPermission("mesas.listar") && <Button asChild variant="secondary"><Link href="/admin/mesas">Painel de mesas</Link></Button>}
    </div>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {!query.data?.items.length ? <EmptyState title="Nenhuma comanda encontrada" description="Abra uma comanda ou altere o filtro." /> : waiter ? <div className="waiter-tab-list">
        {query.data.items.map((tab) => <Link className="waiter-tab" key={tab.id} href={`/admin/comandas/${tab.id}`}>
          <span><strong>{tab.mesa_numero ? `Mesa ${tab.mesa_numero}` : tab.cliente_nome || "Balcão"}</strong><small>Comanda #{tab.id}</small></span>
          <span className="waiter-tab-total">{formatCurrency(tab.total)}{tab.estornado_em ? <small>Estornada</small> : <StateTag state={tab.status} />}</span>
        </Link>)}
      </div> : <div className={styles.grid}>
        {query.data.items.map((tab) => <Card key={tab.id} className={styles.tableCard} data-state={tab.status}>
          {tab.estornado_em ? <span className={styles.stateTag}>Estornada</span> : <StateTag state={tab.status} />}<h2>#{tab.id} · {tab.mesa_numero ? `Mesa ${tab.mesa_numero}` : "Balcão"}</h2>
          <p>{tab.cliente_nome || "Sem identificação nominal"}</p><small>{formatDateTime(tab.aberto_em)}</small>
          <strong className={styles.total}>{formatCurrency(tab.total)}</strong>
          <Button asChild size="sm"><Link href={`/admin/comandas/${tab.id}`}>Ver consumo</Link></Button>
        </Card>)}
      </div>}
      <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
    </QueryPanel>
    {opening && <OpenTabDialog onClose={() => setOpening(false)} />}
  </div>;
}
