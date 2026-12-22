"use client";

import { useState, type FormEvent } from "react";
import { Armchair, ClipboardList, Pencil, Plus, RefreshCw, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Dialog, EmptyState, Field, IconButton, Input, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { attendanceService } from "@/services/attendance-service";
import { formatCurrency } from "@/lib/money";
import type { DiningTable, OpenTabInput, TableState } from "@/types/attendance";
import { ActionError, AttendancePager, definitiveRejection, QueryPanel, tableLabels, useAttendanceAction } from "./attendance-shared";
import styles from "./attendance-styles";
import { useAttendanceSync, useSearchTerm } from "./use-attendance-sync";
import { AttendanceConnection } from "./attendance-connection";

type TabTarget = DiningTable | "balcao";
const tableNameLimit = 50;

export function OpenTabDialog({ target, onClose }: { target?: TabTarget; onClose: () => void }) {
  const atCounter = target === "balcao";
  const mesa = atCounter ? undefined : target;
  const router = useRouter();
  const { hasPermission } = useAuth();
  const action = useAttendanceAction();
  const [name, setName] = useState("");
  const canChooseTable = hasPermission("mesas.listar");
  const [mode, setMode] = useState<"mesa" | "balcao" | "">(atCounter ? "balcao" : mesa ? "mesa" : "");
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
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving && !attempt) onClose(); }} title={mesa ? `Abrir mesa ${mesa.numero}` : atCounter ? "Abrir comanda de balcão" : "Nova comanda"} description={mesa ? "Uma comanda será aberta para lançar o pedido desta mesa." : "O pagamento será realizado em uma etapa posterior."}>
    <form className={styles.form} onSubmit={submit}>
      {!target && <>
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
      <ActionError message={action.error} />
      <div className={styles.formActions}>
        <Button type="button" variant="secondary" onClick={onClose} disabled={action.saving || !!attempt}>Voltar</Button>
        <Button type="submit" loading={action.saving} disabled={!attempt && (!mode || (mode === "mesa" && !tableId) || (mode === "balcao" && !name.trim()))}>
          {attempt && !action.saving ? "Repetir envio" : mesa ? "Abrir mesa" : "Abrir comanda"}
        </Button>
      </div>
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
      <Field label="Nome opcional" htmlFor="table-name"><Input id="table-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={tableNameLimit} disabled={action.saving} /></Field>
      <label className={styles.checkbox}><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={occupied || action.saving} /> Mesa ativa</label>
      {occupied && <p className="muted">Uma mesa ocupada não pode ser desativada ou renumerada.</p>}
      <ActionError message={action.error} />
      <div className={styles.formActions}><Button type="button" variant="secondary" disabled={action.saving} onClick={onClose}>Cancelar</Button><Button type="submit" loading={action.saving}>Salvar mesa</Button></div>
    </form>
  </Dialog>;
}

function TableTile({ mesa, canOpen, canViewTab, onOpen, onEdit }: {
  mesa: DiningTable;
  canOpen: boolean;
  canViewTab: boolean;
  onOpen: () => void;
  onEdit?: () => void;
}) {
  const name = mesa.nome === `Mesa ${mesa.numero}` ? null : mesa.nome;
  const nameCharacters = Array.from(name ?? "");
  const shortName = nameCharacters.length > tableNameLimit
    ? `${nameCharacters.slice(0, tableNameLimit - 1).join("")}…`
    : name;
  const number = /^\d$/.test(mesa.numero) ? mesa.numero.padStart(2, "0") : mesa.numero;
  const situation = tableLabels[mesa.situacao];
  const tabId = canViewTab ? mesa.comanda_id : null;
  const tabLabel = tabId ? `Comanda #${tabId}` : null;
  const total = tabId && mesa.comanda_total != null ? formatCurrency(mesa.comanda_total) : null;
  const tileProps = {
    className: "attendance-table",
    "data-state": mesa.situacao,
    "aria-label": [`Mesa ${number}`, name, situation, tabLabel, total].filter(Boolean).join(" · "),
  };
  const content = <>
    <span className="attendance-table-eyebrow">Mesa</span>
    <span className="attendance-table-detail">
      <strong className="attendance-table-number">{number}</strong>
      {shortName && <small className="attendance-table-custom-name" title={name ?? undefined}>{shortName}</small>}
      {tabLabel && <span className="attendance-table-tab"><ClipboardList aria-hidden />{tabLabel}</span>}
      {total && <strong className="attendance-table-total">{total}</strong>}
      {(!tabLabel || mesa.situacao !== "OCUPADA") && <span className="attendance-table-state">{situation}</span>}
    </span>
  </>;

  return <div className="attendance-table-entry">
    {tabId
      ? <Link {...tileProps} href={`/admin/comandas/${tabId}`}>{content}</Link>
      : <button {...tileProps} type="button" disabled={mesa.situacao !== "LIVRE" || !canOpen} onClick={onOpen}>{content}</button>}
    {onEdit && <IconButton className="attendance-table-edit" type="button" label={`Editar mesa ${number}`} onClick={onEdit}><Pencil aria-hidden /></IconButton>}
  </div>;
}

