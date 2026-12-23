"use client";
/**
 * Третата стъпка на помощника: предпочитанията (вкус, бюджет, условия) и подборът. Страницата за помещение + вид е
 * готова и носи подбора без предпочитания; при избрано предпочитание браузърът чете готовите подбори от статичния файл
 * `/idx/finder.<помещение>.<вид>.json` (lib/catalog/lookup-build.ts). Нищо не минава през сървъра при заявка
 * (DECISIONS.md № 146).
 */
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { CompareButton, CompareTray } from "@/components/catalog/CompareControls";
import { HeartButton } from "@/components/HeartButton";
import { ArrowIcon } from "@/components/icons";
import { helperPage as t } from "@/content/discovery";
import { loadErrorPage } from "@/content/pages";
import type { RoomId } from "@/content/rooms";
import { budgetsForKind, catalogLink, discoveryHref, discoveryKinds, looks, looksForKind, parseDiscovery, type DiscoveryChoice, type DiscoveryKind, type Need } from "@/lib/catalog/discovery-choice";
import { finderFileName, finderKey, type FinderCard, type FinderFile } from "@/lib/catalog/lookup-key";
import { useHydrated } from "@/lib/routing/hydrated";

export interface FinderPick { card: FinderCard; why: string[] }

const css = (vars: Record<string, string | number>) => vars as CSSProperties;
/** условията, за които има готов подбор */
const CONDITIONS: readonly Need[] = ["heating", "water"];

