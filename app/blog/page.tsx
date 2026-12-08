import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { blogPage } from "@/content/pages";
import { livePosts } from "@/lib/content";
import { pageMetadata } from "@/lib/content/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/blog");
/** Насрочените статии излизат сами: страницата се опреснява на всеки час */
export const revalidate = 3600;

const date = (d: string) => new Intl.DateTimeFormat("bg-BG", { dateStyle: "long", timeZone: "UTC" }).format(new Date(d));
/** Първата част на откъса е разделът („Стенни облицовки · FORM AT WOOD …“); показва се като малък надпис. */
const topic = (excerpt: string | null | undefined) => (excerpt && excerpt.includes(" · ") ? excerpt.split(" · ")[0] : null);

export default async function BlogPage() {
  // статиите са от панела („Блог“); без публикувано: 34-те статии от стария сайт
  const [first, ...rest] = await livePosts();
  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap bl-head" aria-labelledby="bl-title">
          <p className="fx-label pg-enter">{blogPage.label}</p>
          <Lines as="h1" id="bl-title" lines={blogPage.title} className="fx-title pg-title" />
          <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{blogPage.lead}</p>
        </section>

        {first && (
          <section className="wrap" aria-label={first.title}>
            <Link prefetch={false} href={`/blog/${first.slug}`} className="bl-lead pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
              <span className="bl-photo">{first.image && <Image src={first.image} alt={first.imageAlt} fill priority sizes="(max-width: 900px) 92vw, 60vw" quality={65} />}</span>
              <span className="bl-lead-copy">
                {topic(first.excerpt) && <span className="bl-topic">{topic(first.excerpt)}</span>}
                <strong>{first.title}</strong>
                {first.date && <time dateTime={first.date}>{date(first.date)}</time>}
                <span className="fx-link">{blogPage.read} <ArrowIcon /></span>
              </span>
            </Link>
          </section>
        )}

        <section className="wrap bl-list" aria-label="Всички статии">
          <ul className="bl-grid">
            {rest.map((post, i) => (
              <li key={post.slug} data-rv style={{ "--i": i % 3 } as React.CSSProperties}>
                <Link prefetch={false} href={`/blog/${post.slug}`} className="bl-card">
                  <span className="bl-photo">{post.image && <Image src={post.image} alt={post.imageAlt} fill sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 31vw" quality={60} />}</span>
                  {topic(post.excerpt) && <span className="bl-topic">{topic(post.excerpt)}</span>}
                  <strong>{post.title}</strong>
                  {post.date && <time dateTime={post.date}>{date(post.date)}</time>}
                  <span className="bl-go" aria-hidden="true"><ArrowIcon /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <VisitBand variant="blog" />
      </main>
      <Footer />
    </>
  );
}
