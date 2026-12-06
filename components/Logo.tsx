import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link prefetch={false} href="/" aria-label="М2 Флорингс, начало" className={`inline-flex min-h-control items-center gap-2.5 text-logo font-medium ${className}`}>
      <span aria-hidden="true" className="m2-wordmark inline-flex size-logo-mark items-center justify-center text-logo-mark font-semibold text-on-dark">
        m²
      </span>
      Флорингс
    </Link>
  );
}
