"use client";
/**
 * Конфигураторът на интериорни врати (DECISIONS.md № 96–104, docs/DOOR-CONFIGURATOR.md). Седем кратки стъпки,
 * по едно решение на стъпка; „Още настройки“ е за останалото. Изгледът и цената по редове се виждат през цялото
 * време: вдясно на широк екран, в лентата долу на телефон.
 *
 * Тук няма правила: кое е възможно, колко струва и как се описва идват от lib/doors/ (чисти функции) и от
 * данните. Изборът на клиента стои в адреса, затова връзката отваря същата конфигурация.
 */
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { CheckIcon, ChevronIcon } from "@/components/icons";
import {
  DOOR_CONFIGURATOR_PATH,
  doorAdvanced,
  doorHandleText,
  doorLockText,
  doorParamLabel,
  doorPriceText,
  doorRebateText,
  doorSecondText,
  doorSideText,
  doorSlidingText,
  doorSizeText,
  doorSteps,
  doorUi,
  doorWallText,
  type DoorStepId,
} from "@/content/door-configurator";
import { applies, availability, choose, conflicts, isComplete, isDouble, isSliding, missing, optionOf, optionsOf, setQty, setWall, unconfirmed, wallRangeOf } from "@/lib/doors/engine";
import { centsText, priceSummary } from "@/lib/doors/pricing";
import { decodeState, encodeState } from "@/lib/doors/share";
import { describe, shortName } from "@/lib/doors/summary";
import { lockFunctions, MAX_QTY, WALL_MM, type DoorDataset, type DoorOption, type LockFunction, type ParamId } from "@/lib/doors/types";
import { DoorPreview, HandleIcon, LockIcon, ModelThumb, OpeningDiagram, RebateDiagram, SideDiagram, SlidingDiagram, WallDiagram } from "./DoorDiagrams";
import { ChoiceList, Finish, OptionCards, PricePanel, priceLabel, type Cfg } from "./DoorParts";

/** Къде се сменя всеки ред от избора: в коя стъпка. Останалото е в „Още настройки“. */
const STEP_OF: Partial<Record<string, DoorStepId>> = {
  model: "model",
  colour: "model",
  width: "size",
  passiveModel: "second",
  passiveWidth: "second",
  side: "side",
  rebate: "rebate",
  wall: "frame",
  wallRange: "frame",
  slidingSystem: "sliding",
  lockFunction: "lock",
  handleModel: "handle",
  handleColour: "handle",
};

/** Основните избори на всяка стъпка: без тях „Напред“ не продължава */
const WANTS: Record<DoorStepId, ParamId[]> = {
  model: ["model", "colour"],
  size: ["width"],
  second: ["passiveModel", "passiveWidth"],
  side: ["side"],
  rebate: ["rebate"],
  frame: [],
  sliding: ["slidingSystem"],
  lock: ["lockFunction"],
  handle: ["handleModel", "handleColour"],
  review: [],
};

const isLockFunction = (id: string): id is LockFunction => lockFunctions.some((f) => f === id);
const cm = (mm: number) => `${(mm / 10).toLocaleString("bg-BG")} ${doorSizeText.unit}`;

