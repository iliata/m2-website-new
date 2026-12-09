/**
 * „Съдържание и SEO“ в панела: чернова и публикуване до публичния слой за четене, фактите (скрит, докато не е
 * попълнен и потвърден), изключенията в работното време с управляем часовник, предишните версии, адресите на
 * статиите и пренасочванията, и правата на сървъра (редакторът не публикува пренасочване, факт или правен текст).
 * Действията минават през истинския разработчески вход и локалното хранилище във временна папка.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureData, tempStoreFile } from "../test-fixtures";

vi.mock("server-only", () => ({}));
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

const file = tempStoreFile();
process.env.ADMIN_LOCAL_STORE = file;
const path = await import("node:path");
process.env.CONTENT_DATA_FILE = path.join(path.dirname(file), "content-published.json");
process.env.REDIRECTS_DATA_FILE = path.join(path.dirname(file), "redirects-published.json");
process.env.SITE_DATA_FILE = path.join(path.dirname(file), "site-published.json");

const { createLocalStore } = await import("../store/local");
const actions = await import("./actions");
const { DEV_COOKIE } = await import("../auth/dev");
const { idleContent } = await import("./action-state");
const { can } = await import("../permissions");
const { draftPermission, publishPermission } = await import("./rights");
const content = await import("@/lib/content");
const { defaultFacts, defaultLocation, defaultPage, defaultPosts, defaultHome } = await import("@/lib/content/defaults");
const { contactPlaces } = await import("@/lib/editorial-parts");
const { localBusinessLd } = await import("@/lib/seo");
const { openStatus, sofiaMoment } = await import("@/lib/content/hours");
const { createRedirectsReader } = await import("@/lib/content/redirects-file");
const { buildRedirectTable, resolveRedirect } = await import("@/lib/content/redirect-table");
const { sitemapEntries } = await import("@/lib/content/sitemap");
const { showroomPage } = await import("@/content/pages");
const { site } = await import("@/content/site");
const { contentAdminText: t } = await import("@/content/admin-content");
import type { FactsDoc, Location, PageDoc, PostDoc } from "@/lib/content/types";

const store = createLocalStore(file);
const as = (id: string | null) => (id ? jar.set(DEV_COOKIE, id) : jar.delete(DEV_COOKIE));
const form = (o: Record<string, string | number>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, String(v));
  return f;
};
const save = async (key: string, doc: unknown, op: "draft" | "publish" = "draft") => {
  const version = (await store.content.get(key))?.version ?? 0;
  return actions.saveContent(idleContent, form({ kluch: key, versia: version, doc: JSON.stringify(doc), op }));
};
const denials = async () => (await store.audit.list({ limit: 1000 })).rows.filter((r) => r.action === "deny");

beforeEach(async () => {
  await store.replace(fixtureData());
  jar.clear();
});

describe("стойностите по подразбиране: сайтът е както преди", () => {
  it("картите в „Контакти“ са същите като от старата страница", async () => {
    const [a, b, c] = await Promise.all([content.location("showroom"), content.location("warehouse"), content.location("office")]);
    const sections = (await content.pageContent("kontakti")).sections;
    expect(content.contactPlacesFrom([a, b, c], sections)).toEqual(contactPlaces().map((p) => ({ ...p, hours: p.hours.map((h) => h.replace(/\s*-\s*/g, "–")) })));
  });
  it("LocalBusiness за шоурума е същият като преди", () => {
    expect(localBusinessLd(defaultLocation("showroom"))).toEqual(localBusinessLd());
    expect(localBusinessLd().openingHoursSpecification).toEqual([
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "18:30" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Saturday"], opens: "10:00", closes: "16:00" },
    ]);
    expect(localBusinessLd().address).toEqual({ "@type": "PostalAddress", streetAddress: site.showroom.address, addressLocality: site.showroom.city, addressCountry: "BG" });
  });
  it("34-те статии са внесени без промяна", async () => {
    expect(defaultPosts()).toHaveLength(34);
    expect((await content.livePosts(new Date("2030-01-01"))).map((p) => p.slug)).toEqual(defaultPosts().map((p) => p.slug));
  });
  it("внасянето не презаписва вече публикуваното", async () => {
    as("u-owner");
    await save("page:za-nas", { ...defaultPage("za-nas"), label: "Нов надпис" }, "publish");
    const added = await store.content.importPublished([{ key: "page:za-nas", kind: "page", doc: defaultPage("za-nas") }, { key: "faq", kind: "faq", doc: { items: [] } }], { kind: "system", id: "test" });
    expect(added).toBe(1);
    expect((await content.pageContent("za-nas")).label).toBe("Нов надпис");
  });
});

