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
 * 2. Името на клиента и името на ненамерен в каталога продукт са НЕДОВЕРЕН текст: в HTML се екранират, връзки от
 *    тях не се правят.
 * 3. Вътрешните полета (бележки, отговорник, статус, история) не влизат.
 */
import { customerCopyText as t } from "@/content/customer-copy";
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

function itemLine(item: InquiryItem): string {
  const name = oneLine(item.name);
  const code = item.productCode ? `${t.code} ${item.productCode}` : "";
  const quantity = item.quantity !== undefined ? `, ${num(item.quantity)}${item.unit === "m2" ? " м²" : ""}` : "";
  return `${name && code ? `${name} (${code})` : name || code}${quantity}`;
}

export function customerCopy(inquiry: Inquiry, showroom: CopyShowroom): CustomerCopy {
  const name = oneLine(inquiry.customer.name);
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
  if (inquiry.visualizer) facts.push(`${t.room} ${oneLine(inquiry.visualizer.roomType.label)}`);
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
<p><b>${esc(t.nextTitle)}</b></p>
<ol>${t.next.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
<p><b>${esc(t.showroom)}</b><br>${contacts.map(esc).join("<br>")}</p>
<p style="font-size:13px">${esc(t.footer)}</p>
</div>`;

  return { subject: t.subject(inquiry.number), text, html };
}
