import Link from "next/link";

export function BrandMark({ compact = false, href = "/" }: { compact?: boolean; href?: string }) {
  return (
    <Link className="brand-mark" href={href} aria-label="Lanchonete Benedito">
      <span className="brand-mark__icon" aria-hidden="true">B.</span>
      <span>
        <strong>{compact ? "Benedito" : "Lanchonete Benedito"}</strong>
      </span>
    </Link>
  );
}
