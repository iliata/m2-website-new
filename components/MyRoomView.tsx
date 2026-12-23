"use client";
/**
 * „Моят проект“ (Фаза 4, решение 8; етап Б1 на плана за доверието): продуктите по стаи и картинките от
 * визуализатора (от localStorage), връзка за споделяне, изглед за шоурума и едно запитване за всичко.
 * Картинките се прикачат само с отметка (решение 10). Без количества, калкулатор и цени.
 */
import Image from "next/image";
import Link from "next/link";
import { HeartIcon } from "@/components/icons";
import { InquiryFields } from "@/components/InquiryFields";
import { SampleCheck } from "@/components/SampleCheck";
import { inquiryText, myRoomText as t } from "@/content/my-room";
import { myRoomSteps } from "@/content/pages";
import { rooms, type RoomId } from "@/content/rooms";
import { myRoom, useMyRoom } from "@/lib/my-room";
import { groupByRoom, inquiryProducts, isRoomId, roomLabel, shareHref } from "@/lib/project/state";
import { useState } from "react";

export function MyRoomView({ live, projectId, attachPreview = false }: { live: boolean; projectId?: string; attachPreview?: boolean }) {
  const { products, pictures } = useMyRoom();
  /** съобщението след местене или махане: чете го и екранният четец */
  const [said, setSaid] = useState("");
  const [share, setShare] = useState<{ kind: "idle" } | { kind: "copied" } | { kind: "manual"; url: string }>({ kind: "idle" });
  const empty = !products.length && !pictures.length;

  if (empty)
    return (
      <div className="mr-empty">
        <div className="mr-empty-head">
          <HeartIcon className="size-icon text-wine" />
          <p className="mr-empty-title">{t.empty.title}</p>
          <p>{t.empty.text}</p>
        </div>
        <ol className="mr-empty-steps">
          {myRoomSteps.map((s, i) => (
            <li key={s.title}>
              <span className="mr-empty-no" aria-hidden="true">{i + 1}</span>
              <strong>{s.title}</strong>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
        <div className="mr-empty-actions">
          <Link prefetch={false} href={t.empty.visualizer.href} className="btn btn-p">
            {t.empty.visualizer.label}
          </Link>
          <Link prefetch={false} href={t.empty.catalog.href} className="btn btn-o">
            {t.empty.catalog.label}
          </Link>
        </div>
      </div>
    );

  const project = pictures.find((pic) => pic.id === projectId);
  const inquiryPictures = project ? [project] : pictures;
  const projectProducts = inquiryPictures.flatMap((pic) => pic.materials ?? [{ name: pic.floor, href: pic.floorHref }]);
  // едно запитване за всичко: продуктите от проекта със стаите им, после материалите от картинките (без стая)
  const allProducts = [...(!project ? inquiryProducts(products) : []), ...projectProducts];
  const formProducts = [...new Map(allProducts.map((p) => [p.href ?? p.name, p])).values()].map((p) => ({ ...p, roomLabel: "room" in p && p.room ? roomLabel(p.room) : undefined }));
  const groups = groupByRoom(products);
  const fullName = (p: (typeof products)[number]) => [p.name, p.colorName].filter(Boolean).join(", ");

  const move = (p: (typeof products)[number], value: string) => {
    const room: RoomId | undefined = isRoomId(value) ? value : undefined;
    if (myRoom.put(p, room) === "moved") setSaid(t.said.moved(fullName(p), room ? roomLabel(room) : t.noRoom));
  };
  const copyShare = async () => {
    const url = `${window.location.origin}${shareHref(products)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShare({ kind: "copied" });
    } catch {
      // без достъп до клипборда връзката се показва, за да се копира на ръка
      setShare({ kind: "manual", url });
    }
  };

  return (
    <>
      <p role="status" className="sr-only" data-project-said>{said}</p>
      {products.length > 0 && (
        <section aria-labelledby="ms-products" className="mt-12" data-project>
          <div className="pj-head">
            <h2 id="ms-products" className="h2">
              {t.products}
            </h2>
            <div className="pj-share" data-project-share>
              <button type="button" className="btn btn-o" onClick={() => void copyShare()}>
                {t.share.copy}
              </button>
              <Link href={shareHref(products, "/moyata-staya/pechat")} className="btn btn-o" prefetch={false} data-project-print>
                {t.share.print}
              </Link>
              <p className="pj-share-note">
                <span role="status">{share.kind === "copied" ? `${t.share.copied} ` : ""}</span>
                {t.share.text}
              </p>
              {share.kind === "manual" && (
                <label className="pj-share-manual text-chip">
                  {t.share.manual}
                  <input className="field" readOnly value={share.url} onFocus={(e) => e.currentTarget.select()} />
                </label>
              )}
            </div>
          </div>
          {groups.map((group) => (
            <section key={group.room ?? "none"} className="pj-group" aria-labelledby={`ms-room-${group.room ?? "none"}`} data-project-room={group.room ?? "none"}>
              <h3 id={`ms-room-${group.room ?? "none"}`} className="pj-group-title">
                {group.room ? roomLabel(group.room) : t.noRoom} <small>{t.count(group.items.length)}</small>
              </h3>
              <ul className="pj-items">
                {group.items.map((p) => (
                  <li key={p.variantId} className="pj-item" data-project-item={p.variantId}>
                    <Link prefetch={false} href={p.href} className="pj-item-photo" aria-hidden="true" tabIndex={-1}>
                      {p.image && <Image src={p.image} alt="" fill sizes="96px" className="object-cover" />}
                    </Link>
                    <div className="pj-item-text">
                      <p className="font-medium">
                        <Link prefetch={false} href={p.href} className="hover:text-wine">{fullName(p)}</Link>
                      </p>
                      {p.code && (
                        <p className="text-small text-fg-secondary">
                          {t.code} <span data-project-code>{p.code}</span>
                        </p>
                      )}
                    </div>
                    <div className="pj-item-actions">
                      <label className="pj-item-room text-small">
                        <span>{t.room}<span className="sr-only">: {fullName(p)}</span></span>
                        <select className="field" value={p.room ?? ""} onChange={(e) => move(p, e.target.value)} data-project-move>
                          {rooms.map((room) => (
                            <option key={room.id} value={room.id}>{room.label}</option>
                          ))}
                          <option value="">{t.noRoom}</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        className="pj-link"
                        aria-label={`${t.remove}: ${fullName(p)}`}
                        data-project-remove
                        onClick={() => {
                          myRoom.removeProduct(p.variantId);
                          setSaid(t.said.removed(fullName(p)));
                        }}
                      >
                        {t.remove}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      )}

      {pictures.length > 0 && (
        <section aria-labelledby="ms-pictures" className="mt-section">
          <h2 id="ms-pictures" className="h2">
            {t.pictures}
          </h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {pictures.map((pic) => (
              <li key={pic.id} className="flex flex-col gap-3">
                {/* data: адрес от браузъра — next/image не е нужен (и не може да го оптимизира) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pic.src} alt={`${pic.room}, ${pic.floor}`} className="aspect-16/10 w-full rounded-card bg-surface object-cover" />
                <div>
                  <p className="font-medium">{pic.floor}</p>
                  <p className="text-small text-fg-secondary">{pic.room}</p>
                </div>
                <div className="flex flex-wrap gap-4 text-small">
                  {pic.editable && <Link prefetch={false} href={`/vizualizator?proekt=${encodeURIComponent(pic.id)}#snimka`} className="font-medium underline hover:text-wine">{t.openProject}</Link>}
                  <a href={pic.src} download={`m2-${pic.id}.jpg`} className="font-medium underline hover:text-wine">
                    {t.download}
                  </a>
                  {pic.materials?.map((material) => material.href && (
                    <Link prefetch={false} key={material.href} href={material.href} className="underline hover:text-wine">
                      {material.name}
                    </Link>
                  ))}
                  {pic.floorHref && (
                    <Link prefetch={false} href={pic.floorHref} className="underline hover:text-wine">
                      {pic.floor.split(",")[0]}
                    </Link>
                  )}
                  <button type="button" className="text-fg-secondary underline hover:text-wine" onClick={() => {
                    myRoom.removePicture(pic.id);
                    if (pic.editable) void import("@/lib/visualizer/projects").then(({ deleteProject }) => deleteProject(pic.id)).catch(() => undefined);
                  }}>
                    {t.remove}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="zapitvane" aria-labelledby="ms-inquiry" className="mt-section scroll-mt-6">
        <div className="flex flex-wrap gap-x-16 gap-y-8 rounded-hero bg-wine-soft p-panel">
          <div className="flex flex-[1_1_var(--m2-basis-260)] flex-col gap-3">
            <h2 id="ms-inquiry" className="h2">{project ? t.sendRoom : t.sendAll}</h2>
            <p className="text-fg-secondary">{inquiryText.lead}</p>
            {!project && <SampleCheck key="sample" products={formProducts} live={live} />}
          </div>
          <div className="flex-[2_1_var(--m2-basis-480)]">
            <InquiryFields key={project?.id ?? "all"} source={project ? "visualizer_room" : "project"} room={project ? { savedRoomId: project.id, roomId: project.roomId, roomLabel: project.room } : undefined} products={formProducts} live={live} pictures={inquiryPictures.map((p) => p.src)} attachByDefault={!!project && attachPreview} />
          </div>
        </div>
      </section>
    </>
  );
}