export function TableListPage() {
  const { connected, interval, idleInterval } = useAttendanceSync();
  const { hasPermission } = useAuth();
  const canManage = hasPermission("mesas.gerenciar");
  const canOpen = hasPermission("comandas.abrir");
  const canViewTab = hasPermission("comandas.listar");
  const [page, setPage] = useState(1);
  const [state, setState] = useState<TableState | "">("");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const term = useSearchTerm(search.trim());
  const [editing, setEditing] = useState<DiningTable | null | undefined>(undefined);
  const [opening, setOpening] = useState<TabTarget | null>(null);
  const query = useQuery({ queryKey: ["attendance", "tables", page, state, term], queryFn: () => attendanceService.tables(page, state, term), enabled: term === search.trim(),
    refetchInterval: ({ state: result }) => result.status === "success" &&
      result.data?.pagination.total === result.data?.items.length &&
      result.data?.items.every((row) => (row.situacao === "LIVRE" || row.situacao === "INATIVA") && !row.comanda_id) ? idleInterval : interval,
  });
  const tables = query.data?.items ?? [];
  const total = query.data?.pagination?.total;
  const tableCountLabel = total === 1 ? "mesa" : "mesas";
  const tableCountSuffix = state || term ? "encontrada" : "cadastrada";

  function toggleSearch() {
    if (searchOpen && search) { setSearch(""); setPage(1); }
    setSearchOpen(!searchOpen);
  }

  return <div className={styles.workspace}>
    <section className="attendance-tables" aria-labelledby="tables-title">
      <header className="attendance-tables-header">
        <div className="attendance-tables-heading">
          <h1 id="tables-title"><Armchair aria-hidden />Mesas</h1>
          <div className="attendance-tables-tools">
            <IconButton type="button" label="Buscar mesa" aria-expanded={searchOpen} aria-controls="table-search-field" onClick={toggleSearch}><Search aria-hidden /></IconButton>
            <IconButton type="button" label="Atualizar mesas" onClick={() => void query.refetch()}><RefreshCw aria-hidden /></IconButton>
          </div>
        </div>
        <div className="attendance-tables-controls">
          <label className="sr-only" htmlFor="table-state">Situação da mesa</label>
          <Select id="table-state" value={state} onChange={(event) => { setState(event.target.value as TableState | ""); setPage(1); }}>
            <option value="">Todas</option>
            {Object.entries(tableLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
          {canManage && <Button onClick={() => setEditing(null)}><Plus aria-hidden />Adicionar mesa</Button>}
        </div>
        <div id="table-search-field" hidden={!searchOpen}>
          <Field label="Buscar mesa" htmlFor="table-search"><Input id="table-search" type="search" maxLength={100} placeholder="Número ou nome da mesa" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></Field>
        </div>
      </header>
      <div className="attendance-tables-summary">
        <span role="status">{total === undefined ? null : `${tables.length} de ${total} ${tableCountLabel} ${tableCountSuffix}${total === 1 ? "" : "s"}`}</span>
        <span className="attendance-tables-legend"><span data-state="LIVRE">Livre</span><span data-state="OCUPADA">Ocupada</span></span>
      </div>
      <div className="attendance-tables-content">
        <div className="attendance-table-grid">
          {canOpen && <button className="attendance-table attendance-table--counter" type="button" onClick={() => setOpening("balcao")}>
            <span className="attendance-table-eyebrow">Atendimento</span>
            <span className="attendance-table-detail"><ShoppingBag aria-hidden /><strong>Balcão</strong><span className="attendance-table-state">Venda direta</span></span>
          </button>}
          {!query.isError && tables.map((mesa) => <TableTile key={mesa.id} mesa={mesa} canOpen={canOpen} canViewTab={canViewTab} onOpen={() => setOpening(mesa)} onEdit={canManage ? () => setEditing(mesa) : undefined} />)}
        </div>
        <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
          {!tables.length && <EmptyState compact title="Nenhuma mesa encontrada" description="Confira o número ou altere o filtro." />}
          <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
        </QueryPanel>
      </div>
    </section>
    <AttendanceConnection connected={connected} />
    {editing !== undefined && <EditTableDialog mesa={editing} onClose={() => setEditing(undefined)} />}
    {opening && <OpenTabDialog target={opening} onClose={() => setOpening(null)} />}
  </div>;
}
