"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Dialog, EmptyState, Field, Input, PageHeader } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/date";
import { attendanceService } from "@/services/attendance-service";
import type { ConsumptionTab, TabOrder } from "@/types/attendance";
import { ActionError, AttendancePager, QueryPanel, StateTag, useAttendanceAction } from "./attendance-shared";
import { TabLaunch } from "./tab-launch";
import { TabFinancial } from "./tab-financial";
import styles from "./attendance-styles";
import { localOrderLabel } from "./kitchen-rules";
import { AttendanceConnection } from "./attendance-connection";

function TransferDialog({ tab, onClose }: { tab: ConsumptionTab; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<string | null | undefined>(undefined);
  const action = useAttendanceAction();
  const tables = useQuery({ queryKey: ["attendance", "free-tables", page], queryFn: () => attendanceService.tables(page, "LIVRE") });
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving) onClose(); }} title="Transferir comanda" description="O histórico e os pedidos serão preservados.">
    <div className={styles.form}>
      <QueryPanel pending={tables.isPending} failed={tables.isError} retry={() => void tables.refetch()}>
        {tables.data?.items.map((mesa) => <Button key={mesa.id} type="button" variant="secondary" aria-pressed={target === mesa.id} disabled={action.saving} onClick={() => setTarget(mesa.id)}>Mesa {mesa.numero} {mesa.nome || ""}{target === mesa.id ? " · selecionada" : ""}</Button>)}
        {!tables.data?.items.length && <p className="muted">Nenhuma mesa livre nesta página.</p>}
        <AttendancePager pagination={tables.data?.pagination} onPage={setPage} />
      </QueryPanel>
      {tab.cliente_nome && tab.mesa_id !== null && <Button type="button" variant="secondary" aria-pressed={target === null} disabled={action.saving} onClick={() => setTarget(null)}>Transferir para balcão{target === null ? " · selecionado" : ""}</Button>}
      <ActionError message={action.error} />
      <Button disabled={target === undefined} loading={action.saving} onClick={() => { if (target !== undefined) void action.run(() => attendanceService.transfer(tab.id, { mesa_id: target, versao: tab.versao }), onClose); }}>Confirmar transferência</Button>
    </div>
  </Dialog>;
}

function CancelDialog({ tab, order, onClose }: { tab: ConsumptionTab; order?: TabOrder; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [kitchenAware, setKitchenAware] = useState(false);
  const action = useAttendanceAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason.trim()) return;
    const base = { motivo: reason.trim(), versao: tab.versao };
    if (order) void action.run(() => attendanceService.cancelOrder(tab.id, order.id, { ...base, versao_pedido: order.versao, cozinha_ciente: kitchenAware }), onClose);
    else void action.run(() => attendanceService.cancel(tab.id, base), onClose);
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving) onClose(); }} title={order ? `Cancelar pedido #${order.id}` : `Cancelar comanda #${tab.id}`} description="A operação será registrada no histórico. O servidor verifica se o cancelamento é permitido.">
    <form className={styles.form} onSubmit={submit}>
      <Field label="Justificativa" htmlFor="attendance-cancel-reason" required><Input id="attendance-cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required disabled={action.saving} /></Field>
      {order && <label className={styles.checkbox}><input type="checkbox" checked={kitchenAware} onChange={(event) => setKitchenAware(event.target.checked)} disabled={action.saving} /> Confirmo que avisei a cozinha e interrompi a produção, se iniciada ou impressa.</label>}
      <ActionError message={action.error} />
      <Button type="submit" variant="danger" loading={action.saving} disabled={!reason.trim() || (!!order && order.status !== "PENDENTE" && !kitchenAware)}>Confirmar cancelamento</Button>
    </form>
  </Dialog>;
}

function OrderPreview({ id, order, onClose }: { id: string; order: TabOrder; onClose: () => void }) {
  const query = useQuery({ queryKey: ["attendance", "order", id, order.id], queryFn: () => attendanceService.order(id, order.id) });
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={`Pedido #${order.id}`}>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {query.data && <div className={styles.stack}>
        <span className={styles.stateTag}>{localOrderLabel(query.data.status)}</span>
        {query.data.itens.map((item) => <div className={styles.line} key={item.id}><div><strong>{item.quantidade}× {item.produto_nome_snapshot}</strong>{item.tipo_pao_nome_snapshot && <p>{item.tipo_pao_nome_snapshot}</p>}{item.adicionais.map((extra) => <p key={extra.id}>{extra.quantidade_por_unidade}× {extra.nome_snapshot} por unidade</p>)}{item.observacoes && <p>{item.observacoes}</p>}</div><strong>{formatCurrency(item.subtotal)}</strong></div>)}
        {query.data.observacoes && <p>{query.data.observacoes}</p>}
        <strong>Total: {formatCurrency(query.data.total)}</strong>
      </div>}
    </QueryPanel>
  </Dialog>;
}

