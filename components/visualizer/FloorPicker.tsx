"use client";
/**
 * Изборът на под във визуализатора: филтри по вид, цвят и марка (решение 6) и решетката с мострите.
 * Изборът не презарежда страницата — стаята се прерисува на място.
 * Мострите идват на порции (преглед Д4): първите 12, после още при доближаване до края или с бутона.
 */

const BATCH = 12;
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { visualizerText as t } from "@/content/visualizer";
import type { VizFloor } from "./types";

export function FloorPicker({
  floors,
  current,
  onPick,
  kindLabels,
  toneLabels,
}: {
  floors: VizFloor[];
  current: string;
  onPick: (id: string) => void;
  kindLabels: Record<string, string>;
  toneLabels: Record<string, string>;
}) {
  const [kind, setKind] = useState<string | null>(null);
  const [tone, setTone] = useState<string | null>(null);
  const [brand, setBrand] = useState("");
  const kinds = useMemo(() => [...new Set(floors.map((f) => f.kind))], [floors]);
  const tones = useMemo(() => Object.keys(toneLabels).filter((k) => floors.some((f) => f.tone === k)), [floors, toneLabels]);
  const brands = useMemo(() => [...new Set(floors.map((f) => f.brand).filter((b): b is string => !!b))].sort((a, b) => a.localeCompare(b, "bg")), [floors]);
  const shown = floors.filter((f) => (!kind || f.kind === kind) && (!tone || f.tone === tone) && (!brand || f.brand === brand));
  // нов филтър → отначало: броят е вързан за филтъра
  const filterKey = `${kind}|${tone}|${brand}`;
  const [shownFor, setShownFor] = useState({ key: filterKey, n: BATCH });
  const limit = shownFor.key === filterKey ? shownFor.n : BATCH;
  const setLimit = (next: (n: number) => number) => setShownFor((s) => ({ key: filterKey, n: next(s.key === filterKey ? s.n : BATCH) }));
  const more = useRef<HTMLButtonElement>(null);
  // още мостри, когато бутонът „Покажете още“ наближи екрана
  useEffect(() => {
    const el = more.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setLimit((n) => n + BATCH), { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setLimit е нов при всяко рисуване; наблюдателят се пуска наново при нов брой
  }, [limit, shown.length]);

  return (
    <section aria-labelledby="viz-pick" className="mt-section">
      <h2 id="viz-pick" className="h2">
        {t.pick}
      </h2>
      <p className="mt-2 text-fg-secondary">{t.count(shown.length)}</p>
      <div className="mt-6 flex flex-col gap-4">
        <div role="group" aria-label={t.filters.kind} className="chip-row gap-2">
          <button type="button" className="chip" aria-pressed={!kind} onClick={() => setKind(null)}>
            {t.filters.all}
          </button>
          {kinds.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>
              {kindLabels[k] ?? k}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div role="group" aria-label={t.filters.tone} className="chip-row items-center gap-2">
            {tones.map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={tone === k} onClick={() => setTone(tone === k ? null : k)}>
                <span aria-hidden="true" className={`tone-dot tone-${k}`} />
                {toneLabels[k]}
              </button>
            ))}
          </div>
          {brands.length > 1 && (
            <label className="flex items-center gap-2 text-chip">
              <span className="sr-only">{t.filters.brand}</span>
              <select className="select" value={brand} onChange={(e) => setBrand(e.target.value)}>
                <option value="">{t.filters.allBrands}</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="mt-8 text-fg-secondary">{t.filters.none}</p>
      ) : (
        <div className="grid-catalog mt-8 gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
          {shown.slice(0, limit).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onPick(f.id)}
              aria-pressed={f.id === current}
              className="zoom group flex flex-col gap-3 text-left"
            >
              <div className="relative aspect-square overflow-hidden rounded-card bg-surface outline-2 outline-offset-2 outline-transparent group-aria-pressed:outline-fg">
                {f.image && <Image src={f.image} alt="" fill sizes="(min-width: 700px) 25vw, 50vw" className="im object-cover" />}
              </div>
              <div>
                <p className="font-medium">{f.name}</p>
                <p className="text-small text-fg-secondary">{[f.colorName, f.price].filter(Boolean).join(" · ")}</p>
              </div>
            </button>
          ))}
        </div>
      )}
      {shown.length > limit && (
        <div className="mt-12 flex justify-center">
          <button ref={more} type="button" className="btn btn-o" onClick={() => setLimit((n) => n + BATCH)}>
            {t.more}
          </button>
        </div>
      )}
    </section>
  );
}
