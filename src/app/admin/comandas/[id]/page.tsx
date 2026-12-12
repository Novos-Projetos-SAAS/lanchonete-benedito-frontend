import { PermissionBoundary } from "@/components/shared/permission-boundary";
import { TabDetailPage } from "@/features/attendance/tab-detail-page";
export default function Page() { return <PermissionBoundary permission="comandas.listar"><TabDetailPage /></PermissionBoundary>; }
