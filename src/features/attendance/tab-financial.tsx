"use client";

import { formatOrderItemLabel, formatOrderItemOptionLabel } from "@/lib/order-item-label";

import { useId, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Dialog, Field, Input, Select } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { centsToMoney, formatCurrency, moneyToCents } from "@/lib/money";
import { formatDateTime } from "@/lib/date";
import { STORE_NAME } from "@/lib/brand";
import { attendanceService } from "@/services/attendance-service";
import type { ConsumptionTab, TabCloseInput, TabStatement } from "@/types/attendance";
import { ActionError, definitiveRejection, QueryPanel, useAttendanceAction } from "./attendance-shared";
import { checkPayments, parsePaymentCents, splitAmounts, type PaymentDraft } from "./payment-rules";
import { localOrderLabel } from "./kitchen-rules";
import styles from "./attendance-styles";
import { attemptScope, readAttempt, saveAttempt, clearAttempt, closeAttempt, refundAttempt, statementPrintAttempt } from "./operation-attempt";
import { ThermalDownload } from "@/components/shared/thermal-download";

const currency = (cents: number) => formatCurrency(centsToMoney(cents));
const paymentInputValue = (value: string) => value.replace(".", ",");
const draft = (amount = ""): PaymentDraft => ({ key: crypto.randomUUID(), method: "", amount: paymentInputValue(amount), tendered: "" });

function statementText(data: TabStatement) {
  const { comanda, pedidos, fechamento } = data;
  const lines = [
    STORE_NAME.toUpperCase(), fechamento ? "COMPROVANTE DE RECEBIMENTO" : "EXTRATO DE CONSUMO - NÃO PAGO",
    "Documento não fiscal", `Comanda #${comanda.id}`,
    (fechamento ? fechamento.mesa_numero_snapshot : comanda.mesa_numero) ? `Mesa: ${fechamento ? fechamento.mesa_numero_snapshot : comanda.mesa_numero}` : "Atendimento individual",
    `Abertura: ${formatDateTime(comanda.aberto_em)}`, "--------------------------------",
  ];
  for (const order of pedidos) {
    lines.push(`Pedido #${order.id} · ${localOrderLabel(order.status)}`);
    for (const item of order.itens) {
      lines.push(`${item.quantidade}x ${formatOrderItemLabel(item)} — ${formatCurrency(item.subtotal)}`);
      if (item.tipo_pao_nome_snapshot) lines.push(`  ${formatOrderItemOptionLabel(item.tipo_produto_snapshot)}: ${item.tipo_pao_nome_snapshot}`);
      for (const extra of item.adicionais) lines.push(`  ${extra.quantidade_por_unidade}x ${extra.nome_snapshot} por unidade`);
      if (item.observacoes) lines.push(`  Obs.: ${item.observacoes}`);
    }
    lines.push("");
  }
  lines.push("--------------------------------", `TOTAL: ${formatCurrency(comanda.total)}`);
  if (fechamento) {
    lines.push(`Recebido em: ${formatDateTime(fechamento.recebido_em)}`, `Operador #${fechamento.usuario_id}`);
    for (const payment of fechamento.pagamentos) lines.push(`${payment.metodo_nome_snapshot}: ${formatCurrency(payment.valor)}`, `  Entregue: ${formatCurrency(payment.valor_entregue)} · Troco: ${formatCurrency(payment.troco)}`);
    if (fechamento.estorno) lines.push("ESTORNO INTEGRAL REGISTRADO", `Valor devolvido: ${formatCurrency(fechamento.estorno.total)}`, `Em: ${formatDateTime(fechamento.estorno.estornado_em)} · Caixa #${fechamento.estorno.caixa_id}`, `Motivo: ${fechamento.estorno.motivo}`);
    lines.push("SALDO: R$ 0,00");
  }
  return lines.join("\n");
}

