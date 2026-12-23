"use client";
/**
 * „Моят проект“ според адреса (DECISIONS.md № 146): със `?spisak=…` показва проект от връзка за споделяне, прочетен от
 * статичния справочник по вариант; иначе проекта на посетителя от неговия браузър. Страницата е готова, без сървър
 * при заявка.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { MyRoomView } from "@/components/MyRoomView";
import { PrintButton } from "@/components/project/PrintButton";
import { SharedProject } from "@/components/project/SharedProject";
import { myRoomText } from "@/content/my-room";
import { loadErrorPage } from "@/content/pages";
import { fetchVariants } from "@/lib/catalog/lookup-key";
import { resolveShared, sharedIds, type ResolvedProject } from "@/lib/project/resolve";
import { roomLabel, SHARE_PARAM } from "@/lib/project/state";

/** Проектът от връзката: undefined, докато се чете; null, ако четенето не стане */
function useShared(encoded: string): ResolvedProject | null | undefined {
  const [loaded, setLoaded] = useState<{ key: string; project: ResolvedProject | null }>();
  useEffect(() => {
    const control = new AbortController();
    fetchVariants(sharedIds(encoded), control.signal).then(
      (entries) => setLoaded({ key: encoded, project: resolveShared(encoded, entries) }),
      () => { if (!control.signal.aborted) setLoaded({ key: encoded, project: null }); },
    );
    return () => control.abort();
  }, [encoded]);
  return loaded?.key === encoded ? loaded.project : undefined;
}

export function ProjectHeading({ shared }: { shared?: boolean }) {
  return (
    <>
      <h1 className="text-page-title">{shared ? myRoomText.shared.title : myRoomText.title}</h1>
      <p className="mt-4 max-w-measure-xl text-lead text-fg-secondary">{shared ? myRoomText.shared.lead : myRoomText.lead}</p>
    </>
  );
}

function Shared({ encoded }: { encoded: string }) {
  const project = useShared(encoded);
  return (
    <>
      <ProjectHeading shared />
      {project
        ? <SharedProject project={project} encoded={encoded} />
        : <p className="mt-6 text-fg-secondary" aria-busy={project === undefined || undefined} data-project-loading>{project === null ? loadErrorPage.text : myRoomText.shared.loading}</p>}
    </>
  );
}

export function ProjectFromUrl({ live }: { live: boolean }) {
  const params = useSearchParams();
  const encoded = params.get(SHARE_PARAM) ?? "";
  if (encoded) return <Shared encoded={encoded} />;
  return (
    <>
      <ProjectHeading />
      <MyRoomView live={live} projectId={params.get("staya") ?? undefined} attachPreview={params.get("snimka") === "1"} />
    </>
  );
}

const p = myRoomText.print;

export interface PrintShowroom {
  name: string;
  address: string;
  phone: string;
  email?: string;
  hours: { days: string; time: string }[];
}

export function ProjectPrintLoading() {
  return (
    <main id="main" className="pp" aria-busy="true">
      <header className="pp-top">
        <Logo />
      </header>
      <h1 className="pp-title">{p.title}</h1>
    </main>
  );
}

/**
 * Изглед за шоурума и печат (етап Б1 на плана за доверието): кодовете по стаи и контактите на шоурума. Продуктите
 * идват от адреса (само id и стаи) и се четат от справочника; без цени и количества.
 */
export function ProjectPrintView({ showroom }: { showroom: PrintShowroom }) {
  const text = useSearchParams().get(SHARE_PARAM) ?? "";
  const project = useShared(text);
  const today = new Intl.DateTimeFormat("bg-BG", { timeZone: "Europe/Sofia", day: "numeric", month: "long", year: "numeric" }).format(new Date());

  return (
    <main id="main" className="pp" data-project-printview aria-busy={project === undefined || undefined}>
      <header className="pp-top">
        <Logo />
        <div className="pp-tools" data-print-hide>
          <Link href={text ? `/moyata-staya?${SHARE_PARAM}=${text}` : "/moyata-staya"} className="btn btn-o" prefetch={false}>
            {p.back}
          </Link>
          <PrintButton label={p.button} />
        </div>
      </header>

      <h1 className="pp-title">{p.title}</h1>
      <p className="pp-lead">{p.lead}</p>
      <p className="pp-date">
        {p.made} {today}
      </p>

      {project === undefined ? (
        <p className="pp-empty" data-project-loading>{myRoomText.shared.loading}</p>
      ) : !project || project.count === 0 ? (
        <p className="pp-empty">{project ? p.empty : loadErrorPage.text}</p>
      ) : (
        project.groups.map((group) => (
          <section key={group.room ?? "none"} className="pp-room" aria-labelledby={`pp-room-${group.room ?? "none"}`} data-project-room={group.room ?? "none"}>
            <h2 id={`pp-room-${group.room ?? "none"}`}>{group.room ? roomLabel(group.room) : myRoomText.noRoom}</h2>
            <table className="pp-table">
              <thead>
                <tr>
                  <th scope="col">{myRoomText.code}</th>
                  <th scope="col">{p.product}</th>
                  <th scope="col">{p.size}</th>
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
        <h2 id="pp-showroom">{p.showroom}</h2>
        <div className="pp-showroom-grid">
          <div>
            <p className="font-medium">{showroom.name}</p>
            {showroom.address && <p>{showroom.address}</p>}
            <p>
              {p.phone} {showroom.phone}
            </p>
            {showroom.email && (
              <p>
                {p.email} {showroom.email}
              </p>
            )}
          </div>
          <div>
            <p className="font-medium">{p.hours}</p>
            <dl className="pp-hours">
              {showroom.hours.map((row) => (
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
