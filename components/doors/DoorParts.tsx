"use client";
/**
 * Частите на конфигуратора на врати: картите с опции, цената по редове, списъкът с избора и действията накрая.
 * Имената на опциите, причините и цените идват от данните и ядрото (lib/doors/); тук няма правила.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { InquiryFields } from "@/components/InquiryFields";
import { CheckIcon } from "@/components/icons";
import { DOOR_CONFIGURATOR_PATH, doorPriceText, doorUi, doorUnconfirmed } from "@/content/door-configurator";
import { rooms, type RoomId } from "@/content/rooms";
import { availability } from "@/lib/doors/engine";
import { centsText, type PriceSummary } from "@/lib/doors/pricing";
import { shareId } from "@/lib/doors/share";
import type { SummaryLine } from "@/lib/doors/summary";
import type { DoorDataset, DoorOption, DoorState, ParamId } from "@/lib/doors/types";
import { myRoom } from "@/lib/my-room";
import { isRoomId } from "@/lib/project/state";

export interface Cfg {
  ds: DoorDataset;
  state: DoorState;
  /** за имената на полетата: по един набор радио бутони на параметър */
  uid: string;
  pick: (param: ParamId, optionId: string) => void;
}

const money = (cents: number) => `${centsText(cents)} ${doorPriceText.currency}`;

/**
 * Опциите на един параметър като карти. Радио бутони (или отметки за „Допълнително“), затова стрелките и Tab
 * работят без допълнителен код. Невъзможната опция е изключена и причината ѝ се вижда в самата карта.
 */
