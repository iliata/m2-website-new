/**
 * Рамката на редактор на запис (сървърен компонент): заглавие, състояние, кой и кога, лентата на черновата,
 * редакторът, прегледът и предишните версии.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { contentAdminText as t, docStateLabel } from "@/content/admin-content";
import { showTime } from "@/lib/admin/dates";
import type { Working } from "@/lib/admin/content/view";
import type { AdminStore } from "@/lib/admin/store/types";
import { DraftTools, History, PreviewFrames } from "./RecordTools";

export async function RecordFrame({
  store,
  recordKey,
  w,
  title,
  lead,
  back,
  onSite,
  canEdit,
  canPublish,
  preview,
  children,
}: {
  store: AdminStore;
  recordKey: string;
  w: Working<unknown>;
  title: string;
  lead?: ReactNode;
  back: { href: string; label: string };
  onSite?: string;
  canEdit: boolean;
  canPublish: boolean;
  preview?: { src: string; what: string };
  children: ReactNode;
}) {
  const staff = await store.staff.list();
  const who = (id: string | null) => staff.find((s) => s.id === id)?.name ?? "—";
  const r = w.record;
  const history = (r?.history ?? []).slice().reverse().map((h) => ({ n: h.n, when: showTime(h.at), who: who(h.by) }));
  return (
    <article className="ad-content" aria-labelledby="record-title">
      <nav aria-label="Път" className="ad-crumbs">
        <Link href={back.href} className="ad-link">← {back.label}</Link>
      </nav>
      <header className="ad-head">
        <div>
          <h1 id="record-title" className="ad-title">{title}</h1>
          {lead && <p className="ad-muted">{lead}</p>}
          <p className="ad-meta">
            <span className="ad-chip" data-state={w.state}>{docStateLabel[w.state]}</span>
            {r && <span className="ad-small ad-muted">{t.bar.updated(showTime(r.updatedAt), who(r.updatedBy))}</span>}
            {r?.publishedAt && <span className="ad-small ad-muted">{t.bar.published(showTime(r.publishedAt), who(r.publishedBy))}</span>}
            {onSite && (
              <a href={onSite} target="_blank" rel="noopener" className="ad-link">{t.onSite}</a>
            )}
          </p>
        </div>
      </header>
      <DraftTools recordKey={recordKey} version={w.version} hasDraft={!!r && r.draft !== null} proposal={w.state === "proposal"} canEdit={canEdit} canPublish={canPublish} />
      {children}
      {preview && <PreviewFrames src={preview.src} what={preview.what} hasDraft={!!r && r.draft !== null} />}
      <History recordKey={recordKey} version={w.version} rows={history} liveN={r?.published !== null && r ? (r.history.at(-1)?.n ?? null) : null} canEdit={canEdit} />
    </article>
  );
}
