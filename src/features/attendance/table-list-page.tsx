"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Dialog, EmptyState, Field, Input, PageHeader, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { attendanceService } from "@/services/attendance-service";
import type { DiningTable, OpenTabInput, TableState } from "@/types/attendance";
import { ActionError, AttendancePager, definitiveRejection, QueryPanel, StateTag, tableLabels, useAttendanceAction } from "./attendance-shared";
import styles from "./attendance.module.css";
import { AttendanceConnection } from "./attendance-connection";

export function OpenTabDialog({ mesa, onClose }: { mesa?: DiningTable; onClose: () => void }) {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const action = useAttendanceAction();
  const [name, setName] = useState("");
  const [attempt, setAttempt] = useState<OpenTabInput | null>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = attempt ?? { chave: crypto.randomUUID(), mesa_id: mesa?.id ?? null, cliente_nome: name.trim() || null };
    if (!input.mesa_id && !input.cliente_nome) return;
    setAttempt(input);
    void action.run(() => attendanceService.open(input), (row) => {
      setAttempt(null); onClose();
      if (hasPermission("comandas.listar")) router.push(`/admin/comandas/${row.id}`);
    }, (cause) => { if (definitiveRejection(cause)) setAttempt(null); });
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving && !attempt) onClose(); }} title={mesa ? `Abrir mesa ${mesa.numero}` : "Abrir comanda individual"} description="O pagamento será realizado em uma etapa posterior.">
    <form className={styles.form} onSubmit={submit}>
      <Field label="Nome do cliente" htmlFor="tab-customer" required={!mesa}><Input id="tab-customer" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required={!mesa} disabled={action.saving || !!attempt} /></Field>
      {attempt && <p role="status">Envio não confirmado. Tente novamente sem alterar os dados ou sair desta tela, para evitar duplicidade.</p>}
      <ActionError message={action.error} />
      <div className={styles.actions}><Button type="button" variant="secondary" onClick={onClose} disabled={action.saving || !!attempt}>Voltar</Button><Button type="submit" loading={action.saving}>{attempt ? "Repetir envio" : "Abrir comanda"}</Button></div>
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
      <label><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={occupied || action.saving} /> Mesa ativa</label>
      {occupied && <p className="muted">Uma mesa ocupada não pode ser desativada ou renumerada.</p>}
      <ActionError message={action.error} />
      <Button type="submit" loading={action.saving}>Salvar mesa</Button>
    </form>
  </Dialog>;
}

export function TableListPage() {
  const { hasPermission } = useAuth();
  const [page, setPage] = useState(1);
  const [state, setState] = useState<TableState | "">("");
  const [editing, setEditing] = useState<DiningTable | null | undefined>(undefined);
  const [opening, setOpening] = useState<DiningTable | null>(null);
  const query = useQuery({ queryKey: ["attendance", "tables", page, state], queryFn: () => attendanceService.tables(page, state), refetchInterval: 15000 });
  return <div className={styles.workspace}>
    <PageHeader eyebrow="Atendimento" title="Mesas" description="Acompanhe a ocupação e abra comandas." actions={hasPermission("mesas.gerenciar") && <Button onClick={() => setEditing(null)}>Nova mesa</Button>} />
    <AttendanceConnection />
    <div className={styles.toolbar}>
      <Field label="Situação" htmlFor="table-state"><Select id="table-state" value={state} onChange={(e) => { setState(e.target.value as TableState | ""); setPage(1); }}><option value="">Todas</option>{Object.entries(tableLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></Field>
      <Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>
      {hasPermission("comandas.listar") && <Button asChild variant="secondary"><Link href="/admin/comandas">Comandas</Link></Button>}
    </div>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {!query.data?.items.length ? <EmptyState title="Nenhuma mesa nesta página" description="Cadastre uma mesa ou altere o filtro." /> : <div className={styles.grid}>
        {query.data.items.map((mesa) => <Card key={mesa.id} className={styles.tableCard} data-state={mesa.situacao}>
          <StateTag state={mesa.situacao} /><h2>Mesa {mesa.numero}</h2>{mesa.nome && <p>{mesa.nome}</p>}
          <div className={styles.actions}>
            {mesa.situacao === "LIVRE" && hasPermission("comandas.abrir") && <Button size="sm" onClick={() => setOpening(mesa)}>Abrir comanda</Button>}
            {mesa.comanda_id && hasPermission("comandas.listar") && <Button asChild size="sm"><Link href={`/admin/comandas/${mesa.comanda_id}`}>Ver comanda #{mesa.comanda_id}</Link></Button>}
            {hasPermission("mesas.gerenciar") && <Button size="sm" variant="secondary" onClick={() => setEditing(mesa)}>Editar</Button>}
          </div>
        </Card>)}
      </div>}
      <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
    </QueryPanel>
    {editing !== undefined && <EditTableDialog mesa={editing} onClose={() => setEditing(undefined)} />}
    {opening && <OpenTabDialog mesa={opening} onClose={() => setOpening(null)} />}
  </div>;
}