function RefundDialog({ tab, onClose }: { tab: ConsumptionTab; onClose: () => void }) {
  const action = useAttendanceAction();
  const { user } = useAuth();
  const scope = attemptScope(user?.id, "refund", tab.id);
  const [restored] = useState(() => readAttempt(scope, refundAttempt));
  const [reason, setReason] = useState(restored?.motivo ?? "");
  const [confirmed, setConfirmed] = useState(!!restored);
  const attempt = useRef(restored);
  const [uncertain, setUncertain] = useState(!!restored);
  const query = useQuery({ queryKey: ["attendance", "statement", tab.id], queryFn: () => attendanceService.statement(tab.id), staleTime: 0 });
  const receipt = query.data?.fechamento;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.saving || !receipt || receipt.estorno || (!attempt.current && (!confirmed || !reason.trim() || query.isFetching || query.isError))) return;
    const body = attempt.current ?? { chave: crypto.randomUUID(), versao: tab.versao, motivo: reason.trim(), devolucao_confirmada: true as const };
    if (!saveAttempt(scope, body)) { action.setError("Não foi possível preservar a tentativa neste navegador. Confira o extrato antes de continuar."); return; }
    attempt.current = body;
    setUncertain(true);
    void action.run(() => attendanceService.refund(tab.id, body), () => { clearAttempt(scope, body.chave); onClose(); }, cause => { if (definitiveRejection(cause)) { clearAttempt(scope, body.chave); attempt.current = null; setUncertain(false); setConfirmed(false); } });
  }
  return <Dialog open title={`Registrar estorno #${tab.id}`} onOpenChange={open => { if (!open && !action.saving) onClose(); }} description="Estorno integral, nas formas originais. Não executa devolução bancária ou de cartão; registre somente após realizar e conferir a devolução.">
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {receipt && <form className={styles.form} onSubmit={submit}>
        <strong className={styles.total}>Total: {formatCurrency(receipt.total)}</strong>
        {receipt.pagamentos.map(p => <div key={p.id} className={styles.line}><span>{p.metodo_nome_snapshot}</span><strong>{formatCurrency(p.valor)}</strong></div>)}
        {receipt.estorno ? <p className={styles.notice}>Estorno já registrado.</p> : <>
          <Field label="Motivo" htmlFor="refund-reason" required><Input id="refund-reason" value={reason} maxLength={500} onChange={e => setReason(e.target.value)} required disabled={action.saving || uncertain} /></Field>
          <label className={styles.checkbox}><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={action.saving || uncertain} /> Confirmo a devolução integral nas formas indicadas.</label>
          {uncertain && <p className={styles.notice}>Não devolva novamente. Consulte o comprovante ou repita a confirmação com a mesma chave.</p>}
          <ActionError message={action.error} />
          <Button type="submit" variant="danger" loading={action.saving} disabled={!uncertain && (!confirmed || !reason.trim() || query.isFetching)}>Registrar estorno</Button>
        </>}
      </form>}
    </QueryPanel>
  </Dialog>;
}

