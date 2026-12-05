import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { InteriorPage } from "./InteriorPage";
import { ShowroomDetails } from "./ShowroomDetails";
import { editorialHtml, pages } from "@/lib/retail-content";

const info = (slug: string) => pages.find((item) => item.slug === slug);

export function editorialMetadata(slug: string, canonical = `/${slug}`): Metadata {
  return { title: `${info(slug)?.title ?? "М2 Флорингс"} | М2 Флорингс`, alternates: { canonical } };
}

export function EditorialPage({ slug }: { slug: string }) {
  const page = info(slug);
  if (!page) notFound();
  return <InteriorPage title={slug === "kontakti" ? "Контакти" : page.title} eyebrow="М2 Флорингс">
    {slug === "kontakti" && <ShowroomDetails />}
    <div className="m2-prose" dangerouslySetInnerHTML={{ __html: editorialHtml(page.content) }} />
  </InteriorPage>;
}
