import type { KitchenStatus, NextKitchenStatus } from "@/types/attendance";
export const readyToServe = "PRONTO_PARA_RETIRADA" as const;
export const kitchenQueryKey = (page: number, status: KitchenStatus | "") => ["attendance", "kitchen", page, status] as const;
export const kitchenLabels: Record<KitchenStatus, string> = { PENDENTE: "Aguardando preparo", EM_PREPARO: "Em preparo", PRONTO_PARA_RETIRADA: "Pronto para servir" };
export const nextKitchenAction: Record<KitchenStatus, { status: NextKitchenStatus; label: string }> = {
  PENDENTE: { status: "EM_PREPARO", label: "Iniciar preparo" },
  EM_PREPARO: { status: "PRONTO_PARA_RETIRADA", label: "Marcar pronto" },
  PRONTO_PARA_RETIRADA: { status: "ENTREGUE", label: "Confirmar servido" },
};

export function localOrderLabel(status: KitchenStatus | "ENTREGUE" | "CANCELADO") {
  return status === "ENTREGUE" ? "Servido" : status === "CANCELADO" ? "Cancelado" : kitchenLabels[status];
}
