/**
 * Имейлите от сайта (DECISIONS.md № 36–38): най-много по веднъж на запитване, предпазителят за цени, без свободен
 * текст в копието, дневните тавани в базата, режимът за проба и адаптерът за Brevo. Журналът е истинската схема от
 * migrations/ върху node:sqlite; доставчикът е подменен. Нищо не излиза в мрежата.
 *
 * ТЕСТОВИ ДАННИ: клиентите, адресите, продуктите и кодовете са измислени.
 */
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createSqliteD1 } from "@/lib/storage/sqlite-d1";
import { customerCopy, greetingName, type CopyShowroom } from "@/lib/inquiries/customer-copy";
import type { Inquiry } from "@/lib/inquiries/types";
import { BREVO_ENDPOINT, createBrevoSender } from "./brevo";
import { readMailConfig, routeRecipient, type MailConfig } from "./config";
import { createD1MailLog } from "./d1-log";
import { dispatchInquiryMail, type DispatchDeps } from "./dispatch";
import { createFileMailLog } from "./file-log";
import { findPriceMention } from "./guard";
import { createOutboxSender, type OutboxEntry } from "./outbox";
import { staffNotification } from "./staff";
import type { MailMessage, MailSender } from "./types";

const showroom: CopyShowroom = { name: "Тестов шоурум", address: "София, бул. Тестов 1", phone: "+359 885 00 00 00", email: "shourum@primer.test" };

