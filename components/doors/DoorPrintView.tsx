"use client";
/**
 * Изглед за шоурума и печат на конфигурация на врата. Изборът се чете от адреса в браузъра и се пресмята наново от
 * данните (същите, които получава конфигураторът): страницата е готова, без сървър при заявка (DECISIONS.md № 146).
 * Без кодовете на производителя (те са само за служителите, в писмото и в панела) и без време за производство.
 */
import Link from "next/link";
import { DoorPreview } from "@/components/doors/DoorDiagrams";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/project/PrintButton";
import { DOOR_CONFIGURATOR_PATH, doorPriceText, doorUi } from "@/content/door-configurator";
import { applies, isComplete, isSliding, optionOf } from "@/lib/doors/engine";
import { centsText, priceSummary } from "@/lib/doors/pricing";
import { decodeState, encodeState, shareFromParams } from "@/lib/doors/share";
import { describe, shortName } from "@/lib/doors/summary";
import type { DoorDataset } from "@/lib/doors/types";
import { paramsOf, useFirstSearch } from "@/lib/routing/first-search";

const t = doorUi.print;

export function DoorPrintView({ dataset: ds, showPrices, showroom }: {
  dataset: DoorDataset;
  showPrices: boolean;
  showroom: { name: string; address: string; phone: string };
}) {
  const search = useFirstSearch();
  const { state } = decodeState(ds, shareFromParams(paramsOf(search)));
  const share = encodeState(state);
  const complete = isComplete(ds, state);
  const lines = describe(ds, state);
  const prices = priceSummary(ds, state, showPrices);
  const today = new Intl.DateTimeFormat("bg-BG", { timeZone: "Europe/Sofia", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const model = optionOf(ds, "model", state.values.model);
  const handle = optionOf(ds, "handleModel", state.values.handleModel);
  const money = (cents: number) => `${centsText(cents)} ${doorPriceText.currency}`;

  return (
    <main id="main" className="pp" data-door-printview>
      <header className="pp-top">
        <Logo />
        <div className="pp-tools" data-print-hide>
          <Link href={`${DOOR_CONFIGURATOR_PATH}?${share}`} className="btn btn-o" prefetch={false}>
            {t.back}
          </Link>
          <PrintButton label={t.button} />
        </div>
      </header>

      <h1 className="pp-title">{doorUi.printTitle}</h1>
      <p className="pp-lead">{model ? shortName(ds, state) : t.incomplete}</p>
      <p className="pp-date">
        {t.made} {today}
      </p>
      {ds.demo && <p className="dc-demo">{doorPriceText.demo}</p>}
      {!complete && model && <p className="dc-alert">{t.incomplete}</p>}

      {model && (
        <div className="dc-print">
          <div className="dc-print-preview">
            <DoorPreview
              sketch={model.sketch}
              swatch={optionOf(ds, "colour", state.values.colour)?.swatch}
              glassSwatch={applies(ds, state, "glass") ? optionOf(ds, "glass", state.values.glass)?.swatch : undefined}
              handleSwatch={optionOf(ds, "handleColour", state.values.handleColour)?.swatch}
              side={state.values.side === "left" || state.values.side === "right" ? state.values.side : undefined}
              sliding={isSliding(state)}
              hinges={state.values.rebate === "rebated"}
              handle={!!handle && !handle.isNone}
              double={state.values.leafCount === "double"}
              passiveSketch={optionOf(ds, "passiveModel", state.values.passiveModel)?.sketch}
              label={shortName(ds, state)}
            />
            <p className="dc-price-note">{doorUi.previewNote}</p>
          </div>
          <table className="pp-table dc-print-table" data-door-print-lines>
            <tbody>
              {lines.map((line) => (
                <tr key={line.key} data-door-choice={line.key}>
                  <th scope="row">{line.label}</th>
                  <td>
                    {line.value}
                    {line.note ? ` (${line.note})` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model && prices.mode === "priced" && complete && (
        <section className="pp-room" aria-labelledby="dc-print-price" data-door-print-price>
          <h2 id="dc-print-price">{doorPriceText.title}</h2>
          <table className="pp-table dc-print-table">
            <tbody>
              {prices.lines.map((line) => (
                <tr key={line.id}>
                  <th scope="row">{line.label}</th>
                  <td className="dc-print-amount">{line.cents === null ? doorPriceText.ask : money(line.cents)}</td>
                </tr>
              ))}
              {prices.totalCents !== null ? (
                <tr className="dc-print-total">
                  <th scope="row">{prices.qty > 1 ? doorPriceText.total(prices.qty) : doorPriceText.perDoor}</th>
                  <td className="dc-print-amount" data-door-total={prices.totalCents}>
                    {money(prices.totalCents)} {doorPriceText.vat}
                  </td>
                </tr>
              ) : (
                <tr className="dc-print-total">
                  <th scope="row" colSpan={2} data-door-ask-total>
                    {doorPriceText.askTotal}
                  </th>
                </tr>
              )}
            </tbody>
          </table>
          {prices.totalCents !== null && prices.provisional && <p className="dc-price-note">{doorPriceText.provisional}</p>}
        </section>
      )}
      {model && prices.mode === "hidden" && <p className="pp-lead">{doorPriceText.hidden}. {doorPriceText.hiddenNote}</p>}

      <section className="pp-showroom" aria-labelledby="dc-print-showroom">
        <h2 id="dc-print-showroom">{t.showroom}</h2>
        <div className="pp-showroom-grid">
          <div>
            <p className="font-medium">{showroom.name}</p>
            {showroom.address && <p>{showroom.address}</p>}
            <p>
              {t.phone} {showroom.phone}
            </p>
          </div>
          <div>
            <p>{doorUi.printFooter}</p>
          </div>
        </div>
      </section>
    </main>
  );
}
