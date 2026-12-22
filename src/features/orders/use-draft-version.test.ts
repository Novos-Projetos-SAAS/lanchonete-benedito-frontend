import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useDraftVersion } from "./use-draft-version";

it("mantém a versão inicial diante de resposta tardia e novas edições", () => {
  const hook = renderHook(({ id, version, dirty }) => useDraftVersion(id, version, dirty),
    { initialProps: { id: "1", version: 2, dirty: false } });
  act(() => hook.result.current.capture());
  hook.rerender({ id: "1", version: 3, dirty: true });
  act(() => hook.result.current.capture());
  expect(hook.result.current.version).toBe(2);
  hook.rerender({ id: "2", version: 4, dirty: true });
  expect(hook.result.current.version).toBeUndefined();
  hook.rerender({ id: "2", version: 4, dirty: false });
  expect(hook.result.current.version).toBe(4);
});
