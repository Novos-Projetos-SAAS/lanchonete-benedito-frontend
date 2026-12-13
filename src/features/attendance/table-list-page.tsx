"use client";

import { useDeferredValue, useState, type FormEvent } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Dialog, EmptyState, Field, Input, PageHeader, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { attendanceService } from "@/services/attendance-service";
import type { DiningTable, OpenTabInput, TableState } from "@/types/attendance";
import { ActionError, AttendancePager, definitiveRejection, QueryPanel, tableLabels, useAttendanceAction } from "./attendance-shared";
import styles from "./attendance-styles";
import { AttendanceConnection } from "./attendance-connection";

export function OpenTabDialog({ mesa, onClose }: { mesa?: DiningTable; onClose: () => void }) {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const action = useAttendanceAction();
  const [name, setName] = useState("");
  const canChooseTable = hasPermission("mesas.listar");
  const [mode, setMode] = useState<"mesa" | "balcao" | "">(mesa ? "mesa" : "");
  const [tableId, setTableId] = useState(mesa?.id ?? "");
  const [tablePage, setTablePage] = useState(1);
  const tables = useQuery({ queryKey: ["attendance", "free-tables", tablePage], queryFn: () => attendanceService.tables(tablePage, "LIVRE"), enabled: !mesa && canChooseTable && mode === "mesa", refetchInterval: 15000 });
  const [attempt, setAttempt] = useState<OpenTabInput | null>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attempt && (!mode || (mode === "mesa" && (!tableId || (!mesa && (tables.isError || tables.isPending || !tables.data?.items.some(row => row.id === tableId))))) || (mode === "balcao" && !name.trim()))) return;
    const input = attempt ?? { chave: crypto.randomUUID(), mesa_id: mode === "mesa" ? tableId : null, cliente_nome: name.trim() || null };
    if (!input.mesa_id && !input.cliente_nome) return;
    setAttempt(input);
    void action.run(() => attendanceService.open(input), (row) => {
      setAttempt(null); onClose();
      if (hasPermission("comandas.listar")) router.push(`/admin/comandas/${row.id}`);
    }, (cause) => { if (definitiveRejection(cause)) setAttempt(null); });
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving && !attempt) onClose(); }} title={mesa ? `Abrir mesa ${mesa.numero}` : "Nova comanda"} description={mesa ? "Uma comanda será aberta para lançar o pedido desta mesa." : "O pagamento será realizado em uma etapa posterior."}>
    <form className={styles.form} onSubmit={submit}>
      {!mesa && <>
        <Field label="Tipo de atendimento" htmlFor="tab-mode" required><Select id="tab-mode" required value={mode} disabled={action.saving || !!attempt} onChange={(e) => { setMode(e.target.value as typeof mode); setTableId(""); setTablePage(1); }}><option value="">Selecione o tipo</option>{canChooseTable && <option value="mesa">Mesa</option>}<option value="balcao">Balcão / individual</option></Select></Field>
        {mode === "mesa" && <QueryPanel pending={tables.isPending} failed={tables.isError} retry={() => void tables.refetch()}>
          <div className={styles.selection}>
            <Field label="Mesa livre" htmlFor="tab-table" required><Select id="tab-table" required value={tableId} disabled={action.saving || !!attempt} onChange={(e) => setTableId(e.target.value)}><option value="">Selecione uma mesa</option>{tables.data?.items.map(row => <option key={row.id} value={row.id}>Mesa {row.numero}{row.nome && row.nome !== `Mesa ${row.numero}` ? ` · ${row.nome}` : ""}</option>)}</Select></Field>
            {!tables.data?.items.length && <p className="muted">Nenhuma mesa livre nesta página.</p>}
            {!attempt && <AttendancePager pagination={tables.data?.pagination} onPage={p => { setTablePage(p); setTableId(""); }} />}
          </div>
        </QueryPanel>}
      </>}
      <Field label="Nome do cliente" htmlFor="tab-customer" required={mode === "balcao"}>
        <Input
          id="tab-customer"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          required={mode === "balcao"}
          disabled={action.saving || !!attempt}
        />
      </Field>
      {attempt && <p role="status">Envio não confirmado. Tente novamente sem alterar os dados ou sair desta tela, para evitar duplicidade.</p>}
      <ActionError message={action.error} />
      <div className={styles.formActions}><Button type="button" variant="secondary" onClick={onClose} disabled={action.saving || !!attempt}>Voltar</Button><Button type="submit" loading={action.saving} disabled={!attempt && (!mode || (mode === "mesa" && !tableId) || (mode === "balcao" && !name.trim()))}>{attempt ? "Repetir envio" : mesa ? "Abrir mesa" : "Abrir comanda"}</Button></div>
    </form>
  </Dialog>;
}

