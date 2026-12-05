import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { posts, editorialHtml } from "@/lib/retail-content";

type Props = { params: Promise<{ slug: string }> };
const getPost = (slug: string) => posts.find((post) => post.slug === slug);

export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) notFound();
  return { title: `${post.title} | М2 Флорингс`, description: post.excerpt || undefined,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", images: post.image ? [post.image] : undefined },
  };
}

export default async function ArticlePage({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  return <InteriorPage title={post.title} eyebrow="Блог">
    <article className="m2-prose">
      {post.date && <time dateTime={post.date}>{new Intl.DateTimeFormat("bg-BG", { dateStyle: "long", timeZone: "UTC" }).format(new Date(post.date))}</time>}
      {post.image && <Image src={post.image} width={1100} height={680} alt="" sizes="(max-width: 780px) 95vw, 740px" />}
      <div dangerouslySetInnerHTML={{ __html: editorialHtml(post.content, post.image ?? undefined) }} />
    </article>
    <Link href="/blog" className="m2-text-link">Към всички статии</Link>
  </InteriorPage>;
}
