import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { VisitBand } from "@/components/pages/PageBits";
import { blogPage } from "@/content/pages";
import { livePosts, postBySlug } from "@/lib/content";
import { editorialHtml } from "@/lib/retail-content";
import "@/styles/front.css";
import "@/styles/pages.css";

type Props = { params: Promise<{ slug: string }> };
const date = (d: string) => new Intl.DateTimeFormat("bg-BG", { dateStyle: "long", timeZone: "UTC" }).format(new Date(d));

/** Насрочените статии излизат сами: страниците се опресняват на всеки час, новите се правят при първото отваряне */
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await livePosts()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await postBySlug((await params).slug);
  if (!post) notFound();
  return { title: post.seoTitle.trim() || `${post.title} | М2 Флорингс`, description: post.seoDescription.trim() || post.excerpt || undefined,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", images: post.image ? [post.image] : undefined },
  };
}

export default async function ArticlePage({ params }: Props) {
  const post = await postBySlug((await params).slug);
  if (!post) notFound();
  const posts = await livePosts();
  const index = posts.findIndex((p) => p.id === post.id);
  const more = [...posts.slice(index + 1), ...posts.slice(0, index)].slice(0, 3);
  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <article className="bl-article">
          <header className="wrap bl-article-head">
            <Link prefetch={false} href="/blog" className="fx-link bl-back pg-enter">{blogPage.back}</Link>
            <h1 className="pg-title bl-article-title pg-enter" style={{ "--i": 1 } as React.CSSProperties}>{post.title}</h1>
            {post.date && <time className="pg-enter" style={{ "--i": 2 } as React.CSSProperties} dateTime={post.date}>{date(post.date)}</time>}
          </header>
          {post.image && (
            <figure className="wrap bl-cover pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
              <span><Image src={post.image} alt={post.imageAlt} fill priority sizes="(max-width: 1352px) 94vw, 1260px" quality={65} /></span>
            </figure>
          )}
          <div className="wrap">
            <div className="pg-prose bl-body" dangerouslySetInnerHTML={{ __html: editorialHtml(post.body, post.image ?? undefined) }} />
          </div>
        </article>

        {more.length > 0 && (
          <section className="wrap bl-more" aria-labelledby="bl-more">
            <h2 id="bl-more" className="bl-more-title" data-rv>{blogPage.more}</h2>
            <ul className="bl-grid">
              {more.map((p, i) => (
                <li key={p.slug} data-rv style={{ "--i": i } as React.CSSProperties}>
                  <Link prefetch={false} href={`/blog/${p.slug}`} className="bl-card">
                    <span className="bl-photo">{p.image && <Image src={p.image} alt={p.imageAlt} fill sizes="(max-width: 700px) 92vw, 31vw" quality={60} />}</span>
                    <strong>{p.title}</strong>
                    {p.date && <time dateTime={p.date}>{date(p.date)}</time>}
                    <span className="bl-go" aria-hidden="true"><ArrowIcon /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <VisitBand variant="blog" />
      </main>
      <Footer />
    </>
  );
}
