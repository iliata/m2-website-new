/**
 * Чертежите на конфигуратора на врати: собствени SVG, без снимки на производителя. Всички са схематични.
 * Цветовете са класове от styles/configurator.css; цветът на крилото, стъклото и дръжката идва от данните
 * (`swatch`) и влиза като CSS променлива, не като стойност в компонента.
 */
import type { CSSProperties, ReactNode } from "react";
import type { DoorSketch, LockFunction } from "@/lib/doors/types";

const vars = (v: Record<string, string | undefined>) => Object.fromEntries(Object.entries(v).filter(([, value]) => !!value)) as CSSProperties;

/** Крило 100 × 220 в началото на координатите: панели, фрези и стъкло от данните */
function Leaf({ sketch }: { sketch?: DoorSketch }) {
  return (
    <g>
      <rect className="dc-svg-leaf" x="0" y="0" width="100" height="220" rx="1.5" />
      {sketch?.panels?.map(([x, y, w, h], i) => (
        <g key={`p${i}`}>
          <rect className="dc-svg-groove-light" x={x + 0.7} y={y + 0.7} width={w} height={h} />
          <rect className="dc-svg-groove" x={x} y={y} width={w} height={h} />
        </g>
      ))}
      {sketch?.lines?.map(([x1, y1, x2, y2], i) => (
        <g key={`l${i}`}>
          <line className="dc-svg-groove-light" x1={x1 + 0.7} y1={y1 + 0.7} x2={x2 + 0.7} y2={y2 + 0.7} />
          <line className="dc-svg-groove" x1={x1} y1={y1} x2={x2} y2={y2} />
        </g>
      ))}
      {sketch?.glass?.map(([x, y, w, h], i) => (
        <rect key={`g${i}`} className="dc-svg-glass" x={x} y={y} width={w} height={h} rx="1" />
      ))}
    </g>
  );
}

/** Малкият чертеж в картата на модела */
export function ModelThumb({ sketch, swatch }: { sketch?: DoorSketch; swatch?: string }) {
  return (
    <svg className="dc-thumb" viewBox="-4 -4 108 228" aria-hidden="true" style={vars({ "--dc-leaf": swatch })}>
      <Leaf sketch={sketch} />
    </svg>
  );
}

export interface PreviewProps {
  /** двукрила врата: чертежът на второто крило; без него двете са еднакви */
  passiveSketch?: DoorSketch;
  sketch?: DoorSketch;
  /** цветът на крилото, стъклото и дръжката от данните (#rrggbb), ако ги има */
  swatch?: string;
  glassSwatch?: string;
  handleSwatch?: string;
  side?: "left" | "right";
  sliding: boolean;
  /** видими панти: врата с фалц */
  hinges: boolean;
  handle: boolean;
  double: boolean;
  label: string;
}

/** Изгледът на вратата отпред: крило, каса или релса, панти и дръжка според избора */
export function DoorPreview({ sketch, passiveSketch, swatch, glassSwatch, handleSwatch, side, sliding, hinges, handle, double, label }: PreviewProps) {
  // пантите са откъм `side`; дръжката е от другата страна
  const hingeLeft = side !== "right";
  const leafX = 30;
  const width = double ? 260 : 160;
  const one = (x: number, hingesOnLeft: boolean, key: string, drawn = sketch) => (
    <g key={key} transform={`translate(${x} 22)`}>
      <Leaf sketch={drawn} />
      {hinges && !sliding && [34, 110, 186].map((y) => <rect key={y} className="dc-svg-metal" x={hingesOnLeft ? -3.5 : 99.5} y={y} width="4" height="13" rx="1.2" />)}
      {handle && (
        <g className="dc-svg-handle" transform={`translate(${hingesOnLeft ? 88 : 12} 112)`}>
          <rect x="-2.6" y="-7" width="5.2" height="14" rx="2.6" />
          <rect x={hingesOnLeft ? -15 : -1.2} y="-1.6" width="16.2" height="3.2" rx="1.6" />
        </g>
      )}
    </g>
  );
  return (
    <svg className="dc-preview-svg" viewBox={`0 0 ${width} 262`} role="img" aria-label={label} style={vars({ "--dc-leaf": swatch, "--dc-glass": glassSwatch, "--dc-metal": handleSwatch })}>
      {sliding ? (
        <rect className="dc-svg-rail" x="14" y="12" width={width - 28} height="6" rx="3" />
      ) : (
        <path className="dc-svg-frame" d={`M22 246 V14 H${width - 22} V246 H${width - 30} V22 H30 V246 Z`} />
      )}
      {double ? [one(leafX, true, "a"), one(leafX + 100, false, "b", passiveSketch ?? sketch)] : one(leafX, hingeLeft, "a")}
      <line className="dc-svg-floor" x1="6" y1="246.5" x2={width - 6} y2="246.5" />
    </svg>
  );
}

