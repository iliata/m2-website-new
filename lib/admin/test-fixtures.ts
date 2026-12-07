/** Малки примерни данни за тестовете на панела (измислени, като в scripts/admin-seed.ts). */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { emptyData, type LocalData } from "./store/local";
import type { Inquiry, StaffUser } from "./types";

export const staff: StaffUser[] = [
  { id: "u-owner", name: "Елена Примерна", email: "sobstvenik@primer.test", role: "owner", active: true },
  { id: "u-sales", name: "Мария Пробна", email: "prodazhbi@primer.test", role: "sales", active: true },
  { id: "u-editor", name: "Петър Тестов", email: "redaktor@primer.test", role: "editor", active: true },
  { id: "u-gone", name: "Спрян Служител", email: "spryan@primer.test", role: "sales", active: false },
];

export function inquiry(over: Partial<Inquiry> = {}): Inquiry {
  return {
    id: "inq-1",
    number: "Z-2026-000001",
    type: "room",
    status: "new",
    createdAt: "2026-12-07T08:00:00.000Z",
    updatedAt: "2026-12-07T08:00:00.000Z",
    source: { page: "/moyata-staya", label: "Моята стая" },
    assigneeId: null,
    nextContactOn: null,
    result: null,
    dropReason: null,
    roomImage: "/img/staya/hol-shiroka.webp",
    roomImageExpired: false,
    contact: { name: "Иван Пробов", phone: "+359 000 000 101", email: "klient101@primer.test", message: "Здравейте", preferredTime: null },
    version: 1,
    ...over,
  };
}

export function fixtureData(): LocalData {
  return {
    ...emptyData(),
    staff,
    inquiries: [
      inquiry(),
      inquiry({ id: "inq-2", number: "Z-2026-000002", type: "product", status: "in_progress", assigneeId: "u-sales" }),
      inquiry({ id: "inq-3", number: "Z-2026-000003", type: "callback", status: "closed", assigneeId: "u-sales", result: { kind: "sale", note: null } }),
    ],
    items: [
      { id: "inq-1-i1", inquiryId: "inq-1", surface: "floor", variantId: "item-1", code: "0001234567890123456", name: "Примерен под", size: "1200 × 190 мм", href: null, archived: false },
    ],
    prices: [{ itemId: "inq-1-i1", inquiryId: "inq-1", amount: 24.9, currency: "EUR", unit: "м²", oldAmount: null }],
    lastNumber: 3,
  };
}

export const tempStoreFile = () => path.join(mkdtempSync(path.join(tmpdir(), "m2-admin-")), "store.json");
