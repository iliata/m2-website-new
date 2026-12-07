/** Отговорът на сървърните действия на каталога към формите (грешките стоят до полето). */
import type { FieldErrors } from "./fields";

export interface CatalogActionState {
  status: "idle" | "ok" | "error" | "preview";
  message?: string;
  errors?: FieldErrors;
  /** „Друг служител промени записа“: двете стойности */
  conflict?: { mine: string; now: string };
  /** прегледът на промоцията преди потвърждение */
  preview?: { name: string; code: string; oldPrice: string; newPrice: string; firstDay: string; lastDay: string };
  at?: number;
}

export const idleCatalog: CatalogActionState = { status: "idle" };
