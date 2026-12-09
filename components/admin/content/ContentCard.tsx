/**
 * Картата „Съдържание“ на таблото: чернови, предложения за собственика, насрочени статии, избрани серии, които ги
 * няма на сайта (сигнал за качество), и проблемите от последната проверка на връзките.
 */
import Link from "next/link";
import { contentAdminText as t } from "@/content/admin-content";
import { publishPermission } from "@/lib/admin/content/rights";
import { missingFeatured, postRows } from "@/lib/admin/content/view";
import { can } from "@/lib/admin/permissions";
import type { AdminStore } from "@/lib/admin/store/types";
import type { StaffUser } from "@/lib/admin/types";
import { isLive } from "@/lib/content";

export async function ContentCard({ store, user }: { store: AdminStore; user: StaffUser }) {
  const d = t.dashboard;
  let items: { label: string; href: string; alert?: boolean; kind: string; count: number }[] = [];
  let failed = false;
  try {
    const [records, posts, missing, runs] = await Promise.all([store.content.records(), postRows(store), missingFeatured(store), store.content.runs("links", 1)]);
    const withDraft = records.filter((r) => r.draft !== null);
    const proposals = withDraft.filter((r) => !can(user.role, publishPermission(r.kind)) || ["legal", "facts", "visit", "redirect"].includes(r.kind));
    const drafts = withDraft.filter((r) => !proposals.includes(r));
    const now = new Date();
    const scheduled = posts.filter((p) => p.live && !p.live.archived && !isLive(p.live, now)).length;
    const problems = runs[0]?.problems.length ?? 0;
    items = [
      { kind: "drafts", count: drafts.length, label: d.drafts(drafts.length), href: "/admin/sadarzhanie/stranitsi" },
      { kind: "proposals", count: proposals.length, label: d.proposals(proposals.length), href: proposals.some((p) => p.kind === "redirect") ? "/admin/seo/adresi" : proposals.find((p) => p.kind === "visit") ? `/admin/sadarzhanie/obekti/${proposals.find((p) => p.kind === "visit")!.key.slice("visit:".length)}/poseshtenie` : "/admin/nastroyki/firma", alert: proposals.length > 0 && user.role === "owner" },
      { kind: "scheduled", count: scheduled, label: d.scheduled(scheduled), href: "/admin/sadarzhanie/blog?pokazhi=scheduled" },
      { kind: "missing-series", count: missing.length, label: d.missingSeries(missing.length), href: "/admin/sadarzhanie/nachalna", alert: missing.length > 0 },
      { kind: "link-problems", count: problems, label: d.linkProblems(problems), href: "/admin/seo/adresi", alert: problems > 0 },
    ].filter((x) => x.count > 0 && (x.kind !== "link-problems" || can(user.role, "redirects.read")));
  } catch {
    failed = true;
  }
  return (
    <section className="ad-card" aria-labelledby="content-title" data-content-card>
      <h2 id="content-title" className="ad-h2">{d.title}</h2>
      {failed ? (
        <p className="ad-stat-fail">{t.errors.checkFailed}</p>
      ) : items.length === 0 ? (
        <p className="ad-muted">{d.allGood}</p>
      ) : (
        <ul className="ad-plain-list">
          {items.map((x) => (
            <li key={x.kind} data-kind={x.kind} data-count={x.count}>
              <Link href={x.href} className={x.alert ? "ad-link ad-alert-text" : "ad-link"}>{x.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
