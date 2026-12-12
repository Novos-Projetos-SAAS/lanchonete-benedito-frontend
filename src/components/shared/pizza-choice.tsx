"use client";

import { useId } from "react";
import { Button, Field, Radio, Select } from "@/components/ui";
import { centsToMoney, formatCurrency } from "@/lib/money";
import { canPairPizza, pizzaBaseCents, type PizzaSelection } from "@/lib/pizza-selection";
import type { Product } from "@/types/domain";
import styles from "./pizza-choice.module.css";

export function PizzaChoice({ product, products, value, onChange, disabled, loading, failed, retry, error }: {
  product: Product;
  products: Product[];
  value: PizzaSelection;
  onChange: (choice: PizzaSelection) => void;
  disabled?: boolean;
  loading?: boolean;
  failed?: boolean;
  retry?: () => void;
  error?: string;
}) {
  const id = useId();
  const options = products.filter((candidate) => canPairPizza(product, candidate));
  return <fieldset className={styles.group} disabled={disabled}>
    <legend>Como você quer a pizza? <span>obrigatório</span></legend>
    <Radio className={styles.choice} name={id} checked={value.mode === "inteira"} onChange={() => onChange({ mode: "inteira", secondId: "" })}>Inteira</Radio>
    <Radio className={styles.choice} name={id} checked={value.mode === "meio-a-meio"} onChange={() => onChange({ mode: "meio-a-meio", secondId: "" })}>Meio a meio</Radio>
    {value.mode === "meio-a-meio" && <div className="stack">
      <p>Primeira metade: {product.nome}</p>
      {loading ? <p role="status">Carregando sabores…</p> : failed ? <div>
        <p role="alert">Não foi possível carregar os sabores.</p>
        <Button type="button" variant="secondary" onClick={retry}>Tentar novamente</Button>
      </div> : options.length ? <Field label="Segundo sabor" htmlFor={`${id}-sabor`} required hint="O valor soma metade do preço de cada sabor.">
        <Select id={`${id}-sabor`} value={value.secondId} onChange={(event) => onChange({ mode: "meio-a-meio", secondId: event.target.value })}>
          <option value="">Selecione a outra metade</option>
          {options.map((option) => <option key={option.id} value={option.id}>
            {option.nome} · {formatCurrency(centsToMoney(pizzaBaseCents(product, option)))}
          </option>)}
        </Select>
      </Field> : <p role="status">Nenhum outro sabor está disponível nesta categoria.</p>}
    </div>}
    {error && <p role="alert" className="field__error">{error}</p>}
  </fieldset>;
}
