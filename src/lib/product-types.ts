const productTypeLabels = {
  LANCHE: "Lanche",
  PIZZA: "Pizza",
  PORCAO: "Porção",
  BEBIDA: "Bebida",
  SUCO: "Suco",
  SOBREMESA: "Sobremesa",
  ACAI: "Açaí",
  PASTEL: "Pastel",
  OUTRO: "Outro",
};

export type ProductType = keyof typeof productTypeLabels;

export const PRODUCT_TYPE_OPTIONS = Object.entries(productTypeLabels).map(([value, label]) => ({ value, label }));