export function DoorConfigurator({
  dataset: ds,
  showPrices,
  initialShare,
  initialCollection,
  live,
}: {
  dataset: DoorDataset;
  showPrices: boolean;
  /** изборът от адреса (lib/doors/share.ts); празен текст → нова врата */
  initialShare: string;
  /** колекцията от страницата на вратата, от която е дошъл клиентът */
  initialCollection?: string;
  live: boolean;
}) {
  const uid = useId();
  const [start] = useState(() => decodeState(ds, initialShare));
  const [state, setState] = useState(start.state);
  const [collection, setCollection] = useState(
    () => optionOf(ds, "model", start.state.values.model)?.group ?? (ds.collections.some((c) => c.id === initialCollection) ? initialCollection! : (ds.collections[0]?.id ?? "")),
  );
  // линиите на производителя (напр. Optimo, Premium): при повече от една колекциите се показват по линия
  const brandLines = [...new Set(ds.collections.map((c) => c.line ?? ""))].filter(Boolean);
  const [pickedLine, setLine] = useState<string | null>(null);
  const line = pickedLine ?? ds.collections.find((c) => c.id === collection)?.line ?? brandLines[0];
  const shownCollections = brandLines.length > 1 ? ds.collections.filter((c) => (c.line ?? "") === line) : ds.collections;
  // колекция без нито един чертеж: моделите са само с име и описание, без еднакви празни правоъгълници
  const collectionDrawn = ds.params.model.some((m) => m.group === collection && m.sketch && Object.keys(m.sketch).length > 0);
  const [stepId, setStepId] = useState<DoorStepId>(() => (isComplete(ds, start.state) ? "review" : "model"));
  const [advanced, setAdvanced] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [wallText, setWallText] = useState(start.state.wallMm === null ? "" : String(start.state.wallMm));
  const [wallUnknown, setWallUnknown] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const advancedRef = useRef<HTMLElement>(null);
  const moved = useRef(false);

  const sliding = isSliding(state);
  const twoLeaves = isDouble(state);
  const steps: DoorStepId[] = ["model", "size", ...(twoLeaves ? (["second"] as const) : []), "side", ...(sliding ? (["sliding"] as const) : (["rebate", "frame"] as const)), "lock", "handle", "review"];
  const current: DoorStepId = steps.includes(stepId) ? stepId : sliding ? "sliding" : "rebate";
  const index = steps.indexOf(current);
  const basicCount = steps.length - 1;

  const needs = (id: DoorStepId): ParamId[] => WANTS[id].filter((param) => applies(ds, state, param) && optionsOf(ds, param).length > 0 && !state.values[param]);
  const reachable = (i: number) => steps.slice(0, i).every((id) => needs(id).length === 0);
  const stepNeeds = needs(current);

  const lines = describe(ds, state);
  const prices = priceSummary(ds, state, showPrices);
  const open = missing(ds, state);
  const clashes = conflicts(ds, state);
  const complete = open.length === 0 && clashes.length === 0;
  const notes = unconfirmed(ds, state);
  const share = encodeState(state);
  const name = doorUi.itemName(shortName(ds, state));

  const cfg: Cfg = { ds, state, uid, pick: (param, id) => setState((s) => choose(ds, s, param, id)) };

  // изборът стои в адреса: презареждането и връзката за споделяне отварят същата врата
  const wroteUrl = useRef(false);
  useEffect(() => {
    const pristine = state.touched.length === 0 && state.wallMm === null && state.qty === 1;
    // без избор при отварянето адресът не се пипа: в готовата страница конфигураторът първо е без избор, а връзката с
    // избора се чете след това (DoorConfiguratorFromUrl); презаписването тук я губеше
    if (pristine && !wroteUrl.current) return;
    wroteUrl.current = true;
    window.history.replaceState(null, "", pristine ? DOOR_CONFIGURATOR_PATH : `${DOOR_CONFIGURATOR_PATH}?${encodeState(state)}`);
  }, [state]);

  // след смяна на стъпката: началото ѝ е на екрана и заглавието е на фокус (за клавиатура и екранен четец)
  useEffect(() => {
    if (!moved.current) return;
    topRef.current?.scrollIntoView({ block: "start" });
    titleRef.current?.focus({ preventScroll: true });
  }, [current]);

  const go = (id: DoorStepId) => {
    moved.current = true;
    setSheet(false);
    setStepId(id);
  };
  /** към мястото, където се сменя този избор: стъпката му или „Още настройки“ */
  const goParam = (key: string) => {
    const step = STEP_OF[key];
    if (step && steps.includes(step)) return go(step);
    setSheet(false);
    setAdvanced(true);
    requestAnimationFrame(() => {
      advancedRef.current?.scrollIntoView({ block: "start" });
      advancedRef.current?.querySelector<HTMLElement>(`[data-door-param="${key}"] input:not(:disabled)`)?.focus({ preventScroll: true });
    });
  };
  const onWall = (text: string) => {
    setWallText(text);
    setWallUnknown(false);
    const mm = Number(text.trim());
    const valid = /^\d{2,3}$/.test(text.trim()) && mm >= WALL_MM.min && mm <= WALL_MM.max;
    setState((s) => setWall(ds, s, valid ? mm : null));
  };

  const model = optionOf(ds, "model", state.values.model);
  const colour = optionOf(ds, "colour", state.values.colour);
  const width = optionOf(ds, "width", state.values.width);
  const handle = optionOf(ds, "handleModel", state.values.handleModel);
  const handleColour = optionOf(ds, "handleColour", state.values.handleColour);
  const side = state.values.side === "left" || state.values.side === "right" ? state.values.side : undefined;
  const fn = state.values.lockFunction && isLockFunction(state.values.lockFunction) ? state.values.lockFunction : undefined;
  const standardOpening = width?.opening ?? ds.params.width.find((o) => o.opening)?.opening;
  const range = wallRangeOf(ds, state.wallMm, state);
  const lockLine = lines.find((line) => line.key === "lock");

  /** цената на дръжката с розетката за избраното заключване; undefined → не се показва */
  const handlePrice = (option: DoorOption): number | undefined => {
    if (option.isNone) return undefined;
    const p = priceSummary(ds, choose(ds, state, "handleModel", option.id), showPrices);
    if (p.mode !== "priced") return undefined;
    const own = p.lines.filter((line) => line.line === "handle");
    return own.length && own.every((line) => line.cents !== null) ? own.reduce((sum, line) => sum + line.cents!, 0) : undefined;
  };

  const step = current === "side" && sliding ? { ...doorSteps.side, title: doorSideText.slidingTitle, lead: doorSideText.slidingLead } : doorSteps[current];
  // „в стената“ или „по стената“ идва от данните: групата на избраната система, иначе на отварянето
  const inCassette = (optionOf(ds, "slidingSystem", state.values.slidingSystem)?.group ?? optionOf(ds, "construction", state.values.construction)?.group) === "cassette";
  const nextId = steps[index + 1];
  const nextLabel = nextId === "review" ? doorUi.toReview : doorUi.next;

  return (
    <div className="dc" data-door-configurator data-door-step={current} data-door-complete={complete || undefined}>
      <div className="dc-main" ref={topRef}>
        {start.dropped.length > 0 && (
          <p className="dc-alert" role="status" data-door-dropped>
            {doorUi.dropped}
          </p>
        )}
        <nav aria-label={doorUi.stepsLabel}>
          <ol className="dc-steps">
            {steps.map((id, i) => {
              const done = id === "review" ? complete : id === "frame" ? state.wallMm !== null || wallUnknown || i < index : needs(id).length === 0 && (i < index || WANTS[id].length > 0);
              return (
                <li key={id}>
                  <button type="button" className="dc-step-chip" aria-current={id === current ? "step" : undefined} disabled={!reachable(i)} data-done={done && id !== current ? "" : undefined} onClick={() => go(id)} data-door-go={id}>
                    <span className="dc-step-n">{done && id !== current ? <CheckIcon className="size-icon-xs" /> : i + 1}</span>
                    <span className="dc-step-name">{doorSteps[id].short}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {clashes.length > 0 && (
          <div className="dc-alert" role="alert" data-door-conflicts>
            <p className="font-medium">{doorUi.conflictTitle}</p>
            <ul>
              {clashes.map((clash) => (
                <li key={`${clash.param}:${clash.optionId}`}>
                  {doorParamLabel[clash.param]}: {clash.label}. {clash.reason}.{" "}
                  <button type="button" className="dc-link" onClick={() => goParam(clash.param)}>
                    {doorUi.conflictFix}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <section className="dc-step" aria-labelledby={`${uid}-title`} data-door-panel={current}>
          <p className="dc-eyebrow">{current === "review" ? doorUi.summaryTitle : doorUi.step(index + 1, basicCount)}</p>
          <h2 id={`${uid}-title`} className="dc-step-title" tabIndex={-1} ref={titleRef}>
            {step.title}
          </h2>
          <p className="dc-step-lead">{step.lead}</p>

          {current === "model" && (
            <>
              <fieldset className="dc-set">
                <legend className="dc-legend">{doorUi.collections}</legend>
                {brandLines.length > 1 && (
                  <div className="dc-lines" role="group" aria-label={doorUi.lines}>
                    {brandLines.map((l) => (
                      <button key={l} type="button" className="dc-line" aria-pressed={l === line} onClick={() => setLine(l)} data-door-line={l}>
                        {l} <span className="dc-line-count">{ds.collections.filter((c) => (c.line ?? "") === l).length}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className={`dc-tabs${shownCollections.length > 6 ? " is-many" : ""}`}>
                  {shownCollections.map((c) => (
                    <button key={c.id} type="button" className="dc-tab" aria-pressed={c.id === collection} onClick={() => setCollection(c.id)} data-door-collection={c.id}>
                      <span className="dc-card-label">{c.label}</span>
                      {c.hint && <span className="dc-card-hint">{c.hint}</span>}
                    </button>
                  ))}
                </div>
              </fieldset>
              <OptionCards cfg={cfg} param="model" legend={doorUi.models} only={(o) => o.group === collection} art={collectionDrawn ? (o) => <ModelThumb sketch={o.sketch} swatch={colour?.swatch} /> : undefined} />
              {model && model.group !== collection && <p className="dc-hint">{doorUi.modelElsewhere(model.label)}</p>}
              <OptionCards cfg={cfg} param="colour" legend={doorUi.colours} variant="swatches" art={(o) => <span className="dc-swatch" style={o.swatch ? ({ "--dc-swatch": o.swatch } as CSSProperties) : undefined} />} />
            </>
          )}

          {current === "size" && (
            <div className="dc-split">
              <div>
                <OptionCards cfg={cfg} param="width" legend={doorParamLabel.width} extra={(o) => o.opening && <span className="dc-card-hint">{doorSizeText.opening(o.opening.w)}</span>} />
                {standardOpening && (
                  <p className="dc-hint">
                    <span className="font-medium">{doorSizeText.heightTitle}.</span> {doorSizeText.heightNote(standardOpening.h)} {doorUi.heightOther}
                  </p>
                )}
              </div>
              <figure className="dc-figure">
                <OpeningDiagram label={doorSizeText.measureTitle} width={width?.opening ? cm(width.opening.w) : "?"} height={standardOpening ? cm(standardOpening.h) : "?"} />
                <figcaption>
                  <p className="font-medium">{doorSizeText.measureTitle}</p>
                  <ol className="dc-howto">
                    {doorSizeText.measure.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                </figcaption>
              </figure>
            </div>
          )}

          {current === "second" && (
            <>
              <p className="dc-hint">{doorSecondText.hint}</p>
              <OptionCards cfg={cfg} param="passiveModel" legend={doorSecondText.models} only={(o) => o.group === model?.group} art={(o) => <ModelThumb sketch={o.sketch} swatch={colour?.swatch} />} extra={(o) => (o.id === model?.id ? <span className="dc-card-hint">{doorSecondText.same}</span> : null)} />
              <OptionCards cfg={cfg} param="passiveWidth" legend={doorParamLabel.passiveWidth} variant="chips" />
            </>
          )}

          {current === "side" && sliding && (
            <>
              <OptionCards cfg={cfg} param="side" legend={doorParamLabel.side} variant="wide" hideLegend />
              <p className="dc-hint">{doorSideText.slidingNote}</p>
            </>
          )}

          {current === "side" && !sliding && (
            <div className="dc-split">
              <figure className="dc-figure">
                <SideDiagram side={side} onPick={(value) => cfg.pick("side", value)} texts={{ label: doorSideText.caption, you: doorSideText.you, hinge: doorSideText.hinge }} />
                <figcaption>
                  {side ? doorSideText[side].name : doorSideText.none}
                  {twoLeaves ? ` ${doorSideText.doubleNote}` : ""}
                </figcaption>
              </figure>
              <OptionCards
                cfg={cfg}
                param="side"
                legend={doorParamLabel.side}
                variant="wide"
                hideLegend
                extra={(o) => (o.id === "left" || o.id === "right" ? <span className="dc-card-hint">{doorSideText[o.id].label}</span> : null)}
              />
            </div>
          )}

          {current === "rebate" && (
            <>
              <OptionCards
                cfg={cfg}
                param="rebate"
                legend={doorParamLabel.rebate}
                variant="wide"
                hideLegend
                art={(o) => (o.id === "rebated" || o.id === "flush" ? <RebateDiagram kind={o.id} /> : null)}
                extra={(o) => (o.id === "rebated" || o.id === "flush" ? <span className="dc-card-hint">{doorRebateText[o.id].hint}</span> : null)}
              />
              <p className="dc-hint">{doorRebateText.caption}</p>
            </>
          )}

          {current === "frame" && (
            <div className="dc-split">
              <div className="dc-stack">
                <label className="dc-field">
                  <span>
                    {doorWallText.label}, {doorWallText.unit}
                  </span>
                  <input
                    className="field dc-wall-input"
                    inputMode="numeric"
                    value={wallText}
                    placeholder={doorWallText.placeholder}
                    onChange={(e) => onWall(e.target.value)}
                    aria-invalid={wallText.trim() !== "" && state.wallMm === null ? true : undefined}
                    aria-describedby={`${uid}-wall-said`}
                    data-door-wall
                  />
                </label>
                <label className="dc-checkline">
                  <input
                    type="checkbox"
                    className="accent-wine"
                    checked={wallUnknown}
                    onChange={(e) => {
                      setWallUnknown(e.target.checked);
                      if (e.target.checked) {
                        setWallText("");
                        setState((s) => setWall(ds, s, null));
                      }
                    }}
                    data-door-wall-unknown
                  />
                  <span>{doorWallText.unknown}</span>
                </label>
                <p id={`${uid}-wall-said`} className="dc-hint" role="status" data-door-wall-said>
                  {wallText.trim() !== "" && state.wallMm === null
                    ? doorWallText.outOfRange(WALL_MM.min, WALL_MM.max)
                    : state.wallMm !== null
                      ? range
                        ? doorWallText.found(range.label)
                        : doorWallText.notFound
                      : wallUnknown
                        ? doorWallText.unknownNote
                        : ""}
                </p>
                {lines
                  .filter((line) => line.key === "frameType")
                  .map((line) => (
                    <p key={line.key} className="dc-hint">
                      <span className="font-medium">{doorUi.frameType}:</span> {line.value}. {doorUi.frameTypeNote}
                    </p>
                  ))}
              </div>
              <figure className="dc-figure">
                <WallDiagram label={doorWallText.diagram} value={state.wallMm !== null ? `${state.wallMm} ${doorWallText.unit}` : "?"} />
                <figcaption>
                  <p className="font-medium">{doorWallText.measureTitle}</p>
                  <ol className="dc-howto">
                    {doorWallText.measure.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                </figcaption>
              </figure>
            </div>
          )}

          {current === "sliding" && (
            <div className="dc-split">
              <OptionCards cfg={cfg} param="slidingSystem" legend={doorParamLabel.slidingSystem} variant="wide" hideLegend />
              <figure className="dc-figure" data-door-sliding={inCassette ? "cassette" : "wall"}>
                <SlidingDiagram cassette={inCassette} double={twoLeaves} texts={doorSlidingText} />
                <figcaption>
                  <p className="font-medium">{doorSlidingText[inCassette ? "cassette" : "wall"].title}</p>
                  <p>{doorSlidingText[inCassette ? "cassette" : "wall"].caption}</p>
                </figcaption>
              </figure>
            </div>
          )}

          {current === "lock" && (
            <>
              <OptionCards
                cfg={cfg}
                param="lockFunction"
                legend={doorParamLabel.lockFunction}
                variant="wide"
                hideLegend
                art={(o) => (isLockFunction(o.id) ? <LockIcon fn={o.id} /> : null)}
                extra={(o) =>
                  isLockFunction(o.id) ? (
                    <>
                      <span className="dc-card-hint">{doorLockText[o.id].hint}</span>
                      <span className="dc-card-hint">{doorHandleText.with(doorLockText[o.id].escutcheon)}</span>
                    </>
                  ) : null
                }
              />
              {fn && (
                <p className="dc-hint" data-door-lock-picked>
                  {lockLine && !lockLine.note && lockLine.value !== undefined && optionOf(ds, "lock", state.values.lock) ? (
                    <>
                      <span className="font-medium">{doorUi.lockPicked}:</span> {lockLine.value}
                    </>
                  ) : (
                    doorUi.lockPending
                  )}
                </p>
              )}
            </>
          )}

          {current === "handle" && (
            <>
              <OptionCards
                cfg={cfg}
                param="handleModel"
                legend={doorParamLabel.handleModel}
                hideLegend
                art={(o) => (o.isNone ? null : <HandleIcon swatch={handleColour?.swatch} />)}
                extra={(o) => {
                  const cents = handlePrice(o);
                  // дръжка без ред в листата за избраното заключване: без цена на картата, с причината
                  if (cents === undefined) return showPrices && !o.isNone ? <span className="dc-card-price dc-ask" data-door-handle-ask>{fn ? doorHandleText.noPriceFor(doorLockText[fn].label) : doorHandleText.noPrice}</span> : null;
                  return (
                    <span className="dc-card-price" data-door-handle-cents={cents}>
                      {centsText(cents)} {doorPriceText.currency} <small>{doorPriceText.vat}</small>
                    </span>
                  );
                }}
              />
              {applies(ds, state, "handleColour") && handle && !handle.isNone && (
                <OptionCards cfg={cfg} param="handleColour" legend={doorHandleText.colour} variant="swatches" art={(o) => <span className="dc-swatch" style={o.swatch ? ({ "--dc-swatch": o.swatch } as CSSProperties) : undefined} />} />
              )}
              <p className="dc-hint">
                {fn && handle && !handle.isNone ? `${doorHandleText.with(doorLockText[fn].escutcheon)}. ` : ""}
                {doorHandleText.illustrative}
              </p>
            </>
          )}

          {current === "review" && (
            <>
              {!complete && (
                <div className="dc-alert" data-door-incomplete>
                  <p>{doorUi.reviewIncomplete}</p>
                  {open.length > 0 && (
                    <p className="dc-missing">
                      <span className="font-medium">{doorUi.missingTitle}:</span>{" "}
                      {open.map((param) => (
                        <button key={param} type="button" className="dc-link" onClick={() => goParam(param)}>
                          {doorParamLabel[param]}
                        </button>
                      ))}
                    </p>
                  )}
                </div>
              )}
              <ChoiceList lines={lines} onChange={(line) => goParam(line.key)} />
              {notes.length > 0 && (
                <div className="dc-notebox" data-door-notes>
                  <p className="font-medium">{doorUi.notesTitle}</p>
                  <p>{doorUi.notesLead}</p>
                  <p>{[...new Set(notes.map((param) => (param === "wallRange" ? doorWallText.label : doorParamLabel[param])))].join(", ")}</p>
                </div>
              )}
              <div className="dc-qty">
                <span id={`${uid}-qty`} className="font-medium">
                  {doorUi.qty}
                </span>
                <div className="dc-qty-box" role="group" aria-labelledby={`${uid}-qty`}>
                  <button type="button" className="dc-qty-btn" aria-label={doorUi.qtyLess} disabled={state.qty <= 1} onClick={() => setState((s) => setQty(s, s.qty - 1))} data-door-qty-less>
                    −
                  </button>
                  <output className="dc-qty-value" aria-live="polite" data-door-qty>
                    {state.qty}
                  </output>
                  <button type="button" className="dc-qty-btn" aria-label={doorUi.qtyMore} disabled={state.qty >= MAX_QTY} onClick={() => setState((s) => setQty(s, s.qty + 1))} data-door-qty-more>
                    +
                  </button>
                </div>
                <p className="dc-hint">{doorUi.qtyNote}</p>
              </div>
              <div className="dc-review-price" data-door-review-price>
                <PricePanel prices={prices} complete={complete} demo={ds.demo} />
              </div>
              {complete && <Finish share={share} name={name} live={live} />}
            </>
          )}
        </section>

        <section className="dc-advanced" ref={advancedRef} data-door-advanced>
          <button type="button" className="dc-advanced-toggle" aria-expanded={advanced} aria-controls={`${uid}-advanced`} onClick={() => setAdvanced((v) => !v)} data-door-advanced-toggle>
            <span>
              <span className="dc-advanced-title">{doorAdvanced.title}</span>
              <span className="dc-card-hint">{doorAdvanced.lead}</span>
            </span>
            <ChevronIcon className="dc-chevron size-icon-sm flex-none" />
          </button>
          <div id={`${uid}-advanced`} className="dc-advanced-body" hidden={!advanced}>
            {doorAdvanced.groups.map((group) => {
              // параметър с една-единствена опция не е избор: не се показва
              const params = group.params.filter((param) => applies(ds, state, param) && availability(ds, state, param).filter((o) => !o.fixed).length > 1);
              if (!params.length) return null;
              return (
                <div key={group.id} className="dc-advanced-group">
                  <h3 className="dc-advanced-h">{group.title}</h3>
                  {params.map((param) => (
                    <div key={param} className="dc-stack">
                      {doorAdvanced.hint[param] && <p className="dc-hint">{doorAdvanced.hint[param]}</p>}
                      <OptionCards
                        cfg={cfg}
                        param={param}
                        legend={doorParamLabel[param]}
                        variant={param === "colour2" ? "swatches" : "chips"}
                        art={param === "colour2" ? (o) => <span className="dc-swatch" style={o.swatch ? ({ "--dc-swatch": o.swatch } as CSSProperties) : undefined} /> : undefined}
                      />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </section>

        <div className="dc-nav">
          {index > 0 && (
            <button type="button" className="btn btn-o" onClick={() => go(steps[index - 1])} data-door-back>
              {doorUi.back}
            </button>
          )}
          {nextId && (
            <button type="button" className="btn btn-p dc-nav-next" disabled={stepNeeds.length > 0} onClick={() => go(nextId)} aria-describedby={stepNeeds.length ? `${uid}-needs` : undefined} data-door-next>
              {nextLabel}
            </button>
          )}
          {nextId && stepNeeds.length > 0 && (
            <p id={`${uid}-needs`} className="dc-hint dc-needs" data-door-needs>
              {doorUi.needs(stepNeeds.map((param) => doorParamLabel[param].toLowerCase()))}
            </p>
          )}
        </div>
      </div>

      <aside id={`${uid}-aside`} className="dc-aside" data-open={sheet ? "" : undefined} aria-label={doorUi.summaryTitle} data-door-aside>
        <div className="dc-preview">
          {model ? (
            <DoorPreview
              sketch={model.sketch}
              swatch={colour?.swatch}
              glassSwatch={applies(ds, state, "glass") ? optionOf(ds, "glass", state.values.glass)?.swatch : undefined}
              handleSwatch={handleColour?.swatch}
              side={side}
              sliding={sliding}
              hinges={state.values.rebate === "rebated"}
              handle={!!handle && !handle.isNone}
              double={state.values.leafCount === "double"}
              passiveSketch={optionOf(ds, "passiveModel", state.values.passiveModel)?.sketch}
              label={shortName(ds, state)}
            />
          ) : (
            <p className="dc-preview-empty">{doorUi.previewEmpty}</p>
          )}
          {model && (
            <p className="dc-preview-name" data-door-name>
              {shortName(ds, state)}
            </p>
          )}
          <p className="dc-price-note">{doorUi.previewNote}</p>
        </div>
        <PricePanel prices={prices} complete={complete} demo={ds.demo} />
        {lines.length > 1 && (
          <details className="dc-aside-choices">
            <summary>{doorUi.summaryTitle}</summary>
            <ChoiceList lines={lines} />
          </details>
        )}
      </aside>

      <div className="dc-bar" data-door-bar>
        <button type="button" className="dc-bar-price" aria-expanded={sheet} aria-controls={`${uid}-aside`} onClick={() => setSheet((v) => !v)} data-door-bar-price>
          <span className="dc-bar-label">{priceLabel(prices, complete)}</span>
          <span className="dc-bar-hint">{sheet ? doorUi.sheetClose : doorUi.sheetOpen}</span>
        </button>
        {nextId ? (
          <button type="button" className="btn btn-p" disabled={stepNeeds.length > 0} onClick={() => go(nextId)} aria-describedby={stepNeeds.length ? `${uid}-needs` : undefined} data-door-bar-next>
            {nextLabel}
          </button>
        ) : (
          complete && (
            <a className="btn btn-p" href="#dc-zapitvane-blok" onClick={() => setSheet(false)}>
              {doorUi.bar.inquiry}
            </a>
          )
        )}
      </div>
    </div>
  );
}
