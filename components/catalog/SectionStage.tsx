import { EditorialImage } from "@/components/retail/EditorialImage";
import type { SectionConfig } from "@/config/sections";
import { sectionStage, stageText } from "@/content/section-stage";
import { doorPortrait, productLayout, type ProductLayout } from "@/lib/catalog/presentation";
import type { CategoryTree } from "@/lib/catalog/routes";
import type { Category, Series } from "@/lib/catalog/types";

/**
 * Горната част на каталога (пети кръг, DESIGN.md): всеки раздел има свой жив елемент от истинските снимки на
 * продуктите в него. Подове: дъските се полагат една до друга. Стени: по панелите минава светлина. Врати: вратите
 * се отварят. Баня: плочките се нареждат на вълна. Навън: декинг под слънцето. Без движение при „намалено движение“.
 */
type Kind = "boards" | "slats" | "doors" | "tiles" | "deck";
const KIND: Record<SectionConfig["id"], Kind> = { floors: "boards", walls: "slats", doors: "doors", bath: "tiles", outdoor: "deck", pro: "tiles" };
const WANT: Record<Kind, ProductLayout[]> = { boards: ["boards"], slats: ["panels"], doors: ["doors"], tiles: ["tiles", "gallery", "details"], deck: ["boards"] };
const COUNT: Record<Kind, number> = { boards: 7, slats: 5, doors: 3, tiles: 12, deck: 3 };
/** Инструментите са малко и снимките им са сцени от работа: по-едри, три в ред */
const COLS = (id: SectionConfig["id"]) => (id === "pro" ? 3 : 4);
/** На ниво раздел: от кои категории са снимките (подове: ламинат, паркет, хибриден паркет — снимките са мостри на дъски) */
const ROOTS: Partial<Record<SectionConfig["id"], string[]>> = { floors: ["cat-38", "cat-47", "cat-401"], walls: ["cat-62"], outdoor: ["cat-65", "cat-329"], bath: ["cat-106"] };
/** Не са панели или настилка: бои, лепила, грунд, шпакловки, аксесоари (опаковките са с надписи) */
/** Серии, чиято първа снимка не е мостра на дъската: Skema Yles (схеми и бял профил на бял фон) */
const STAGE_SKIP = /^series-skema-yles/;
const NOT_SURFACE = /боя|лепил|грунд|шпакл|аксесоар|paint|primer|glue|adhesive|filler|accessor/iu;

/** n снимки, разпределени равномерно по списъка (различни марки и тонове, не първите n подред) */
function spread<T>(list: T[], n: number) {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
}

const spaced = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");

export function SectionStage({ section, root, tree, scope, lead }: { section: SectionConfig; root?: Category; tree: CategoryTree; scope: Series[]; lead: string }) {
  const text = sectionStage[section.id];
  const kind = KIND[section.id];
  // Снимките: за баня на ниво раздел се предпочитат плочките; в категорията — каквото има в нея.
  const pool = scope.flatMap((series) => {
    const layout = productLayout(series, tree);
    const variant = series.variants.find((v) => v.images[0]);
    if (!variant || NOT_SURFACE.test(series.name) || STAGE_SKIP.test(series.id)) return [];
    if (!root && ROOTS[section.id] && !ROOTS[section.id]!.includes(tree.root(series.categoryId)?.id ?? "")) return [];
    const image = variant.images[0];
    if (kind === "doors" && !doorPortrait(layout, image)) return [];
    return [{ id: series.id, image, layout, position: doorPortrait(layout, image) }];
  });
  const preferred = pool.filter((p) => WANT[kind].includes(p.layout));
  const cols = COLS(section.id);
  const images = spread(preferred.length >= COUNT[kind] / 2 ? preferred : pool, section.id === "pro" ? 9 : COUNT[kind]);
  const contain = kind === "tiles" && section.id !== "pro" && images.some((p) => p.layout !== "tiles");
  const variants = scope.reduce((n, s) => n + s.variants.length, 0);
  const title = root ? [root.name] : text.title;
  const showStage = images.length >= (kind === "doors" ? 2 : 3);

  return (
    <section className="ss" data-sec={section.id} data-kind={kind} data-compact={root ? "" : undefined} aria-labelledby="ss-title">
      <div className="ss-copy">
        <p className="ss-label">{root ? text.label : `${spaced(variants)} ${stageText.products}`}</p>
        <h1 id="ss-title" className="ss-title">
          {title.map((line, i) => <span key={line} className="ss-line" style={{ "--i": i } as React.CSSProperties}><span>{line}</span>{" "}</span>)}
        </h1>
        <p className="ss-lead">{lead}</p>
      </div>
      {showStage && (
        <div className={`ss-stage ss-${kind}`} data-fit={contain ? "contain" : undefined} role="img" aria-label={text.stage}>
          {kind === "doors"
            ? images.map((p, i) => (
              <span key={p.id} className="ss-door" style={{ "--i": i } as React.CSSProperties}>
                <EditorialImage src={p.image} alt="" sizes="(max-width: 900px) 30vw, 14vw" quality={60} loading={i === 0 ? "eager" : "lazy"} style={p.position ? { objectPosition: `${p.position} center` } : undefined} />
                <span className="ss-leaf" />
              </span>
            ))
            : kind === "deck"
              ? images.map((p, i) => (
                <span key={p.id} className="ss-photo" style={{ "--i": i } as React.CSSProperties}>
                  <EditorialImage src={p.image} alt="" sizes="(max-width: 900px) 34vw, 20vw" quality={55} loading="eager" fetchPriority={i === 1 ? "high" : "auto"} />
                </span>
              ))
              : images.map((p, i) => (
                <span key={p.id} className={kind === "boards" ? "ss-board" : kind === "slats" ? "ss-slat" : "ss-tile"} style={{ "--i": i, "--r": Math.floor(i / cols), "--c": i % cols } as React.CSSProperties}>
                  <EditorialImage src={p.image} alt="" sizes={kind === "boards" ? "(max-width: 900px) 80vw, 44vw" : kind === "slats" ? "(max-width: 900px) 18vw, 9vw" : "(max-width: 900px) 22vw, 11vw"} quality={55} loading={i < 2 ? "eager" : "lazy"} />
                </span>
              ))}
          {(kind === "slats" || kind === "tiles") && <span className="ss-light" aria-hidden="true" />}
          {kind === "deck" && <span className="ss-sun" aria-hidden="true" />}
        </div>
      )}
    </section>
  );
}
