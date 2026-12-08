"use client";

/**
 * Лентата над редактора: състоянието, „Публикувай“ на запазената чернова (или предложение), „Откажи черновата“,
 * предишните версии с „Върни в черновата“ и прегледът за телефон и компютър.
 */
import { useEffect, useRef, useState } from "react";
import { contentAdminText as t } from "@/content/admin-content";
import { discardContent, publishDraft, restoreContent } from "@/lib/admin/content/actions";
import { Outcome, useContentAction } from "./DocForm";

export function DraftTools({ recordKey, version, hasDraft, proposal, canEdit, canPublish }: { recordKey: string; version: number; hasDraft: boolean; proposal: boolean; canEdit: boolean; canPublish: boolean }) {
  const [published, onPublish, publishing] = useContentAction(publishDraft);
  const [discarded, onDiscard, discarding] = useContentAction(discardContent);
  const hidden = (
    <>
      <input type="hidden" name="kluch" value={recordKey} />
      <input type="hidden" name="versia" value={version} />
    </>
  );
  return (
    <section className={hasDraft ? "ad-card ad-draft" : "ad-draft-idle"} aria-labelledby={hasDraft ? "draft-title" : undefined} data-draft={hasDraft || undefined}>
      {hasDraft && (
        <>
          <h2 id="draft-title" className="ad-h2">{t.bar.title}</h2>
          <p className="ad-muted">{proposal ? t.bar.proposalLead : t.bar.lead}</p>
          {canEdit && (
            <div className="ad-form-buttons">
              {canPublish && (
                <form onSubmit={onPublish}>
                  {hidden}
                  <button type="submit" className="ad-btn ad-btn-primary" disabled={publishing} aria-busy={publishing}>{t.bar.publish}</button>
                </form>
              )}
              <form onSubmit={onDiscard}>
                {hidden}
                <button type="submit" className="ad-link-btn" disabled={discarding}>{t.bar.discard}</button>
              </form>
            </div>
          )}
        </>
      )}
      <Outcome state={published} />
      <Outcome state={discarded} />
    </section>
  );
}

export interface HistoryRow {
  n: number;
  when: string;
  who: string;
}

export function History({ recordKey, version, rows, liveN, canEdit }: { recordKey: string; version: number; rows: HistoryRow[]; liveN: number | null; canEdit: boolean }) {
  const [state, onRestore, pending] = useContentAction(restoreContent);
  return (
    <section className="ad-card" aria-labelledby="history-title">
      <h2 id="history-title" className="ad-h2">{t.history.title}</h2>
      <p className="ad-muted">{t.history.lead}</p>
      {rows.length === 0 ? (
        <p className="ad-empty-line">{t.history.empty}</p>
      ) : (
        <ol className="ad-history">
          {rows.map((r) => (
            <li key={r.n}>
              <span>
                <strong>{t.history.version(r.n)}</strong> · {r.when} · {r.who}
                {r.n === liveN && <span className="ad-chip">{t.history.current}</span>}
              </span>
              {canEdit && r.n !== liveN && (
                <form onSubmit={onRestore}>
                  <input type="hidden" name="kluch" value={recordKey} />
                  <input type="hidden" name="versia" value={version} />
                  <input type="hidden" name="n" value={r.n} />
                  <button type="submit" className="ad-btn ad-btn-quiet ad-btn-small" disabled={pending}>{t.history.restore}</button>
                </form>
              )}
            </li>
          ))}
        </ol>
      )}
      <Outcome state={state} />
    </section>
  );
}

export function PreviewFrames({ src, what, hasDraft }: { src: string; what: string; hasDraft: boolean }) {
  return (
    <section className="ad-card" aria-labelledby="preview-title">
      <h2 id="preview-title" className="ad-h2">{t.preview.title}</h2>
      <p className="ad-muted">{hasDraft ? t.preview.lead : t.preview.noDraft}</p>
      <div className="ad-preview-pair">
        <figure className="ad-preview-phone">
          <figcaption className="ad-small ad-muted">{t.preview.phone}</figcaption>
          <Viewport width={390} src={src} title={t.preview.frame(what, t.preview.phone)} />
        </figure>
        <figure className="ad-preview-desktop">
          <figcaption className="ad-small ad-muted">{t.preview.desktop}</figcaption>
          <Viewport width={1440} src={src} title={t.preview.frame(what, t.preview.desktop)} />
        </figure>
      </div>
    </section>
  );
}

/** Страницата в истинската ширина (390 или 1440 px), смалена да влезе в колоната */
function Viewport({ width, src, title }: { width: number; src: string; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / width));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className="ad-preview-viewport" data-width={width} style={{ "--ad-frame-w": `${width}px`, "--ad-frame-scale": scale } as React.CSSProperties}>
      <iframe src={src} title={title} loading="lazy" />
    </div>
  );
}