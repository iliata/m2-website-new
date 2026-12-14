"use client";
/**
 * Конфигураторът с избора от адреса, прочетен в браузъра: страницата е готова (без сървър при заявка), а споделената
 * връзка и бутонът „Конфигурирай вратата“ пак отварят същата врата (DECISIONS.md № 146).
 */
import type { ComponentProps } from "react";
import { shareFromParams } from "@/lib/doors/share";
import { paramsOf, useFirstSearch } from "@/lib/routing/first-search";
import { DoorConfigurator } from "./DoorConfigurator";

type Props = Omit<ComponentProps<typeof DoorConfigurator>, "initialShare" | "initialCollection">;

export function DoorConfiguratorFromUrl(props: Props) {
  const search = useFirstSearch();
  const params = paramsOf(search);
  // ключът кара конфигуратора да започне от избора в адреса, щом браузърът го прочете
  return <DoorConfigurator key={search} {...props} initialShare={shareFromParams(params)} initialCollection={typeof params.kol === "string" ? params.kol : undefined} />;
}
