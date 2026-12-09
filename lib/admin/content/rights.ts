/**
 * Кой какво може със съдържанието (спецификацията §7). Редакторът редактира и публикува началната страница,
 * страниците, въпросите, блога, работното време и SEO текстовете. Правните текстове, фирмените факти и
 * пренасочванията само предлага (чернова); публикува ги собственикът. Продажбите четат.
 */
import type { Permission } from "../permissions";
import type { ContentKind } from "./types";

/** правото за чернова (предложение) */
export function draftPermission(kind: ContentKind): Permission {
  return kind === "redirect" ? "redirects.propose" : "content.edit";
}

/** правото за „Публикувай“, „Върни“ (в черновата) и „Откажи черновата“ се дели с черновата; публикуването не */
export function publishPermission(kind: ContentKind): Permission {
  switch (kind) {
    case "legal":
      return "legal.publish";
    case "facts":
    // „Как да ни намерите“ (вход, паркиране, път, снимки): факти за посещение, потвърждава ги собственикът
    case "visit":
      return "facts.publish";
    case "redirect":
      return "redirects.publish";
    default:
      return "content.edit";
  }
}

/** правото за четене на записа в панела */
export function readPermission(kind: ContentKind): Permission {
  return kind === "redirect" ? "redirects.read" : "content.read";
}

/** вида на записа по ключа */
export function kindOfKey(key: string): ContentKind | null {
  if (key === "home") return "home";
  if (key === "faq") return "faq";
  if (key === "facts") return "facts";
  if (key === "page:obshti-uslovia" || key === "page:politika-za-poveritelnost") return "legal";
  const prefix = key.split(":")[0];
  switch (prefix) {
    case "page":
      return "page";
    case "post":
      return "post";
    case "location":
      return "location";
    case "visit":
      return "visit";
    case "seo":
      return "seo";
    case "redirect":
      return "redirect";
    default:
      return null;
  }
}
