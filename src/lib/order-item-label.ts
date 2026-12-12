/**
 * Identifica produtos com nomes repetidos em categorias diferentes
 * (ex.: Calabresa em Pastéis salgados e Pizzas salgadas).
 * Usa os snapshots do pedido para preservar a categoria registrada na compra.
 */
export function formatOrderItemLabel(item: {
  categoria_nome_snapshot?: unknown;
  tipo_produto_snapshot?: unknown;
  produto_nome_snapshot?: unknown;
  nome?: unknown;
}): string {
  const category = String(item.categoria_nome_snapshot ?? "").trim() || String(item.tipo_produto_snapshot ?? "").trim();
  const product = String(item.produto_nome_snapshot || item.nome || "Item").trim();
  return category ? `${category} — ${product}` : product;
}