describe("фирмените факти: скрит, докато не е попълнен и потвърден", () => {
  const facts = (value: string, confirmed: boolean): FactsDoc => ({ items: defaultFacts().items.map((f) => (f.id === "founded" ? { ...f, value, confirmed } : f)) });
  it("непопълнен факт не се вижда", async () => {
    expect(await content.shownFacts()).toEqual([]);
  });
  it("потвърждение без стойност е грешка", async () => {
    as("u-owner");
    const res = await save("facts", facts("", true), "publish");
    expect(res.status).toBe("error");
    expect(res.errors?.["founded.value"]).toBeTruthy();
  });
  it("попълнен, но непотвърден: скрит; попълнен и потвърден: видим", async () => {
    as("u-owner");
    expect((await save("facts", facts("2004", false), "publish")).status).toBe("ok");
    expect(await content.shownFacts()).toEqual([]);
    expect((await save("facts", facts("2004", true), "publish")).status).toBe("ok");
    expect(await content.shownFacts()).toEqual([{ id: "founded", label: "на пазара от", value: "2004" }]);
  });
  it("редакторът предлага факт, но публикуването е отказано от сървъра и е в журнала", async () => {
    as("u-editor");
    const res = await save("facts", facts("2004", true), "publish");
    expect(res.status).toBe("error");
    expect(await content.shownFacts()).toEqual([]);
    expect((await store.content.get("facts"))?.draft).toBeTruthy();
    expect((await denials()).some((d) => d.entityId === "facts.publish")).toBe(true);
    // и прякото „Публикувай“ на черновата
    const direct = await actions.publishDraft(idleContent, form({ kluch: "facts", versia: (await store.content.get("facts"))!.version }));
    expect(direct.status).toBe("error");
    expect(await content.shownFacts()).toEqual([]);
    // собственикът я публикува
    as("u-owner");
    expect((await actions.publishDraft(idleContent, form({ kluch: "facts", versia: (await store.content.get("facts"))!.version }))).status).toBe("ok");
    expect(await content.shownFacts()).toHaveLength(1);
  });
});

describe("„Как да ни намерите“: предлага редакторът, публикува собственикът, скрито докато не е потвърдено", () => {
  const visit = (over: Record<string, unknown> = {}) => ({
    entrance: { text: "", confirmed: false },
    parking: { text: "", confirmed: false },
    route: { text: "", confirmed: false },
    photos: [],
    photosConfirmed: false,
    ...over,
  });
  it("по подразбиране няма нищо за показване", async () => {
    expect(await content.visitInfo("showroom")).toEqual({ notes: [], photos: [] });
  });
  it("потвърждение без текст или без снимки е грешка до полето", async () => {
    as("u-owner");
    const res = await save("visit:showroom", visit({ parking: { text: "", confirmed: true }, photosConfirmed: true }), "publish");
    expect(res.status).toBe("error");
    expect(res.errors?.["parking.text"]).toBeTruthy();
    expect(res.errors?.photosConfirmed).toBeTruthy();
  });
  it("снимка без описание се отказва", async () => {
    as("u-owner");
    const res = await save("visit:showroom", visit({ photos: [{ src: "/img/proba.webp", alt: "" }] }), "publish");
    expect(res.status).toBe("error");
    expect(res.errors?.["photos.0.alt"]).toBeTruthy();
  });
  it("редакторът предлага, публикуването му е отказано; собственикът публикува и сайтът го показва", async () => {
    as("u-editor");
    const doc = visit({ parking: { text: "Проба: паркинг пред входа", confirmed: true } });
    expect((await save("visit:showroom", doc, "publish")).status).toBe("error");
    expect(await content.visitInfo("showroom")).toEqual({ notes: [], photos: [] });
    expect((await denials()).some((d) => d.entityId === "facts.publish")).toBe(true);
    expect((await save("visit:showroom", doc)).status).toBe("ok");
    as("u-owner");
    expect((await actions.publishDraft(idleContent, form({ kluch: "visit:showroom", versia: (await store.content.get("visit:showroom"))!.version }))).status).toBe("ok");
    expect(await content.visitInfo("showroom")).toEqual({ notes: [{ id: "parking", text: "Проба: паркинг пред входа" }], photos: [] });
  });
  it("непознат обект се отказва", async () => {
    as("u-owner");
    expect((await save("visit:nyama", visit(), "publish")).status).toBe("error");
  });
});

