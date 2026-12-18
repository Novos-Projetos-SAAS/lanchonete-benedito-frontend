const CATEGORY_IMAGES: Readonly<Record<string, string>> = Object.freeze({
  todos: "todos",
  tudo: "todos",
  lanche: "lanches",
  lanches: "lanches",
  "lanche artesanal": "lanches",
  "lanches artesanais": "lanches",
  "lanche tradicional": "lanches",
  "lanches tradicionais": "lanches",
  hamburguer: "lanches",
  hamburgueres: "lanches",
  "hamburguer artesanal": "lanches",
  "hamburgueres artesanais": "lanches",
  pizza: "pizzas",
  pizzas: "pizzas",
  porcao: "porcoes",
  porcoes: "porcoes",
  bebida: "bebidas",
  bebidas: "bebidas",
});

function normalizeCategory(value: unknown) {
  return typeof value === "string"
    ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-_]+/g, " ").trim().replace(/\s+/g, " ")
    : "";
}

export function resolveCategoryImage({ name, slug, all = false }: { name?: unknown; slug?: unknown; all?: boolean }): string | null {
  if (all) return "/images/categorias/todos.webp";
  for (const value of [name, slug]) {
    const key = normalizeCategory(value);
    if (Object.hasOwn(CATEGORY_IMAGES, key)) return `/images/categorias/${CATEGORY_IMAGES[key]}.webp`;
  }
  return null;
}
