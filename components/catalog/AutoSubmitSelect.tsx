"use client";

/**
 * Падащ списък във GET форма: при избор формата се изпраща (адресът се сменя).
 * Без JS формата има свой бутон „Покажи“ (виж CatalogToolbar), така че работи и така.
 */
import type { SelectHTMLAttributes } from "react";

export function AutoSubmitSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className="select" onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
