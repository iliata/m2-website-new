/**
 * Писмото до екипа за ново запитване (docs/plans/email-plan.md § 1). Чиста функция: от записа прави тема, текст и
 * HTML. Всичко, което идва от клиента (име, съобщение, неоткрит продукт, името на стаята), е НЕДОВЕРЕН текст: в HTML
 * се екранира и от него не се правят връзки. Връзки има само към страниците на продуктите от каталога.
 */
import { siteSourceLabel } from "@/content/admin-agent";
import { DOOR_CONFIGURATOR_PATH } from "@/content/door-configurator";
import { staffMailText as t } from "@/content/mail";
import { groupByRoom, roomLabel } from "@/lib/project/state";
import type { RoomId } from "@/content/rooms";
import type { Inquiry, InquiryItem } from "@/lib/inquiries/types";

export interface RenderedMail {
  subject: string;
  text: string;
  html: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
const num = (n: number) => String(n).replace(".", ",");
const showDay = (iso: string) => iso.split("-").reverse().join(".");

/** Редовете на врата от конфигуратора: всичко е направено от сървъра по данните (lib/doors/inquiry.ts) */
function doorLines(item: InquiryItem): string[] {
  const d = item.doorConfig;
  if (!d) return [];
  return [
    ...d.lines.map((l) => `${l.label}: ${l.value}${l.note ? ` (${l.note})` : ""}${l.code ? ` [${t.door.code} ${l.code}]` : ""}${l.mfr ? ` [${l.mfr}]` : ""}`),
    ...(d.codes?.length ? [`${t.door.codes}: ${d.codes.map((c) => `${c.label} ${c.code}`).join("; ")}`] : []),
    t.door.priceShown[d.priceShown],
    ...(d.demoData ? [t.door.demo] : []),
  ];
}
const doorHref = (item: InquiryItem, siteUrl: string) => (item.doorConfig ? new URL(`${DOOR_CONFIGURATOR_PATH}?${item.doorConfig.share}`, siteUrl).toString() : null);

function itemLine(item: InquiryItem): string {
  const name = oneLine(item.name).slice(0, 200);
  const code = item.productCode ? `${t.code} ${item.productCode}` : "";
  const quantity = item.quantity !== undefined ? `, ${num(item.quantity)}${item.unit === "m2" ? " м²" : ""}` : "";
  // името на врата от конфигуратора го прави сървърът, затова не е „ненамерен продукт“
  const flag = item.verified || item.doorConfig ? "" : ` (${t.unverified})`;
  return `${name && code ? `${name} (${code})` : name || code}${quantity}${flag}`;
}

/**
 * @param productHref адресът на продукт по код в каталога (само проверени); null → без връзка
 */
export function staffNotification(inquiry: Inquiry, siteUrl: string, productHref: (code: string) => string | null = () => null): RenderedMail {
  const source = siteSourceLabel[inquiry.source] ?? inquiry.source;
  const c = inquiry.customer;
  const name = oneLine(c.name).slice(0, 120);
  const rows: [string, string][] = [
    [t.number, inquiry.number],
    [t.source, inquiry.pro ? `${source} · ${t.pro}` : source],
    ...(name ? ([[t.name, name]] as [string, string][]) : []),
    ...(c.phone ? ([[t.phone, c.phone]] as [string, string][]) : []),
    [t.email, c.email || t.noEmail],
  ];
  // „без значение“ не се пише
  if (t.preferredLabel[c.preferredContact]) rows.push([t.preferred, t.preferredLabel[c.preferredContact]]);
  if (inquiry.preferredTime) rows.push([t.callbackTime, t.callbackTimeLabel[inquiry.preferredTime]]);
  if (inquiry.visitDate) rows.push([t.visitDate, showDay(inquiry.visitDate)]);
  if (inquiry.areaM2 !== undefined) rows.push([t.area, `${num(inquiry.areaM2)} м²`]);
  if (inquiry.visualizer) {
    rows.push([t.room, oneLine(inquiry.visualizer.roomType.label).slice(0, 80)]);
    if (inquiry.visualizer.picturesAttached) rows.push([t.pictures, String(inquiry.visualizer.picturesAttached)]);
  }
  rows.push([t.page, new URL(inquiry.sourcePage || "/", siteUrl).toString()]);

  const groups = inquiry.items.some((item) => item.room)
    ? groupByRoom(inquiry.items).map((g) => ({ title: g.room ? roomLabel(g.room as RoomId) : null, items: g.items }))
    : [{ title: null, items: inquiry.items }];
  const message = inquiry.message.trim().slice(0, 4000);
  const hint = c.email ? t.replyHint : t.noReplyHint;

  const text = [
    t.intro,
    ...(inquiry.source === "sample_check" ? [t.visitNote] : []),
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `${t.items}:`,
    ...(inquiry.items.length ? groups.flatMap((g) => [...(g.title ? [`${g.title}:`] : []), ...g.items.flatMap((i) => [`- ${itemLine(i)}`, ...doorLines(i).map((l) => `    ${l}`), ...(i.doorConfig ? [`    ${t.door.open}: ${doorHref(i, siteUrl)}`] : [])])]) : [t.noItems]),
    ...(message ? ["", `${t.message}:`, message] : []),
    "",
    hint,
  ].join("\n");

  const itemHtml = (item: InquiryItem) => {
    const href = item.verified && item.productCode ? productHref(item.productCode) : null;
    const line = esc(itemLine(item));
    const door = item.doorConfig ? `<ul>${doorLines(item).map((l) => `<li>${esc(l)}</li>`).join("")}<li><a href="${esc(doorHref(item, siteUrl)!)}">${esc(t.door.open)}</a></li></ul>` : "";
    return `<li>${href ? `<a href="${esc(new URL(href, siteUrl).toString())}">${line}</a>` : line}${door}</li>`;
  };
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">
<p>${esc(t.intro)}${inquiry.source === "sample_check" ? `<br><b>${esc(t.visitNote)}</b>` : ""}</p>
<table>${rows.map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>
<p><b>${esc(t.items)}</b></p>
${inquiry.items.length ? groups.map((g) => `${g.title ? `<p>${esc(g.title)}</p>` : ""}<ul>${g.items.map(itemHtml).join("")}</ul>`).join("\n") : `<p>${esc(t.noItems)}</p>`}
${message ? `<p><b>${esc(t.message)}</b></p><p style="white-space:pre-wrap">${esc(message)}</p>` : ""}
<p style="font-size:13px">${esc(hint)}</p>
</div>`;

  return { subject: t.subject(inquiry.number, source, name.slice(0, 60)), text, html };
}
