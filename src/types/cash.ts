export interface CashShift {
  id: string; status: "ABERTO" | "FECHADO"; versao: number;
  aberto_por: string; fechado_por: string | null; aberto_em: string; fechado_em: string | null;
  aberto_por_nome?: string | null; fechado_por_nome?: string | null;
  saldo_inicial: string; dinheiro_esperado: string | null; dinheiro_contado: string | null; diferenca: string | null; motivo_diferenca: string | null;
}
export interface CashGroup {
  tipo: "RECEBIMENTO" | "ESTORNO" | "SANGRIA" | "SUPRIMENTO";
  origem: "COMANDA" | "ENTREGA" | "RETIRADA" | "INFINITEPAY" | "CAIXA";
  metodo: string; valor: string; quantidade: string;
}
export interface CashSummary {
  caixa: CashShift; grupos: CashGroup[]; revisao_movimentos: number;
  resumo: { dinheiro_esperado: string; recebimentos: string; estornos: string; sangrias: string; suprimentos: string; liquido: string };
}
export interface CashMovement extends Omit<CashGroup, "quantidade"> {
  usuario_nome?: string | null;
  pedido_subtotal?: string | null; pedido_taxa_entrega?: string | null; pedido_desconto?: string | null;
  id: string; caixa_id: string | null; pedido_id: string | null; comanda_pagamento_id: string | null; usuario_id: string | null; motivo: string | null; criado_em: string;
}
export interface CashReportRow extends CashGroup { dia: string; vinculado: boolean; usuario_id?: string | null; usuario_nome?: string | null; produtos?: string; taxa_entrega?: string; descontos?: string; sem_composicao?: string }
export interface CashConsolidatedReport { movimentos: CashReportRow[]; fechamentos: CashShift[] }
export type CashOpenInput = { chave: string; saldo_inicial: string };
export type CashMoveInput = { chave: string; versao: number; revisao_movimentos: number; tipo: "SANGRIA" | "SUPRIMENTO"; valor: string; motivo: string };
export type CashCloseInput = { versao: number; revisao_movimentos: number; dinheiro_esperado: string; dinheiro_contado: string; motivo_diferenca?: string };
