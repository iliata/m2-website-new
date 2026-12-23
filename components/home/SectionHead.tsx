import Link from "next/link";
import { ArrowIcon } from "@/components/icons";

/** Заглавие на секция със „Всички …“ вдясно (общо за няколко секции от макета). */
export function SectionHead({ title, link, note }: { title: string; link?: { label: string; href: string }; note?: string }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="h2">{title}</h2>
        {note && <p className="text-small text-fg-secondary">{note}</p>}
      </div>
      {link && (
        <Link prefetch={false} href={link.href} className="lnk">
          {link.label} <ArrowIcon />
        </Link>
      )}
    </div>
  );
}
