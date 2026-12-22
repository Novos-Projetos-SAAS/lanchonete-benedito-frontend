import { useState } from "react";

export function useDraftVersion(id: string, version: number | undefined, dirty: boolean) {
  const [draft, setDraft] = useState<{ id: string; version?: number }>();
  return {
    capture() {
      if (!dirty) setDraft({ id, version });
    },
    version: dirty ? (draft?.id === id ? draft.version : undefined) : version,
  };
}
