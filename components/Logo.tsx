import Link from "next/link";

/** Знакът от макета, докато не дойде официален файл (DECISIONS.md, решение 10). Цветът на думата се наследява. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="М2 Флорингс, начало" className={`inline-flex min-h-control items-center gap-2.5 text-logo font-medium ${className}`}>
      <span aria-hidden="true" className="inline-flex size-logo-mark items-center justify-center rounded-logo bg-wine text-logo-mark font-semibold text-on-dark">
        m²
      </span>
      Флорингс
    </Link>
  );
}
