/** Отговорът на действието за смяна на статус към формата (грешките стоят до полето). */
export interface SiteActionState {
  status: "idle" | "ok" | "error";
  message?: string;
  errors?: { status?: string; offer?: string; assignee?: string; note?: string };
  /** за да се покаже отново едно и също съобщение */
  at?: number;
}

export const siteIdle: SiteActionState = { status: "idle" };