describe("работното време: изключението заменя графика и надписът на сайта го следва", () => {
  const thursdayNoon = new Date("2026-12-24T10:00:00Z"); // четвъртък, 12:00 в София
  it("публикувано изключение „затворено“ сменя надписа за този ден", async () => {
    as("u-editor");
    const loc = defaultLocation("showroom");
    const before = await content.hoursView("showroom", thursdayNoon);
    expect(openStatus(before.loc.week, before.client ?? [], sofiaMoment(thursdayNoon), showroomPage.status)!.open).toBe(true);
    const res = await save("location:showroom", { ...loc, exceptions: [{ date: "2026-12-24", closed: true, open: null, close: null, note: "Бъдни вечер" }] }, "publish");
    expect(res.status).toBe("ok");
    const after = await content.hoursView("showroom", thursdayNoon);
    // браузърът получава изключението, а редът е в работното време на сайта
    expect(after.client).toEqual([{ date: "2026-12-24", closed: true, open: null, close: null }]);
    expect(after.extra).toEqual([{ days: "24 декември", time: "почивен ден" }]);
    const status = openStatus(after.loc.week, after.client ?? [], sofiaMoment(thursdayNoon), showroomPage.status)!;
    expect(status.open).toBe(false);
    expect(status.exception).toBe(true);
    // седмичният график е непроменен
    expect(after.rows).toEqual(before.rows);
  });
  it("чернова на изключение не стига до сайта", async () => {
    as("u-editor");
    await save("location:showroom", { ...defaultLocation("showroom"), exceptions: [{ date: "2026-12-24", closed: true, open: null, close: null, note: "" }] });
    expect((await content.hoursView("showroom", thursdayNoon)).client).toBeUndefined();
  });
  it("грешни часове се отказват до полето", async () => {
    as("u-editor");
    const loc: Location = defaultLocation("showroom");
    const res = await save("location:showroom", { ...loc, week: loc.week.map((d, i) => (i === 1 ? { open: "18:00", close: "09:00" } : d)) });
    expect(res.errors?.["week.1.close"]).toBeTruthy();
  });
});

describe("страница, въпрос и начална страница: публикуваното се вижда, черновата не", () => {
  it("страница: чернова → без промяна; публикуване → на сайта; „Върни“ → в черновата", async () => {
    as("u-editor");
    const page = defaultPage("za-nas");
    await save("page:za-nas", { ...page, label: "Чернова" });
    expect((await content.pageContent("za-nas")).label).toBe(page.label);
    expect((await save("page:za-nas", { ...page, label: "Първа" }, "publish")).status).toBe("ok");
    expect((await content.pageContent("za-nas")).label).toBe("Първа");
    await save("page:za-nas", { ...page, label: "Втора" }, "publish");
    const rec = (await store.content.get("page:za-nas"))!;
    expect(rec.history.map((h) => h.n)).toEqual([1, 2]);
    const restored = await actions.restoreContent(idleContent, form({ kluch: "page:za-nas", versia: rec.version, n: 1 }));
    expect(restored.status).toBe("ok");
    expect((await content.pageContent("za-nas")).label).toBe("Втора");
    expect(((await store.content.get("page:za-nas"))!.draft as PageDoc).label).toBe("Първа");
    await actions.publishDraft(idleContent, form({ kluch: "page:za-nas", versia: (await store.content.get("page:za-nas"))!.version }));
    expect((await content.pageContent("za-nas")).label).toBe("Първа");
  });
  it("въпрос: нов въпрос на „Шоурум“", async () => {
    as("u-editor");
    const doc = { items: [{ id: "", page: "shourum", q: "Има ли паркинг?", a: "<p>Да, пред шоурума.</p>" }] };
    await save("faq", doc);
    expect(await content.faqFor("shourum")).toEqual([]);
    await save("faq", doc, "publish");
    expect(await content.faqFor("shourum")).toEqual([{ id: "shourum-1", page: "shourum", q: "Има ли паркинг?", a: "<p>Да, пред шоурума.</p>" }]);
  });
  it("начална страница: празен банер е скрит, попълненият се показва; HTML с <script> се чисти", async () => {
    as("u-editor");
    const home = defaultHome();
    expect(content.blockFilled("banner", (await content.homeContent()).banner)).toBe(false);
    const partial = await save("home", { ...home, banner: { ...home.banner, title: ["Само заглавие"] } }, "publish");
    expect(partial.status).toBe("error");
    const ok = await save("home", { ...home, banner: { label: "", title: ["Зимни дни"], text: "Елате в шоурума.", image: { src: "/img/og-home.jpg", alt: "Шоурумът" }, action: { label: "Към шоурума", href: "/shourum" } } }, "publish");
    expect(ok.status).toBe("ok");
    expect(content.blockFilled("banner", (await content.homeContent()).banner)).toBe(true);
    const external = await save("home", { ...home, try: { ...home.try, action: { label: "Навън", href: "https://example.com" } } });
    expect(external.errors?.["try.action.href"]).toBeTruthy();
  });
  it("избрана серия, която я няма на сайта, се отказва", async () => {
    as("u-editor");
    const home = defaultHome();
    const res = await save("home", { ...home, offers: { ...home.offers, series: ["nyama-takava-seriya"] } });
    expect(res.errors?.["offers.series"]).toBeTruthy();
  });
});

