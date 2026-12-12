import { moneyToCents } from "@/lib/money";
import type { Product } from "@/types/domain";

export type PizzaSelection = { mode: "" | "inteira" | "meio-a-meio"; secondId: string };
export const emptyPizzaSelection: PizzaSelection = { mode: "", secondId: "" };

export function canPairPizza(first: Product, second: Product) {
  return first.tipo === "PIZZA" && second.tipo === "PIZZA" && first.id !== second.id
    && first.categoria_id === second.categoria_id && second.ativo && second.disponivel_hoje && second.preco_base != null;
}

export function pizzaSelectionFor(product: Product | undefined, products: Product[], choice: PizzaSelection) {
  if (product?.tipo !== "PIZZA" || choice.mode === "inteira") return { second: undefined, error: "" };
  if (!choice.mode) return { second: undefined, error: "Escolha se a pizza será inteira ou meio a meio." };
  const second = products.find((candidate) => candidate.id === choice.secondId && canPairPizza(product, candidate));
  return { second, error: second ? "" : "Escolha um segundo sabor disponível." };
}

export function pizzaBaseCents(product: Product, second?: Product) {
  const firstPrice = moneyToCents(product.preco_base);
  return second ? Math.round((firstPrice + moneyToCents(second.preco_base)) / 2) : firstPrice;
}

export function pizzaItemName(first: string, second?: string | null) {
  return second ? `Meia ${first} + meia ${second}` : first;
}
