import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePage from "@/app/page";
import ArticlePage from "@/app/blog/[slug]/page";
import ContactsPage from "@/app/kontakti/page";
import ShowroomPage from "@/app/shourum/page";
import ProPage from "@/app/stranitsi/raboti-s-nas/page";
import ServicesPage from "@/app/uslugi/page";
import AboutPage from "@/app/za-nas/page";
import { Denied } from "@/components/admin/Denied";
import { DocPage } from "@/components/pages/DocPage";
import { kindOfKey, readPermission } from "@/lib/admin/content/rights";
import { requirePage } from "@/lib/admin/guard";
import { setPreviewDocs } from "@/lib/content/published";
import { FAQ_PAGES, type PageId, type PostDoc } from "@/lib/content/types";

export const metadata: Metadata = { title: "Преглед на чернова" };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const pages: Partial<Record<PageId, () => Promise<React.ReactNode> | React.ReactNode>> = {
  "za-nas": AboutPage,
  uslugi: ServicesPage,
  kontakti: ContactsPage,
  shourum: ShowroomPage,
  "raboti-s-nas": ProPage,
  "obshti-uslovia": () => <DocPage slug="obshti-uslovia" />,
  "politika-za-poveritelnost": () => <DocPage slug="politika-za-poveritelnost" />,
};

/**
 * Истинската страница на сайта с черновата върху публикуваното, само за тази заявка (нищо не се записва). Отваря се
 * в рамките за телефон и компютър в редакторите. Само за влезли служители; в продукционна версия е 404.
 */
export default async function ContentPreview({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams;
  const key = one(query.kluch);
  const kind = kindOfKey(key);
  if (!kind || kind === "seo" || kind === "redirect") notFound();
  const { store, denied } = await requirePage(readPermission(kind), `content.preview ${key}`);
  if (denied) return <Denied />;
  const record = await store.content.get(key);
  const draft = record?.draft ?? record?.published ?? null;
  if (draft !== null) setPreviewDocs({ [key]: draft });
  const rest = key.slice(key.indexOf(":") + 1);

  let view: React.ReactNode = null;
  if (kind === "home" || kind === "facts") view = await HomePage();
  else if (kind === "page" || kind === "legal") view = await pages[rest as PageId]?.();
  else if (kind === "faq") {
    const page = one(query.stranitsa) as PageId;
    view = await pages[FAQ_PAGES.includes(page) ? page : "uslugi"]?.();
  } else if (kind === "location" || kind === "visit") view = rest === "showroom" ? await ShowroomPage() : await ContactsPage();
  else if (kind === "post") {
    const slug = (draft as PostDoc | null)?.slug ?? (await import("@/lib/content/defaults")).defaultPosts().find((p) => p.id === rest)?.slug;
    if (!slug) notFound();
    view = await ArticlePage({ params: Promise.resolve({ slug }) });
  }
  if (!view) notFound();
  return <div className="ad-site-preview">{view}</div>;
}
