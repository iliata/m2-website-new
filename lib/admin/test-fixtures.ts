/** Малки примерни данни за тестовете на панела (измислени, като в scripts/admin-seed.ts). */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { emptyData, type LocalData } from "./store/local";
import type { StaffUser } from "./types";

export const staff: StaffUser[] = [
  { id: "u-owner", name: "Елена Примерна", email: "sobstvenik@primer.test", role: "owner", active: true },
  { id: "u-sales", name: "Мария Пробна", email: "prodazhbi@primer.test", role: "sales", active: true },
  { id: "u-editor", name: "Петър Тестов", email: "redaktor@primer.test", role: "editor", active: true },
  { id: "u-gone", name: "Спрян Служител", email: "spryan@primer.test", role: "sales", active: false },
];

export function fixtureData(): LocalData {
  return { ...emptyData(), staff };
}

export const tempStoreFile = () => path.join(mkdtempSync(path.join(tmpdir(), "m2-admin-")), "store.json");
