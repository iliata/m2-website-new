"use client";
/** „Разпечатайте“ в изгледа за шоурума: отваря печата на браузъра. На хартията го няма (styles/pages.css). */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="btn btn-p" onClick={() => window.print()}>
      {label}
    </button>
  );
}
