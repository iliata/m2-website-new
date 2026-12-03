import Link from "next/link";

/** Знакът от макета, докато не дойде официален файл (DECISIONS.md, решение 10). */
export function Logo() {
  return (
    <Link href="/" aria-label="М2 Флорингс, начало" className="inline-flex items-center gap-2.5 text-logo font-medium tracking-logo text-fg">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-logo bg-wine text-base font-semibold text-white">m²</span>
      Флорингс
    </Link>
  );
}
