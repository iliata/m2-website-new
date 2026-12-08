import "server-only";
/**
 * Вътрешните връзки на публикуваните страници за „Провери връзките“: страниците, въпросите, излезлите статии и
 * бутоните на началната страница, точно както сайтът ги показва (статиите след `editorialHtml`).
 */
import { faqFor, homeContent, livePosts, pageContent } from "@/lib/content";
import { FAQ_PAGES, PAGE_IDS, pagePath } from "@/lib/content/types";
import { editorialHtml } from "@/lib/retail-content";
import { linksIn } from "./links";

export async function collectPageLinks(now: Date = new Date()): Promise<{ path: string; links: string[] }[]> {
  const out: { path: string; links: string[] }[] = [];
  const home = await homeContent();
  out.push({
    path: "/",
    links: [home.materials.link.href, home.try.action.href, home.offers.link.href, home.banner.action?.href, home.story.action?.href, home.visit.action.href].filter((h): h is string => !!h),
  });
  for (const id of PAGE_IDS) {
    const page = await pageContent(id);
    const html = [page.intro, ...page.sections.map((s) => s.body)].join("\n");
    const links = [...linksIn(html), ...page.sections.flatMap((s) => (s.link?.href ? [s.link.href] : []))];
    if (FAQ_PAGES.includes(id)) for (const f of await faqFor(id)) links.push(...linksIn(f.a));
    out.push({ path: pagePath[id], links });
  }
  for (const post of await livePosts(now)) out.push({ path: `/blog/${post.slug}`, links: linksIn(editorialHtml(post.body, post.image ?? undefined)) });
  return out;
}
