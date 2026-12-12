import { describe, expect, it } from "vitest";
import { formatOrderItemLabel } from "./order-item-label";

describe("formatOrderItemLabel", () => {
  it("distingue produtos com o mesmo nome em categorias diferentes", () => {
    expect(formatOrderItemLabel({ categoria_nome_snapshot: "Pastéis salgados", produto_nome_snapshot: "Calabresa" })).toBe("Pastéis salgados — Calabresa");
    expect(formatOrderItemLabel({ categoria_nome_snapshot: "Pizzas salgadas", produto_nome_snapshot: "Calabresa" })).toBe("Pizzas salgadas — Calabresa");
  });

  it("usa tipo como alternativa para pedidos antigos sem categoria", () => {
    expect(formatOrderItemLabel({ tipo_produto_snapshot: "PIZZA", produto_nome_snapshot: "Calabresa" })).toBe("PIZZA — Calabresa");
  });

  it("não perde o tipo se a categoria estiver em branco", () => {
    expect(formatOrderItemLabel({ categoria_nome_snapshot: "  ", tipo_produto_snapshot: "PIZZA", produto_nome_snapshot: "Palmito" })).toBe("PIZZA — Palmito");
  });

  it("preserva o nome quando o pedido não possui categoria nem tipo", () => {
    expect(formatOrderItemLabel({ produto_nome_snapshot: "Item legado" })).toBe("Item legado");
  });
});