/** Изглед отгоре на плъзгаща врата: по стената (крилото пред стената) или в стената (крилото в касета) */
export function SlidingDiagram({ cassette, double, texts }: { cassette: boolean; double: boolean; texts: { label: string; leaf: string; open: string } }) {
  // стената е на y 60–76; отворът е по средата; отвореното крило е отстрани: пред стената или вътре в нея
  const leaf = (x: number) => (cassette ? <rect className="dc-svg-leafcut" x={x} y="65" width="84" height="6" /> : <rect className="dc-svg-leafcut" x={x} y="80" width="84" height="6" />);
  const left = double ? 28 : 118;
  const right = double ? 208 : 118;
  return (
    <svg className="dc-diagram" viewBox="0 0 320 132" role="img" aria-label={texts.label}>
      <rect className="dc-svg-wall" x="0" y="60" width={double ? 114 : 118} height="16" />
      <rect className="dc-svg-wall" x={double ? 206 : 202} y="60" width={double ? 114 : 118} height="16" />
      {cassette && <rect className="dc-svg-void" x={double ? 26 : 204} y="63.5" width="88" height="9" />}
      {cassette && double && <rect className="dc-svg-void" x="206" y="63.5" width="88" height="9" />}
      {double ? [<g key="a">{leaf(left)}</g>, <g key="b">{leaf(right)}</g>] : leaf(206)}
      <path className="dc-svg-accent" d={double ? "M152 104 H122 m9 -6 l-9 6 l9 6 M168 104 H198 m-9 -6 l9 6 l-9 6" : "M130 104 H190 m-9 -6 l9 6 l-9 6"} />
      <text className="dc-svg-text" x="160" y="48" textAnchor="middle">
        {texts.open}
      </text>
      <text className="dc-svg-text is-strong" x={double ? 70 : 248} y={cassette ? 52 : 104} textAnchor="middle">
        {texts.leaf}
      </text>
    </svg>
  );
}

/** Двуглава стрелка с размер */
function Dim({ x1, y1, x2, y2, children, tx, ty }: { x1: number; y1: number; x2: number; y2: number; tx: number; ty: number; children: ReactNode }) {
  const vertical = x1 === x2;
  const head = (x: number, y: number, dir: 1 | -1) => (vertical ? `M${x - 4} ${y + 6 * dir} L${x} ${y} L${x + 4} ${y + 6 * dir}` : `M${x + 6 * dir} ${y - 4} L${x} ${y} L${x + 6 * dir} ${y + 4}`);
  return (
    <g>
      <path className="dc-svg-dim" d={`M${x1} ${y1} L${x2} ${y2} ${head(x1, y1, 1)} ${head(x2, y2, -1)}`} />
      <text className="dc-svg-text" x={tx} y={ty} textAnchor={vertical ? "start" : "middle"}>
        {children}
      </text>
    </g>
  );
}

/** Отворът в стената, гледан отпред: ширина и височина от готовия под */
export function OpeningDiagram({ width, height, label }: { width: string; height: string; label: string }) {
  return (
    <svg className="dc-diagram" viewBox="0 0 320 236" role="img" aria-label={label}>
      <path className="dc-svg-wall" d="M0 0 H320 V214 H222 V44 H98 V214 H0 Z" />
      <rect className="dc-svg-void" x="98" y="44" width="124" height="170" />
      <line className="dc-svg-floor" x1="0" y1="214.5" x2="320" y2="214.5" />
      <Dim x1={98} y1={28} x2={222} y2={28} tx={160} ty={20}>
        {width}
      </Dim>
      <Dim x1={240} y1={44} x2={240} y2={214} tx={248} ty={133}>
        {height}
      </Dim>
    </svg>
  );
}

/**
 * Изглед отгоре: стената, отворът, крилото и дъгата му. Клиентът стои долу, от страната, към която вратата се
 * отваря. Двете половини на чертежа се натискат с мишка или пръст; от клавиатурата изборът е с бутоните под него.
 */
