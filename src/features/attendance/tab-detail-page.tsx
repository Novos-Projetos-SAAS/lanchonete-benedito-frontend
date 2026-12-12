"use client";

import { formatOrderItemLabel } from "@/lib/order-item-label";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Dialog, EmptyState, Field, Input, PageHeader } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { isWaiter } from "@/features/auth/waiter";
import { KitchenPrintDialog, KitchenPrintTag } from "./kitchen-print";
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

function OrderPreview({ tab, order, onClose }: { tab: ConsumptionTab; order: TabOrder; onClose: () => void }) {
  const id = tab.id;
  const { hasPermission } = useAuth();
  const action = useAttendanceAction();
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const query = useQuery({ queryKey: ["attendance", "order", id, order.id], queryFn: () => attendanceService.order(id, order.id) });
  const item = query.data?.itens.find(row => row.id === itemId);
  const count = Number(quantity);
  const canCancel = tab.status === "ABERTA" && query.data?.status === "PENDENTE" && hasPermission("comandas.cancelar_pedido");
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving) onClose(); }} title={`Pedido #${order.id}`}>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {query.data && <div className={styles.stack}>
        <span className={styles.stateTag}>{localOrderLabel(query.data.status)}</span>
        {query.data.itens.map((item) => <div className={styles.line} key={item.id}><div><strong>{item.quantidade}× {formatOrderItemLabel(item)}</strong>{item.tipo_pao_nome_snapshot && <p>{item.tipo_pao_nome_snapshot}</p>}{item.adicionais.map((extra) => <p key={extra.id}>{extra.quantidade_por_unidade}× {extra.nome_snapshot} por unidade</p>)}{item.observacoes && <p>{item.observacoes}</p>}</div><div><strong>{formatCurrency(item.subtotal)}</strong>{canCancel && <Button type="button" size="sm" variant="secondary" disabled={action.saving} onClick={() => { setItemId(item.id); setQuantity("1"); setReason(""); }}>Cancelar item</Button>}</div></div>)}
        {query.data.observacoes && <p>{query.data.observacoes}</p>}
        <strong>Total: {formatCurrency(query.data.total)}</strong>
        {canCancel && item && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (!Number.isInteger(count) || count < 1 || count > item.quantidade || !reason.trim() || action.saving) return; void action.run(() => attendanceService.cancelItem(id, order.id, { versao: tab.versao, versao_pedido: query.data!.versao, item_id: item.id, quantidade: count, motivo: reason.trim() }), onClose); }}>
          <h3>Cancelar quantidade de {formatOrderItemLabel(item)}</h3><p className={styles.notice}>Somente antes de imprimir ou iniciar a produção. O pedido original ficará cancelado no histórico e os itens restantes serão preservados em um novo lançamento.</p>
          <Field label="Quantidade" htmlFor="partial-qty" required><Input id="partial-qty" type="number" min={1} max={item.quantidade} value={quantity} onChange={e => setQuantity(e.target.value)} required disabled={action.saving} /></Field>
          <Field label="Motivo" htmlFor="partial-reason" required><Input id="partial-reason" value={reason} maxLength={500} onChange={e => setReason(e.target.value)} required disabled={action.saving} /></Field>
          <ActionError message={action.error} />
          <Button type="submit" variant="danger" loading={action.saving} disabled={!Number.isInteger(count) || count < 1 || count > item.quantidade || !reason.trim()}>Confirmar cancelamento parcial</Button>
          <Button type="button" variant="secondary" disabled={action.saving} onClick={() => setItemId("")}>Voltar</Button>
        </form>}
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
  const { hasPermission, user } = useAuth();
  const waiter = isWaiter(user);
  const [page, setPage] = useState(1);
  const [transfer, setTransfer] = useState<ConsumptionTab | null>(null);
  const [cancel, setCancel] = useState<{ tab: ConsumptionTab; order?: TabOrder } | null>(null);
  const [preview, setPreview] = useState<TabOrder | null>(null);
  const [printRequest, setPrintRequest] = useState<{ orderId: string; justSent: boolean } | null>(null);
  const validId = /^[1-9]\d{0,18}$/.test(id);
  const query = useQuery({ queryKey: ["attendance", "tab", id], queryFn: () => attendanceService.detail(id), enabled: validId, refetchInterval: 15000 });
  const orders = useQuery({ queryKey: ["attendance", "orders", id, page], queryFn: () => attendanceService.orders(id, page), enabled: validId && query.isSuccess, refetchInterval: 15000 });
  const tab = query.data;
  const canLaunch = hasPermission("comandas.lancar");
  const launch = tab && canLaunch && <TabLaunch key={tab.id} tab={tab} onOrderSent={(orderId) => setPrintRequest({ orderId, justSent: true })} />;
  if (!validId) return <EmptyState title="Identificação inválida" description="Volte à listagem de comandas." action={<Button asChild><Link href="/admin/comandas">Comandas</Link></Button>} />;
  return <div className={`${styles.workspace}${waiter ? " waiter-workspace" : ""}`}>
    <PageHeader eyebrow={waiter && tab?.mesa_numero ? `Comanda #${id}` : "Atendimento"} title={waiter && tab?.mesa_numero ? `Mesa ${tab.mesa_numero}` : `Comanda #${id}`} description={waiter ? undefined : "Consulte o consumo e registre novos lançamentos."} actions={<Button asChild variant="secondary"><Link href={waiter && tab?.mesa_id ? "/admin/mesas" : "/admin/comandas"}>{waiter && tab?.mesa_id ? "Voltar às mesas" : "Voltar às comandas"}</Link></Button>} />
    <AttendanceConnection />
    <QueryPanel pending={query.isPending} failed={query.isError && !tab} retry={() => void query.refetch()}>
      {tab && <>
        {query.isError && <p className={styles.notice} role="alert">Não foi possível atualizar a comanda. Confira a conexão antes de iniciar outra operação.</p>}
        <Card className={styles.stack}>
          <div className={styles.line}><div>{tab.estornado_em ? <span className={styles.stateTag}>Estornada</span> : <StateTag state={tab.status} />}
            {!waiter && <h2>{tab.mesa_numero ? `Mesa ${tab.mesa_numero}` : "Comanda individual"}</h2>}
            {(tab.cliente_nome || !waiter) && <p>{tab.cliente_nome || "Sem identificação nominal"}</p>}
            {!waiter && <small>Aberta em {formatDateTime(tab.aberto_em)}</small>}
          </div><div><p>Consumo acumulado</p><strong className={styles.total}>{formatCurrency(tab.total)}</strong></div></div>
          {(!waiter || hasPermission("comandas.transferir") || hasPermission("comandas.cancelar")) &&
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>
            {tab.status === "ABERTA" && hasPermission("comandas.transferir") && hasPermission("mesas.listar") && <Button variant="secondary" onClick={() => setTransfer(tab)}>Transferir</Button>}
            {tab.status === "ABERTA" && hasPermission("comandas.cancelar") && Number(tab.total) === 0 && <Button variant="danger" onClick={() => setCancel({ tab })}>Cancelar comanda</Button>}
          </div>}
          {tab.motivo_cancelamento && <p>{tab.motivo_cancelamento}</p>}
          {!waiter && <p className={styles.notice}>Recebimentos presenciais são registrados no fechamento.</p>}
        </Card>
        {waiter && launch}
        <div className={waiter ? styles.stack : styles.split}>
          <Card className={styles.stack}>
            <h2>Pedidos lançados</h2>
            <QueryPanel pending={orders.isPending} failed={orders.isError} retry={() => void orders.refetch()}>
              {!orders.data?.items.length && <EmptyState compact title="Nenhum pedido nesta página" description="Os lançamentos aparecerão aqui." />}
              {orders.data?.items.map((order) => <div key={order.id} className={styles.stack}>
                <div className={styles.line}><div><strong>Pedido #{order.id}</strong><p><span className={styles.stateTag}>{localOrderLabel(order.status)}</span></p><small>{formatDateTime(order.criado_em)}</small></div><strong>{formatCurrency(order.total)}</strong></div>
                <KitchenPrintTag status={order.impressao_cozinha} />
                <div className={styles.actions}>
                  <Button variant="secondary" size="sm" onClick={() => setPreview(order)}>Ver itens</Button>
                  {tab.status === "ABERTA" && ["PENDENTE", "EM_PREPARO", "PRONTO_PARA_RETIRADA"].includes(order.status) && <>
                    {canLaunch && order.impressao_cozinha === "NAO_SOLICITADA" && <Button variant="secondary" size="sm"
                      onClick={() => setPrintRequest({ orderId: order.id, justSent: false })}>Decidir impressão</Button>}
                    {hasPermission("comandas.cancelar_pedido") && <Button size="sm" variant="danger" onClick={() => setCancel({ tab, order })}>Cancelar pedido</Button>}
                  </>}
                </div>
              </div>)}
              <AttendancePager pagination={orders.data?.pagination} onPage={setPage} />
            </QueryPanel>
          </Card>
          {!waiter && launch}
        </div>
        {(!waiter || hasPermission("comandas.fechar")) && <TabFinancial tab={tab} />}
        {!waiter && <TabHistoryPanel id={id} />}
      </>}
    </QueryPanel>
    {transfer && <TransferDialog tab={transfer} onClose={() => setTransfer(null)} />}
    {cancel && <CancelDialog tab={cancel.tab} order={cancel.order} onClose={() => setCancel(null)} />}
    {preview && tab && <OrderPreview tab={tab} order={preview} onClose={() => setPreview(null)} />}
    {printRequest && canLaunch && <KitchenPrintDialog tabId={id} orderId={printRequest.orderId}
      justSent={printRequest.justSent} onClose={() => setPrintRequest(null)} />}
  </div>;
}
