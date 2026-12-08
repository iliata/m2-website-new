import type { Metadata } from "next";
import { Denied } from "@/components/admin/Denied";
import { HomeEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { missingFeatured, working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { catalog } from "@/lib/catalog";
import type { HomeBlocks } from "@/lib/content/types";

export const metadata: Metadata = { title: t.home.title };

/** Началната страница: фиксираните блокове под първия екран, с преглед за телефон и компютър. */
export default async function HomeBlocksPage() {
  const { user, store, denied } = await requirePage("content.read", "content.home");
  if (denied) return <Denied />;
  const [w, all, missing] = await Promise.all([working<HomeBlocks>(store, "home"), catalog.listSeries(), missingFeatured(store)]);
  const series = all.map((s) => ({ slug: s.slug, name: s.name })).sort((a, b) => a.name.localeCompare(b.name, "bg"));
  // избрана серия в черновата, която я няма на сайта, също се отбелязва
  const visible = new Set(series.map((s) => s.slug));
  const gone = [...new Set([...missing, ...w.doc.offers.series.filter((s) => !visible.has(s))])];
  const canEdit = can(user.role, draftPermission("home"));
  return (
    <RecordFrame store={store} recordKey="home" w={w} title={t.home.title} lead={t.home.lead} back={{ href: "/admin", label: t.back }} onSite="/" canEdit={canEdit} canPublish={can(user.role, publishPermission("home"))} preview={{ src: "/admin/pregled-sadarzhanie?kluch=home", what: t.home.title }}>
      <HomeEditor recordKey="home" version={w.version} initial={w.doc} canEdit={canEdit} canPublish={can(user.role, publishPermission("home"))} series={series} missing={gone} />
    </RecordFrame>
  );
}
