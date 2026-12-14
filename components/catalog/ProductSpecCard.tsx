import { specSchemas, specUnknown, type SpecGroup, type specRows } from "@/lib/catalog/spec-card";

type SpecRow = ReturnType<typeof specRows>[number];

function DoorGuide() {
  return (
    <details className="spec-guide">
      <summary>Как се измерва и гледа посоката на вратата</summary>
      <svg viewBox="0 0 360 142" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" strokeWidth="1.5">
          <path strokeDasharray="4 3" d="M7 8h90v110H7z" />
          <path d="M14 15h76v103H14zM22 22h60v96H22zM72 70h5" />
          <path d="M108 12h15m-15 18h15m-15 18h15" />
          <path d="M168 56h73M168 56v49m0 0a49 49 0 0 0 49-49m56 0h73m0 0v49m0 0a49 49 0 0 1-49-49" />
          <circle cx="168" cy="56" r="3" fill="currentColor" />
          <circle cx="346" cy="56" r="3" fill="currentColor" />
        </g>
        <g fill="currentColor" fontSize="11">
          <text x="127" y="16">Отвор</text><text x="127" y="34">Каса</text><text x="127" y="52">Крило</text>
          <text x="182" y="125">Лява</text><text x="306" y="125">Дясна</text>
        </g>
      </svg>
      <p>Крилото се движи, касата го държи, а отворът е мястото в стената за касата. Измерете отвора по ширина и височина и отделно измерете дебелината на стената.</p>
      <p>Застанете от страната, към която се отваря крилото. Ако пантите са вляво, посоката е лява, а ако са вдясно, е дясна. Потвърдете означението за избрания модел при запитване.</p>
    </details>
  );
}

function Rows({ rows }: { rows: SpecRow[] }) {
  return (
    <dl className="spec-list">
      {rows.map(({ key, label, value, help }) => (
        <div className="spec-row" key={key}>
          <dt className="text-fg-secondary">
            {help ? (
              <details className="spec-help">
                <summary>{label}</summary>
                <p>{help}</p>
              </details>
            ) : label}
          </dt>
          <dd className={value ? "" : "text-fg-secondary"}>{value ?? specUnknown}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Първо важното, което знаем; после останалото, което знаем. Всичко без данни е свито зад „Още характеристики“,
 * вместо дълъг списък „Уточнява се при запитване“ (обходът от 2026-12, жалба T04). Ако за продукта не знаем нито едно
 * важно поле, важните се показват, за да се вижда какво да се пита.
 */
export function ProductSpecCard({ group, rows }: { group: SpecGroup; rows: SpecRow[] }) {
  const { heading, doorGuide } = specSchemas[group];
  const key = rows.filter(({ importance }) => importance === "key");
  const known = [...key.filter(({ value }) => value), ...rows.filter(({ importance, value }) => importance === "secondary" && value)];
  const bare = !key.some(({ value }) => value);
  const shown = bare ? [...key, ...known] : known;
  const rest = rows.filter((row) => !shown.includes(row));
  return (
    <section className="wrap mt-26 product-spec-card" aria-labelledby="product-spec-title">
      <div>
        <h2 className="h2" id="product-spec-title">{heading}</h2>
        {doorGuide && <DoorGuide />}
      </div>
      <div className="min-w-0">
        <Rows rows={shown} />
        {rest.length > 0 && (
          <details className="spec-more">
            <summary>Още характеристики <span className="text-fg-secondary">· {rest.length} {rest.length === 1 ? "се уточнява" : "се уточняват"} при запитване</span></summary>
            <Rows rows={rest} />
          </details>
        )}
      </div>
    </section>
  );
}
