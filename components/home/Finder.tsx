"use client";

/**
 * Помощникът за избор на началната страница (панел на светло бордо от макета).
 * Тук само се събират отговорите; резултатите (10–15 серии с обяснение) са във Фаза 3 на /pomoshtnik.
 */
import Link from "next/link";
import { useState } from "react";
import { ArrowIcon } from "@/components/icons";
import { finderDefaults, finderQuestions, type NeedId, type ToneId } from "@/content/finder";
import { finderBlock } from "@/content/home";
import type { RoomId } from "@/content/rooms";
import { finderHref, finderSummary } from "@/lib/finder";

export function Finder() {
  const [room, setRoom] = useState<RoomId>(finderDefaults.room);
  const [needs, setNeeds] = useState<NeedId[]>(finderDefaults.needs);
  const [tone, setTone] = useState<ToneId>(finderDefaults.tone);
  const toggleNeed = (id: NeedId) => setNeeds((n) => (n.includes(id) ? n.filter((x) => x !== id) : [...n, id]));
  const answers = { room, needs, tone };

  return (
    <section data-reveal className="wrap mt-section">
      <div className="flex flex-wrap gap-x-18 gap-y-10 rounded-hero bg-wine-soft p-panel">
        <div className="flex flex-[1_1_var(--m2-basis-320)] flex-col gap-4.5">
          <p className="lbl">{finderBlock.label}</p>
          <h2 className="h2">{finderBlock.title}</h2>
          <p className="max-w-measure text-fg-secondary">{finderBlock.text}</p>
        </div>

        <div className="flex flex-[1.3_1_var(--m2-basis-420)] flex-col gap-7 max-sm:basis-full">
          <Question id="q-room" title={finderQuestions.room.title}>
            {finderQuestions.room.options.map((o) => (
              <button key={o.id} type="button" className="chip" aria-pressed={room === o.id} onClick={() => setRoom(o.id)}>
                {o.label}
              </button>
            ))}
          </Question>
          <Question id="q-needs" title={finderQuestions.needs.title}>
            {finderQuestions.needs.options.map((o) => (
              <button key={o.id} type="button" className="chip" aria-pressed={needs.includes(o.id)} onClick={() => toggleNeed(o.id)}>
                {o.label}
              </button>
            ))}
          </Question>
          <Question id="q-tone" title={finderQuestions.tone.title}>
            {finderQuestions.tone.options.map((o) => (
              <button key={o.id} type="button" className="chip" aria-pressed={tone === o.id} onClick={() => setTone(o.id)}>
                <span aria-hidden="true" className={`tone-dot tone-${o.id}`} />
                {o.label}
              </button>
            ))}
          </Question>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-finder-divider pt-6">
            <p aria-live="polite">
              {finderBlock.summary} <span className="font-medium">{finderSummary(answers)}</span>
            </p>
            <Link href={finderHref(finderBlock.href, answers)} className="btn btn-p max-sm:w-full">
              {finderBlock.submit} <ArrowIcon />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Question({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p id={id} className="font-medium">
        {title}
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {children}
      </div>
    </div>
  );
}
