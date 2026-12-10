/**
 * Описанието от стария сайт, изчистено за показване (решение 9, Фаза 3):
 * без връзките към 3D планерите на производителите, без телефони/имейли/шоурума в текста (те са в карето
 * за шоурума), без снимки (не са проверени, правило 6), само безопасни етикети без атрибути.
 */

/** Блокове, които са реклама на инструмент на производителя, а не описание */
const TOOL_PROMO = /Планирай|Подбери продуктите|Виж (?:пода|плочката|стената)|Проектирай|3D планер|3D проектант|конфигуратор|Качи снимка/i;
/** Телефон, имейл или покана към шоурума — дублират карето за шоурума и може да са остарели */
const CONTACT = /@|\+359|0\d{2,3}[\s-]?\d{2,3}[\s-]?\d{2}[\s-]?\d{2}|шоурум/i;

/** Файловете на стария сайт (технически листове, каталози) — изчезват с него (преглед Д1) */
const OLD_SITE_LINK = /<a\b[^>]*href="https?:\/\/(?:www\.)?m2-bg\.com[^"]*"[^>]*>[\s\S]*?<\/a>/gi;

/** Класът против хлъзгане на човешки език (правило 2): „клас R10“ → „защита от хлъзгане за баня и кухня (клас R10)“ */
const SLIP: Record<string, string> = {
  "9": "лека защита от хлъзгане",
  "10": "защита от хлъзгане за баня и кухня",
  "11": "повишена защита от хлъзгане",
  "12": "висока защита от хлъзгане",
  "13": "много силна защита от хлъзгане",
};
/** Само „клас R10“ / „противоплъзгане R10“ — „Safetred Universal R11“ е име на модел и не се пипа */
const SLIP_CLASS = /(^|[\s(,])(?:(с)\s+)?(?:клас|противоплъзгане)\s+R\s?(9|1[0-3])(?![0-9])/g;

export function explainClasses(text: string): string {
  return text.replace(SLIP_CLASS, (_m, pre: string, s: string | undefined, n: string) => `${pre}${s ? (/^[сз]/i.test(SLIP[n]) ? "със " : "с ") : ""}${SLIP[n]} (клас R${n})`);
}

const ALLOWED = new Set(["p", "strong", "b", "em", "br", "ul", "ol", "li", "h3", "h4", "a", "table", "tbody", "tr", "td", "hr"]);

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function cleanTags(html: string): string {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<img[^>]*>/gi, "")
    .replace(/<(\/?)h2(\s[^>]*)?>/gi, "<$1h3>")
    .replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi, (_m, close: string, tag: string, attrs: string) => {
      const t = tag.toLowerCase();
      if (!ALLOWED.has(t)) return "";
      if (close) return `</${t}>`;
      if (t === "a") {
        const href = attrs.match(/href="([^"]+)"/i)?.[1];
        return href && /^https?:\/\//.test(href) ? `<a href="${href}" target="_blank" rel="noopener noreferrer">` : "<a>";
      }
      if (t === "td") {
        const span = [...attrs.matchAll(/(colspan|rowspan)="(\d+)"/gi)].map((m) => ` ${m[1].toLowerCase()}="${m[2]}"`).join("");
        return `<td${span}>`;
      }
      return `<${t}>`;
    })
    // връзка без адрес → само текстът; празни връзки и блокове → нищо
    .replace(/<a>([\s\S]*?)<\/a>/g, (_m, inner: string) => (/data ?sheet/i.test(textOf(inner)) ? "" : inner))
    .replace(/<(p|li|h3|h4|strong|em)>\s*<\/\1>/g, "")
    .replace(/<(p|li|h3|h4|strong|em)>\s*<\/\1>/g, "");
}

/** Изречение за наличност (решение 41: наличност не се показва никога); „по поръчка от фабриката“ е факт за продукта и остава */
const STOCK_SENTENCE = /[^.!?<>]*наличност[^.!?<>]*[.!?]?\s*/giu;

/** Маха изреченията за наличност от текста на блока; празният блок изчезва после */
const withoutStock = (block: string) => block.replace(/>([^<]*)</g, (_m, text: string) => `>${text.replace(STOCK_SENTENCE, "")}<`);

export function cleanDescription(html: string): string {
  const blocks = html.match(/<(p|li|h[2-4])[^>]*>[\s\S]*?<\/\1>|<(?:ul|ol|table)[^>]*>|<\/(?:ul|ol|table)>|[^<]+|<[^>]+>/gi) ?? [];
  const kept = blocks.filter((b) => {
    if (!/^<(p|li|h[2-4])/i.test(b)) return true;
    const text = textOf(b);
    return !(TOOL_PROMO.test(text) || CONTACT.test(text));
  });
  return cleanTags(kept.map(withoutStock).join("").replace(OLD_SITE_LINK, ""))
    .replace(/<(ul|ol)>\s*<\/\1>/g, "")
    .trim();
}

/**
 * Първото изречение за под заглавието. Ако започва с името на продукта с главни букви
 * („BERRY ALLOC … е ламиниран паркет …“), името се маха — то е заглавието.
 */
export function leadSentence(html: string): string | null {
  const first = cleanDescription(html).match(/<p>([\s\S]*?)<\/p>/)?.[1];
  if (!first) return null;
  let text = explainClasses(textOf(first));
  const named = text.match(/^[^а-яёa-z]{3,}?\s+е\s+(.+)$/);
  if (named) text = named[1].charAt(0).toUpperCase() + named[1].slice(1);
  const sentence = text.match(/^.+?[.!?](?=\s+[А-ЯЁA-Z0-9„]|$)/)?.[0] ?? text;
  return sentence.length > 260 ? `${sentence.slice(0, 257).replace(/\s+\S*$/, "")}…` : sentence;
}
