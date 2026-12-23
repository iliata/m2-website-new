"use client";
/**
 * Параметрите в адреса, каквито са били при отварянето на страницата, прочетени в браузъра.
 *
 * Страниците, които преди четяха параметрите на сървъра (конфигураторът на врати, визуализаторът), вече са готови
 * страници без параметри (DECISIONS.md № 146): сървърът рисува страницата без избор, а браузърът прилага избора от
 * адреса. Стойността се взима веднъж за всяко показване на компонента: по-късните промени на адреса от самия
 * компонент не го карат да започне отначало.
 *
 * Чете се от рутера на Next (useSearchParams), не от window.location: при преход вътре в сайта рутерът вече знае
 * новия адрес, а window.location още е старият; при зареждане компонент, който сам пише в адреса, не може да го
 * изпревари (така конфигураторът губеше избора от връзката, 23.12). Компонентът, който я ползва, стои в <Suspense>:
 * в готовата страница на негово място е резервното съдържание без избор.
 */
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function useFirstSearch(): string {
  const params = useSearchParams();
  const [first] = useState(() => (params.size ? `?${params}` : ""));
  return first;
}

/** Параметрите като обект, както ги дава Next на страниците (`searchParams`) */
export function paramsOf(search: string): Record<string, string | string[] | undefined> {
  const out: Record<string, string | string[] | undefined> = {};
  for (const [key, value] of new URLSearchParams(search)) {
    const before = out[key];
    out[key] = before === undefined ? value : Array.isArray(before) ? [...before, value] : [before, value];
  }
  return out;
}
