"use client";
/**
 * Конфигураторът с избора от адреса, прочетен в браузъра: страницата е готова (без сървър при заявка), а споделената
 * връзка и бутонът „Конфигурирай вратата“ пак отварят същата врата (DECISIONS.md № 146). В готовата страница стои
 * конфигураторът без избор; щом браузърът прочете адреса, на негово място идва същият с избора.
 */
import { Suspense, type ComponentProps } from "react";
import { shareFromParams } from "@/lib/doors/share";
import { paramsOf, useFirstSearch } from "@/lib/routing/first-search";
import { DoorConfigurator } from "./DoorConfigurator";

type Props = Omit<ComponentProps<typeof DoorConfigurator>, "initialShare" | "initialCollection">;

function FromUrl(props: Props) {
  const params = paramsOf(useFirstSearch());
  return <DoorConfigurator {...props} initialShare={shareFromParams(params)} initialCollection={typeof params.kol === "string" ? params.kol : undefined} />;
}

export function DoorConfiguratorFromUrl(props: Props) {
  return (
    <Suspense fallback={<DoorConfigurator {...props} initialShare="" />}>
      <FromUrl {...props} />
    </Suspense>
  );
}
