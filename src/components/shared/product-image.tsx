"use client";

/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { resolveProductImage } from "@/lib/product-images";
import type { Product } from "@/types/domain";

interface ProductImageProps {
  product: Product;
  sizes: string;
  priority?: boolean;
  largePlaceholder?: boolean;
  fill?: boolean;
}

export function ProductImage({ product, sizes, priority = false, largePlaceholder = false, fill = true }: ProductImageProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const source = resolveProductImage(product);
  const markFailed = () => setFailedSource(source);

  if (!source || source === failedSource) {
    return <div className={`product-placeholder${largePlaceholder ? " product-placeholder--large" : ""}`}><ImageOff aria-hidden /><span>Imagem em breve</span></div>;
  }

  if (source.startsWith("/")) {
    return fill
      ? <Image src={source} alt={product.nome} fill sizes={sizes} priority={priority} onError={markFailed} />
      : <Image src={source} alt={product.nome} width={900} height={900} sizes={sizes} priority={priority} onError={markFailed} />;
  }

  return <img src={source} alt={product.nome} width={900} height={900} loading={priority ? "eager" : "lazy"} onError={markFailed} />;
}

