"use client";
/**
 * Параметрите в адреса, каквито са били при отварянето на страницата, прочетени в браузъра.
 *
 * Страниците, които преди четяха параметрите на сървъра (конфигураторът на врати, визуализаторът), вече са готови
 * страници без параметри (DECISIONS.md № 146): сървърът рисува страницата без избор, а браузърът прилага избора от
 * адреса веднага след зареждането. Стойността се взима веднъж за всяко показване на компонента: по-късните промени
 * на адреса от самия компонент не го карат да започне отначало.
 */
import { useRef, useSyncExternalStore } from "react";

const never = () => () => undefined;

export function useFirstSearch(): string {
  const first = useRef<string | null>(null);
  return useSyncExternalStore(never, () => (first.current ??= window.location.search), () => "");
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
