import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { FaqEditor, PageEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t, pageLabel } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { LEGAL_PAGES, PAGE_IDS, keys, pagePath, type FaqDoc, type PageDoc, type PageId } from "@/lib/content/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: id === "vaprosi" ? t.pages.faqTitle : (pageLabel[id as PageId] ?? t.pages.title) };
}

/** Редакторът на страница или на въпросите. Правните страници са във „Фирма и правни текстове“. */
export default async function PageEditorPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const { user, store, denied } = await requirePage("content.read", `content.page ${id}`);
  if (denied) return <Denied />;
  const back = { href: "/admin/sadarzhanie/stranitsi", label: t.pages.title };
  if (id === "vaprosi") {
    const w = await working<FaqDoc>(store, keys.faq);
    const canEdit = can(user.role, draftPermission("faq"));
    const canPublish = can(user.role, publishPermission("faq"));
    const shown = typeof query.stranitsa === "string" ? query.stranitsa : "uslugi";
    return (
      <RecordFrame store={store} recordKey={keys.faq} w={w} title={t.pages.faqTitle} lead={t.pages.faqLead} back={back} canEdit={canEdit} canPublish={canPublish} preview={{ src: `/admin/pregled-sadarzhanie?kluch=faq&stranitsa=${encodeURIComponent(shown)}`, what: t.pages.faqTitle }}>
        <FaqEditor recordKey={keys.faq} version={w.version} initial={w.doc} canEdit={canEdit} canPublish={canPublish} />
      </RecordFrame>
    );
  }
  if (!PAGE_IDS.includes(id as PageId) || LEGAL_PAGES.includes(id as PageId)) notFound();
  const pageId = id as PageId;
  const key = keys.page(pageId);
  const w = await working<PageDoc>(store, key);
  const canEdit = can(user.role, draftPermission("page"));
  const canPublish = can(user.role, publishPermission("page"));
  return (
    <RecordFrame store={store} recordKey={key} w={w} title={pageLabel[pageId]} back={back} onSite={pagePath[pageId]} canEdit={canEdit} canPublish={canPublish} preview={{ src: `/admin/pregled-sadarzhanie?kluch=${encodeURIComponent(key)}`, what: pageLabel[pageId] }}>
      <PageEditor pageId={pageId} recordKey={key} version={w.version} initial={w.doc} canEdit={canEdit} canPublish={canPublish} />
    </RecordFrame>
  );
}
