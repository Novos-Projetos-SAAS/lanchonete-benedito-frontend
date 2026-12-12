"use client";

import { useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Dialog, EmptyState, Field, Input, PageHeader } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-provider";
import { formatDateTime } from "@/lib/date";
import { cashService } from "@/services/cash-service";
import type { CashSummary, CashOpenInput, CashMoveInput, CashShift, CashGroup } from "@/types/cash";
import { ActionError, AttendancePager, QueryPanel, definitiveRejection, useAttendanceAction } from "@/features/attendance/attendance-shared";
import { ApiError } from "@/lib/api-client";
import { parsePaymentCents } from "@/features/attendance/payment-rules";
import { compositionTotals, decimal, displayMoney, paymentTotals, reportTotals, signedCents, summarizePeriod } from "./cash-rules";
import styles from "@/features/attendance/attendance-styles";
import { CashCsvDownload } from "./cash-csv-download";
import { PdfDownload } from "@/components/shared/pdf-download";
import { ThermalDownload } from "@/components/shared/thermal-download";
import { attemptScope, readAttempt, saveAttempt, clearAttempt, moveAttempt } from "@/features/attendance/operation-attempt";

const money = (v: string | null) => v == null ? "—" : displayMoney(v);
const labels = { RECEBIMENTO: "Recebimento", ESTORNO: "Estorno", SANGRIA: "Sangria", SUPRIMENTO: "Suprimento" };
const origins = { COMANDA: "Comanda", ENTREGA: "Delivery", RETIRADA: "Retirada", INFINITEPAY: "InfinitePay", CAIXA: "Caixa" };
const groupKey = (r: CashGroup) => [r.tipo, r.origem, r.metodo].join("/");
const today = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

function PaymentCards({ rows }: { rows: CashGroup[] }) {
  const methods = paymentTotals(rows);
  const received = methods.reduce((sum, row) => sum + row.received, BigInt(0));
  const refunded = methods.reduce((sum, row) => sum + row.refunded, BigInt(0));
  const digital = methods.filter(row => ["Pix", "Cartão de crédito", "Cartão de débito"].includes(row.label)).reduce((sum, row) => sum + row.net, BigInt(0));
  return <section className={styles.stack} aria-label="Recebimentos por forma de pagamento">
    <h3>Recebimentos por forma de pagamento</h3>
    <div className={styles.grid}>
      <Card className={styles.metric} data-emphasis="true"><small>Total recebido (bruto)</small><strong className={styles.total}>{money(decimal(received))}</strong><small>Após estornos: {money(decimal(received - refunded))}</small></Card>
      <Card className={styles.metric}><small>Pix + cartões (líquido)</small><strong className={styles.total}>{money(decimal(digital))}</strong><small>Subtotal informativo dos meios digitais</small></Card>
    </div>
    <div className={styles.grid}>{methods.filter(row => row.label !== "Outras formas" || row.received !== BigInt(0) || row.refunded !== BigInt(0)).map(row => <Card key={row.label} className={styles.metric}><small>{row.label}</small><strong className={styles.total}>{money(decimal(row.received))}</strong>{row.refunded !== BigInt(0) && <small>Estornos: {money(decimal(row.refunded))} · Líquido: {money(decimal(row.net))}</small>}</Card>)}</div>
    <p className="muted">Somente recebimentos de vendas; abertura, sangrias e suprimentos não entram nesses totais. Pix e cartões não entram no saldo físico.</p>
  </section>;
}

