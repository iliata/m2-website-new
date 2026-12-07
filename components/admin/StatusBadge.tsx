import { statusLabel } from "@/content/admin";
import type { InquiryStatus } from "@/lib/admin/types";

export function StatusBadge({ status }: { status: InquiryStatus }) {
  return (
    <span className="ad-status" data-status={status}>
      {statusLabel[status]}
    </span>
  );
}
