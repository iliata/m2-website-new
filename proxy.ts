/**
 * 301 от старите адреси на m2-bg.com (решение 13, Фаза 3). Списъкът е data/redirects.json (`npm run redirects`).
 * Пренасочват се само адресите, чиито нови страници вече ги има (каталогът и началната); блогът и
 * страниците „За нас“, „Контакти“ … идват във Фаза 6 — дотогава старият им адрес дава 404.
 */
import { type NextRequest, NextResponse } from "next/server";
import redirects from "@/data/redirects.json";

const READY = /^\/(?:$|\?|(?:podove|steni|vrati|banya|navan|za-profesionalisti|pomoshtnik|blog|za-nas|stranitsi|uslugi|kontakti|obshti-uslovia|politika-za-poveritelnost|kategorii)(?:[/?]|$))/;

const PAGE = ":page(\\d+)";
const escapeRe = (x: string) => x.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");

const exact = new Map<string, string>();
const patterns: { re: RegExp; to: string }[] = [];
for (const r of redirects as { from: string; to: string }[]) {
  if (!READY.test(r.to)) continue;
  if (r.from.includes(PAGE)) {
    // /bg/38/:page(\d+)/laminat.htm → страниците 2, 3 … на старата категория
    const re = new RegExp(`^${r.from.split(PAGE).map(escapeRe).join("\\d+")}$`);
    patterns.push({ re, to: r.to });
  } else exact.set(r.from, r.to);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/bg/4/produkti.htm") return NextResponse.redirect(new URL("/produkti", request.url), 301);
  let to = exact.get(pathname);
  if (!to) {
    try {
      to = exact.get(decodeURI(pathname));
    } catch {}
  }
  to ??= patterns.find((p) => p.re.test(pathname))?.to;
  if (!to) return NextResponse.next();
  return NextResponse.redirect(new URL(to, request.url), 301);
}

export const config = { matcher: ["/bg", "/bg/:path*"] };
