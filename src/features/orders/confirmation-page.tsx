"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, ClipboardCopy, Home, List, Share2 } from "lucide-react";
import { Button, Card, EmptyState, PageHeader, PriceBreakdown, StatusBadge } from "@/components/ui";
import type { OrderSummary } from "@/types/domain";
import { useToast } from "@/components/ui/toast";
import { rememberRecentOrder } from "@/lib/recent-orders";
import { trackingUrl } from "@/lib/infinitepay";

const KEY = "lanchonete-benedito.order.confirmation";
export function ConfirmationPage() {
  const router = useRouter();
  const [order, setOrder] = useState<Partial<OrderSummary> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { toast } = useToast();
  // A confirmação local fica no sessionStorage; o retorno online usa o código do pedido.
  useEffect(() => {
    const codes = new URLSearchParams(window.location.search).getAll("codigo");
    const returned = codes.length === 1 ? trackingUrl(codes[0], window.location.search) : null;
    if (returned) { router.replace(returned); return; }
    let parsed: Partial<OrderSummary> | null = null;
    try { const value = sessionStorage.getItem(KEY); parsed = value ? JSON.parse(value) as Partial<OrderSummary> : null; } catch { sessionStorage.removeItem(KEY); }
    if (parsed) rememberRecentOrder(parsed);
    if (parsed?.pagamento?.fluxo === "INFINITEPAY" && parsed.codigo_acompanhamento) {
      const tracking = trackingUrl(parsed.codigo_acompanhamento);
      if (tracking) { router.replace(tracking); return; }
    }
    queueMicrotask(() => { setOrder(parsed); setLoaded(true); });
  }, [router]);
  if (!loaded) return <main className="container centered-page" id="conteudo-principal">Carregando confirmação…</main>;
  if (!order?.codigo_acompanhamento) return <main className="container centered-page" id="conteudo-principal"><EmptyState title="Nenhuma confirmação recente" description="Se você já fez um pedido, use o código recebido para acompanhar." action={<Button asChild><Link href="/acompanhar">Acompanhar pedido</Link></Button>} /></main>;
  async function copyCode() { await navigator.clipboard.writeText(order!.codigo_acompanhamento!); toast({ tone: "success", title: "Código copiado" }); }
  async function shareLink() { const url = `${window.location.origin}/acompanhar/${order!.codigo_acompanhamento}`; if (navigator.share) { try { await navigator.share({ title: "Acompanhar pedido — Lanchonete Benedito", url }); return; } catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; } } await navigator.clipboard.writeText(url); toast({ tone: "success", title: "Link copiado" }); }
  return <main className="container section confirmation-page" id="conteudo-principal"><div className="confirmation-seal"><CheckCircle2 aria-hidden /></div><PageHeader eyebrow="Pedido recebido" title="Agora é com a Lanchonete Benedito." description="A loja confirmou o recebimento. Este pedido já foi salvo em Meus pedidos neste navegador." /><Card className="confirmation-ticket"><div className="confirmation-ticket__code"><small>Código de acompanhamento</small><strong>{order.codigo_acompanhamento}</strong><Button variant="ghost" size="sm" onClick={copyCode}><ClipboardCopy aria-hidden /> Copiar código</Button></div>{order.status && <StatusBadge status={order.status} />}<PriceBreakdown lines={[{ label: "Subtotal", value: order.subtotal || "0.00" }, { label: "Entrega", value: order.taxa_entrega || "0.00" }, { label: "Total confirmado", value: order.total || "0.00", emphasis: true }]} /><div className="cluster"><Button asChild><Link href={`/acompanhar/${order.codigo_acompanhamento}`}>Acompanhar agora</Link></Button><Button variant="secondary" onClick={shareLink}><Share2 aria-hidden /> Compartilhar link</Button><Button asChild variant="ghost"><Link href="/meus-pedidos"><List aria-hidden /> Meus pedidos</Link></Button><Button asChild variant="ghost"><Link href="/"><Home aria-hidden /> Voltar ao início</Link></Button></div></Card></main>;
}

