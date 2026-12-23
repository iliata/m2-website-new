/**
 * Проект, отворен от връзка за споделяне: само за четене. Всичко показано е от каталога (lib/project/resolve.ts);
 * нищо не се пише в браузъра на този, който гледа. Без цени и количества.
 */
import Image from "next/image";
import Link from "next/link";
import { myRoomText as t } from "@/content/my-room";
import { mainNav } from "@/content/navigation";
import type { ResolvedProject } from "@/lib/project/resolve";
import { roomLabel, SHARE_PARAM } from "@/lib/project/state";

export function SharedProject({ project, encoded }: { project: ResolvedProject; encoded: string }) {
  return (
    <section aria-labelledby="ms-shared" className="mt-12" data-project-shared>
      <div className="pj-head">
        <h2 id="ms-shared" className="h2">
          {t.products}
        </h2>
        <div className="pj-share">
          {project.count > 0 && (
            <Link href={`/moyata-staya/pechat?${SHARE_PARAM}=${encoded}`} className="btn btn-o" prefetch={false} data-project-print>
              {t.share.print}
            </Link>
          )}
          <Link href={mainNav.myRoom.href} className="btn btn-o" prefetch={false}>
            {t.shared.own}
          </Link>
        </div>
      </div>
      {project.count === 0 && <p className="mt-6 text-fg-secondary">{t.shared.empty}</p>}
      {project.missing > 0 && project.count > 0 && <p className="mt-6 text-small text-fg-secondary">{t.shared.missing(project.missing)}</p>}
      {project.groups.map((group) => (
        <section key={group.room ?? "none"} className="pj-group" aria-labelledby={`sh-room-${group.room ?? "none"}`} data-project-room={group.room ?? "none"}>
          <h3 id={`sh-room-${group.room ?? "none"}`} className="pj-group-title">
            {group.room ? roomLabel(group.room) : t.noRoom} <small>{t.count(group.items.length)}</small>
          </h3>
          <ul className="pj-items">
            {group.items.map((item) => (
              <li key={item.variantId} className="pj-item" data-project-item={item.variantId}>
                <Link prefetch={false} href={item.href} className="pj-item-photo" aria-hidden="true" tabIndex={-1}>
                  {item.image && <Image src={item.image} alt="" fill sizes="96px" className="object-cover" />}
                </Link>
                <div className="pj-item-text">
                  <p className="font-medium">
                    <Link prefetch={false} href={item.href} className="hover:text-wine">{item.name}</Link>
                  </p>
                  <p className="text-small text-fg-secondary">
                    {t.code} <span data-project-code>{item.code}</span>
                    {item.size ? ` · ${item.size}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
