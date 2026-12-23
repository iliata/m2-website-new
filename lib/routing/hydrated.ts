"use client";
import { useSyncExternalStore } from "react";

const never = () => () => undefined;

/**
 * Вярно след първото рисуване в браузъра. Готовата страница е нарисувана без личните параметри от адреса
 * (DECISIONS.md № 146): компонентът първо повтаря нея, после прилага адреса, за да няма разминаване при зареждане.
 */
export const useHydrated = (): boolean => useSyncExternalStore(never, () => true, () => false);