describe("блог: насрочване, адрес и пренасочване", () => {
  // внесените статии нямат описание на снимката; при редакция то става задължително
  const post = (): PostDoc => ({ ...defaultPosts()[0], imageAlt: "Под в хол" });
  it("насрочена статия не е на сайта и в картата, докато не дойде часът", async () => {
    as("u-editor");
    const fresh = { ...post(), id: "n-test1", slug: "nova-statiya", title: "Нова статия", publishDate: "2027-01-10", publishTime: "09:00" };
    const r1 = await save("post:n-test1", fresh, "publish");
    expect(r1.status, JSON.stringify(r1)).toBe("ok");
    expect(await content.postBySlug("nova-statiya", new Date("2027-01-10T06:59:00Z"))).toBeNull();
    expect(await content.postBySlug("nova-statiya", new Date("2027-01-10T07:00:00Z"))).not.toBeNull();
    expect((await sitemapEntries(new Date("2027-01-09T00:00:00Z"))).some((e) => e.path === "/blog/nova-statiya")).toBe(false);
    expect((await sitemapEntries(new Date("2027-01-11T00:00:00Z"))).some((e) => e.path === "/blog/nova-statiya")).toBe(true);
  });
  it("адрес, който вече има друга статия, се отказва", async () => {
    as("u-editor");
    const res = await save("post:n-test2", { ...post(), id: "n-test2", slug: defaultPosts()[1].slug, publishDate: "2026-01-01", publishTime: "08:00" });
    expect(res.errors?.slug).toBeTruthy();
  });
  it("смяна на адреса: редакторът получава отказ и предложение; собственикът публикува и двете", async () => {
    const p = post();
    const changed = { ...p, slug: `${p.slug}-nov`, publishDate: p.publishAt.slice(0, 10), publishTime: "08:00" };
    as("u-editor");
    const res = await save(`post:${p.id}`, changed, "publish");
    expect(res.message, JSON.stringify(res)).toBe(t.errors.redirectNeedsOwner);
    expect(await content.postBySlug(p.slug)).not.toBeNull();
    expect((await store.content.get(`redirect:/blog/${p.slug}`))?.draft).toBeTruthy();
    expect((await store.content.publishedRedirects()).redirects).toEqual([]);
    as("u-owner");
    const okRes = await save(`post:${p.id}`, changed, "publish");
    expect(okRes.status).toBe("ok");
    expect(await content.postBySlug(changed.slug)).not.toBeNull();
    expect(await content.postBySlug(p.slug)).toBeNull();
    const published = await createRedirectsReader()();
    const table = buildRedirectTable([], published.items);
    expect(resolveRedirect(table, `/blog/${p.slug}`)).toBe(`/blog/${changed.slug}`);
  });
});

