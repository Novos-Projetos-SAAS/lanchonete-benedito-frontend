import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { apiErrorMessage } from "@/lib/api-errors";
import { adminService } from "@/services/admin-service";

export function useReprint() {
  const { user } = useAuth();
  const { toast } = useToast();
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => {
      if (!user) throw new Error("Sessão indisponível.");
      return adminService.requestPrint(id, user.id);
    },
    onSuccess: async (job) => {
      toast({
        tone: "success",
        title: job.idempotent_replay ? "Solicitação anterior localizada" : "2ª via enfileirada",
        description: job.idempotent_replay
          ? `Confira a impressão #${job.id} na fila. Nenhuma nova via foi gerada.`
          : undefined,
      });
      await client.invalidateQueries({ queryKey: ["print-jobs"] });
    },
    onError: (error) => toast({
      tone: "error",
      title: "Não foi possível confirmar a solicitação",
      description: apiErrorMessage(error),
    }),
  });
}
