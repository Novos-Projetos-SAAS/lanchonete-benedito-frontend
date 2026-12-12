import { describe, expect, it } from "vitest";
import { buildConsumptionItem, consumptionCategories, orderItems } from "./attendance-rules";
import type { Product } from "@/types/domain";

const product: Product = { id: "1", categoria_id: "2", nome: "Lanche", tipo: "LANCHE", preco_base: "18.00", ativo: true, disponivel_hoje: true,
  tipos_pao: [{ id: "3", codigo: "BRIOCHE", nome: "Brioche", acrescimo: "1.50", ativo: true }],
  adicionais: [{ id: "4", nome: "Bacon", preco: "2.25", ativo: true, disponivel_hoje: true, max_quantidade_por_item: 2 }] };
describe("itens de consumo local", () => {
  it("calcula estimativa de pão e adicionais e envia só os campos da API", () => {
    const item = buildConsumptionItem(product, "3", { "4": 2 }, 2, "Sem cebola", "Lanches");
    expect(item.name).toBe("Lanches — Lanche");
    expect(item.unitCents * item.quantidade).toBe(4800);
    expect(orderItems([{ ...item, key: "draft" }])).toEqual([{ produto_id: "1", tipo_pao_id: "3", quantidade: 2, adicionais: [{ adicional_id: "4", quantidade: 2 }], observacoes: "Sem cebola" }]);
  });
  it("aceita adicionais do cardapio publico sem flags de disponibilidade", () => {
    const menuProduct = { ...product, adicionais: [{ id: "4", nome: "Bacon", preco: "2.25", max_quantidade_por_item: 2 }] };
    expect(buildConsumptionItem(menuProduct, "3", { "4": 1 }, 1, "").unitCents).toBe(2175);
    expect(() => buildConsumptionItem({ ...product, adicionais: [{ ...product.adicionais![0], ativo: false }] }, "3", { "4": 1 }, 1, "")).toThrow();
  });
  it("rejeita pão ausente, adicional desconhecido, limite e produto indisponível", () => {
    expect(() => buildConsumptionItem(product, "", {}, 1, "")).toThrow();
    expect(() => buildConsumptionItem(product, "3", { "99": 1 }, 1, "")).toThrow();
    expect(() => buildConsumptionItem(product, "3", { "4": 3 }, 1, "")).toThrow();
    expect(() => buildConsumptionItem({ ...product, disponivel_hoje: false }, "3", {}, 1, "")).toThrow();
  });
});

describe("cardápio da comanda por categoria", () => {
  const menu = [
    { id: "2", nome: "Lanches", slug: "lanches", produtos: [product, { ...product, id: "5", nome: "Indisponível", disponivel_hoje: false }] },
    { id: "3", nome: "Porções", slug: "porcoes", produtos: [{ ...product, id: "6", nome: "Frango a passarinho", categoria_id: "3", tipo: "PORCAO" as const }] },
    { id: "4", nome: "Vazia", slug: "vazia", produtos: [{ ...product, id: "7", ativo: false }, { ...product, id: "8", preco_base: null }] },
  ];
  it("preserva categorias e ordem e remove produtos indisponíveis e grupos vazios", () => {
    expect(consumptionCategories(menu).map(c => [c.nome, c.produtos.map(p => p.id)])).toEqual([["Lanches", ["1"]], ["Porções", ["6"]]]);
  });
  it("busca pelo nome ou categoria sem exigir acentos", () => {
    expect(consumptionCategories(menu, "PORCOES").map(c => c.id)).toEqual(["3"]);
    expect(consumptionCategories(menu, " passarinho ")[0].produtos[0].id).toBe("6");
    expect(consumptionCategories(menu, "sem resultado")).toEqual([]);
  });
});
