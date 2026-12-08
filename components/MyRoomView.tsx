"use client";
/**
 * „Моята стая“ (Фаза 4, решение 8): запазените продукти и картинки (от localStorage) и едно запитване за всичко.
 * Картинките се прикачат само с отметка (решение 10).
 */
import Image from "next/image";
import Link from "next/link";
import { HeartIcon } from "@/components/icons";
import { InquiryFields } from "@/components/InquiryFields";
import { inquiryText, myRoomText as t } from "@/content/my-room";
import { myRoomSteps } from "@/content/pages";
import { myRoom, useMyRoom } from "@/lib/my-room";

export function MyRoomView({ live, projectId, attachPreview = false }: { live: boolean; projectId?: string; attachPreview?: boolean }) {
  const { products, pictures } = useMyRoom();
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
          <Link href={t.empty.visualizer.href} className="btn btn-p">
            {t.empty.visualizer.label}
          </Link>
          <Link href={t.empty.catalog.href} className="btn btn-o">
            {t.empty.catalog.label}
          </Link>
        </div>
      </div>
    );

  const project = pictures.find((pic) => pic.id === projectId);
  const inquiryPictures = project ? [project] : pictures;
  const projectProducts = inquiryPictures.flatMap((pic) => pic.materials ?? [{ name: pic.floor, href: pic.floorHref }]);
  const allProducts = [
    ...(!project ? products.map((p) => ({ name: [p.name, p.colorName].filter(Boolean).join(", "), href: p.href, variantId: p.variantId })) : []),
    ...projectProducts,
  ];
  const formProducts = [...new Map(allProducts.map((p) => [p.href ?? p.name, p])).values()];

  return (
    <>
      {products.length > 0 && (
        <section aria-labelledby="ms-products" className="mt-12">
          <h2 id="ms-products" className="h2">
            {t.products}
          </h2>
          <ul className="grid-catalog mt-8 gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
            {products.map((p) => (
              <li key={p.variantId} className="flex flex-col gap-3">
                <Link href={p.href} className="zoom flex flex-col gap-3">
                  <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
                    {p.image && <Image src={p.image} alt="" fill sizes="(min-width: 700px) 25vw, 50vw" className="im object-cover" />}
                  </div>
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-small text-fg-secondary">{[p.colorName, p.price].filter(Boolean).join(" · ")}</p>
                  </div>
                </Link>
                <button type="button" className="self-start text-small text-fg-secondary underline hover:text-wine" onClick={() => myRoom.removeProduct(p.variantId)}>
                  {t.remove}
                </button>
              </li>
            ))}
          </ul>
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
                  {pic.editable && <Link prefetch={false} href={`/vizualizator?proekt=${encodeURIComponent(pic.id)}#snimka`} className="font-medium underline hover:text-wine">Отворете проекта</Link>}
                  <a href={pic.src} download={`m2-${pic.id}.jpg`} className="font-medium underline hover:text-wine">
                    {t.download}
                  </a>
                  {pic.materials?.map((material) => material.href && (
                    <Link key={material.href} href={material.href} className="underline hover:text-wine">
                      {material.name}
                    </Link>
                  ))}
                  {pic.floorHref && (
                    <Link href={pic.floorHref} className="underline hover:text-wine">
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
            <h2 id="ms-inquiry" className="h2">{project ? "Запитване за тази стая" : t.sendAll}</h2>
            <p className="text-fg-secondary">{inquiryText.lead}</p>
          </div>
          <div className="flex-[2_1_var(--m2-basis-480)]">
            <InquiryFields key={project?.id ?? "all"} source={project ? "visualizer_room" : "my_room"} room={project ? { savedRoomId: project.id, roomId: project.roomId, roomLabel: project.room } : undefined} products={formProducts} live={live} pictures={inquiryPictures.map((p) => p.src)} attachByDefault={!!project && attachPreview} />
          </div>
        </div>
      </section>
    </>
  );
}