function Summary({ data }: { data: CashSummary }) {
  const { caixa, resumo } = data;
  const cards: Array<[string, string | null]> = [["Saldo inicial", caixa.saldo_inicial], ["Recebimentos brutos", resumo.recebimentos], ["Estornos", resumo.estornos], ["Recebimentos líquidos", resumo.liquido], ["Sangrias", resumo.sangrias], ["Suprimentos", resumo.suprimentos], ["Dinheiro esperado", resumo.dinheiro_esperado], ...(caixa.status === "FECHADO" ? [["Dinheiro contado", caixa.dinheiro_contado], ["Diferença", caixa.diferenca]] as Array<[string, string | null]> : [])];
  return <div className={styles.stack}>
    <div className={styles.summaryHeader}><div><h2>Caixa #{caixa.id} · {caixa.status === "ABERTO" ? "Aberto" : "Fechado"}</h2><small>Abertura: {formatDateTime(caixa.aberto_em)}</small></div><div><strong>{caixa.aberto_por_nome || `Operador #${caixa.aberto_por}`}</strong><small>Responsável pela abertura</small>{caixa.fechado_em && <small>Fechado por {caixa.fechado_por_nome || `operador #${caixa.fechado_por}`} · {formatDateTime(caixa.fechado_em)}</small>}</div></div>
    <div className={styles.grid}>{cards.map(([title, value]) => <Card key={title} className={styles.metric} data-emphasis={title === "Dinheiro esperado"}><small>{title}</small><strong className={styles.total}>{money(value)}</strong></Card>)}</div>
    {caixa.motivo_diferenca && <p>Justificativa: {caixa.motivo_diferenca}</p>}
    <PaymentCards rows={data.grupos} />
    <h3>Totais por origem e forma</h3>
    {data.grupos.length ? data.grupos.map((row) => <div className={styles.line} key={groupKey(row)}><div>{labels[row.tipo]} · {origins[row.origem]}<small> · {row.metodo} · {row.quantidade} registros</small></div><strong>{money(row.valor)}</strong></div>) : <p className="muted">Nenhum movimento neste turno.</p>}
  </div>;
}

