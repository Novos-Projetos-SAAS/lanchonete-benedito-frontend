"use client";

import { PermissionBoundary } from "@/components/shared/permission-boundary";
import { ResourcePage, resourceConfigs } from "@/features/admin/resource-page";

export default function Page() {
  return (
    <PermissionBoundary permission="paes.listar">
      <ResourcePage config={resourceConfigs["tipos-pao"]} />
    </PermissionBoundary>
  );
}
