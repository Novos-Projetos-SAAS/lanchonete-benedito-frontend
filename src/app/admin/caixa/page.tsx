import { PermissionBoundary } from "@/components/shared/permission-boundary";
import { CashPage } from "@/features/cash/cash-page";
export default function Page() { return <PermissionBoundary permission="caixa.listar"><CashPage /></PermissionBoundary>; }