function CashForm({ mode, data, onClose }: { mode: "ABRIR" | "SANGRIA" | "SUPRIMENTO" | "FECHAR"; data?: CashSummary; onClose: () => void }) {
  const action = useAttendanceAction();
  const client = useQueryClient();
  const submitting = useRef(false);
  const completed = useRef(false);
  const { user } = useAuth();
  const scope = data && (mode === "SANGRIA" || mode === "SUPRIMENTO") ? attemptScope(user?.id, mode, data.caixa.id) : null;
  const [restored] = useState(() => readAttempt(scope, moveAttempt));
  const attemptRef = useRef<CashOpenInput | CashMoveInput | null>(restored);
  const [amount, setAmount] = useState(restored?.valor ?? "");
  const [reason, setReason] = useState(restored?.motivo ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [stale, setStale] = useState(false);
  const [attempt, setAttempt] = useState<CashOpenInput | CashMoveInput | null>(restored);
  const parsed = parsePaymentCents(amount);
  const locked = action.saving || !!attempt;
  const expected = data?.resumo.dinheiro_esperado ?? "0.00";
  const difference = parsed == null ? null : BigInt(parsed) - signedCents(expected);
  const valid = parsed != null && (mode === "ABRIR" || mode === "FECHAR" || (parsed > 0 && !!reason.trim())) && (mode !== "FECHAR" || (confirmed && (difference === BigInt(0) || !!reason.trim())));
  const title = { ABRIR: "Abrir caixa", SANGRIA: "Registrar sangria", SUPRIMENTO: "Registrar suprimento", FECHAR: "Conferir e fechar caixa" }[mode];
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || completed.current || action.saving || (!attemptRef.current && !valid)) return;
    if (mode !== "ABRIR" && (!data || !Number.isSafeInteger(data.revisao_movimentos))) {
      action.setError("Atualize o caixa antes de realizar a operação.");
      return;
    }
    submitting.current = true;
    const value = parsed == null ? "" : decimal(BigInt(parsed));
    const handleError = (cause: unknown) => {
      if (definitiveRejection(cause)) {
        if (attemptRef.current) clearAttempt(scope, attemptRef.current.chave);
        attemptRef.current = null; setAttempt(null);
        // A revisão do modal ficou obsoleta; não reenviar a partir dela.
        if (cause instanceof ApiError && cause.status === 409 && cause.code === "CASH_CONFLICT") {
          completed.current = true;
          setStale(true);
          action.setError("O caixa foi alterado. Confira os movimentos, volte e abra um novo formulário antes de confirmar outra operação.");
        }
      }
    };
    const success = (result: CashSummary) => {
      completed.current = true;
      if (attemptRef.current) clearAttempt(scope, attemptRef.current.chave);
      client.setQueryData(["attendance", "cash", "current"], result.caixa.status === "ABERTO" ? result : null);
      onClose();
    };
    const unlock = () => { submitting.current = false; };
    if (mode === "ABRIR") {
      const body = (attemptRef.current as CashOpenInput | null) ?? { chave: crypto.randomUUID(), saldo_inicial: value };
      attemptRef.current = body; setAttempt(body); void action.run(() => cashService.open(body), success, handleError).finally(unlock);
    } else if (data && mode === "FECHAR") {
      void action.run(() => cashService.close(data.caixa.id, { versao: data.caixa.versao, revisao_movimentos: data.revisao_movimentos, dinheiro_esperado: expected, dinheiro_contado: value, ...(reason.trim() ? { motivo_diferenca: reason.trim() } : {}) }), success, handleError).finally(unlock);
    } else if (data && (mode === "SANGRIA" || mode === "SUPRIMENTO")) {
      const body = (attemptRef.current as CashMoveInput | null) ?? { chave: crypto.randomUUID(), versao: data.caixa.versao, revisao_movimentos: data.revisao_movimentos, tipo: mode, valor: value, motivo: reason.trim() };
      if (!saveAttempt(scope, body)) { unlock(); action.setError("Não foi possível preservar a tentativa. Confira os movimentos antes de continuar."); return; }
      attemptRef.current = body; setAttempt(body); void action.run(() => cashService.move(data.caixa.id, body), success, handleError).finally(unlock);
    }
  }
  return <Dialog open title={title} onOpenChange={(open) => { if (!open && !locked) onClose(); }}>
    <form className={styles.form} onSubmit={submit}>
      {mode === "FECHAR" && <p>Dinheiro esperado: <strong>{money(expected)}</strong>. Se houver novos movimentos, atualize e faça a conferência novamente.</p>}
      <Field label={mode === "ABRIR" ? "Saldo inicial em dinheiro (R$)" : mode === "FECHAR" ? "Dinheiro contado (R$)" : "Valor em dinheiro (R$)"} htmlFor="cash-amount" required><Input id="cash-amount" inputMode="decimal" value={amount} maxLength={14} required disabled={locked} onChange={(e) => { setAmount(e.target.value); setConfirmed(false); }} /></Field>
      {mode !== "ABRIR" && <Field label={mode === "FECHAR" ? "Justificativa da diferença (se houver)" : "Motivo"} htmlFor="cash-reason" required={mode !== "FECHAR" || (difference !== null && difference !== BigInt(0))}><Input id="cash-reason" value={reason} maxLength={500} disabled={locked} onChange={(e) => { setReason(e.target.value); setConfirmed(false); }} /></Field>}
      {mode === "FECHAR" && <><p>Diferença: {difference == null ? "—" : money(decimal(difference))}</p><label className={styles.checkbox}><input type="checkbox" checked={confirmed} disabled={locked} onChange={(e) => setConfirmed(e.target.checked)} /> Conferi o dinheiro físico deste turno.</label></>}
      {attempt && <p className={styles.notice}>Operação sem confirmação. Repita o mesmo envio; não efetue outra movimentação física.</p>}
      <ActionError message={action.error} />
      <div className={styles.formActions}><Button type="button" variant="secondary" onClick={onClose} disabled={locked}>Voltar</Button><Button type="submit" loading={action.saving} disabled={stale || (!attempt && !valid)}>{attempt ? "Repetir confirmação" : title}</Button></div>
    </form>
  </Dialog>;
}

