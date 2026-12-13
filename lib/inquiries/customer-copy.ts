/**
 * Копието до клиента: потвърждението, което клиентът би получил след запитване (docs/plans/customer-trust-plan.md,
 * етап А3). Чиста функция: от записа и контактите на шоурума прави тема, обикновен текст и HTML.
 *
 * НИЩО НЕ СЕ ИЗПРАЩА. Тук няма връзка с доставчик на имейл; панелът само показва резултата като преглед, докато не
 * се реши кой доставчик ще се ползва.
 *
 * Правила:
 * 1. Без цени. Записът не пази цени (types.ts), а съобщението на клиента (свободен текст, в който може да има суми)
 *    нарочно не влиза в копието.
 * 2. Без свободен текст от клиента (DECISIONS.md № 38): съобщението не влиза; ненамерен в каталога продукт се
 *    показва като „продукт, който ще уточним“, без името и кода от браузъра; стаята от визуализатора само по
 *    познатото име от сайта. Името на клиента влиза в поздрава само ако прилича на име (`greetingName`):
 *    букви, интервали, тире, точка и апостроф, до 60 знака и до 4 думи; иначе поздравът е без име.
 * 3. Вътрешните полета (бележки, отговорник, статус, история) не влизат.
 */
import { customerCopyText as t } from "@/content/customer-copy";
import { rooms, type RoomId } from "@/content/rooms";
import { groupByRoom, roomLabel } from "@/lib/project/state";
import type { Inquiry, InquiryItem } from "./types";

/** Контактите на шоурума: идват от „Обекти и работно време“ в панела (lib/content) */
export interface CopyShowroom {
  name: string;
  /** „София, бул. … (срещу …)“; null, ако няма адрес */
  address: string | null;
  phone: string;
  email: string | null;
}

export interface CustomerCopy {
  subject: string;
  text: string;
  html: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** число с десетична запетая, както се пише на български */
const num = (n: number) => String(n).replace(".", ",");
/** едно име на ред: без нови редове и излишни интервали */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
/** ГГГГ-ММ-ДД като „12.01.2027“ */
const showDay = (iso: string) => iso.split("-").reverse().join(".");

/** Името от формата, само ако прилича на име; иначе празно (тогава поздравът е без име) */
export function greetingName(raw: string): string {
  const name = oneLine(raw);
  // без адреси: точка, залепена за буква („www.x“), не е в име; „Ив. Петров“ минава
  if (!name || name.length > 60 || name.split(" ").length > 4 || /\.\p{L}/u.test(name)) return "";
  return /^[\p{L}][\p{L}\p{M} .'’-]*$/u.test(name) ? name : "";
}

function itemLine(item: InquiryItem): string {
  // врата от конфигуратора: името го прави сървърът от данните, затова влиза и без запис в каталога
  if (item.doorConfig) return oneLine(item.name);
  if (!item.verified) return t.unverified;
  const name = oneLine(item.name);
  const code = item.productCode ? `${t.code} ${item.productCode}` : "";
  const quantity = item.quantity !== undefined ? `, ${num(item.quantity)}${item.unit === "m2" ? " м²" : ""}` : "";
  return `${name && code ? `${name} (${code})` : name || code}${quantity}`;
}

/** Изборът на клиента за врата от конфигуратора: без кодовете на производителя и без цени */
const doorLines = (item: InquiryItem): string[] => (item.doorConfig?.lines ?? []).map((l) => `${l.label}: ${l.value}${l.note ? ` (${l.note})` : ""}`);

export function customerCopy(inquiry: Inquiry, showroom: CopyShowroom): CustomerCopy {
  const name = greetingName(inquiry.customer.name);
  const items = inquiry.items.map(itemLine);
  // „Моят проект“: продуктите са по стаи, както ги е подредил клиентът
  const byRoom = inquiry.items.some((item) => item.room)
    ? groupByRoom(inquiry.items).map((group) => ({ title: group.room ? roomLabel(group.room) : t.noRoom, lines: group.items.map(itemLine) }))
    : null;
  const facts: string[] = [];
  if (inquiry.source === "callback") {
    facts.push(t.callback);
    if (inquiry.preferredTime) facts.push(`${t.callbackTime} ${t.callbackTimeLabel[inquiry.preferredTime]}`);
  }
  if (inquiry.source === "sample_check") {
    facts.push(t.sampleCheck);
    if (inquiry.visitDate) facts.push(`${t.visitDate} ${showDay(inquiry.visitDate)}`);
  }
  if (inquiry.areaM2 !== undefined) facts.push(`${t.area} ${num(inquiry.areaM2)} м²`);
  const knownRoom = inquiry.visualizer ? rooms.find((room) => room.id === (inquiry.visualizer!.roomType.id as RoomId | null)) : undefined;
  if (inquiry.visualizer) facts.push(knownRoom ? `${t.room} ${knownRoom.label}` : t.ownRoom);
  const doors = inquiry.items.filter((item) => item.doorConfig);
  const contacts = [showroom.name, showroom.address, `${t.phone} ${showroom.phone}`, showroom.email ? `${t.email} ${showroom.email}` : null].filter((v): v is string => !!v);

  const text = [
    t.greeting(name),
    "",
    t.received(inquiry.number),
    t.keep,
    ...(facts.length ? ["", ...facts] : []),
    "",
    t.items,
    ...(byRoom ? byRoom.flatMap((group) => [`${group.title}:`, ...group.lines.map((line) => `- ${line}`)]) : items.length ? items.map((line) => `- ${line}`) : [t.noItems]),
    ...doors.flatMap((item) => ["", t.doorIntro, oneLine(item.name), ...doorLines(item).map((line) => `- ${line}`)]),
    ...(doors.length ? [t.doorNote] : []),
    "",
    t.nextTitle,
    ...t.next.map((step, i) => `${i + 1}. ${step}`),
    "",
    t.showroom,
    ...contacts,
    "",
    t.footer,
  ].join("\n");

  const p = (s: string) => `<p>${esc(s)}</p>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">
${p(t.greeting(name))}
<p>${esc(t.received(inquiry.number))}<br>${esc(t.keep)}</p>
${facts.map(p).join("\n")}
<p><b>${esc(t.items)}</b></p>
${byRoom ? byRoom.map((group) => `<p>${esc(group.title)}</p><ul>${group.lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`).join("\n") : items.length ? `<ul>${items.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>` : p(t.noItems)}
${doors.map((item) => `<p>${esc(t.doorIntro)}<br>${esc(oneLine(item.name))}</p><ul>${doorLines(item).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`).join("\n")}${doors.length ? p(t.doorNote) : ""}
<p><b>${esc(t.nextTitle)}</b></p>
<ol>${t.next.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
<p><b>${esc(t.showroom)}</b><br>${contacts.map(esc).join("<br>")}</p>
<p style="font-size:13px">${esc(t.footer)}</p>
</div>`;

  return { subject: t.subject(inquiry.number), text, html };
}