function StatementDialog({ tab, onClose }: { tab: ConsumptionTab; onClose: () => void }) {
  const { user, hasPermission } = useAuth();
  const { toast } = useToast();
  const action = useAttendanceAction();
  const [confirmingPrint, setConfirmingPrint] = useState(false);
  const scope = attemptScope(user?.id, "statement-print", tab.id);
  const query = useQuery({ queryKey: ["attendance", "statement", tab.id], queryFn: () => attendanceService.statement(tab.id), staleTime: 0 });

  function print() {
    if (action.saving) return;
    const attempt = readAttempt(scope, statementPrintAttempt) ?? { chave: crypto.randomUUID() };
    if (!saveAttempt(scope, attempt)) {
      action.setError("Não foi possível salvar a tentativa de impressão neste navegador.");
      return;
    }
    void action.run(() => attendanceService.printStatement(tab.id, attempt.chave), (result) => {
      clearAttempt(scope, attempt.chave);
      setConfirmingPrint(false);
      if (result.status === "FALHOU") toast({ tone: "error", title: "Falha na impressão do extrato" });
      else if (result.status === "RESULTADO_INDETERMINADO") toast({ tone: "error", title: "Impressão sem confirmação. Confira a impressora." });
      else toast({ tone: "success", title: result.status === "CONCLUIDA" ? "Extrato enviado à impressora" : "Extrato na fila de impressão" });
    }, (cause) => { if (definitiveRejection(cause)) clearAttempt(scope, attempt.chave); });
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving) onClose(); }} title="Extrato da comanda">
    <QueryPanel pending={query.isPending} failed={query.isError} retry={() => void query.refetch()}>
      {query.data && <div className={styles.stack}>
        <pre className={styles.statement}>{statementText(query.data)}</pre>
        <ThermalDownload load={width => attendanceService.thermalPdf(tab.id, width)} filename={`comanda-${tab.id}`} disabled={query.isFetching} />
        {hasPermission("impressoes.solicitar") && <Button disabled={query.isFetching} onClick={() => { action.setError(""); setConfirmingPrint(true); }}>Imprimir na impressora</Button>}
        <Button variant="secondary" onClick={() => void query.refetch()}>Atualizar extrato</Button>
      </div>}
    </QueryPanel>
    {confirmingPrint && <Dialog open onOpenChange={(open) => { if (!open && !action.saving) setConfirmingPrint(false); }}
      title="Imprimir extrato?" description={`O extrato completo da comanda #${tab.id} será enviado à impressora configurada.`}
      footer={<>
        <Button type="button" variant="secondary" disabled={action.saving} onClick={() => setConfirmingPrint(false)}>Não</Button>
        <Button type="button" loading={action.saving} onClick={print}>Sim</Button>
      </>}>
      <ActionError message={action.error} />
    </Dialog>}
  </Dialog>;
}

