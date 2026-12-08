"use client";

/** Бутоните „Провери връзките“ и „Провери картата“ с резултата под тях. */
import { contentAdminText as t } from "@/content/admin-content";
import { runLinkCheck, runSitemapCheck } from "@/lib/admin/content/actions";
import { Outcome, useContentAction } from "./DocForm";

export function RunCheck({ kind }: { kind: "links" | "sitemap" }) {
  const [state, onSubmit, pending] = useContentAction(kind === "links" ? runLinkCheck : runSitemapCheck);
  return (
    <form onSubmit={onSubmit} className="ad-form-inline">
      <button type="submit" className="ad-btn ad-btn-primary" disabled={pending} aria-busy={pending}>
        {kind === "links" ? t.redirects.check : t.sitemap.run}
      </button>
      <Outcome state={state} />
    </form>
  );
}
