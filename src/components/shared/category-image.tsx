import type { ReactNode } from "react";
import { UtensilsCrossed } from "lucide-react";

export function CategoryImage({ fallback = <UtensilsCrossed aria-hidden /> }: { fallback?: ReactNode }) {
  return <span className="category-placeholder-icon" aria-hidden="true">{fallback}</span>;
}
