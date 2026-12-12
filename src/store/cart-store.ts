"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { moneyToCents } from "@/lib/money";
import type { BigIntId, Money, ProductType } from "@/types/domain";

export interface CartAdditional {
  id: BigIntId;
  nome: string;
  preco: Money;
  quantidade: number;
}

export interface CartItem {
  key: string;
  produtoId: BigIntId;
  nome: string;
  categoriaNome?: string | null;
  tipo: ProductType;
  precoBase: Money;
  segundoSabor?: { id: BigIntId; nome: string };
  quantidade: number;
  pao?: { id: BigIntId; nome: string; acrescimo: Money };
  adicionais: CartAdditional[];
  observacoes?: string;
}

function itemKey(item: Omit<CartItem, "key" | "quantidade">) {
  const additions = [...item.adicionais].sort((a, b) => a.id.localeCompare(b.id)).map((a) => `${a.id}:${a.quantidade}`).join("|");
  return [item.produtoId, ...(item.segundoSabor ? [`segundo:${item.segundoSabor.id}`] : []), ...(item.pao ? [`pao:${item.pao.id}`] : []), additions, item.observacoes?.trim() || ""].join("::");
}

interface CartState {
  items: CartItem[];
  revision?: string;
  hydrated: boolean;
  addItem: (item: Omit<CartItem, "key">) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  setHydrated: (hydrated: boolean) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      hydrated: false,
      addItem: (item) =>
        set((state) => {
          const key = itemKey(item);
          const existing = state.items.find((entry) => entry.key === key);
          if (existing) {
            return { revision: crypto.randomUUID(), items: state.items.map((entry) => entry.key === key ? { ...entry, categoriaNome: item.categoriaNome ?? entry.categoriaNome, quantidade: Math.min(50, entry.quantidade + item.quantidade) } : entry) };
          }
          return { revision: crypto.randomUUID(), items: [...state.items, { ...item, key }] };
        }),
      updateQuantity: (key, quantity) => set((state) => ({
        revision: crypto.randomUUID(),
        items: quantity <= 0 ? state.items.filter((item) => item.key !== key) : state.items.map((item) => item.key === key ? { ...item, quantidade: Math.min(50, quantity) } : item),
      })),
      removeItem: (key) => set((state) => ({ revision: crypto.randomUUID(), items: state.items.filter((item) => item.key !== key) })),
      clear: () => set({ items: [], revision: undefined }),
      setHydrated: (hydrated) => set({ hydrated }),
    }),
    {
      name: "lanchonete-benedito.cart.v1",
      partialize: (state) => ({ items: state.items, revision: state.revision }),
      onRehydrateStorage: () => (state) => state?.setHydrated(true),
    },
  ),
);

export function cartItemUnitCents(item: CartItem) {
  return moneyToCents(item.precoBase) + moneyToCents(item.pao?.acrescimo) + item.adicionais.reduce((sum, additional) => sum + moneyToCents(additional.preco) * additional.quantidade, 0);
}

export function cartTotalCents(items: CartItem[]) {
  return items.reduce((sum, item) => sum + cartItemUnitCents(item) * item.quantidade, 0);
}

