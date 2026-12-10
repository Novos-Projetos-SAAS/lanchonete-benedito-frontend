import Image from "next/image";
import Link from "next/link";
import { STORE_MARK, STORE_NAME } from "@/lib/brand";

export function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand-mark" href={href} aria-label={STORE_NAME}>
      <span className="brand-mark__icon" aria-hidden="true" style={{ background: "#080812" }}>
        <Image src={STORE_MARK} width={48} height={48} alt="" unoptimized style={{ width: "100%", height: "100%", borderRadius: "inherit", objectFit: "contain" }} />
      </span>
      <span>
        <strong>{STORE_NAME}</strong>
      </span>
    </Link>
  );
}
