import { siteStatusLabel, siteStatusTone } from "@/content/admin-agent";
import type { InquiryStatus } from "@/lib/inquiries/types";

/** Статусът на запитване от сайта (статусите на агента), със същите пет цвята като другите значки в панела */
export function SiteStatusBadge({ status }: { status: InquiryStatus }) {
  return (
    <span className="ad-status" data-status={siteStatusTone[status]} data-site-status={status}>
      {siteStatusLabel[status]}
    </span>
  );
}
