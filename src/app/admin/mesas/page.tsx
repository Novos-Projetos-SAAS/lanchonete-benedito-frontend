import { PermissionBoundary } from "@/components/shared/permission-boundary";
import { TableListPage } from "@/features/attendance/table-list-page";
export default function Page() { return <PermissionBoundary permission="mesas.listar"><TableListPage /></PermissionBoundary>; }
