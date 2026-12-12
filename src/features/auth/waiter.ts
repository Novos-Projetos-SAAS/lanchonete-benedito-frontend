import type { SessionUser } from "@/types/domain";

export const waiterHome = "/admin/mesas";

export function isWaiter(user: SessionUser | null | undefined) {
  return (user?.nivel ?? user?.nivel_acesso) === "garcom";
}
