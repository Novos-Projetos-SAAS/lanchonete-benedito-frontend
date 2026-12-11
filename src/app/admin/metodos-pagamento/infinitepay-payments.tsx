"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button, Card, EmptyState, ErrorState, Pagination, Skeleton } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { formatDateTime } from "@/lib/date";
import { centsToMoney, formatCurrency } from "@/lib/money";
import { adminService } from "@/services/admin-service";
import type { OrderPayment } from "@/types/domain";

type Attempt = {
  id: string;
  pedido_id: string;
  criado_em: string;
  valor_centavos: number | string;
  estado: NonNullable<OrderPayment["estado"]>;
  transacoes: { classificacao: string }[];
  sinais: { estado: string; ultimo_erro: string | null; resultado_json?: { revisao_manual?: boolean } | null }[];
};

const states: Record<Attempt["estado"], string> = {
  AGUARDANDO_CRIACAO: "Aguardando checkout",
  CRIANDO: "Preparando checkout",
  CRIACAO_INCERTA: "Criação do checkout incerta",
  AGUARDANDO_PAGAMENTO: "Aguardando pagamento",
  PAGO_VERIFICADO: "Pagamento verificado",
  PAGO_EM_REVISAO: "Pagamento em análise",
  EXPIRADO: "Checkout expirado",
};

function reviewReasons(attempt: Attempt) {
  const reasons = new Set<string>();
  if (attempt.estado === "CRIACAO_INCERTA") reasons.add(states.CRIACAO_INCERTA);
  for (const transaction of attempt.transacoes) {
    if (transaction.classificacao === "DUPLICADO") reasons.add("Pagamento duplicado");
    if (transaction.classificacao === "DIVERGENTE") reasons.add("Pagamento divergente");
    if (transaction.classificacao === "CANCELADO") reasons.add("Pagamento em pedido cancelado");
  }
  if (attempt.estado === "PAGO_EM_REVISAO" && !reasons.size) reasons.add(states.PAGO_EM_REVISAO);
  for (const signal of attempt.sinais) {
    if (signal.resultado_json?.revisao_manual) reasons.add("Evento pendente de revisão");
    if (signal.estado !== "FALHOU") continue;
    if (signal.ultimo_erro === "INFINITEPAY_IDENTITY_MISMATCH") reasons.add("Identidade do pagamento divergente");
    else if (signal.ultimo_erro === "INFINITEPAY_TRANSACTION_CONFLICT") reasons.add("Transação vinculada a outro pedido");
    else reasons.add("Verificação automática esgotada");
  }
  return [...reasons];
}

export function InfinitepayPayments() {
  const { hasPermission } = useAuth();
  const canRead = hasPermission("pagamentos.listar");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin-infinitepay-payments", page],
    queryFn: () => adminService.listResource<Attempt>("pagamentos", { page, limit: 10 }),
    enabled: canRead,
    gcTime: 0,
  });
  if (!canRead) return null;
  const refresh = <Button variant="secondary" loading={query.isFetching} onClick={() => void query.refetch()}><RefreshCw aria-hidden /> Atualizar pagamentos</Button>;
  if (query.isLoading) return <Skeleton className="skeleton--card" />;
  if (query.isError || !query.data) return <ErrorState title="Pagamentos indisponíveis" description="Não foi possível consultar os pagamentos online." action={refresh} />;
  const { items, pagination } = query.data;
  return <section className="stack" aria-labelledby="online-payments">
    <div className="cluster"><h2 id="online-payments">Pagamentos online</h2>{refresh}</div>
    {items.length === 0 && <EmptyState compact title="Sem pagamentos online" description="As tentativas de pagamento pela InfinitePay aparecerão aqui." />}
    {items.map((attempt) => {
      const reasons = reviewReasons(attempt);
      return <Card key={attempt.id} className="stack">
        <div className="cluster">
          <strong>Pedido #{attempt.pedido_id}</strong>
          <span>{formatCurrency(centsToMoney(Number(attempt.valor_centavos)))}</span>
          <time dateTime={attempt.criado_em}>{formatDateTime(attempt.criado_em)}</time>
        </div>
        {reasons.length ? <>
          <strong className="cluster"><AlertTriangle aria-hidden /> Conferência necessária</strong>
          <ul>{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          <p>Confira a transação na InfinitePay antes de prosseguir. Não solicite novo pagamento.</p>
        </> : <p>{states[attempt.estado]}</p>}
      </Card>;
    })}
    <Pagination page={page} totalPages={pagination.total_pages} totalItems={pagination.total} onPageChange={setPage} label="Páginas de pagamentos online" />
  </section>;
}
