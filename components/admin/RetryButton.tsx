"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** „Опитай отново“ за брояч, който не се е заредил: презарежда данните на страницата */
export function RetryButton({ label }: { label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="ad-btn ad-btn-quiet" disabled={pending} aria-busy={pending} onClick={() => start(() => router.refresh())}>
      {label}
    </button>
  );
}
