import { describe, expect, it } from "vitest";
import { resolveCategoryImage } from "./category-images";

describe("imagens das categorias", () => {
  it.each([
    ["Todos", "todos"],
    ["Lanches Artesanais", "lanches"],
    ["Pizzas", "pizzas"],
    ["Porções", "porcoes"],
    ["Bebidas", "bebidas"],
    ["  HAMBÚRGUERES ARTESANAIS  ", "lanches"],
  ])("associa %s à imagem correspondente", (name, image) => {
    expect(resolveCategoryImage({ name })).toBe(`/images/categorias/${image}.webp`);
  });

  it("usa o slug normalizado quando o nome não é conhecido", () => {
    expect(resolveCategoryImage({ name: "Especial", slug: "lanches-artesanais" })).toBe("/images/categorias/lanches.webp");
  });

  it("usa Tudo no filtro geral", () => {
    expect(resolveCategoryImage({ all: true })).toBe("/images/categorias/todos.webp");
  });

  it("mantém fallback para categorias desconhecidas e dados ausentes", () => {
    expect(resolveCategoryImage({ name: "Sobremesas" })).toBeNull();
    expect(resolveCategoryImage({ name: "__proto__" })).toBeNull();
    expect(resolveCategoryImage({})).toBeNull();
  });
});
