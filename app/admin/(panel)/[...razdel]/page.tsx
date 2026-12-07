import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { adminText } from "@/content/admin";
import { requirePage } from "@/lib/admin/guard";
import { leafByHref } from "@/lib/admin/permissions";

/** Разделите от менюто, които още не са направени: ясно „Предстои“, не счупена страница */

type Props = { params: Promise<{ razdel: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = leafByHref(`/admin/${(await params).razdel.join("/")}`);
  return { title: found?.leaf.label ?? "Няма такава страница" };
}

export default async function Upcoming({ params }: Props) {
  const href = `/admin/${(await params).razdel.join("/")}`;
  const found = leafByHref(href);
  if (!found || found.leaf.built) notFound();
  const { user, store } = await requirePage(null, href);
  if (!found.leaf.roles.includes(user.role)) {
    await store.audit.record({ actorKind: "staff", actorId: user.id, action: "deny", entity: "permission", entityId: href, before: null, after: null, meta: { role: user.role, where: href } });
    return <Denied />;
  }
  const { section, leaf } = found;
  return (
    <section className="ad-upcoming" aria-labelledby="up-title">
      <p className="ad-muted">{section.label}</p>
      <h1 id="up-title" className="ad-title">
        {leaf.label} <span className="ad-soon">{adminText.upcoming}</span>
      </h1>
      <p className="ad-lead">{leaf.about}</p>
      <p className="ad-muted">
        {adminText.upcomingLead} {leaf.stage && adminText.upcomingWhen(leaf.stage)}
      </p>
      <Link href="/admin" className="ad-btn ad-btn-quiet">
        {adminText.upcomingBack}
      </Link>
    </section>
  );
}