export function FinderResults({ room, kind, roomName, initial }: { room: RoomId; kind: DiscoveryKind; roomName?: string; initial: FinderPick[] }) {
  const params = useSearchParams();
  const hydrated = useHydrated();
  const search = hydrated ? params.toString() : "";
  const choice = useMemo<DiscoveryChoice>(() => {
    const parsed = parseDiscovery(Object.fromEntries(new URLSearchParams(search)));
    if (parsed.room !== room || parsed.kind !== kind) return { room, kind, needs: [] };
    return { ...parsed, needs: parsed.needs.filter((need) => CONDITIONS.includes(need)) };
  }, [search, room, kind]);
  const hasFilters = looksForKind(kind).length > 0;
  const chosen = hasFilters && (!!choice.look || !!choice.budget || choice.needs.length > 0);
  const name = finderFileName(room, kind);
  const [file, setFile] = useState<{ name: string; data: FinderFile | null }>();

  useEffect(() => {
    if (!chosen || file?.name === name) return;
    const control = new AbortController();
    fetch(`/idx/${name}.json`, { signal: control.signal })
      .then((response) => (response.ok ? (response.json() as Promise<FinderFile>) : Promise.reject(new Error(String(response.status)))))
      .then((data) => setFile({ name, data }), () => { if (!control.signal.aborted) setFile({ name, data: null }); });
    return () => control.abort();
  }, [chosen, name, file?.name]);

  const ready = file?.name === name ? file.data : undefined;
  // undefined: подборът още се чете; null: четенето не стана
  const items: FinderPick[] | null | undefined = !chosen
    ? initial
    : ready === undefined
      ? undefined
      : ready && (ready.picks[finderKey(choice)] ?? []).flatMap(([id, ...why]) => (ready.cards[id] ? [{ card: ready.cards[id], why }] : []));
  const toggle = (need: Need) => discoveryHref({ ...choice, needs: choice.needs.includes(need) ? choice.needs.filter((item) => item !== need) : [...choice.needs, need] });

  return (
    <>
      {hasFilters && <section aria-labelledby="discovery-preferences" className="dv-filters pg-enter" style={css({ "--i": 4 })}>
        <h2 id="discovery-preferences">{t.filters.title} <small>{t.filters.optional}</small></h2>
        <nav aria-label={t.filters.looks} className="dv-chips">
          <Link prefetch={false} href={discoveryHref({ ...choice, look: undefined })} aria-current={!choice.look ? "true" : undefined}>{t.filters.allLooks}</Link>
          {looksForKind(kind).map((id) => <Link prefetch={false} key={id} href={discoveryHref({ ...choice, look: id })} aria-current={choice.look === id ? "true" : undefined}>
            <span aria-hidden="true" style={{ backgroundColor: looks[id].swatch }} />{looks[id].label}
          </Link>)}
        </nav>
        <details className="dv-more" open={!!choice.budget || choice.needs.length > 0}>
          <summary><span>{kind === "floors" ? t.filters.more.floors : t.filters.more.other}</span><span className="dv-more-icon" aria-hidden="true" /></summary>
          <div className="dv-more-body">
            {budgetsForKind(kind).length > 0 && <nav aria-label={t.filters.budget} className="dv-chips">
              <Link prefetch={false} href={discoveryHref({ ...choice, budget: undefined })} aria-current={!choice.budget ? "true" : undefined}>{t.filters.anyBudget}</Link>
              {budgetsForKind(kind).map((budget) => <Link prefetch={false} key={budget} href={discoveryHref({ ...choice, budget })} aria-current={choice.budget === budget ? "true" : undefined}>{t.filters.upTo(budget)}</Link>)}
            </nav>}
            {kind === "floors" && <nav aria-label={t.filters.conditions} className="dv-chips">
              <Link prefetch={false} href={toggle("heating")} aria-current={choice.needs.includes("heating") ? "true" : undefined}>{t.filters.heating}</Link>
              <Link prefetch={false} href={toggle("water")} aria-current={choice.needs.includes("water") ? "true" : undefined}>{t.filters.water}</Link>
              {choice.needs.length > 0 && <Link prefetch={false} href={discoveryHref({ ...choice, needs: [] })} className="dv-chip-clear">{t.filters.clearNeeds}</Link>}
            </nav>}
          </div>
        </details>
      </section>}

      <section aria-labelledby="discovery-results" className="discovery-results dv-results" aria-busy={items === undefined || undefined}>
        <div className="dv-results-head">
          <div>
            <h2 id="discovery-results">{items === undefined ? t.results.loading : items?.length ? t.results.count(items.length) : t.results.none}</h2>
            {!!items?.length && <p>{roomName} · {discoveryKinds[kind].label}{choice.look ? ` · ${looks[choice.look].label}` : ""}{choice.budget ? ` · ${t.filters.upTo(choice.budget)}` : ""}</p>}
          </div>
          <Link prefetch={false} href={catalogLink(choice)} className={items?.length ? "fx-btn fx-btn-wine" : "fx-link"}>{t.results.catalog} <ArrowIcon /></Link>
        </div>
        {items?.length ? <div className="dv-grid">
          {items.map(({ card, why }, index) => (
            <article className="discovery-result dv-card" key={card.seriesId} data-kind={kind} data-rv style={css({ "--i": index % 4 })}>
              <Link prefetch={false} href={card.href} className="dv-card-photo" aria-label={card.name}>
                {card.image ? <Image fill src={card.image} alt="" loading={index < 2 ? "eager" : "lazy"} sizes="(max-width: 700px) 46vw, (max-width: 1100px) 31vw, 24vw" /> : <span>{t.results.noPhoto}</span>}
              </Link>
              <div className="discovery-result-copy dv-card-copy">
                <h3><Link prefetch={false} href={card.href}>{card.title}</Link></h3>
                <strong className="dv-price">{card.price ?? t.results.noPrice}</strong>
                {card.context && <p>{card.context}</p>}
                {why.length > 0 && <p className="dv-why">{why.join(" · ")}</p>}
                {/* последният ред е еднакъв във всички карти: сравнение и проба на снимка, ако моделът е във визуализатора, иначе продуктът */}
                <div className="dv-card-actions">
                  <CompareButton kind={kind} id={card.id} name={card.name} />
                  <HeartButton variant="link" product={{ variantId: card.id, name: card.seriesName, colorName: card.colorName, code: card.code, href: card.href, image: card.image }} />
                  {card.tryable
                    ? <Link prefetch={false} className="discovery-try dv-try" href={`/vizualizator?material=${card.id}#snimka`}>{t.results.tryPhoto} <ArrowIcon /></Link>
                    : <Link prefetch={false} className="discovery-try dv-try" href={card.href}>{t.results.seeProduct} <ArrowIcon /></Link>}
                </div>
              </div>
            </article>
          ))}
        </div> : items === undefined ? null : <div className="dv-empty">
          <p>{items === null ? loadErrorPage.text : t.results.emptyText}</p>
          <Link prefetch={false} className="fx-btn fx-btn-wine" href={discoveryHref({ room, kind })}>{t.results.reset} <ArrowIcon /></Link>
        </div>}
      </section>
      <CompareTray returnTo={discoveryHref(choice)} />
    </>
  );
}