export function OptionCards({
  cfg,
  param,
  legend,
  variant = "cards",
  only,
  art,
  extra,
  hideLegend = false,
}: {
  cfg: Cfg;
  param: ParamId;
  legend: string;
  variant?: "cards" | "swatches" | "chips" | "wide";
  only?: (option: DoorOption) => boolean;
  /** рисунката над името */
  art?: (option: DoorOption) => ReactNode;
  /** ред под името: цена, с какво идва */
  extra?: (option: DoorOption) => ReactNode;
  hideLegend?: boolean;
}) {
  const multi = param === "extras";
  const chosen = (id: string) => (multi ? cfg.state.extras.includes(id) : cfg.state.values[param] === id);
  // опция, която колекцията изобщо няма, не се показва (освен ако вече е избрана: тогава се вижда защо отпада)
  const options = availability(cfg.ds, cfg.state, param).filter((o) => (!only || only(o.option)) && (!o.fixed || chosen(o.option.id)));
  if (!options.length) return null;
  return (
    <fieldset className="dc-set" data-door-param={param}>
      <legend className={hideLegend ? "sr-only" : "dc-legend"}>{legend}</legend>
      <div className={`dc-options dc-${variant}`}>
        {options.map(({ option, status, reason }) => {
          const checked = multi ? cfg.state.extras.includes(option.id) : cfg.state.values[param] === option.id;
          return (
            <label key={option.id} className="dc-card" data-status={status} data-door-option={`${param}:${option.id}`}>
              {/* избрана отметка може да се махне и когато опцията вече не е възможна */}
              <input type={multi ? "checkbox" : "radio"} name={`${cfg.uid}-${param}`} checked={checked} disabled={status === "disabled" && !(multi && checked)} onChange={() => cfg.pick(param, option.id)} />
              {art?.(option)}
              <span className="dc-card-text">
                <span className="dc-card-label">{option.label}</span>
                {option.hint && variant !== "swatches" && <span className="dc-card-hint">{option.hint}</span>}
                {extra?.(option)}
                {status === "disabled" && (
                  <span className="dc-reason">
                    {doorUi.unavailable}: {reason}
                  </span>
                )}
                {status === "unconfirmed" && <span className="dc-note">{doorUnconfirmed}</span>}
              </span>
              <CheckIcon className="dc-check" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Цената по редове. Обща сума има само когато изборът е пълен и всеки ред има цена; иначе се казва ясно какво е
 * показаното: „Досега“ (сбор на избраното) или „Крайна цена при запитване“.
 */
export function PricePanel({ prices, complete, demo }: { prices: PriceSummary; complete: boolean; demo: boolean }) {
  if (prices.mode === "hidden")
    return (
      <section className="dc-price" aria-label={doorPriceText.title} data-door-price="hidden">
        <p className="dc-price-total">{doorPriceText.hidden}</p>
        <p className="dc-price-note">{doorPriceText.hiddenNote}</p>
      </section>
    );
  const known = prices.lines.reduce((sum, line) => sum + (line.cents ?? 0), 0);
  const total = complete ? prices.totalCents : null;
  return (
    <section className="dc-price" aria-label={doorPriceText.title} data-door-price={total !== null ? "total" : complete ? "ask" : "partial"}>
      <h3 className="dc-aside-title">{doorPriceText.title}</h3>
      {prices.lines.length === 0 ? (
        <p className="dc-price-note">{doorPriceText.empty}</p>
      ) : (
        <ul className="dc-price-lines">
          {prices.lines.map((line) => (
            <li key={line.id} className={line.surcharge ? "is-sub" : undefined} data-door-line={line.id}>
              <span>{line.label}</span>
              {line.cents === null ? <span className="dc-ask">{line.pending ? doorPriceText.pending : doorPriceText.ask}</span> : <span className="dc-amount" data-cents={line.cents}>{money(line.cents)}</span>}
            </li>
          ))}
        </ul>
      )}
      {prices.lines.length > 0 &&
        (total !== null ? (
          <div className="dc-price-sum">
            {prices.qty > 1 && prices.perDoorCents !== null && (
              <p className="dc-price-row">
                <span>{doorPriceText.perDoor}</span>
                <span className="dc-amount" data-door-per-door={prices.perDoorCents}>{money(prices.perDoorCents)}</span>
              </p>
            )}
            <p className="dc-price-row is-total">
              <span>{prices.qty > 1 ? doorPriceText.total(prices.qty) : doorPriceText.perDoor}</span>
              <span className="dc-amount" data-door-total={total}>
                {money(total)} <small>{doorPriceText.vat}</small>
              </span>
            </p>
            {prices.provisional && <p className="dc-price-note">{doorPriceText.provisional}</p>}
          </div>
        ) : complete ? (
          <div className="dc-price-sum">
            <p className="dc-price-total" data-door-ask-total>{doorPriceText.askTotal}</p>
            <p className="dc-price-note">{doorPriceText.askTotalNote}</p>
          </div>
        ) : (
          <div className="dc-price-sum">
            <p className="dc-price-row">
              <span>{doorPriceText.soFar}</span>
              <span className="dc-amount" data-door-so-far={known}>
                {money(known)} <small>{doorPriceText.vat}</small>
              </span>
            </p>
            <p className="dc-price-note">{doorPriceText.soFarNote}</p>
          </div>
        ))}
      {demo && <p className="dc-demo-note">{doorPriceText.demo}</p>}
    </section>
  );
}

/** Краткият текст за цената в лентата на телефон */
export function priceLabel(prices: PriceSummary, complete: boolean): string {
  if (prices.mode === "hidden") return doorPriceText.hidden;
  if (!prices.lines.length) return doorPriceText.title;
  if (!complete) return `${doorPriceText.soFar} ${money(prices.lines.reduce((sum, line) => sum + (line.cents ?? 0), 0))}`;
  return prices.totalCents === null ? doorPriceText.askTotal : `${money(prices.totalCents)} ${doorPriceText.vat}`;
}

/** Изборът като списък; `onChange` добавя „Промени“ до всеки ред */
export function ChoiceList({ lines, onChange }: { lines: SummaryLine[]; onChange?: (line: SummaryLine) => void }) {
  return (
    <dl className="dc-choices" data-door-choices>
      {lines.map((line) => (
        <div key={line.key} data-door-choice={line.key}>
          <dt>{line.label}</dt>
          <dd>
            <span>{line.value}</span>
            {line.note && <span className="dc-note">{line.note}</span>}
            {onChange && line.key !== "qty" && line.key !== "collection" && (
              <button type="button" className="dc-link" onClick={() => onChange(line)}>
                {doorUi.change}
                <span className="sr-only">: {line.label}</span>
              </button>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

type Said = { kind: "idle" } | { kind: "copied" } | { kind: "manual"; url: string } | { kind: "project"; text: string; ok: boolean };

/** Действията накрая: запитване до човек, „Моят проект“, връзка и печат. Без поръчка и без плащане. */
export function Finish({ share, name, live }: { share: string; name: string; live: boolean }) {
  const [room, setRoom] = useState<RoomId | "">("");
  const [said, setSaid] = useState<Said>({ kind: "idle" });
  const t = doorUi.finish;
  const href = `${DOOR_CONFIGURATOR_PATH}?${share}`;

  const copy = async () => {
    const url = `${window.location.origin}${href}`;
    try {
      await navigator.clipboard.writeText(url);
      setSaid({ kind: "copied" });
    } catch {
      // без достъп до клипборда връзката се показва, за да се копира на ръка
      setSaid({ kind: "manual", url });
    }
  };
  const addToProject = () => {
    const result = myRoom.put({ variantId: shareId(share), name, href, config: share }, isRoomId(room) ? room : undefined);
    if (result === "full") return setSaid({ kind: "project", text: t.projectFull, ok: false });
    if (result === "failed") return setSaid({ kind: "project", text: t.projectFailed, ok: false });
    setSaid({ kind: "project", text: t.projectAdded, ok: true });
  };

  return (
    <div className="dc-finish" data-door-finish>
      <section className="dc-finish-main" aria-labelledby="dc-zapitvane" id="dc-zapitvane-blok">
        <h3 id="dc-zapitvane" className="dc-finish-title">
          {t.inquiry}
        </h3>
        <p className="dc-step-lead">{t.inquiryLead}</p>
        {/* нова конфигурация → нова форма с нов ключ срещу повторно изпращане */}
        <InquiryFields key={share} source="door_config" products={[{ name, href, config: share }]} live={live} askArea={false} />
      </section>
      <section className="dc-finish-more" aria-labelledby="dc-zapazi">
        <h3 id="dc-zapazi" className="dc-finish-title">
          {t.orTitle}
        </h3>
        <div className="dc-finish-row">
          <label className="dc-field">
            <span>{t.projectRoom}</span>
            <select className="field" value={room} onChange={(e) => setRoom(isRoomId(e.target.value) ? e.target.value : "")} data-door-room>
              <option value="">{t.projectNoRoom}</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-o" onClick={addToProject} data-door-project>
            {t.project}
          </button>
        </div>
        <div className="dc-finish-row">
          <button type="button" className="btn btn-o" onClick={() => void copy()} data-door-share>
            {t.share}
          </button>
          <Link className="btn btn-o" href={`${DOOR_CONFIGURATOR_PATH}/pechat?${share}`} prefetch={false} data-door-print>
            {t.print}
          </Link>
        </div>
        <p className="dc-price-note">{t.shareNote}</p>
        <p role="status" className="dc-said" data-door-said>
          {said.kind === "copied" && t.shareDone}
          {said.kind === "project" && (
            <>
              {said.text}{" "}
              {said.ok && (
                <Link className="dc-link" href="/moyata-staya" prefetch={false}>
                  {t.projectOpen}
                </Link>
              )}
            </>
          )}
        </p>
        {said.kind === "manual" && (
          <label className="dc-field">
            <span>{t.shareManual}</span>
            <input className="field" readOnly value={said.url} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
      </section>
    </div>
  );
}