function CloseDialog({ tab, onClose }: { tab: ConsumptionTab; onClose: () => void }) {
  const formId = useId();
  const total = moneyToCents(tab.total);
  const { user } = useAuth();
  const scope = attemptScope(user?.id, "close", tab.id);
  const [attempt, setAttempt] = useState<TabCloseInput | null>(() => readAttempt(scope, closeAttempt));
  const [rows, setRows] = useState<PaymentDraft[]>(() => attempt ? attempt.pagamentos.map((payment, index) => ({
    key: String(index),
    method: payment.metodo_pagamento_id,
    amount: paymentInputValue(payment.valor),
    tendered: paymentInputValue(payment.valor_entregue ?? ""),
  })) : [draft(tab.total)]);
  const [people, setPeople] = useState(2);
  const [splitOpen, setSplitOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(!!attempt);
  const methods = useQuery({ queryKey: ["attendance", "payment-methods"], queryFn: attendanceService.paymentMethods });
  const action = useAttendanceAction();
  const result = checkPayments(total, rows, methods.data ?? []);
  const locked = action.saving || !!attempt;
  const remaining = total - result.allocated;
  const canDivide = Number.isInteger(people) && people >= 1 && people <= 20 && total >= people;
  const canConfirm = result.valid && !methods.isError && !methods.isFetching;

  function patch(key: string, change: Partial<PaymentDraft>) {
    setConfirmed(false);
    setRows((current) => current.map((row) => row.key === key ? { ...row, ...change } : row));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.saving || (!attempt && (!canConfirm || !confirmed))) return;
    const input = attempt ?? { chave: crypto.randomUUID(), versao: tab.versao, pagamentos: result.payments };
    if (!saveAttempt(scope, input)) { action.setError("Não foi possível preservar a tentativa neste navegador. Confira o extrato antes de continuar."); return; }
    setAttempt(input);
    void action.run(() => attendanceService.close(tab.id, input), () => { clearAttempt(scope, input.chave); onClose(); }, (cause) => {
      // Um conflito pode indicar fechamento por outro operador: conferir extrato antes de nova cobrança.
      if (definitiveRejection(cause)) { clearAttempt(scope, input.chave); setAttempt(null); setConfirmed(false); }
    });
  }
  function divide() {
    setRows(splitAmounts(total, people).map((amount) => draft(centsToMoney(amount))));
    setConfirmed(false);
    setSplitOpen(false);
  }
  return <Dialog
    open
    onOpenChange={(open) => { if (!open && !action.saving) onClose(); }}
    title={`Receber comanda #${tab.id}`}
    description="Registre os pagamentos já recebidos do cliente."
    footer={<div className="attendance-receipt-footer">
      <Button type="button" variant="secondary" disabled={action.saving} onClick={onClose}>Voltar</Button>
      <Button type="submit" form={formId} loading={action.saving} disabled={!attempt && (!canConfirm || !confirmed)}>
        {attempt && !action.saving ? "Repetir confirmação" : "Registrar e fechar"}
      </Button>
    </div>}
  >
    <form id={formId} className={styles.form} onSubmit={submit}>
      <div className="attendance-receipt-total">
        <span>Total da comanda</span>
        <strong className={styles.total}>{formatCurrency(tab.total)}</strong>
      </div>
      <QueryPanel pending={methods.isPending && !attempt} failed={methods.isError && !attempt} retry={() => void methods.refetch()}>
        {rows.map((row, index) => {
          const method = methods.data?.find((m) => m.id === row.method);
          const amount = parsePaymentCents(row.amount);
          const tendered = parsePaymentCents(row.tendered);
          const invalidAmount = Boolean(row.amount.trim() && (amount === null || amount <= 0));
          const invalidTendered = Boolean(row.tendered.trim() && (tendered === null || (amount !== null && tendered < amount)));
          return <div key={row.key} className="attendance-receipt-entry">
            {rows.length > 1 && <div className="attendance-receipt-entry-heading">
              <strong>Pagamento {index + 1}</strong>
              <Button type="button" size="sm" variant="ghost" aria-label={`Remover pagamento ${index + 1}`} disabled={locked} onClick={() => {
                setRows((current) => current.filter((r) => r.key !== row.key));
                setConfirmed(false);
              }}>Remover</Button>
            </div>}
            <div className="attendance-receipt-fields">
              <Field label="Forma de pagamento" htmlFor={`method-${row.key}`} required>
                <Select id={`method-${row.key}`} value={row.method} required disabled={locked} onChange={(e) => patch(row.key, { method: e.target.value, tendered: "" })}>
                  <option value="">Selecione</option>
                  {methods.data?.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </Select>
              </Field>
              <Field label="Valor do pagamento (R$)" htmlFor={`amount-${row.key}`} required error={invalidAmount ? "Informe um valor maior que zero." : undefined}>
                <Input id={`amount-${row.key}`} inputMode="decimal" maxLength={14} value={row.amount} required disabled={locked} onChange={(e) => patch(row.key, { amount: e.target.value })} />
              </Field>
              {method?.codigo === "DINHEIRO" && <div className="attendance-receipt-cash">
                <Field label="Dinheiro entregue (R$)" htmlFor={`tendered-${row.key}`} hint="Preencha se precisar calcular o troco." error={invalidTendered ? "Informe o dinheiro entregue, igual ou maior que o pagamento." : undefined}>
                  <Input id={`tendered-${row.key}`} inputMode="decimal" maxLength={14} value={row.tendered} disabled={locked} onChange={(e) => patch(row.key, { tendered: e.target.value })} />
                </Field>
              </div>}
            </div>
          </div>;
        })}
        {!attempt && <>
          <div className={styles.actions}>
            <Button type="button" variant="secondary" disabled={locked || rows.length >= 20} onClick={() => {
              setRows((current) => [...current, draft(remaining > 0 ? centsToMoney(remaining) : "")]);
              setConfirmed(false);
            }}>Adicionar pagamento</Button>
            <Button type="button" variant="ghost" disabled={locked} aria-expanded={splitOpen} aria-controls={`${formId}-split`} onClick={() => setSplitOpen((open) => !open)}>Dividir conta</Button>
          </div>
          <div id={`${formId}-split`} hidden={!splitOpen}>
            <div className="attendance-receipt-split">
              <Field label="Número de pessoas" htmlFor="tab-people">
                <Input id="tab-people" type="number" min={1} max={20} step={1} value={people} onChange={(e) => setPeople(Number(e.target.value))} disabled={locked} />
              </Field>
              <Button type="button" variant="secondary" disabled={locked || !canDivide} onClick={divide}>Dividir em partes iguais</Button>
            </div>
          </div>
        </>}
      </QueryPanel>
      <div className="attendance-receipt-balance" role="status">
        {remaining !== 0 && <div><span>{remaining > 0 ? "Falta registrar" : "Valor excedente"}</span><strong>{currency(Math.abs(remaining))}</strong></div>}
        {result.change > 0 && <div><span>Troco a devolver</span><strong>{currency(result.change)}</strong></div>}
      </div>
      <label className={styles.checkbox}><input type="checkbox" checked={confirmed} disabled={locked || !canConfirm} onChange={(e) => setConfirmed(e.target.checked)} /> Recebi os pagamentos e conferi o troco, se houver.</label>
      <ActionError message={action.error} />
    </form>
  </Dialog>;
}

export function TabFinancial({ tab }: { tab: ConsumptionTab }) {
  const { hasPermission } = useAuth();
  const action = useAttendanceAction();
  const [statement, setStatement] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [closing, setClosing] = useState<ConsumptionTab | null>(null);
  const [request, setRequest] = useState<ConsumptionTab | null>(null);
  const [reopen, setReopen] = useState<ConsumptionTab | null>(null);
  const [reason, setReason] = useState("");
  const canClose = hasPermission("comandas.fechar");
  return <Card className={styles.stack}>
    <h2>Conta e recebimentos</h2>
    <p className={styles.notice}>{tab.estornado_em ? "Estorno integral registrado. Recebimento original preservado." : tab.status === "PAGA" ? "Comanda recebida. Consulte o comprovante abaixo." : "O fechamento exige que todos os pedidos ativos estejam servidos e o total esteja conciliado."}</p>
    <ActionError message={action.error} />
    <div className={styles.actions}>
      <Button variant="secondary" onClick={() => setStatement(true)}>{tab.status === "PAGA" ? "Ver comprovante" : "Ver extrato"}</Button>
      {canClose && hasPermission("caixa.movimentar") && tab.status === "PAGA" && !tab.estornado_em && <Button variant="danger" onClick={() => setRefunding(true)}>Registrar estorno</Button>}
      {canClose && tab.status === "ABERTA" && moneyToCents(tab.total) > 0 && <Button onClick={() => setRequest(tab)}>Solicitar conta</Button>}
      {canClose && tab.status === "AGUARDANDO_PAGAMENTO" && <><Button onClick={() => setClosing(tab)}>Receber e fechar</Button><Button variant="secondary" onClick={() => { setReason(""); setReopen(tab); }}>Reabrir atendimento</Button></>}
    </div>
    {refunding && <RefundDialog tab={tab} onClose={() => setRefunding(false)} />}
    {statement && <StatementDialog tab={tab} onClose={() => setStatement(false)} />}
    {closing && <CloseDialog tab={closing} onClose={() => { setClosing(null); void action.run(async () => undefined); }} />}
    {request && <Dialog open title="Solicitar conta" description="Confira os lançamentos antes de continuar. A conta ficará congelada até receber ou reabrir." onOpenChange={(open) => { if (!open && !action.saving) setRequest(null); }}>
      <div className={styles.stack}><strong>{formatCurrency(request.total)}</strong><ActionError message={action.error} /><Button loading={action.saving} onClick={() => void action.run(() => attendanceService.requestBill(request.id, request.versao), () => setRequest(null))}>Confirmar solicitação</Button></div>
    </Dialog>}
    {reopen && <Dialog open title="Reabrir atendimento" description="Somente contas sem recebimento podem ser reabertas." onOpenChange={(open) => { if (!open && !action.saving) setReopen(null); }}>
      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); if (reason.trim()) void action.run(() => attendanceService.reopen(reopen.id, { versao: reopen.versao, motivo: reason.trim() }), () => setReopen(null)); }}>
        <Field label="Motivo" htmlFor="tab-reopen-reason" required><Input id="tab-reopen-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required disabled={action.saving} /></Field>
        <ActionError message={action.error} /><Button type="submit" loading={action.saving} disabled={!reason.trim()}>Confirmar reabertura</Button>
      </form>
    </Dialog>}
  </Card>;
}
