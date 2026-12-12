"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { Button, Dialog } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { attendanceService } from "@/services/attendance-service";
import type { KitchenPrintStatus } from "@/types/attendance";
import { ActionError, useAttendanceAction } from "./attendance-shared";
import styles from "./attendance-styles";

const printLabels: Record<KitchenPrintStatus, string> = {
  NAO_SOLICITADA: "Pedido não impresso",
  DISPENSADA: "Impressão dispensada",
  NA_FILA: "Na fila de impressão",
  IMPRIMINDO: "Imprimindo na cozinha",
  IMPRESSO: "Pedido impresso na cozinha",
  FALHOU: "Falha na impressão",
  ERRO_RETENTATIVA: "Erro na impressora · aguardando nova tentativa",
  SEM_CONFIRMACAO: "Impressão sem confirmação",
};

export function KitchenPrintTag({ status = "NAO_SOLICITADA" }: { status?: KitchenPrintStatus }) {
  return <span className={styles.stateTag} data-print-state={status}>{printLabels[status]}</span>;
}

export function KitchenPrintDialog({ tabId, orderId, justSent, onClose }: {
  tabId: string;
  orderId: string;
  justSent: boolean;
  onClose: () => void;
}) {
  const action = useAttendanceAction();
  const { toast } = useToast();
  const [selected, setSelected] = useState<boolean | null>(null);

  function choose(imprimir: boolean) {
    setSelected(imprimir);
    void action.run(() => attendanceService.chooseKitchenPrint(tabId, orderId, imprimir), (result) => {
      toast({ tone: "success", title: printLabels[result.impressao_cozinha] });
      onClose();
    });
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !action.saving) onClose(); }}
    title={justSent ? "Pedido enviado à cozinha" : "Impressão na cozinha"}
    description={`Deseja imprimir o pedido #${orderId} na cozinha?`}
    footer={<>
      <Button type="button" variant="secondary" loading={action.saving && selected === false}
        disabled={action.saving} onClick={() => choose(false)}>Não imprimir</Button>
      <Button type="button" loading={action.saving && selected === true} disabled={action.saving}
        onClick={() => choose(true)}><Printer aria-hidden /> Imprimir na cozinha</Button>
    </>}>
    <ActionError message={action.error} />
  </Dialog>;
}
