import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { PageEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t, pageLabel } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { LEGAL_PAGES, keys, pagePath, type PageDoc, type PageId } from "@/lib/content/types";

export const metadata: Metadata = { title: t.firm.legalTitle };

/** Правен текст: редакторът предлага, собственикът публикува. */
export default async function LegalEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!LEGAL_PAGES.includes(id as PageId)) notFound();
  const { user, store, denied } = await requirePage("content.edit", `content.legal ${id}`);
  if (denied) return <Denied />;
  const pageId = id as PageId;
  const key = keys.page(pageId);
  const w = await working<PageDoc>(store, key);
  const canEdit = can(user.role, draftPermission("legal"));
  const canPublish = can(user.role, publishPermission("legal"));
  return (
    <RecordFrame store={store} recordKey={key} w={w} title={pageLabel[pageId]} lead={t.firm.legalLead} back={{ href: "/admin/nastroyki/firma", label: t.firm.title }} onSite={pagePath[pageId]} canEdit={canEdit} canPublish={canPublish} preview={{ src: `/admin/pregled-sadarzhanie?kluch=${encodeURIComponent(key)}`, what: pageLabel[pageId] }}>
      <PageEditor pageId={pageId} recordKey={key} version={w.version} initial={w.doc} canEdit={canEdit} canPublish={canPublish} />
    </RecordFrame>
  );
}
