import { PermissionBoundary } from "@/components/shared/permission-boundary";
import { TabListPage } from "@/features/attendance/tab-list-page";
export default function Page() { return <PermissionBoundary permission="comandas.listar"><TabListPage /></PermissionBoundary>; }
