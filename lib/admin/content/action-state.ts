/** Отговорът на сървърните действия за съдържанието към формите (грешките стоят до полето по пътя му). */
export interface ContentActionState {
  status: "idle" | "ok" | "error";
  message?: string;
  errors?: Record<string, string>;
  /** записът е сменен от друг служител междувременно */
  conflict?: boolean;
  at?: number;
}

export const idleContent: ContentActionState = { status: "idle" };
