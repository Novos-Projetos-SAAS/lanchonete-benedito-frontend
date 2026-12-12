"use client";

import { formatOrderItemLabel } from "@/lib/order-item-label";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Dialog, EmptyState, Field, Input, Select, Textarea } from "@/components/ui";
import { PizzaChoice } from "@/components/shared/pizza-choice";
import { availableBreadOptions } from "@/lib/order-rules";
import { emptyPizzaSelection, pizzaSelectionFor } from "@/lib/pizza-selection";
import { centsToMoney, formatCurrency } from "@/lib/money";
import { queryKeys } from "@/lib/query-keys";
import { publicService } from "@/services/public-service";
import { attendanceService } from "@/services/attendance-service";
import type { ConsumptionTab, LaunchTabInput } from "@/types/attendance";
import { buildConsumptionItem, consumptionCategories, isMenuAdditionalAvailable, orderItems, type ConsumptionDraft } from "./attendance-rules";
import { ActionError, definitiveRejection, QueryPanel, useAttendanceAction } from "./attendance-shared";
import styles from "./attendance-styles";
import { useAuth } from "@/features/auth/auth-provider";
import { isWaiter } from "@/features/auth/waiter";
import { attemptScope, readAttempt, saveAttempt, clearAttempt, launchAttempt } from "./operation-attempt";

