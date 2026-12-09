/**
 * Записите на съдържанието в панела (етап 4, „Съдържание и SEO“). Всеки запис има публикувана версия, чернова,
 * номер на версията (за конфликт между двама служители) и историята на публикуваните версии (за „Върни“).
 * Публичният сайт вижда само публикуваното (`content-published.json`, `redirects-published.json`).
 */
import type { RedirectDoc } from "@/lib/content/types";

export type ContentKind = "home" | "page" | "legal" | "faq" | "post" | "location" | "visit" | "facts" | "seo" | "redirect";

export interface ContentVersion {
  /** номерът на публикуването (1, 2, 3 …) */
  n: number;
  doc: unknown;
  at: string;
  by: string | null;
}

export interface ContentRecord {
  key: string;
  kind: ContentKind;
  /** null = още не е публикуван от панела: сайтът показва стойностите по подразбиране */
  published: unknown | null;
  draft: unknown | null;
  /** брояч за конфликт: расте при всяка промяна */
  version: number;
  /** публикуваните версии, най-новата последна (до 20) */
  history: ContentVersion[];
  updatedAt: string;
  updatedBy: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
}

/** Една проверка на връзките или на картата на сайта: кога, кой, колко и какви проблеми */
export interface CheckRun {
  id: string;
  kind: "links" | "sitemap";
  at: string;
  by: string | null;
  ok: boolean;
  /** брой проверени адреси (за картата: брой адреси в нея) */
  count: number;
  problems: LinkProblem[];
}

export type ProblemKind = "missing" | "loop" | "chain" | "error" | "decision" | "home";

export interface LinkProblem {
  kind: ProblemKind;
  /** откъде: стар адрес или страница с вътрешна връзка */
  from: string;
  to: string | null;
  /** къде е открита: „пренасочване“, „страница“ или „карта“ */
  where: "redirect" | "page" | "sitemap";
  detail: string;
}

/** Промяна, която се публикува заедно със записа (пренасочването при смяна на адреса на статия) */
export interface ExtraPublish {
  key: string;
  kind: ContentKind;
  doc: unknown;
}

export type ContentResult =
  | { ok: true; record: ContentRecord }
  | { ok: false; reason: "conflict"; current: ContentRecord | null }
  | { ok: false; reason: "no_draft" }
  | { ok: false; reason: "no_version" }
  | { ok: false; reason: "slug_taken"; by: string };

export type { RedirectDoc };
