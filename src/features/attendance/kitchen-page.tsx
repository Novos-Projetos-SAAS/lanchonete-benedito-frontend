"use client";

import { formatOrderItemLabel, formatOrderItemOptionLabel } from "@/lib/order-item-label";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, EmptyState, Field, PageHeader, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { isWaiter } from "@/features/auth/waiter";
import { formatDateTime } from "@/lib/date";
import { attendanceService } from "@/services/attendance-service";
import type { KitchenOrder, KitchenStatus } from "@/types/attendance";
import { ActionError, AttendancePager, QueryPanel, useAttendanceAction } from "./attendance-shared";
import { AttendanceConnection } from "./attendance-connection";
import { kitchenLabels, kitchenQueryKey, nextKitchenAction, readyToServe } from "./kitchen-rules";
import { KitchenPrintTag } from "./kitchen-print";
import styles from "./attendance-styles";

function KitchenCard({ order, canProduce, canDeliver, onDelivered }: {
  order: KitchenOrder;
  canProduce: boolean;
  canDeliver: boolean;
  onDelivered: (order: KitchenOrder) => void;
}) {
  const action = useAttendanceAction();
  const next = nextKitchenAction[order.status];
  const confirmingDelivery = canDeliver && order.status === readyToServe;
  const version = { versao: order.comanda_versao, versao_pedido: order.versao };
  return <Card className={styles.stack} data-state={order.status}>
    <div className={styles.line}><div><strong>{order.mesa_numero ? `Mesa ${order.mesa_numero}` : "Comanda individual"}</strong><p>Pedido #{order.id} · Comanda #{order.comanda_id}</p><small>{formatDateTime(order.criado_em)}</small></div><span className={styles.stateTag}>{kitchenLabels[order.status]}</span></div>
    <KitchenPrintTag status={order.impressao_cozinha} />
    {order.itens.map((item) => <div key={item.id} className={styles.stack}><strong>{item.quantidade}× {formatOrderItemLabel(item)}</strong>{item.tipo_pao_nome_snapshot && <span>{formatOrderItemOptionLabel(item.tipo_produto_snapshot)}: {item.tipo_pao_nome_snapshot}</span>}{item.adicionais.map((extra) => <span key={extra.id}>{extra.quantidade_por_unidade}× {extra.nome_snapshot} por unidade</span>)}{item.observacoes && <p className={styles.notice}>Obs.: {item.observacoes}</p>}</div>)}
    {order.observacoes && <p className={styles.notice}>Pedido: {order.observacoes}</p>}
    <ActionError message={action.error} />
    <div className={styles.actions}>
      {confirmingDelivery ? <Button loading={action.saving} onClick={() => void action.run(() => attendanceService.deliver(order.comanda_id, order.id, version), () => onDelivered(order))}>Confirmar entrega</Button>
        : canProduce && <Button loading={action.saving} onClick={() => void action.run(() => attendanceService.production(order.comanda_id, order.id, { ...version, status: next.status }))}>{next.label}</Button>}
      <Button asChild variant="secondary"><Link href={`/admin/comandas/${order.comanda_id}`}>Ver comanda</Link></Button>
    </div>
  </Card>;
}

export function KitchenPage() {
  const { hasPermission, user } = useAuth();
  const waiter = isWaiter(user);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<KitchenStatus | "">(waiter ? readyToServe : "");
  const [confirmation, setConfirmation] = useState("");
  const query = useQuery({
    queryKey: kitchenQueryKey(page, status),
    queryFn: () => attendanceService.kitchen(page, status),
    refetchInterval: (current) => current.state.data?.items.some(({ impressao_cozinha }) =>
      ["NA_FILA", "IMPRIMINDO", "ERRO_RETENTATIVA"].includes(impressao_cozinha),
    ) ? 5000 : 15000,
  });
  const canProduce = hasPermission("comandas.producao");
  const canDeliver = hasPermission("comandas.entregar") && (waiter || !canProduce);
  function selectStage(stage: KitchenStatus | "") {
    setStatus(stage);
    setPage(1);
    setConfirmation("");
  }
  function delivered(order: KitchenOrder) {
    const destination = order.mesa_numero ? `Mesa ${order.mesa_numero}` : `Comanda #${order.comanda_id}`;
    setConfirmation(`Pedido #${order.id} entregue · ${destination}.`);
    if (page > 1 && query.data?.items.length === 1) setPage(page - 1);
  }
  return <div className={`${styles.workspace}${waiter ? " waiter-workspace" : ""}`}>
    <PageHeader eyebrow={waiter ? undefined : "Atendimento"} title="Cozinha" description={waiter ? "Retire os pedidos prontos e confirme após servir." : "Fila de produção presencial, da preparação até o serviço na mesa."} actions={<Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>} />
    <AttendanceConnection />
    {waiter ? <div className="waiter-stage-filters" role="group" aria-label="Etapa do pedido">
      <Button variant="secondary" aria-pressed={status === readyToServe} onClick={() => selectStage(readyToServe)}>Prontos</Button>
      <Button variant="secondary" aria-pressed={status === "EM_PREPARO"} onClick={() => selectStage("EM_PREPARO")}>Em preparo</Button>
      <Button variant="secondary" aria-pressed={status === "PENDENTE"} onClick={() => selectStage("PENDENTE")}>Na fila</Button>
    </div> : <Field label="Etapa da produção" htmlFor="kitchen-status"><Select id="kitchen-status" value={status} onChange={(event) => selectStage(event.target.value as KitchenStatus | "")}><option value="">Todos os pedidos ativos</option>{Object.entries(kitchenLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>}
    <div role="status" className={confirmation ? "waiter-confirmation" : "sr-only"}>{confirmation}</div>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {query.data?.items.length ? <div className={`${styles.grid}${waiter ? " waiter-kitchen-grid" : ""}`}>{query.data.items.map((order) => <KitchenCard key={order.id} order={order} canProduce={canProduce} canDeliver={canDeliver} onDelivered={delivered} />)}</div> : <EmptyState title={waiter && status === readyToServe ? "Nenhum pedido pronto" : "Nenhum pedido nesta etapa"} description={waiter ? "A fila é atualizada automaticamente." : "Novos lançamentos aparecerão aqui."} />}
      <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
    </QueryPanel>
  </div>;
}