export function TabLaunch({ tab }: { tab: ConsumptionTab }) {
  const action = useAttendanceAction();
  const menu = useQuery({ queryKey: queryKeys.menu, queryFn: publicService.menu });
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [breadId, setBreadId] = useState("");
  const [pizzaChoice, setPizzaChoice] = useState(emptyPizzaSelection);
  const [pizzaError, setPizzaError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [extras, setExtras] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [items, setItems] = useState<ConsumptionDraft[]>([]);
  const { user } = useAuth();
  const waiter = isWaiter(user);
  const scope = attemptScope(user?.id, "launch", tab.id);
  const [attempt, setAttempt] = useState<LaunchTabInput | null>(() => readAttempt(scope, launchAttempt));
  const [confirmed, setConfirmed] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const products = consumptionCategories(menu.data ?? []).flatMap(category => category.produtos);
  const categories = consumptionCategories(menu.data ?? [], search);
  const selected = products.find((product) => product.id === productId);
  const selectedCategory = menu.data?.find(category => category.produtos?.some(product => product.id === productId))?.nome;
  const breads = availableBreadOptions(selected);
  const locked = action.saving || !!attempt || tab.status !== "ABERTA";
  const itemCount = items.reduce((count, item) => count + item.quantidade, 0);
  const estimate = formatCurrency(centsToMoney(items.reduce((sum, item) => sum + item.unitCents * item.quantidade, 0)));

  function choose(id: string) {
    setProductId(id); setBreadId(""); setQuantity(1); setExtras({}); setNotes(""); action.setError("");
    setPizzaChoice(emptyPizzaSelection); setPizzaError("");
  }
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || locked || items.length >= 30) return;
    const pizza = pizzaSelectionFor(selected, products, pizzaChoice);
    if (pizza.error) { setPizzaError(pizza.error); return; }
    try {
      const item = buildConsumptionItem(selected, breadId, extras, quantity, notes, selectedCategory, pizza.second);
      setItems((current) => [...current, { ...item, key: crypto.randomUUID() }]);
      choose(""); setConfirmed("");
    } catch (cause) { action.setError(cause instanceof Error ? cause.message : "Revise o item."); }
  }
  function launch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.saving || (!attempt && (!items.length || tab.status !== "ABERTA"))) return;
    const body = attempt ?? { chave: crypto.randomUUID(), versao: tab.versao, itens: orderItems(items), observacoes: orderNotes.trim() || null };
    if (!saveAttempt(scope, body)) { action.setError("Não foi possível preservar a tentativa neste navegador. Confira os pedidos antes de continuar."); return; }
    setAttempt(body);
    void action.run(() => attendanceService.launch(tab.id, body), (result) => {
      clearAttempt(scope, body.chave); setAttempt(null); setItems([]); setOrderNotes(""); choose("");
      setReviewing(false);
      setConfirmed(waiter ? `Pedido #${result.pedido_id} enviado à cozinha.` : `Pedido #${result.pedido_id} registrado. Valor confirmado: ${formatCurrency(result.total_pedido)}.`);
    }, (cause) => { if (definitiveRejection(cause)) { clearAttempt(scope, body.chave); setAttempt(null); } });
  }
  const productName = selected && formatOrderItemLabel({ nome: selected.nome, categoria_nome_snapshot: selectedCategory, tipo_produto_snapshot: selected.tipo });
  const editor = selected && <form className={waiter ? styles.form : `${styles.form} ${styles.productEditor}`} onSubmit={add}>
        {!waiter && <h3>Configurar {productName}</h3>}
        {selected.tipo === "PIZZA" && <PizzaChoice product={selected} products={products} value={pizzaChoice}
          onChange={(choice) => { setPizzaChoice(choice); setPizzaError(""); }} disabled={locked} error={pizzaError} />}
        {breads.length > 0 && <Field label="Tipo de pão" htmlFor="attendance-bread" required><Select id="attendance-bread" value={breadId} onChange={(e) => setBreadId(e.target.value)} required disabled={locked}><option value="">Escolha o pão</option>{breads.map((bread) => <option value={bread.id} key={bread.id}>{bread.nome} · +{formatCurrency(bread.acrescimo)}</option>)}</Select></Field>}
        {(selected.adicionais ?? []).filter(isMenuAdditionalAvailable).map((extra) => {
          const id = extra.adicional_id || extra.id;
          return <Field key={id} label={`${extra.nome} · +${formatCurrency(extra.preco)} por unidade`} htmlFor={`attendance-extra-${id}`}><Input id={`attendance-extra-${id}`} type="number" min={0} max={Math.min(20, extra.max_quantidade_por_item ?? 20)} step={1} value={extras[id] ?? 0} onChange={(e) => setExtras((current) => ({ ...current, [id]: Number(e.target.value) }))} disabled={locked} /></Field>;
        })}
        <Field label="Quantidade" htmlFor="attendance-quantity" required><Input id="attendance-quantity" type="number" min={1} max={50} required value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} disabled={locked} /></Field>
        <Field label="Observações do item" htmlFor="attendance-item-notes"><Textarea id="attendance-item-notes" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={locked} /></Field>
        {waiter && <ActionError message={action.error} />}
        <Button type="submit" variant={waiter ? "primary" : "secondary"} disabled={locked || items.length >= 30}>{waiter ? "Adicionar ao pedido" : "Adicionar ao lançamento"}</Button>
      </form>;
  const orderForm = <form className={styles.form} onSubmit={launch}>
      {!waiter && <h3>Itens do lançamento ({items.length}/30)</h3>}
      {!items.length && !attempt && <p className="muted">Nenhum item adicionado.</p>}
      {items.map((item) => <div className={styles.line} key={item.key}>
        <div><strong>{item.quantidade}× {item.name}</strong><p className="muted">{item.description || "Configuração padrão"}</p>{item.observacoes && <small>{item.observacoes}</small>}</div>
        <div className={styles.stack}><strong>{formatCurrency(centsToMoney(item.unitCents * item.quantidade))}</strong><Button type="button" variant="ghost" size="sm" disabled={locked} onClick={() => setItems((current) => current.filter((entry) => entry.key !== item.key))}>Remover</Button></div>
      </div>)}
      <Field label="Observações do pedido" htmlFor="attendance-order-notes"><Textarea id="attendance-order-notes" maxLength={500} value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} disabled={locked} /></Field>
      {(!attempt || items.length > 0) && <strong className={styles.total}>Estimativa: {estimate}</strong>}
      {attempt && <p role="status">Envio não confirmado ({attempt.itens.length} itens). Confira os pedidos existentes. Reenvie apenas esta mesma tentativa, inclusive após recarregar a página.</p>}
      {!waiter && confirmed && <p role="status">{confirmed}</p>}
      <ActionError message={action.error} />
      <Button type="submit" disabled={!attempt && (!items.length || tab.status !== "ABERTA")} loading={action.saving}>{attempt ? "Repetir envio" : waiter ? "Enviar à cozinha" : "Registrar lançamento"}</Button>
    </form>;
  if (waiter && tab.status !== "ABERTA" && !attempt) return null;
  return <Card className={styles.stack}>
    <h2>{waiter ? "Novo pedido" : "Lançar consumo"}</h2>
    {!waiter && <p className="muted">Selecione os produtos. O preço final é calculado pelo servidor; o lançamento entra na fila de cozinha e pode gerar impressão automática conforme a configuração da loja. O pagamento permanece pendente.</p>}
    {waiter && <div role="status" className={confirmed ? "waiter-confirmation" : "sr-only"}>{confirmed}</div>}
    {(!waiter || !attempt) && <QueryPanel pending={menu.isPending} failed={menu.isError} retry={() => void menu.refetch()}>
      <Field label="Buscar produto" htmlFor="attendance-search"><Input id="attendance-search" placeholder="Produto ou categoria" value={search} onChange={(e) => setSearch(e.target.value)} disabled={locked} /></Field>
      {!categories.length ? <EmptyState compact title="Nenhum produto disponível" description="Confira o cardápio ou a busca." /> : <div className={styles.productList} role="region" aria-label="Produtos por categoria" tabIndex={0}>
        {categories.map(category => <section key={category.id} className={styles.productCategory} aria-label={category.nome}>
          <h3 className={styles.productCategoryTitle}>{category.nome}<small>{category.produtos.length}</small></h3>
          <ul className={styles.productRows}>
            {category.produtos.map(product => <li key={product.id}><button type="button" className={styles.productRow} aria-pressed={productId === product.id} disabled={locked || items.length >= 30} onClick={() => choose(product.id)}><strong>{product.nome}</strong><span>{formatCurrency(product.preco_base)}</span></button></li>)}
          </ul>
        </section>)}
      </div>}
      {waiter
        ? selected && <Dialog open onOpenChange={(open) => { if (!open) choose(""); }} title={productName || "Configurar produto"}>{editor}</Dialog>
        : editor}
    </QueryPanel>}
    {waiter ? <>
      {attempt && !reviewing && <p className={styles.notice}>Há um envio pendente de confirmação nesta comanda.</p>}
      {(items.length > 0 || attempt) && <Button full onClick={() => setReviewing(true)}>{attempt ? "Revisar envio pendente" : `Revisar pedido · ${itemCount} ${itemCount === 1 ? "item" : "itens"} · ${estimate}`}</Button>}
      {reviewing && <Dialog open onOpenChange={(open) => { if (!open && !action.saving) setReviewing(false); }} title="Revisar pedido" description={tab.mesa_numero ? `Mesa ${tab.mesa_numero} · Comanda #${tab.id}` : `Comanda #${tab.id}`}>{orderForm}</Dialog>}
    </> : orderForm}
  </Card>;
}