function TabHistoryPanel({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["attendance", "history", id, page], queryFn: () => attendanceService.history(id, page), refetchInterval: 15000 });
  return <Card className={styles.stack}>
    <h2>Histórico de operações</h2>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {!query.data?.items.length && <p className="muted">Nenhum registro nesta página.</p>}
      {query.data?.items.map((event) => <div key={event.id} className={styles.line}><div><strong>{event.acao.replaceAll("_", " ")}</strong><p className="muted">Operador #{event.usuario_id}</p>{typeof event.dados.motivo === "string" && <p>{event.dados.motivo}</p>}</div><small>{formatDateTime(event.criado_em)}</small></div>)}
      <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
    </QueryPanel>
  </Card>;
}

export function TabDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const [page, setPage] = useState(1);
  const [transfer, setTransfer] = useState<ConsumptionTab | null>(null);
  const [cancel, setCancel] = useState<{ tab: ConsumptionTab; order?: TabOrder } | null>(null);
  const [preview, setPreview] = useState<TabOrder | null>(null);
  const validId = /^[1-9]\d{0,18}$/.test(id);
  const query = useQuery({ queryKey: ["attendance", "tab", id], queryFn: () => attendanceService.detail(id), enabled: validId, refetchInterval: 15000 });
  const orders = useQuery({ queryKey: ["attendance", "orders", id, page], queryFn: () => attendanceService.orders(id, page), enabled: validId && query.isSuccess, refetchInterval: 15000 });
  const tab = query.data;
  if (!validId) return <EmptyState title="Identificação inválida" description="Volte à listagem de comandas." action={<Button asChild><Link href="/admin/comandas">Comandas</Link></Button>} />;
  return <div className={styles.workspace}>
    <PageHeader eyebrow="Atendimento" title={`Comanda #${id}`} description="Consulte o consumo e registre novos lançamentos." actions={<Button asChild variant="secondary"><Link href="/admin/comandas">Voltar às comandas</Link></Button>} />
    <AttendanceConnection />
    <QueryPanel pending={query.isPending} failed={query.isError && !tab} retry={() => void query.refetch()}>
      {tab && <>
        {query.isError && <p className={styles.notice} role="alert">Não foi possível atualizar a comanda. Confira a conexão antes de iniciar outra operação.</p>}
        <Card className={styles.stack}>
          <div className={styles.line}><div><StateTag state={tab.status} /><h2>{tab.mesa_numero ? `Mesa ${tab.mesa_numero}` : "Comanda individual"}</h2><p>{tab.cliente_nome || "Sem identificação nominal"}</p><small>Aberta em {formatDateTime(tab.aberto_em)}</small></div><div><p>Consumo acumulado</p><strong className={styles.total}>{formatCurrency(tab.total)}</strong></div></div>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>
            {tab.status === "ABERTA" && hasPermission("comandas.transferir") && hasPermission("mesas.listar") && <Button variant="secondary" onClick={() => setTransfer(tab)}>Transferir</Button>}
            {tab.status === "ABERTA" && hasPermission("comandas.cancelar") && Number(tab.total) === 0 && <Button variant="danger" onClick={() => setCancel({ tab })}>Cancelar comanda</Button>}
          </div>
          {tab.motivo_cancelamento && <p>{tab.motivo_cancelamento}</p>}
          <p className={styles.notice}>Impressão por lançamento conforme configuração da loja. Recebimentos presenciais são registrados no fechamento.</p>
        </Card>
        <div className={styles.split}>
          <Card className={styles.stack}>
            <h2>Pedidos lançados</h2>
            <QueryPanel pending={orders.isPending} failed={orders.isError} retry={() => void orders.refetch()}>
              {!orders.data?.items.length && <EmptyState compact title="Nenhum pedido nesta página" description="Os lançamentos aparecerão aqui." />}
              {orders.data?.items.map((order) => <div key={order.id} className={styles.stack}>
                <div className={styles.line}><div><strong>Pedido #{order.id}</strong><p><span className={styles.stateTag}>{localOrderLabel(order.status)}</span></p><small>{formatDateTime(order.criado_em)}</small></div><strong>{formatCurrency(order.total)}</strong></div>
                <div className={styles.actions}><Button variant="secondary" size="sm" onClick={() => setPreview(order)}>Ver itens</Button>{tab.status === "ABERTA" && ["PENDENTE", "EM_PREPARO", "PRONTO_PARA_RETIRADA"].includes(order.status) && hasPermission("comandas.cancelar_pedido") && <Button size="sm" variant="danger" onClick={() => setCancel({ tab, order })}>Cancelar pedido</Button>}</div>
              </div>)}
              <AttendancePager pagination={orders.data?.pagination} onPage={setPage} />
            </QueryPanel>
          </Card>
          {hasPermission("comandas.lancar") && <TabLaunch key={tab.id} tab={tab} />}
        </div>
        <TabFinancial tab={tab} />
        <TabHistoryPanel id={id} />
      </>}
    </QueryPanel>
    {transfer && <TransferDialog tab={transfer} onClose={() => setTransfer(null)} />}
    {cancel && <CancelDialog tab={cancel.tab} order={cancel.order} onClose={() => setCancel(null)} />}
    {preview && <OrderPreview id={id} order={preview} onClose={() => setPreview(null)} />}
  </div>;
}
