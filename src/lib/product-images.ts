import type { Product } from "@/types/domain";

export function resolveProductImage(product: Pick<Product, "nome" | "descricao" | "imagem_url">) {
  return product.imagem_url?.trim() || null;
}