export function SideDiagram({ side, onPick, texts }: { side?: "left" | "right"; onPick: (side: "left" | "right") => void; texts: { label: string; you: string; hinge: string } }) {
  const door = (which: "left" | "right") => {
    const x = which === "left" ? 100 : 220;
    const on = side === which;
    return (
      <g key={which} className={on ? "dc-svg-door is-on" : side ? "dc-svg-door is-off" : "dc-svg-door"}>
        <path className="dc-svg-arc" d={which === "left" ? "M220 56 A120 120 0 0 1 100 176" : "M100 56 A120 120 0 0 0 220 176"} />
        <line className="dc-svg-swing" x1={x} y1="56" x2={x} y2="176" />
        <circle className="dc-svg-hinge" cx={x} cy="56" r="5.5" />
        {on && (
          <text className="dc-svg-text is-strong" x={which === "left" ? x - 10 : x + 10} y="78" textAnchor={which === "left" ? "end" : "start"}>
            {texts.hinge}
          </text>
        )}
      </g>
    );
  };
  return (
    <svg className="dc-diagram" viewBox="0 0 320 226" role="img" aria-label={texts.label}>
      <rect className="dc-svg-wall" x="0" y="40" width="100" height="16" />
      <rect className="dc-svg-wall" x="220" y="40" width="100" height="16" />
      {door("left")}
      {door("right")}
      <circle className="dc-svg-you" cx="160" cy="196" r="7" />
      <path className="dc-svg-you" d="M148 222 a12 12 0 0 1 24 0 z" />
      <text className="dc-svg-text" x="182" y="208">
        {texts.you}
      </text>
      <rect className="dc-svg-hit" x="0" y="0" width="160" height="226" onClick={() => onPick("left")} aria-hidden="true" />
      <rect className="dc-svg-hit" x="160" y="0" width="160" height="226" onClick={() => onPick("right")} aria-hidden="true" />
    </svg>
  );
}

/** Разрез отгоре при касата: с фалц крилото стъпва върху касата, без фалц е в една равнина с нея */
export function RebateDiagram({ kind }: { kind: "rebated" | "flush" }) {
  return (
    <svg className="dc-diagram dc-diagram-sm" viewBox="0 0 160 84" aria-hidden="true">
      {kind === "rebated" ? (
        <>
          <rect className="dc-svg-wall" x="12" y="30" width="42" height="40" />
          <path className="dc-svg-leafcut" d="M44 20 H154 V56 H58 V30 H44 Z" />
          <path className="dc-svg-accent" d="M44 20 V30 H58" />
        </>
      ) : (
        <>
          <rect className="dc-svg-wall" x="12" y="24" width="42" height="46" />
          <rect className="dc-svg-leafcut" x="58" y="24" width="96" height="32" />
          <path className="dc-svg-accent" d="M12 24 H154" />
        </>
      )}
    </svg>
  );
}

/** Разрез отгоре през стената: какво точно се мери за касата */
export function WallDiagram({ value, label }: { value: string; label: string }) {
  return (
    <svg className="dc-diagram" viewBox="0 0 320 150" role="img" aria-label={label}>
      <rect className="dc-svg-wall" x="0" y="45" width="128" height="60" />
      <rect className="dc-svg-wall" x="212" y="45" width="108" height="60" />
      <path className="dc-svg-plaster" d="M0 45 H128 M0 105 H128 M212 45 H320 M212 105 H320" />
      <path className="dc-svg-leafcut" d="M128 39 H138 V111 H128 M212 39 H202 V111 H212" />
      <Dim x1={58} y1={45} x2={58} y2={105} tx={68} ty={80}>
        {value}
      </Dim>
    </svg>
  );
}

/** Иконите на четирите начина на заключване */
export function LockIcon({ fn }: { fn: LockFunction }) {
  return (
    <svg className="dc-icon" viewBox="0 0 48 48" aria-hidden="true">
      <rect className="dc-svg-plate" x="15" y="5" width="18" height="38" rx="9" />
      {fn === "none" && <circle className="dc-svg-ink" cx="24" cy="24" r="3" />}
      {fn === "key" && <path className="dc-svg-ink" d="M24 17 a4.2 4.2 0 1 1 0 8.4 a4.2 4.2 0 1 1 0 -8.4 M21.6 24.4 L20 33 H28 L26.4 24.4" />}
      {fn === "cylinder" && <path className="dc-svg-ink" d="M24 14 a5.6 5.6 0 1 1 0 11.2 a5.6 5.6 0 1 1 0 -11.2 M21 24.6 V34 H27 V24.6 M24 17 V22" />}
      {fn === "wc" && <path className="dc-svg-ink" d="M24 16 a8 8 0 1 1 0 16 a8 8 0 1 1 0 -16 M18.5 24 H29.5" />}
    </svg>
  );
}

/** Схематична дръжка: една и съща за всички модели, защото в сайта още няма снимки с позволение */
export function HandleIcon({ swatch }: { swatch?: string }) {
  return (
    <svg className="dc-icon dc-icon-wide" viewBox="0 0 72 48" aria-hidden="true" style={vars({ "--dc-metal": swatch })}>
      <circle className="dc-svg-handle" cx="18" cy="24" r="11" />
      <rect className="dc-svg-handle" x="14" y="20.5" width="50" height="7" rx="3.5" />
    </svg>
  );
}
