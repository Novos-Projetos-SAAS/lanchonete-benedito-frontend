import { availableBreadOptions, validateProductSelection } from "@/lib/order-rules";
import { formatOrderItemLabel } from "@/lib/order-item-label";
import { moneyToCents } from "@/lib/money";
import { pizzaBaseCents } from "@/lib/pizza-selection";
import type { AdditionalOption, OrderItemInput, Product, PublicMenu } from "@/types/domain";

// O endpoint publico ja filtra os adicionais ativos/disponiveis e nao retorna essas flags.
export function isMenuAdditionalAvailable(item: AdditionalOption) {
  return item.ativo !== false && item.disponivel_hoje !== false;
}

export interface ConsumptionDraft extends OrderItemInput {
  key: string;
  name: string;
  description: string;
  unitCents: number;
}

export function buildConsumptionItem(product: Product, breadId: string, extras: Record<string, number>, quantity: number, notes: string, category?: string, second?: Product): Omit<ConsumptionDraft, "key"> {
  if (!product.ativo || !product.disponivel_hoje || product.preco_base == null) throw new Error("Produto indisponível.");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw new Error("Informe de 1 a 50 unidades.");
  const errors = validateProductSelection(product, extras, breadId);
  if (errors.length) throw new Error(errors.join(" "));
  const bread = availableBreadOptions(product).find((option) => option.id === breadId);
  const available = (product.adicionais ?? []).filter(isMenuAdditionalAvailable);
  const selected = Object.entries(extras).filter(([, qty]) => qty !== 0).map(([id, qty]) => {
    const option = available.find((entry) => (entry.adicional_id || entry.id) === id);
    if (!option || !Number.isInteger(qty) || qty < 1 || qty > Math.min(20, option.max_quantidade_por_item ?? 20)) throw new Error("Revise os adicionais selecionados.");
    return { option, id, qty };
  });
  if (selected.length > 30 || notes.trim().length > 300) throw new Error("Limite de adicionais ou observações excedido.");
  return {
    produto_id: product.id, tipo_pao_id: bread?.id ?? null, quantidade: quantity,
    ...(second ? { segundo_sabor_id: second.id } : {}),
    adicionais: selected.map(({ id, qty }) => ({ adicional_id: id, quantidade: qty })),
    observacoes: notes.trim() || null,
    name: formatOrderItemLabel({ nome: product.nome, segundo_sabor_nome_snapshot: second?.nome, categoria_nome_snapshot: category, tipo_produto_snapshot: product.tipo }),
    description: [bread?.nome, ...selected.map(({ option, qty }) => `${qty}× ${option.nome}`)].filter(Boolean).join(" · "),
    unitCents: pizzaBaseCents(product, second) + moneyToCents(bread?.acrescimo) + selected.reduce((sum, { option, qty }) => sum + moneyToCents(option.preco) * qty, 0),
  };
}

export function orderItems(drafts: ConsumptionDraft[]): OrderItemInput[] {
  return drafts.map(({ produto_id, segundo_sabor_id, tipo_pao_id, quantidade, adicionais, observacoes }) => ({
    produto_id, ...(segundo_sabor_id ? { segundo_sabor_id } : {}), tipo_pao_id, quantidade, adicionais, observacoes,
  }));
}

const searchKey = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();

export function consumptionCategories(menu: PublicMenu, search = "") {
  const term = searchKey(search);
  return menu.map(category => ({
    ...category,
    produtos: (category.produtos ?? []).filter(product =>
      product.ativo && product.disponivel_hoje && product.preco_base != null &&
      (!term || searchKey(product.nome).includes(term) || searchKey(category.nome).includes(term))
    ),
  })).filter(category => category.produtos.length > 0);
}
