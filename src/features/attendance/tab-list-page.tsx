"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, EmptyState, Field, PageHeader, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/date";
import { attendanceService } from "@/services/attendance-service";
import type { TabStatus } from "@/types/attendance";
import { AttendancePager, QueryPanel, StateTag, tabLabels } from "./attendance-shared";
import { OpenTabDialog } from "./table-list-page";
import styles from "./attendance-styles";
import { AttendanceConnection } from "./attendance-connection";

export function TabListPage() {
  const { hasPermission } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TabStatus | "">("ABERTA");
  const [opening, setOpening] = useState(false);
  const query = useQuery({ queryKey: ["attendance", "tabs", page, status], queryFn: () => attendanceService.tabs(page, status), refetchInterval: 15000 });
  return <div className={styles.workspace}>
    <PageHeader eyebrow="Atendimento" title="Comandas" description="Consumo presencial e contas individuais." actions={hasPermission("comandas.abrir") && <Button onClick={() => setOpening(true)}>Nova comanda</Button>} />
    <AttendanceConnection />
    <div className={styles.toolbar}>
      <Field label="Estado" htmlFor="tab-status"><Select id="tab-status" value={status} onChange={(e) => { setStatus(e.target.value as TabStatus | ""); setPage(1); }}><option value="">Todas</option>{Object.entries(tabLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></Field>
      <Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>
      {hasPermission("mesas.listar") && <Button asChild variant="secondary"><Link href="/admin/mesas">Painel de mesas</Link></Button>}
    </div>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {!query.data?.items.length ? <EmptyState title="Nenhuma comanda nesta página" description="Abra uma comanda ou altere o filtro." /> : <div className={styles.grid}>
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
