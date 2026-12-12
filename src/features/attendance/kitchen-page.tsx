"use client";

import { formatOrderItemLabel } from "@/lib/order-item-label";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, EmptyState, Field, PageHeader, Select } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { formatDateTime } from "@/lib/date";
import { attendanceService } from "@/services/attendance-service";
import type { KitchenOrder, KitchenStatus } from "@/types/attendance";
import { ActionError, AttendancePager, QueryPanel, useAttendanceAction } from "./attendance-shared";
import { AttendanceConnection } from "./attendance-connection";
import { kitchenLabels, nextKitchenAction } from "./kitchen-rules";
import styles from "./attendance-styles";

function KitchenCard({ order, canProduce }: { order: KitchenOrder; canProduce: boolean }) {
  const action = useAttendanceAction();
  const next = nextKitchenAction[order.status];
  return <Card className={styles.stack} data-state={order.status}>
    <div className={styles.line}><div><strong>{order.mesa_numero ? `Mesa ${order.mesa_numero}` : "Comanda individual"}</strong><p>Pedido #{order.id} · Comanda #{order.comanda_id}</p><small>{formatDateTime(order.criado_em)}</small></div><span className={styles.stateTag}>{kitchenLabels[order.status]}</span></div>
    {order.itens.map((item) => <div key={item.id} className={styles.stack}><strong>{item.quantidade}× {formatOrderItemLabel(item)}</strong>{item.tipo_pao_nome_snapshot && <span>Pão: {item.tipo_pao_nome_snapshot}</span>}{item.adicionais.map((extra) => <span key={extra.id}>{extra.quantidade_por_unidade}× {extra.nome_snapshot} por unidade</span>)}{item.observacoes && <p className={styles.notice}>Obs.: {item.observacoes}</p>}</div>)}
    {order.observacoes && <p className={styles.notice}>Pedido: {order.observacoes}</p>}
    <ActionError message={action.error} />
    <div className={styles.actions}>
      {canProduce && next && <Button loading={action.saving} onClick={() => void action.run(() => attendanceService.production(order.comanda_id, order.id, { versao: order.comanda_versao, versao_pedido: order.versao, status: next.status }))}>{next.label}</Button>}
      <Button asChild variant="secondary"><Link href={`/admin/comandas/${order.comanda_id}`}>Ver comanda</Link></Button>
    </div>
  </Card>;
}

export function KitchenPage() {
  const { hasPermission } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<KitchenStatus | "">("");
  const query = useQuery({ queryKey: ["attendance", "kitchen", page, status], queryFn: () => attendanceService.kitchen(page, status), refetchInterval: 15000 });
  return <div className={styles.workspace}>
    <PageHeader eyebrow="Atendimento" title="Cozinha" description="Fila de produção presencial, da preparação até o serviço na mesa." actions={<Button variant="secondary" onClick={() => void query.refetch()}>Atualizar</Button>} />
    <AttendanceConnection />
    <Field label="Etapa da produção" htmlFor="kitchen-status"><Select id="kitchen-status" value={status} onChange={(event) => { setStatus(event.target.value as KitchenStatus | ""); setPage(1); }}><option value="">Todos os pedidos ativos</option>{Object.entries(kitchenLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {query.data?.items.length ? <div className={styles.grid}>{query.data.items.map((order) => <KitchenCard key={order.id} order={order} canProduce={hasPermission("comandas.producao")} />)}</div> : <EmptyState title="Nenhum pedido nesta etapa" description="Novos lançamentos aparecerão aqui." />}
      <AttendancePager pagination={query.data?.pagination} onPage={setPage} />
    </QueryPanel>
  </div>;
}
