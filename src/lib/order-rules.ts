import type { AdditionalOption, BreadOption, DeliveryType, Money, OrderStatus, Product } from "@/types/domain";

export const ORDER_STATUS_SEQUENCES: Record<DeliveryType, OrderStatus[]> = {
  RETIRADA: ["PENDENTE", "EM_PREPARO", "PRONTO_PARA_RETIRADA", "ENTREGUE"],
  ENTREGA: ["PENDENTE", "EM_PREPARO", "SAIU_PARA_ENTREGA", "ENTREGUE"],
};

export function orderStatusOptions(deliveryType: DeliveryType, currentStatus: OrderStatus) {
  const sequence = ORDER_STATUS_SEQUENCES[deliveryType];
  const currentIndex = sequence.indexOf(currentStatus);
  return sequence.map((status, index) => ({ status, current: index === currentIndex, past: currentIndex >= 0 && index < currentIndex, disabled: currentIndex < 0 || index <= currentIndex }));
}

export function requiresStatusConfirmation(deliveryType: DeliveryType, currentStatus: OrderStatus, nextStatus: OrderStatus) {
  const sequence = ORDER_STATUS_SEQUENCES[deliveryType];
  const currentIndex = sequence.indexOf(currentStatus);
  const nextIndex = sequence.indexOf(nextStatus);
  return nextStatus === "ENTREGUE" || nextIndex - currentIndex > 1;
}

export function availableBreadOptions(product?: Pick<Product, "tipos_pao">) {
  return (product?.tipos_pao ?? []).filter(
    (bread): bread is BreadOption & { acrescimo: Money } => bread.ativo && bread.acrescimo != null,
  );
}

export function validateProductSelection(
  product: Product,
  additionals: Record<string, number>,
  breadId?: string,
) {
  const errors: string[] = [];
  const breads = availableBreadOptions(product);
  if (breadId && !breads.some((bread) => bread.id === breadId)) {
    errors.push("Este pão ficou indisponível. Revise as opções do produto.");
  } else if (breads.length && !breadId) {
    errors.push("Escolha um tipo de pão para continuar.");
  }
  for (const item of product.adicionais || []) {
    const id = item.adicional_id || item.id;
    const quantity = additionals[id] || 0;
    if (quantity > (item.max_quantidade_por_item || 20)) {
      errors.push(`${item.nome}: o máximo é ${item.max_quantidade_por_item || 20}.`);
    }
  }
  return errors;
}

export function isAdditionalAvailable(item: AdditionalOption) {
  return item.ativo && item.disponivel_hoje;
}