describe("правата на сървъра", () => {
  it("редакторът не публикува пренасочване: отказ от сървъра, само предложение", async () => {
    as("u-editor");
    const key = "redirect:/bg/1/staro.htm";
    const res = await save(key, { from: "/bg/1/staro.htm", to: "/uslugi", decision: "" }, "publish");
    expect(res.status).toBe("error");
    expect((await store.content.publishedRedirects()).redirects).toEqual([]);
    expect((await store.content.get(key))?.draft).toBeTruthy();
    const direct = await actions.publishDraft(idleContent, form({ kluch: key, versia: (await store.content.get(key))!.version }));
    expect(direct.status).toBe("error");
    expect((await store.content.publishedRedirects()).redirects).toEqual([]);
    expect((await denials()).filter((d) => d.entityId === "redirects.publish").length).toBeGreaterThanOrEqual(2);
    as("u-owner");
    expect((await actions.publishDraft(idleContent, form({ kluch: key, versia: (await store.content.get(key))!.version }))).status).toBe("ok");
    expect((await store.content.publishedRedirects()).redirects).toEqual([{ from: "/bg/1/staro.htm", to: "/uslugi", decision: "" }]);
  });
  it("пренасочване към несъществуваща страница се отказва", async () => {
    as("u-owner");
    const res = await save("redirect:/bg/1/staro.htm", { from: "/bg/1/staro.htm", to: "/nyama-takava", decision: "" }, "publish");
    expect(res.errors?.to).toBeTruthy();
  });
  it("редакторът не публикува правен текст", async () => {
    as("u-editor");
    const res = await save("page:obshti-uslovia", { ...defaultPage("obshti-uslovia"), title: ["Друго заглавие"] }, "publish");
    expect(res.status).toBe("error");
    expect((await content.pageContent("obshti-uslovia")).title).toEqual(defaultPage("obshti-uslovia").title);
  });
  it("продажбите само четат: не могат да запазят чернова", async () => {
    as("u-sales");
    const res = await save("page:za-nas", { ...defaultPage("za-nas"), label: "x" });
    expect(res.status).toBe("error");
    expect(await store.content.get("page:za-nas")).toBeNull();
  });
  it("непознат ключ се отказва", async () => {
    as("u-owner");
    expect((await save("page:nyama", {})).status).toBe("error");
    expect((await save("seo:/nyama-takava", { title: "", description: "" })).status).toBe("error");
  });
  it("таблицата на правата", () => {
    expect(can("editor", publishPermission("page"))).toBe(true);
    expect(can("editor", publishPermission("faq"))).toBe(true);
    expect(can("editor", publishPermission("post"))).toBe(true);
    expect(can("editor", publishPermission("location"))).toBe(true);
    expect(can("editor", publishPermission("seo"))).toBe(true);
    expect(can("editor", publishPermission("home"))).toBe(true);
    expect(can("editor", publishPermission("redirect"))).toBe(false);
    expect(can("editor", publishPermission("facts"))).toBe(false);
    expect(can("editor", publishPermission("legal"))).toBe(false);
    expect(can("editor", draftPermission("redirect"))).toBe(true);
    for (const k of ["home", "page", "legal", "faq", "post", "location", "facts", "seo", "redirect"] as const) {
      expect(can("sales", draftPermission(k))).toBe(false);
      expect(can("owner", publishPermission(k))).toBe(true);
    }
  });
  it("всяка промяна е в журнала", async () => {
    as("u-editor");
    await save("page:uslugi", { ...defaultPage("uslugi"), label: "Журнал" }, "publish");
    const rows = (await store.audit.list({ entity: "content" })).rows;
    expect(rows.map((r) => (r.meta as { op: string }).op).sort()).toEqual(["draft", "publish"]);
    expect(rows.every((r) => r.actorId === "u-editor")).toBe(true);
  });
  it("конфликт: остаряла версия не презаписва", async () => {
    as("u-editor");
    await save("page:za-nas", { ...defaultPage("za-nas"), label: "А" });
    const res = await actions.saveContent(idleContent, form({ kluch: "page:za-nas", versia: 0, doc: JSON.stringify({ ...defaultPage("za-nas"), label: "Б" }), op: "draft" }));
    expect(res.conflict).toBe(true);
  });
});

describe("SEO по адрес", () => {
  it("празно поле наследява подразбиращото се", async () => {
    as("u-editor");
    expect((await save("seo:/uslugi", { title: "Монтаж на подове | М2", description: "" }, "publish")).status).toBe("ok");
    expect(await content.seoOverride("/uslugi")).toEqual({ title: "Монтаж на подове | М2" });
    const { pageMetadata } = await import("@/lib/content/seo");
    const meta = await pageMetadata("/uslugi");
    expect(meta.title).toBe("Монтаж на подове | М2");
    expect(meta.description).toBeTruthy();
  });
});
