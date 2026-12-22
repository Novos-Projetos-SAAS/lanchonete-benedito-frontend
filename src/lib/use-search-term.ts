"use client";

import { useEffect, useState } from "react";

export function useSearchTerm(value: string) {
  const [term, setTerm] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(value), 300);
    return () => clearTimeout(timer);
  }, [value]);
  return term;
}
