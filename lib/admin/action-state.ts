/** Отговорът на сървърните действия на панела към формите (грешките стоят до полето). */
import type { FieldErrors } from "./inquiries/rules";

export interface ActionState {
  status: "idle" | "ok" | "error";
  /** обща грешка или потвърждение */
  message?: string;
  errors?: FieldErrors;
  /** „Друг служител промени записа“: двете стойности */
  conflict?: { mine: string; now: string };
  /** за да се покаже отново едно и също съобщение */
  at?: number;
}

export const idle: ActionState = { status: "idle" };
