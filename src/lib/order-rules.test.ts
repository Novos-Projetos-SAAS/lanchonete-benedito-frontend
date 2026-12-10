import { describe, expect, it } from "vitest";
import { orderStatusOptions, requiresStatusConfirmation, validateProductSelection } from "./order-rules";
import type { Product } from "@/types/domain";
const lanche: Product = { id: "1", categoria_id: "1", nome: "X-Salada", tipo: "LANCHE", preco_base: "20.00", ativo: true, disponivel_hoje: true, adicionais: [{ id: "3", nome: "Queijo", preco: "4.00", ativo: true, disponivel_hoje: true, max_quantidade_por_item: 2 }] };
describe("regras de montagem", () => {
  it("aceita lanche sem seleção adicional", () => { expect(validateProductSelection(lanche, {})).toEqual([]); });
  it("limita adicionais", () => { expect(validateProductSelection(lanche, { "3": 3 })).toContainEqual(expect.stringMatching(/máximo é 2/i)); });
  it("aceita bebidas", () => { expect(validateProductSelection({ ...lanche, tipo: "BEBIDA" }, {})).toEqual([]); });
  it("exige pão somente se houver opção ativa com preço", () => {
    const brioche = { id: "4", codigo: "BRIOCHE", nome: "Brioche", acrescimo: "0.00", ativo: true };
    const inactive = { ...brioche, id: "5", ativo: false };
    const unpriced = { ...brioche, id: "6", acrescimo: null };
    const product = { ...lanche, tipos_pao: [brioche, inactive, unpriced] };
    expect(validateProductSelection(product, {})).toContain("Escolha um tipo de pão para continuar.");
    expect(validateProductSelection(product, {}, brioche.id)).toEqual([]);
    expect(validateProductSelection(product, {}, inactive.id)).not.toEqual([]);
    expect(validateProductSelection(product, {}, unpriced.id)).not.toEqual([]);
    expect(validateProductSelection({ ...product, tipos_pao: [inactive, unpriced] }, {})).toEqual([]);
  });
});
describe("regras administrativas de status", () => {
  it("respeita retirada", () => { expect(orderStatusOptions("RETIRADA", "PENDENTE").filter(x => !x.disabled).map(x => x.status)).toEqual(["EM_PREPARO", "PRONTO_PARA_RETIRADA", "ENTREGUE"]); });
  it("pede confirmacao em saltos", () => { expect(requiresStatusConfirmation("ENTREGA", "PENDENTE", "ENTREGUE")).toBe(true); });
});