function EditTableDialog({ mesa, onClose }: { mesa: DiningTable | null; onClose: () => void }) {
  const action = useAttendanceAction();
  const [number, setNumber] = useState(mesa?.numero ?? "");
  const [name, setName] = useState(mesa?.nome ?? "");
  const [active, setActive] = useState(mesa?.ativo ?? true);
  const occupied = !!mesa?.comanda_id;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = { numero: number.trim(), nome: name.trim() || null, ativo: active };
    if (!body.numero) return;
    void action.run(() => mesa ? attendanceService.updateTable(mesa.id, body) : attendanceService.createTable(body), onClose);
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving) onClose(); }} title={mesa ? "Editar mesa" : "Cadastrar mesa"}>
    <form className={styles.form} onSubmit={submit}>
      <Field label="Número ou identificação" htmlFor="table-number" required><Input id="table-number" value={number} onChange={(e) => setNumber(e.target.value)} required maxLength={30} disabled={occupied || action.saving} /></Field>
      <Field label="Nome opcional" htmlFor="table-name"><Input id="table-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} disabled={action.saving} /></Field>
      <label className={styles.checkbox}><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={occupied || action.saving} /> Mesa ativa</label>
      {occupied && <p className="muted">Uma mesa ocupada não pode ser desativada ou renumerada.</p>}
      <ActionError message={action.error} />
      <div className={styles.formActions}><Button type="button" variant="secondary" disabled={action.saving} onClick={onClose}>Cancelar</Button><Button type="submit" loading={action.saving}>Salvar mesa</Button></div>
    </form>
  </Dialog>;
}

export function TableListPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("mesas.gerenciar");
  const canOpen = hasPermission("comandas.abrir");
  const canViewTab = hasPermission("comandas.listar");
  const [page, setPage] = useState(1);
  const [state, setState] = useState<TableState | "">("");
  const [search, setSearch] = useState("");
  const term = useDeferredValue(search.trim());
  const [editing, setEditing] = useState<DiningTable | null | undefined>(undefined);
  const [opening, setOpening] = useState<DiningTable | null>(null);
  const query = useQuery({ queryKey: ["attendance", "tables", page, state, term], queryFn: () => attendanceService.tables(page, state, term), refetchInterval: 15000 });
  return <div className={styles.workspace}>
    <PageHeader title="Mesas" actions={canManage && <Button onClick={() => setEditing(null)}>Nova mesa</Button>} />
    <AttendanceConnection />
    <Field label="Buscar mesa" htmlFor="table-search"><Input id="table-search" type="search" maxLength={100} placeholder="Número ou nome da mesa" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></Field>
    <div className={styles.filters}>
      <Field label="Situação" htmlFor="table-state"><Select id="table-state" value={state} onChange={(e) => { setState(e.target.value as TableState | ""); setPage(1); }}><option value="">Todas</option>{Object.entries(tableLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></Field>
      <Button variant="secondary" onClick={() => void query.refetch()}><RefreshCw aria-hidden />Atualizar</Button>
    </div>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {!query.data?.items.length ? <EmptyState title="Nenhuma mesa encontrada" description="Confira o número ou altere o filtro." /> : <div className="attendance-table-grid">
        {query.data.items.map((mesa) => {
          const name = mesa.nome === `Mesa ${mesa.numero}` ? null : mesa.nome;
          const situation = tableLabels[mesa.situacao];
          const tileProps = {
            className: "attendance-table",
            "data-state": mesa.situacao,
            "aria-label": [`Mesa ${mesa.numero}`, name, situation].filter(Boolean).join(" · "),
          };
          const content = <>
            <span className="attendance-table-name">Mesa <strong>{mesa.numero}</strong></span>
            {name && <small>{name}</small>}
            <span className="attendance-table-state">{situation}</span>
          </>;
          return <div className="attendance-table-entry" key={mesa.id}>
            {mesa.comanda_id && canViewTab
              ? <Link {...tileProps} href={`/admin/comandas/${mesa.comanda_id}`}>{content}<ArrowRight aria-hidden /></Link>
              : <button {...tileProps} type="button" disabled={mesa.situacao !== "LIVRE" || !canOpen} onClick={() => setOpening(mesa)}>{content}</button>}
            {canManage && <Button size="sm" variant="secondary" aria-label={`Editar mesa ${mesa.numero}`} onClick={() => setEditing(mesa)}>Editar</Button>}
          </div>;
        })}
      </div>}
      <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
    </QueryPanel>
    {editing !== undefined && <EditTableDialog mesa={editing} onClose={() => setEditing(undefined)} />}
    {opening && <OpenTabDialog mesa={opening} onClose={() => setOpening(null)} />}
  </div>;
}
