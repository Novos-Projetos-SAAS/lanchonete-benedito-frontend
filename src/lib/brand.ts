export const STORE_NAME = "Castro Pires";
export const STORE_MARK = "/icons/cp-mark.png";

export function storefrontName(name?: string | null) {
  const trimmed = name?.trim();
  return !trimmed || trimmed.toLowerCase() === "lanchonete benedito" ? STORE_NAME : trimmed;
}
