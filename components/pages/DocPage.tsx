import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { docPage as t } from "@/content/pages";
import { pageContent } from "@/lib/content";
import type { PageId } from "@/lib/content/types";

const docs = [
  { slug: "obshti-uslovia", href: "/obshti-uslovia", label: "Общи условия" },
  { slug: "politika-za-poveritelnost", href: "/politika-za-poveritelnost", label: "Политика за поверителност" },
];

/**
 * Общите условия и политиката: заглавие, съдържание отстрани (на компютър) и текстът с удобни за четене редове.
 * Текстът е от панела („Фирма и правни текстове“, публикува само собственикът), без публикувано: старата страница.
 */
export async function DocPage({ slug }: { slug: "obshti-uslovia" | "politika-za-poveritelnost" }) {
  const page = await pageContent(slug satisfies PageId);
  const others = docs.filter((d) => d.slug !== slug);
  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <header className="wrap dc-head">
          <p className="fx-label pg-enter">{t.label}</p>
          <h1 className="pg-title dc-title pg-enter" style={{ "--i": 1 } as React.CSSProperties}>{page.title.join(" ")}</h1>
        </header>
        <div className="wrap dc-layout">
          {page.sections.length > 2 && (
            <nav className="dc-toc pg-enter" style={{ "--i": 2 } as React.CSSProperties} aria-labelledby="dc-toc">
              <p id="dc-toc" className="dc-toc-title">{t.contents}</p>
              <ol>{page.sections.map((p) => <li key={p.id}><a href={`#${p.id}`}>{p.title}</a></li>)}</ol>
            </nav>
          )}
          <div className="pg-prose dc-body pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
            <div dangerouslySetInnerHTML={{ __html: page.intro }} />
            {page.sections.map((p) => (
              <section key={p.id} id={p.id} aria-label={p.title}>
                <h2>{p.title}</h2>
                <div dangerouslySetInnerHTML={{ __html: p.body }} />
              </section>
            ))}
            {others.length > 0 && (
              <p className="dc-other">{t.other}: {others.map((d) => <Link key={d.href} prefetch={false} href={d.href} className="fx-link">{d.label} <ArrowIcon /></Link>)}</p>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
