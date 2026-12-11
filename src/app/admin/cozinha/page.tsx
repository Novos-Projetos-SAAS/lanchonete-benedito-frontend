import { PermissionBoundary } from "@/components/shared/permission-boundary";
import { KitchenPage } from "@/features/attendance/kitchen-page";
export default function Page() { return <PermissionBoundary permission="comandas.listar"><KitchenPage /></PermissionBoundary>; }
