"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";
import { resolveCategoryImage } from "@/lib/category-images";

interface CategoryImageProps {
  name?: unknown;
  slug?: unknown;
  all?: boolean;
  fallback?: ReactNode;
}

export function CategoryImage({ name, slug, all = false, fallback = <UtensilsCrossed aria-hidden /> }: CategoryImageProps) {
  const src = resolveCategoryImage({ name, slug, all });
  const [failedSource, setFailedSource] = useState<string | null>(null);

  return (
    <span className="category-art" aria-hidden="true">
      {src && src !== failedSource
        ? <Image src={src} alt="" width={96} height={96} sizes="(max-width: 767px) 60px, 72px" onError={() => setFailedSource(src)} />
        : fallback}
    </span>
  );
}
