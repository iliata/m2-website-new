import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/project/PrintButton";
import { myRoomText } from "@/content/my-room";
import { site } from "@/content/site";
import { addressLine, hoursView, mainPhone } from "@/lib/content";
import { resolveShared } from "@/lib/project/resolve";
import { roomLabel, SHARE_PARAM } from "@/lib/project/state";
import "@/styles/pages.css";

const t = myRoomText.print;

export const metadata: Metadata = {
  title: `${t.title} — ${site.name}`,
  // личен списък: не се индексира
  robots: { index: false, follow: false },
};

/**
 * Изглед за шоурума и печат (етап Б1 на плана за доверието): кодовете по стаи и контактите на шоурума, за да намери
 * консултантът всичко, без клиентът да го повтаря. Продуктите идват от адреса (само id и стаи) и се четат от
 * каталога; контактите и работното време са от „Обекти и работно време“ в панела. Без цени и количества.
 */
export default async function ProjectPrintPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const encoded = (await searchParams)[SHARE_PARAM];
  const text = typeof encoded === "string" ? encoded : "";
  const [project, { loc, rows }] = await Promise.all([resolveShared(text), hoursView("showroom")]);
  const address = addressLine(loc);
  const phone = mainPhone(loc);
  const email = loc.emails[0];
  const today = new Intl.DateTimeFormat("bg-BG", { timeZone: "Europe/Sofia", day: "numeric", month: "long", year: "numeric" }).format(new Date());

  return (
    <main id="main" className="pp" data-project-printview>
      <header className="pp-top">
        <Logo />
        <div className="pp-tools" data-print-hide>
          <Link href={text ? `/moyata-staya?${SHARE_PARAM}=${text}` : "/moyata-staya"} className="btn btn-o" prefetch={false}>
            {t.back}
          </Link>
          <PrintButton label={t.button} />
        </div>
      </header>

      <h1 className="pp-title">{t.title}</h1>
      <p className="pp-lead">{t.lead}</p>
      <p className="pp-date">
        {t.made} {today}
      </p>

      {project.count === 0 ? (
        <p className="pp-empty">{t.empty}</p>
      ) : (
        project.groups.map((group) => (
          <section key={group.room ?? "none"} className="pp-room" aria-labelledby={`pp-room-${group.room ?? "none"}`} data-project-room={group.room ?? "none"}>
            <h2 id={`pp-room-${group.room ?? "none"}`}>{group.room ? roomLabel(group.room) : myRoomText.noRoom}</h2>
            <table className="pp-table">
              <thead>
                <tr>
                  <th scope="col">{myRoomText.code}</th>
                  <th scope="col">{myRoomText.print.product}</th>
                  <th scope="col">{myRoomText.print.size}</th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((item) => (
                  <tr key={item.variantId} data-project-item={item.variantId}>
                    <td className="pp-code" data-project-code>{item.code}</td>
                    <td>{item.name}</td>
                    <td>{item.size ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}

      <section className="pp-showroom" aria-labelledby="pp-showroom" data-project-showroom>
        <h2 id="pp-showroom">{t.showroom}</h2>
        <div className="pp-showroom-grid">
          <div>
            <p className="font-medium">{loc.name}</p>
            {address && <p>{address}</p>}
            <p>
              {t.phone} {phone.display}
            </p>
            {email && (
              <p>
                {t.email} {email}
              </p>
            )}
          </div>
          <div>
            <p className="font-medium">{t.hours}</p>
            <dl className="pp-hours">
              {rows.map((row) => (
                <div key={row.days}>
                  <dt>{row.days}</dt>
                  <dd>{row.time}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
