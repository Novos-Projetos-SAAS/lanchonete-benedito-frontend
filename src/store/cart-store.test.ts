import { beforeEach, describe, expect, it } from "vitest";
import { cartTotalCents, useCartStore } from "./cart-store";
const item = { produtoId: "1", nome: "Crepe de frango", tipo: "CREPE" as const, precoBase: "20.00", quantidade: 1, adicionais: [{ id: "3", nome: "Queijo", preco: "4.00", quantidade: 2 }] };
describe("carrinho", () => {
  beforeEach(() => useCartStore.setState({ items: [], hydrated: true }));
  it("agrupa produtos e soma em centavos", () => { useCartStore.getState().addItem(item); useCartStore.getState().addItem(item); expect(useCartStore.getState().items[0].quantidade).toBe(2); expect(cartTotalCents(useCartStore.getState().items)).toBe(5600); });
  it("separa observacoes distintas", () => { useCartStore.getState().addItem(item); useCartStore.getState().addItem({ ...item, observacoes: "sem cebola" }); expect(useCartStore.getState().items).toHaveLength(2); });
  it("separa os pães e inclui o acréscimo por unidade", () => {
    const { addItem } = useCartStore.getState();
    addItem(item);
    addItem({ ...item, pao: { id: "4", nome: "Brioche", acrescimo: "0.00" } });
    const frenchBread = { ...item, pao: { id: "5", nome: "Francês", acrescimo: "1.50" } };
    addItem(frenchBread);
    addItem(frenchBread);
    const { items } = useCartStore.getState();
    expect(items.map((entry) => entry.quantidade)).toEqual([1, 1, 2]);
    expect(cartTotalCents(items)).toBe(11500);
  });
});
