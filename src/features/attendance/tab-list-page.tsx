"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button, EmptyState, Field, Input, PageHeader, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/date";
import { attendanceService } from "@/services/attendance-service";
import type { TabStatus } from "@/types/attendance";
import { AttendancePager, QueryPanel, StateTag, tabLabels } from "./attendance-shared";
import { OpenTabDialog } from "./table-list-page";
import styles from "./attendance-styles";
import { useAttendanceSync, useSearchTerm } from "./use-attendance-sync";
import { AttendanceConnection } from "./attendance-connection";

export function TabListPage() {
  const { connected, interval, idleInterval } = useAttendanceSync();
  const { hasPermission } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TabStatus | "">("ABERTA");
  const [opening, setOpening] = useState(false);
  const [search, setSearch] = useState("");
  const term = useSearchTerm(search.trim());
  const query = useQuery({ queryKey: ["attendance", "tabs", page, status, term], queryFn: () => attendanceService.tabs(page, status, term), enabled: term === search.trim(),
    refetchInterval: ({ state: result }) => result.status === "success" &&
      result.data?.pagination.total === result.data?.items.length &&
      result.data?.items.every((row) => row.status === "PAGA" || row.status === "CANCELADA") ? idleInterval : interval,
  });
  return <div className={styles.workspace}>
    <PageHeader title="Comandas" actions={hasPermission("comandas.abrir") && <Button onClick={() => setOpening(true)}>Nova comanda</Button>} />
    <AttendanceConnection connected={connected} />
    <Field label="Buscar comanda" htmlFor="tab-search"><Input id="tab-search" type="search" maxLength={100} placeholder="Número da comanda ou da mesa" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></Field>
    <div className={styles.filters}>
      <Field label="Estado" htmlFor="tab-status"><Select id="tab-status" value={status} onChange={(e) => { setStatus(e.target.value as TabStatus | ""); setPage(1); }}><option value="">Todas</option>{Object.entries(tabLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></Field>
      <Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>
    </div>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {!query.data?.items.length ? <EmptyState title="Nenhuma comanda encontrada" description="Abra uma comanda ou altere o filtro." /> : <div className="attendance-tab-list">
        {query.data.items.map((tab) => <Link className="attendance-tab" key={tab.id} href={`/admin/comandas/${tab.id}`}>
          <span>
            <strong>{tab.mesa_numero ? `Mesa ${tab.mesa_numero}` : tab.cliente_nome || "Balcão"}</strong>
            <small>Comanda #{tab.id}{tab.mesa_numero && tab.cliente_nome ? ` · ${tab.cliente_nome}` : ""}</small>
            <small>{formatDateTime(tab.aberto_em)}</small>
          </span>
          <span className="attendance-tab-total">{formatCurrency(tab.total)}{tab.estornado_em ? <small>Estornada</small> : <StateTag state={tab.status} />}</span>
        </Link>)}
      </div>}
      <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
    </QueryPanel>
    {opening && <OpenTabDialog onClose={() => setOpening(false)} />}
  </div>;
}
