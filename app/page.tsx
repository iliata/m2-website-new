import Image from "next/image";
import { Logo } from "@/components/Logo";
import { sections } from "@/config/sections";
import { placeholderImages } from "@/content/placeholder-images";
import { site } from "@/content/site";

/**
 * ВРЕМЕННА страница за Фаза 0: показва основата и нарязаните снимки за преглед.
 * Във Фаза 1 се заменя с началната страница по _start/home.html.
 */
export default function Phase0Page() {
  const { hero, dollhouse, planks, swatches, roomFloors } = placeholderImages;
  return (
    <main className="mx-auto max-w-site px-5 py-8 md:px-11">
      <header className="flex items-center justify-between border-b border-line pb-6">
        <Logo />
        <a href={site.phone.href} className="rounded-pill border border-border px-4 py-2 text-sm">
          {site.phone.display}
        </a>
      </header>

      <section className="py-10">
        <p className="text-sm text-fg-secondary">Фаза 0 · временна страница за преглед</p>
        <h1 className="mt-2 text-4xl font-normal tracking-tight">Основата е готова</h1>
        <p className="mt-3 max-w-2xl text-fg-secondary">
          Снимките по-долу са нарязани от одобрения макет. Те са временни, докато дойдат истинските.
          Шоурум: {site.showroom.city}, {site.showroom.address}.
        </p>
      </section>

      <Group title="Първи екран и къщата">
        <div className="grid gap-4 md:grid-cols-2">
          {[hero, dollhouse].map((im) => (
            <Image key={im.src} {...im} sizes="(min-width: 768px) 50vw, 100vw" className="h-auto w-full rounded-card" />
          ))}
        </div>
      </Group>

      <Group title="„Какво търсите?“ — шестте раздела">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
          {sections.map((s) => (
            <figure key={s.id}>
              {s.image ? (
                <Image src={s.image.src} alt={s.image.alt} width={800} height={1000} sizes="(min-width: 768px) 16vw, 50vw" className="h-auto w-full rounded-card" />
              ) : (
                <div className="flex aspect-[4/5] items-center justify-center rounded-card border border-dashed border-border p-4 text-center text-sm text-fg-secondary">
                  Няма снимка в макета
                </div>
              )}
              <figcaption className="mt-2 text-sm">{s.label}</figcaption>
            </figure>
          ))}
        </div>
      </Group>

      <Group title="Дъски и кръгчетата за цвят">
        <div className="grid grid-cols-3 gap-4 md:grid-cols-9">
          {planks.map((p, i) => (
            <figure key={p.src} className="flex flex-col items-center gap-3">
              <Image {...p} sizes="(min-width: 768px) 11vw, 33vw" className="h-auto w-full rounded-card bg-white" />
              <Image {...swatches[i]} sizes="48px" className="h-12 w-12 rounded-pill" />
            </figure>
          ))}
        </div>
      </Group>

      <Group title="Една стая с пет пода">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {roomFloors.map((r) => (
            <Image key={r.src} {...r} sizes="(min-width: 768px) 20vw, 50vw" className="h-auto w-full rounded-card" />
          ))}
        </div>
      </Group>
    </main>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-8">
      <h2 className="mb-5 text-xl font-normal">{title}</h2>
      {children}
    </section>
  );
}
