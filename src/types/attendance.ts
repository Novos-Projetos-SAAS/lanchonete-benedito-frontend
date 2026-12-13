import type { BigIntId, Money, OrderItemInput } from "@/types/domain";

export type TableState = "LIVRE" | "OCUPADA" | "FECHANDO" | "INATIVA";
export type TabStatus = "ABERTA" | "AGUARDANDO_PAGAMENTO" | "PAGA" | "CANCELADA";
export type KitchenPrintStatus = "NAO_SOLICITADA" | "DISPENSADA" | "NA_FILA" | "IMPRIMINDO"
  | "IMPRESSO" | "FALHOU" | "ERRO_RETENTATIVA" | "SEM_CONFIRMACAO";
export interface KitchenPrintResult { impressao_cozinha: KitchenPrintStatus; idempotent_replay?: boolean }
export interface DiningTable {
  id: BigIntId;
  numero: string;
  nome: string | null;
  ativo: boolean;
  situacao: TableState;
  comanda_id: BigIntId | null;
  comanda_total?: Money | null;
}
export interface ConsumptionTab {
  id: BigIntId;
  mesa_id: BigIntId | null;
  mesa_numero: string | null;
  mesa_nome: string | null;
  cliente_nome: string | null;
  status: TabStatus;
  versao: number;
  total: Money;
  aberto_em: string;
  fechado_em: string | null;
  motivo_cancelamento: string | null;
  estornado_em?: string | null;
}
export interface TabOrder {
  id: BigIntId;
  comanda_id: BigIntId;
  status: "PENDENTE" | "CANCELADO" | "EM_PREPARO" | "PRONTO_PARA_RETIRADA" | "ENTREGUE";
  total: Money;
  subtotal: Money;
  versao: number;
  criado_em: string;
  observacoes: string | null;
  impressao_cozinha?: KitchenPrintStatus;
}
export interface TabOrderDetail extends TabOrder {
  itens: Array<{
    id: BigIntId;
    produto_nome_snapshot: string;
    segundo_sabor_nome_snapshot?: string | null;
    categoria_nome_snapshot?: string | null;
    tipo_produto_snapshot?: string | null;
    tipo_pao_nome_snapshot?: string | null;
    quantidade: number;
    subtotal: Money;
    observacoes?: string | null;
    adicionais: Array<{ id: BigIntId; nome_snapshot: string; quantidade_por_unidade: number }>;
  }>;
}
export type KitchenStatus = 'PENDENTE' | 'EM_PREPARO' | 'PRONTO_PARA_RETIRADA';
export type NextKitchenStatus = 'EM_PREPARO' | 'PRONTO_PARA_RETIRADA' | 'ENTREGUE';
export interface KitchenOrder extends Pick<TabOrder, 'id' | 'comanda_id' | 'versao' | 'criado_em' | 'observacoes'> {
  status: KitchenStatus;
  impressao_cozinha: KitchenPrintStatus;
  comanda_versao: number;
  mesa_numero: string | null;
  itens: Array<Omit<TabOrderDetail['itens'][number], 'subtotal'>>;
}
export interface TabHistory {
  id: BigIntId;
  usuario_id: BigIntId;
  acao: string;
  dados: Record<string, unknown>;
  criado_em: string;
}
export interface OpenTabInput { chave: string; mesa_id: BigIntId | null; cliente_nome: string | null }
export interface LaunchTabInput { chave: string; versao: number; itens: OrderItemInput[]; observacoes?: string | null }
export interface TableInput { numero: string; nome: string | null; ativo?: boolean }
export interface LaunchTabResult { pedido_id: BigIntId; comanda_id: BigIntId; total_pedido: Money; total_comanda: Money; versao: number; idempotent_replay?: boolean }

export interface LocalPaymentMethod { id: BigIntId; codigo: "PIX" | "DINHEIRO" | "CREDITO" | "DEBITO"; nome: string }
export interface TabPaymentInput { metodo_pagamento_id: BigIntId; valor: Money; valor_entregue?: Money }
export interface TabCloseInput { chave: string; versao: number; pagamentos: TabPaymentInput[] }
export interface TabPaymentReceipt {
  comanda_id: BigIntId; usuario_id: BigIntId; total: Money; mesa_numero_snapshot: string | null; recebido_em: string;
  pagamentos: Array<TabPaymentInput & { id: BigIntId; metodo_codigo_snapshot: string; metodo_nome_snapshot: string; valor_entregue: Money; troco: Money }>;
  idempotent_replay?: boolean;
  estorno?: { caixa_id: BigIntId; usuario_id: BigIntId; total: Money; motivo: string; estornado_em: string } | null;
}
export interface TabStatement {
  comanda: ConsumptionTab;
  pedidos: Array<Pick<TabOrderDetail, "id" | "status" | "total" | "criado_em" | "itens">>;
  fechamento: TabPaymentReceipt | null;
}