let n = 0;
const inquiry = (extra: Partial<Inquiry> = {}, customer: Partial<Inquiry["customer"]> = {}): Inquiry => {
  const id = `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  return {
    id,
    number: `Z-2026-${String(n).padStart(6, "0")}`,
    createdAt: "2026-12-09T09:00:00.000Z",
    updatedAt: "2026-12-09T09:00:00.000Z",
    rev: n,
    source: "product",
    locale: "bg",
    sourcePage: "/podove/laminat/test",
    pro: false,
    customer: { name: "Тест Клиент", phone: "+359885000001", email: "klient@primer.test", preferredContact: "any", ...customer },
    consent: { given: true, policyVersion: "test", timestamp: "2026-12-09T09:00:00.000Z" },
    items: [
      { productCode: "TEST-FLOOR-001", name: "Тестов ламинат Дъб", verified: true },
      { productCode: null, name: "Купете на spam.example за 9,99 €", verified: false },
    ],
    message: "Колко струва? Видях го за 24,90 € на сайта, дайте ми отстъпка до 19,90 лв. www.spam.example",
    status: "new",
    statusHistory: [{ status: "new", at: "2026-12-09T09:00:00.000Z", actor: "site" }],
    agentRefs: {},
    idempotencyKey: `mail-key-${String(n).padStart(12, "0")}`,
    ...extra,
  };
};

/** подменен доставчик: пази писмата, по желание отказва */
function fakeSender(fail = false): MailSender & { sent: MailMessage[] } {
  const sent: MailMessage[] = [];
  return {
    name: "fake",
    sent,
    async send(m) {
      if (fail) throw new Error("brevo 502 temporary");
      sent.push(m);
      return { id: `msg-${sent.length}` };
    },
  };
}

const LIVE = "https://m2-bg.com";
const STAGING = "https://m2-staging.example.workers.dev";

function setup({ origin = LIVE, allowlist = "", sender = fakeSender() as MailSender | null, config = {} as Partial<MailConfig>, now = new Date("2026-12-09T09:30:00Z") } = {}) {
  const db = createSqliteD1();
  const log = createD1MailLog(db);
  let clock = now;
  const deps: DispatchDeps = {
    log,
    sender,
    config: { ...readMailConfig({ MAIL_ALLOWLIST: allowlist }, origin), ...config },
    showroom,
    siteUrl: "https://m2-bg.com",
    productHref: (code) => (code === "TEST-FLOOR-001" ? "/podove/laminat/test" : null),
    now: () => clock,
  };
  return { db, log, deps, setNow: (d: Date) => (clock = d) };
}

describe("предпазителят за цени", () => {
  it("хваща валута, „лв“, „цена“ и ДДС", () => {
    for (const s of ["24,90 €", "12 EUR", "19,90 лв.", "15лв", "цената е", "без цена", "с ДДС", "10 BGN", "$5", "5 евро"]) expect(findPriceMention(s), s).not.toBeNull();
  });
  it("не пипа обикновени думи", () => {
    for (const s of ["оценка на помещението", "ценен съвет", "Флорингс", "Евродекор", "ламинат Дъб", "Слънчев бряг", "Z-2026-000123"]) expect(findPriceMention(s), s).toBeNull();
  });
  it("копието до клиента по всеки източник минава без находка", () => {
    for (const source of ["product", "visualizer_room", "my_room", "general", "callback", "project", "sample_check"] as const) {
      const copy = customerCopy(inquiry({ source, visitDate: "2026-12-12", preferredTime: "morning", areaM2: 24.5 }), showroom);
      expect(findPriceMention(copy.subject, copy.text, copy.html), source).toBeNull();
    }
  });
});

describe("копието до клиента: без свободен текст от клиента", () => {
  it("без съобщението, без името и кода на ненамерен продукт, без името на стаята от браузъра", () => {
    const copy = customerCopy(
      inquiry({ source: "visualizer_room", visualizer: { savedRoomId: "r1", shareUrl: null, roomType: { id: null, label: "Посетете spam.example" }, productCodesBySurface: {}, picturesAttached: 1 } }),
      showroom,
    );
    for (const body of [copy.text, copy.html]) {
      expect(body).not.toContain("spam.example");
      expect(body).not.toContain("Колко струва");
      expect(body).toContain("продукт, който ще уточним заедно");
      expect(body).toContain("Тестов ламинат Дъб");
    }
  });
  it("стая от сайта: познатото име", () => {
    const copy = customerCopy(inquiry({ source: "visualizer_room", visualizer: { savedRoomId: "r1", shareUrl: null, roomType: { id: "hol", label: "<b>измислено</b>" }, productCodesBySurface: {}, picturesAttached: 0 } }), showroom);
    expect(copy.text).toMatch(/Стая от визуализатора: \S/);
    expect(copy.text).not.toContain("измислено");
  });
  it("името влиза в поздрава само ако прилича на име", () => {
    expect(greetingName(" Мария  Иванова ")).toBe("Мария Иванова");
    expect(greetingName("Anne-Marie O'Neil")).toBe("Anne-Marie O'Neil");
    for (const bad of ["www.spam.example", "Спечелете 1000 лв", "<script>", "Иван http://x.test", "една две три четири пет", "x".repeat(61)]) expect(greetingName(bad), bad).toBe("");
    expect(customerCopy(inquiry({}, { name: "Посетете www.spam.example" }), showroom).text.startsWith("Здравейте,\n")).toBe(true);
  });
});

describe("двете писма: най-много по веднъж на запитване", () => {
  it("писмо до екипа и копие до клиента; второ извикване не праща нищо", async () => {
    const { deps } = setup();
    const sender = deps.sender as ReturnType<typeof fakeSender>;
    const inq = inquiry();
    expect(await dispatchInquiryMail(inq, deps)).toEqual([{ kind: "staff", result: "sent" }, { kind: "customer", result: "sent" }]);
    expect(await dispatchInquiryMail(inq, deps)).toEqual([{ kind: "staff", result: "duplicate" }, { kind: "customer", result: "duplicate" }]);
    expect(sender.sent).toHaveLength(2);
    const [staff, customer] = sender.sent;
    expect(staff).toMatchObject({ to: "office@m2-bg.com", from: { email: "sait@m2-bg.com" }, replyTo: { email: "klient@primer.test" }, key: `${inq.id}:staff` });
    expect(customer).toMatchObject({ to: "klient@primer.test", replyTo: { email: "office@m2-bg.com" }, key: `${inq.id}:customer` });
    const rows = await deps.log.list(inq.id);
    expect(rows.map((r) => [r.kind, r.status, r.sentTo, r.providerId])).toEqual([
      ["staff", "sent", "office@m2-bg.com", "msg-1"],
      ["customer", "sent", "klient@primer.test", "msg-2"],
    ]);
  });

  it("две едновременни извиквания за едно запитване: пак по едно писмо", async () => {
    const { deps } = setup();
    const inq = inquiry();
    await Promise.all([dispatchInquiryMail(inq, deps), dispatchInquiryMail(inq, deps), dispatchInquiryMail(inq, deps)]);
    expect((deps.sender as ReturnType<typeof fakeSender>).sent).toHaveLength(2);
  });

  it("без имейл: само писмото до екипа, а копието е отбелязано „няма имейл“", async () => {
    const { deps } = setup();
    const inq = inquiry({ source: "callback" }, { email: "" });
    expect(await dispatchInquiryMail(inq, deps)).toEqual([{ kind: "staff", result: "sent" }, { kind: "customer", result: "skipped", reason: "no_email" }]);
    expect((deps.sender as ReturnType<typeof fakeSender>).sent[0].replyTo).toBeUndefined();
  });

  it("„За професионалисти“ отива на contract@", async () => {
    const { deps } = setup();
    await dispatchInquiryMail(inquiry({ pro: true }), deps);
    expect((deps.sender as ReturnType<typeof fakeSender>).sent[0].to).toBe("contract@m2-bg.com");
  });

  it("грешка при доставчика: записана, формата не се засяга, не се праща втори път", async () => {
    const { deps } = setup({ sender: fakeSender(true) });
    const inq = inquiry();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(dispatchInquiryMail(inq, deps)).resolves.toEqual([{ kind: "staff", result: "failed" }, { kind: "customer", result: "failed" }]);
    expect((await deps.log.list(inq.id)).map((r) => [r.status, r.error])).toEqual([["failed", "brevo 502 temporary"], ["failed", "brevo 502 temporary"]]);
    expect(await dispatchInquiryMail(inq, deps)).toEqual([{ kind: "staff", result: "duplicate" }, { kind: "customer", result: "duplicate" }]);
    err.mockRestore();
  });

  it("журналът отказва: пак без грешка навън", async () => {
    const { deps } = setup();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { ...deps, log: { ...deps.log, claim: async () => { throw new Error("D1 down"); }, finish: async () => { throw new Error("D1 down"); } } };
    await expect(dispatchInquiryMail(inquiry(), broken)).resolves.toEqual([{ kind: "staff", result: "failed" }, { kind: "customer", result: "failed" }]);
    err.mockRestore();
  });

  it("без ключ (без доставчик): нищо не тръгва, в журнала пише „не е включено“", async () => {
    const { deps } = setup({ sender: null });
    const inq = inquiry();
    await dispatchInquiryMail(inq, deps);
    expect((await deps.log.list(inq.id)).map((r) => [r.status, r.reason])).toEqual([["skipped", "disabled"], ["skipped", "disabled"]]);
  });
});

describe("предпазителят спира копието, не писмото до екипа", () => {
  it("име от каталога с цена: копието е спряно, екипът получава писмото си", async () => {
    const { deps } = setup();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const inq = inquiry({ items: [{ productCode: "TEST-1", name: "Ламинат с цена 12 лв", verified: true }] });
    expect(await dispatchInquiryMail(inq, deps)).toEqual([{ kind: "staff", result: "sent" }, { kind: "customer", result: "skipped", reason: "price_guard" }]);
    expect((deps.sender as ReturnType<typeof fakeSender>).sent.map((m) => m.to)).toEqual(["office@m2-bg.com"]);
    err.mockRestore();
  });
});

describe("дневните тавани (в базата)", () => {
  it("до 3 копия на адрес за един софийски ден; на следващия ден пак може", async () => {
    const { deps, setNow } = setup();
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await dispatchInquiryMail(inquiry({}, { email: "Klient@Primer.test" }), deps))[1]);
    expect(results.map((r) => r.result)).toEqual(["sent", "sent", "sent", "skipped"]);
    expect(results[3].reason).toBe("address_limit");
    // друг адрес същия ден минава
    expect((await dispatchInquiryMail(inquiry({}, { email: "drug@primer.test" }), deps))[1].result).toBe("sent");
    // в 22:30 UTC в София вече е 10-ти
    setNow(new Date("2026-12-09T22:30:00Z"));
    expect((await dispatchInquiryMail(inquiry({}, { email: "klient@primer.test" }), deps))[1].result).toBe("sent");
    // писмата до екипа не се броят и не спират
    expect((deps.sender as ReturnType<typeof fakeSender>).sent.filter((m) => m.key.endsWith(":staff"))).toHaveLength(6);
  });

  it("общ таван за деня", async () => {
    const { deps } = setup({ config: { perDay: 2 } });
    const out = [];
    for (let i = 0; i < 3; i++) out.push((await dispatchInquiryMail(inquiry({}, { email: `k${i}@primer.test` }), deps))[1]);
    expect(out.map((r) => r.reason ?? r.result)).toEqual(["sent", "sent", "daily_limit"]);
  });

  it("неуспешните и пропуснатите копия не се броят", async () => {
    const { deps } = setup();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = { ...deps, sender: fakeSender(true) };
    for (let i = 0; i < 3; i++) await dispatchInquiryMail(inquiry({}, { email: "k@primer.test" }), failing);
    expect((await dispatchInquiryMail(inquiry({}, { email: "k@primer.test" }), deps))[1].result).toBe("sent");
    err.mockRestore();
  });

  it("таваните са в базата: нов журнал върху същата база ги помни", async () => {
    const { db, deps } = setup();
    for (let i = 0; i < 3; i++) await dispatchInquiryMail(inquiry({}, { email: "k@primer.test" }), deps);
    const fresh = { ...deps, log: createD1MailLog(db) };
    expect((await dispatchInquiryMail(inquiry({}, { email: "k@primer.test" }), fresh))[1].reason).toBe("address_limit");
  });
});

describe("режим за проба: извън https://m2-bg.com само адресите на екипа от списъка", () => {
  it("само https://m2-bg.com е на живо", () => {
    expect(readMailConfig({}, LIVE).live).toBe(true);
    expect(readMailConfig({}, "https://m2-bg.com/podove").live).toBe(true);
    for (const o of [STAGING, "http://m2-bg.com", "https://www.m2-bg.com", "https://m2-bg.com.evil.test", "http://localhost:3000", null, "не е адрес"]) expect(readMailConfig({}, o).live, String(o)).toBe(false);
  });

  it("на пробния сайт и двете писма отиват на първия адрес от списъка, с „[ПРОБА] за: …“", async () => {
    const { deps } = setup({ origin: STAGING, allowlist: "proba@primer.test, vtori@primer.test" });
    const inq = inquiry();
    await dispatchInquiryMail(inq, deps);
    const sent = (deps.sender as ReturnType<typeof fakeSender>).sent;
    expect(sent.map((m) => m.to)).toEqual(["proba@primer.test", "proba@primer.test"]);
    expect(sent[0].subject.startsWith("[ПРОБА] за: office@m2-bg.com · ")).toBe(true);
    expect(sent[1].subject.startsWith("[ПРОБА] за: klient@primer.test · ")).toBe(true);
    expect(sent.some((m) => m.to === "klient@primer.test" || m.to === "office@m2-bg.com")).toBe(false);
  });

  it("адрес от списъка получава писмото си без промяна", () => {
    const config = readMailConfig({ MAIL_ALLOWLIST: "Proba@Primer.test" }, STAGING);
    expect(routeRecipient(config, "proba@primer.test")).toEqual({ to: "proba@primer.test", test: false });
    expect(routeRecipient(config, "drug@primer.test")).toEqual({ to: "proba@primer.test", test: true });
  });

  it("пробният сайт без ключ (както е сега): нищо, причината е „не е включено“", async () => {
    const { deps } = setup({ origin: STAGING, sender: null });
    const inq = inquiry();
    await dispatchInquiryMail(inq, deps);
    expect((await deps.log.list(inq.id)).map((r) => [r.status, r.reason, r.sentTo])).toEqual([["skipped", "disabled", null], ["skipped", "disabled", null]]);
  });

  it("без списък на проба не тръгва нищо", async () => {
    const { deps } = setup({ origin: STAGING });
    const inq = inquiry();
    await dispatchInquiryMail(inq, deps);
    expect((deps.sender as ReturnType<typeof fakeSender>).sent).toHaveLength(0);
    expect((await deps.log.list(inq.id)).map((r) => r.reason)).toEqual(["test_no_allowlist", "test_no_allowlist"]);
  });

  it("на живо писмата отиват на истинските адреси, без „[ПРОБА]“", async () => {
    const { deps } = setup({ origin: LIVE, allowlist: "proba@primer.test" });
    await dispatchInquiryMail(inquiry(), deps);
    const sent = (deps.sender as ReturnType<typeof fakeSender>).sent;
    expect(sent.map((m) => m.to)).toEqual(["office@m2-bg.com", "klient@primer.test"]);
    expect(sent.every((m) => !m.subject.includes("[ПРОБА]"))).toBe(true);
  });
});

describe("писмото до екипа", () => {
  it("носи всичко за запитването; текстът от клиента е екраниран и без връзки", () => {
    const mail = staffNotification(inquiry({ source: "sample_check", visitDate: "2026-12-12" }, { name: "<b>Тест</b>" }), "https://m2-bg.com", () => "/podove/laminat/test");
    expect(mail.subject).toContain("Проверка на мостра");
    expect(mail.text).toContain("12.12.2026");
    expect(mail.text).toContain("Колко струва");
    expect(mail.html).not.toContain("<b>Тест</b>");
    expect(mail.html).toContain("&lt;b&gt;Тест&lt;/b&gt;");
    expect(mail.html).toContain('href="https://m2-bg.com/podove/laminat/test"');
    expect(mail.html.match(/href=/g)).toHaveLength(1);
  });
});

describe("настройките", () => {
  it("по подразбиране: временните адреси от решението; настройка ги сменя; невалидна се пропуска", () => {
    const d = readMailConfig({}, LIVE);
    expect([d.from.email, d.replyTo.email, d.staffTo, d.staffToPro]).toEqual(["sait@m2-bg.com", "office@m2-bg.com", "office@m2-bg.com", "contract@m2-bg.com"]);
    const c = readMailConfig({ MAIL_FROM: "izprashtach@primer.test", MAIL_STAFF_TO: "не е адрес", MAIL_ALLOWLIST: "a@primer.test; b@primer.test,bad" }, LIVE);
    expect(c.from.email).toBe("izprashtach@primer.test");
    expect(c.staffTo).toBe("office@m2-bg.com");
    expect(c.allowlist).toEqual(["a@primer.test", "b@primer.test"]);
  });
});

describe("адаптерът за Brevo (подменен fetch, без мрежа)", () => {
  const message: MailMessage = { from: { email: "sait@m2-bg.com", name: "Сайт" }, to: "proba@primer.test", replyTo: { email: "office@m2-bg.com" }, subject: "Тема", text: "текст", html: "<p>текст</p>", key: "id-1:customer" };

  it("праща с ключа в заглавие и HTML, текст и отговор в тялото", async () => {
    const calls: [string, RequestInit][] = [];
    const sender = createBrevoSender({ apiKey: "test-key-not-real", fetch: (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return new Response(JSON.stringify({ messageId: "<m1@brevo>" }), { status: 201 });
    }) as unknown as typeof fetch });
    expect(await sender.send(message)).toEqual({ id: "<m1@brevo>" });
    const [url, init] = calls[0];
    expect(url).toBe(BREVO_ENDPOINT);
    expect((init.headers as Record<string, string>)["api-key"]).toBe("test-key-not-real");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ sender: { email: "sait@m2-bg.com", name: "Сайт" }, to: [{ email: "proba@primer.test" }], replyTo: { email: "office@m2-bg.com" }, subject: "Тема", htmlContent: "<p>текст</p>", textContent: "текст", tags: ["customer"] });
    expect(String(init.body)).not.toContain("test-key-not-real");
  });

  it("отказ: грешката носи кода, не ключа и не писмото", async () => {
    const sender = createBrevoSender({ apiKey: "test-key-not-real", fetch: (async () => new Response(JSON.stringify({ code: "unauthorized", message: "Key not found test-key-not-real" }), { status: 401 })) as unknown as typeof fetch });
    const err = await sender.send(message).catch((e: Error) => e.message);
    expect(err).toBe("brevo 401 unauthorized");
  });
});

describe("местната пощенска кутия и журналът във файл", () => {
  it("пощенската кутия пише .json и .html; журналът във файл пази „най-много веднъж“", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "m2-mail-"));
    const outbox = createOutboxSender(path.join(dir, "outbox"));
    const log = createFileMailLog(path.join(dir, "mail-log.json"));
    const deps: DispatchDeps = { log, sender: outbox, config: readMailConfig({ MAIL_ALLOWLIST: "proba@primer.test" }, "http://localhost:3000"), showroom, siteUrl: "http://localhost:3000" };
    const inq = inquiry();
    await dispatchInquiryMail(inq, deps);
    await dispatchInquiryMail(inq, deps);
    const files = readdirSync(path.join(dir, "outbox")).sort();
    expect(files.filter((f) => f.endsWith(".json"))).toHaveLength(2);
    expect(files.filter((f) => f.endsWith(".html"))).toHaveLength(2);
    const entries = files.filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(path.join(dir, "outbox", f), "utf8")) as OutboxEntry);
    expect(entries.every((e) => e.to === "proba@primer.test")).toBe(true);
    const copy = entries.find((e) => e.key.endsWith(":customer"))!;
    expect(findPriceMention(copy.subject, copy.text, copy.html)).toBeNull();
    expect((await log.list(inq.id)).map((r) => r.status)).toEqual(["sent", "sent"]);
  });
});