function ShiftDetail({ shift, onClose }: { shift: CashShift; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const detail = useQuery({ queryKey: ["attendance", "cash", "detail", shift.id], queryFn: () => cashService.detail(shift.id) });
  const movements = useQuery({ queryKey: ["attendance", "cash", "moves", shift.id, page], queryFn: () => cashService.movements(shift.id, page) });
  return <Dialog open title={`Caixa #${shift.id}`} onOpenChange={(open) => { if (!open) onClose(); }}>
    <QueryPanel pending={detail.isPending} failed={detail.isError} retry={() => void detail.refetch()}>{detail.data && <Summary data={detail.data} />}</QueryPanel>
    {shift.status === "FECHADO" && <div className={styles.stack}><PdfDownload load={() => cashService.closingPdf(shift.id)} filename={`fechamento-caixa-${shift.id}.pdf`} label="PDF de fechamento" disabled={!detail.isSuccess} /><ThermalDownload load={width => cashService.thermalPdf(shift.id, width)} filename={`caixa-${shift.id}`} disabled={!detail.isSuccess} /></div>}
    <h3>Movimentos do turno</h3>
    <QueryPanel pending={movements.isPending} failed={movements.isError} retry={() => void movements.refetch()}>
      {movements.data?.items.map((row) => <div key={row.id} className={styles.line}><div>{labels[row.tipo]} · {origins[row.origem]} · {row.metodo}<p>{formatDateTime(row.criado_em)}{row.usuario_id ? ` · ${row.usuario_nome || `Operador #${row.usuario_id}`}` : ""}{row.pedido_id ? ` · Pedido #${row.pedido_id}` : ""}</p>{row.motivo && <p>{row.motivo}</p>}{row.pedido_id && (row.pedido_subtotal != null && row.pedido_taxa_entrega != null && row.pedido_desconto != null ? <p className="muted">Produtos: {money(row.pedido_subtotal)} · Taxa de entrega: {money(row.pedido_taxa_entrega)}{signedCents(row.pedido_desconto) !== BigInt(0) && ` · Desconto: ${money(row.pedido_desconto)}`}</p> : <p className="muted">Composição histórica indisponível; total registrado preservado.</p>)}</div><strong>{money(row.valor)}</strong></div>)}
      {!movements.data?.items.length && <p>Nenhum movimento.</p>}
      <AttendancePager pagination={movements.data?.pagination} onPage={setPage} />
    </QueryPanel>
  </Dialog>;
}

function PeriodReport() {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [period, setPeriod] = useState<{ from: string; to: string } | null>(null);
  const report = useQuery({ queryKey: ["attendance", "cash", "report", period], queryFn: () => cashService.consolidated(period!.from, period!.to), enabled: !!period });
  const rows = report.data?.movimentos ?? [];
  const canExport = !!period && period.from === from && period.to === to && report.isSuccess && !report.isFetching;
  const validPeriod = !!from && !!to && from <= to && (Date.parse(to) - Date.parse(from)) / 86400000 <= 365;
  const totals = reportTotals(rows);
  const composition = compositionTotals(rows);
  const daily = summarizePeriod(rows, "day");
  const operators = summarizePeriod(rows, "operator");
  const reportCards: Array<[string, bigint]> = [["Recebimentos", totals.recebimentos], ["Estornos", totals.estornos], ["Líquido", totals.liquido], ["Líquido sem caixa", totals.semCaixa]];
  return <Card className={styles.stack}>
    <h2>Relatório de recebimentos por período</h2>
    <p className="muted">Inclui eventos registrados após a ativação do módulo, inclusive sem caixa aberto. Não é extrato bancário nem histórico retroativo.</p>
    <form className={styles.toolbar} onSubmit={(event) => { event.preventDefault(); if (!validPeriod) return; if (period?.from === from && period.to === to) void report.refetch(); else setPeriod({ from, to }); }}>
      <Field label="Data inicial" htmlFor="cash-from"><Input id="cash-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required /></Field>
      <Field label="Data final" htmlFor="cash-to"><Input id="cash-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} required /></Field>
      <Button type="submit" loading={report.isFetching} disabled={!validPeriod}>Consultar</Button>
      <CashCsvDownload enabled={canExport} rows={rows} filename={period ? `recebimentos-${period.from}-${period.to}.csv` : "recebimentos.csv"} />
      <PdfDownload disabled={!canExport} load={() => cashService.periodPdf(period!.from, period!.to)} filename={period ? `recebimentos-${period.from}-${period.to}.pdf` : "recebimentos.pdf"} />
    </form>
    {!validPeriod && <p className={styles.error}>Informe um período válido de até 366 dias.</p>}
    {!canExport && <p className="muted">Consulte o período para habilitar a exportação CSV.</p>}
    {period && report.isError && <div role="alert" className={styles.notice}><strong>Não foi possível consultar o relatório.</strong><p>{report.error instanceof ApiError ? `${report.error.code} · HTTP ${report.error.status}${report.error.requestId ? ` · Referência: ${report.error.requestId}` : ""}` : "Erro inesperado. Tente novamente."}</p><Button variant="secondary" onClick={() => void report.refetch()}>Tentar novamente</Button></div>}
    {period && !report.isError && <QueryPanel pending={report.isPending} failed={false} retry={() => void report.refetch()}>
      <p>{period.from} a {period.to} · Horário de São Paulo</p>
      <div className={styles.grid}>{reportCards.map(([label, value]) => <Card key={label} className={styles.metric}><small>{label}</small><p className={styles.total}>{money(decimal(value))}</p></Card>)}</div>
      <PaymentCards rows={rows} />
      <h3>Composição dos recebimentos líquidos</h3>
      <div className={styles.grid}>{([["Produtos e adicionais", composition.produtos], ["Taxas de entrega", composition.taxa], ["Descontos", composition.descontos], ["Sem composição conciliada", composition.semComposicao]] as Array<[string, bigint]>).map(([label, value]) => <Card key={label} className={styles.metric}><small>{label}</small><strong className={styles.total}>{money(decimal(value))}</strong></Card>)}</div>
      <p className="muted">Produtos + taxas − descontos + valores sem composição = recebimentos líquidos. A taxa não é receita adicional além do total recebido.</p>
      {([{ title: "Resumo diário", data: daily }, { title: "Resumo por operador", data: operators }]).map(section => <section key={section.title} className={styles.stack}><h3>{section.title}</h3>{section.data.map(row => <div key={row.key} className={styles.line}><div><strong>{row.label}</strong><p>Recebimentos: {money(decimal(row.recebimentos))} · Estornos: {money(decimal(row.estornos))}</p><p>Sangrias: {money(decimal(row.sangrias))} · Suprimentos: {money(decimal(row.suprimentos))}</p></div><div><small>Líquido</small><strong>{money(decimal(row.liquido))}</strong></div></div>)}{!section.data.length && <p className="muted">Sem eventos.</p>}</section>)}
      <h3>Caixas fechados no período</h3>
      <p className="muted">Turnos agrupados pela data de fechamento, inclusive os abertos em dias anteriores. O saldo físico não é somado aos recebimentos.</p>
      {report.data?.fechamentos.map(shift => <div className={styles.line} key={shift.id}><div><strong>Caixa #{shift.id}</strong><p>{shift.fechado_em ? formatDateTime(shift.fechado_em) : "—"} · {shift.fechado_por_nome || `Operador #${shift.fechado_por}`}</p><p>Inicial: {money(shift.saldo_inicial)} · Esperado: {money(shift.dinheiro_esperado)} · Contado: {money(shift.dinheiro_contado)} · Diferença: {money(shift.diferenca)}</p></div><PdfDownload load={() => cashService.closingPdf(shift.id)} filename={`fechamento-caixa-${shift.id}.pdf`} /></div>)}
      {!report.data?.fechamentos.length && <p className="muted">Nenhum fechamento neste período.</p>}
      <h3>Detalhamento de movimentos</h3>
      {!rows.length && <p>Nenhum evento registrado no período.</p>}
      <div className={styles.stack}>{rows.map((row) => <div className={styles.line} key={`${row.dia}/${groupKey(row)}/${row.vinculado}/${row.usuario_id ?? "system"}`}><div>{row.dia} · {labels[row.tipo]} · {origins[row.origem]}<p>{row.metodo} · {row.vinculado ? "Em caixa" : "Sem caixa"} · {row.quantidade} registros</p><p>{row.usuario_nome || (row.usuario_id ? `Operador #${row.usuario_id}` : "Sistema / não identificado")}</p></div><strong>{money(row.valor)}</strong></div>)}</div>
    </QueryPanel>}
  </Card>;
}

export function CashPage() {
  const { hasPermission } = useAuth();
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ mode: "ABRIR" | "SANGRIA" | "SUPRIMENTO" | "FECHAR"; data?: CashSummary } | null>(null);
  const [detail, setDetail] = useState<CashShift | null>(null);
  const current = useQuery({ queryKey: ["attendance", "cash", "current"], queryFn: cashService.current, refetchInterval: 15000 });
  const history = useQuery({ queryKey: ["attendance", "cash", "history", page], queryFn: () => cashService.history(page), refetchInterval: 15000 });
  return <div className={styles.workspace}>
    <PageHeader eyebrow="Financeiro" title="Caixa" description="Abertura, movimentos, conferência de dinheiro físico e histórico." actions={<Button variant="secondary" onClick={() => { void current.refetch(); void history.refetch(); }}>Atualizar</Button>} />
    <p className={styles.notice}>Recebimentos digitais não entram no dinheiro físico. Pagamentos sem turno aberto ficam registrados separadamente; confira os relatórios antes de fechar.</p>
    <QueryPanel pending={current.isPending} failed={current.isError} retry={() => void current.refetch()}>
      {current.data ? <Card className={styles.stack}><Summary data={current.data} /><div className={styles.actions}>
        <Button variant="secondary" onClick={() => setDetail(current.data!.caixa)}>Ver movimentos</Button>
        {hasPermission("caixa.movimentar") && <><Button variant="secondary" onClick={() => setForm({ mode: "SANGRIA", data: current.data! })}>Sangria</Button><Button variant="secondary" onClick={() => setForm({ mode: "SUPRIMENTO", data: current.data! })}>Suprimento</Button></>}
        {hasPermission("caixa.fechar") && <Button onClick={() => setForm({ mode: "FECHAR", data: current.data! })}>Fechar caixa</Button>}
      </div></Card> : <Card className={styles.stack}><EmptyState title="Nenhum caixa aberto" description="Inicie um turno com o dinheiro físico inicial." />{hasPermission("caixa.abrir") && <Button onClick={() => setForm({ mode: "ABRIR" })}>Abrir caixa</Button>}</Card>}
    </QueryPanel>
    <Card className={styles.stack}><h2>Caixas fechados</h2>
      <QueryPanel pending={history.isPending} failed={history.isError} retry={() => void history.refetch()}>
        {history.data?.items.map((shift) => <div className={styles.line} key={shift.id}><div><strong>Caixa #{shift.id}</strong><p>{formatDateTime(shift.aberto_em)} — {shift.fechado_em ? formatDateTime(shift.fechado_em) : "—"}</p><small>Abertura: {shift.aberto_por_nome || `Operador #${shift.aberto_por}`} · Fechamento: {shift.fechado_por_nome || `Operador #${shift.fechado_por}`} · Diferença: {money(shift.diferenca)}</small></div><Button variant="secondary" onClick={() => setDetail(shift)}>Ver fechamento</Button></div>)}
        {!history.data?.items.length && <p>Nenhum caixa fechado.</p>}
        <AttendancePager pagination={history.data?.pagination} onPage={setPage} />
      </QueryPanel>
    </Card>
    <PeriodReport />
    {form && <CashForm mode={form.mode} data={form.data} onClose={() => setForm(null)} />}
    {detail && <ShiftDetail shift={detail} onClose={() => setDetail(null)} />}
  </div>;
}
