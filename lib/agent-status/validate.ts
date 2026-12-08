/**
 * Строгата проверка на снимката от агента (docs/AGENT_CONTRACT.md §5.5).
 *
 * Приема се само точно описаното: непознато поле, излишно поле в задача, грешен вид или стойност извън границите
 * отказват цялата снимка. Свободен текст няма: имената на задачите и кодовете на грешките са кратки служебни думи
 * с малки латински букви, без интервали и без „@“, и не могат да приличат на телефон (седем и повече цифри една до
 * друга). Така в снимката не може да влезе име, телефон, имейл или изречение.
 */
import { agentJobResults, agentSpendCurrencies, type AgentJobResult, type AgentJobStatus, type AgentSpendCurrency, type AgentStatusReport } from "./types";

export const agentStatusLimits = {
  /** най-много байта в тялото */
  bodyBytes: 8192,
  jobs: 30,
  errorCodes: 10,
  errors: 1_000_000,
  spend: 100_000,
  /** колко напред във времето може да е час от снимката (секунди) */
  futureSeconds: 300,
} as const;

/** кратко служебно име: започва с буква, после букви, цифри и `_ . : -`, до 40 знака */
const slug = /^[a-z][a-z0-9_.:-]{0,39}$/;
/** версия: „1.4.2“, „2026.12.1-rc1“, до 32 знака */
const version = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,31}$/;
const longDigits = /[0-9]{7,}/;
const isoUtc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const isSlug = (v: unknown): v is string => typeof v === "string" && slug.test(v) && !longDigits.test(v);

/** `invalid` или името на проблема; ключът е пътят до полето („jobs.2.name“) */
export type StatusFieldErrors = Record<string, "invalid" | "unknown" | "required" | "tooMany" | "duplicate">;

export type StatusParse = { ok: true; report: AgentStatusReport } | { ok: false; fields: StatusFieldErrors };

function unknownKeys(value: Record<string, unknown>, allowed: readonly string[], prefix: string, fields: StatusFieldErrors) {
  let n = 0;
  for (const key of Object.keys(value)) {
    if (allowed.includes(key)) continue;
    // името на непознатото поле не се връща дословно: може да носи чужд текст. Само поредният номер.
    fields[`${prefix}unknown.${n++}`] = "unknown";
  }
}

function time(value: unknown, nowMs: number): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string" || !isoUtc.test(value)) return undefined;
  const at = Date.parse(value);
  if (Number.isNaN(at) || at > nowMs + agentStatusLimits.futureSeconds * 1000) return undefined;
  // връща се в един и същ вид, независимо как е изпратено
  return new Date(at).toISOString();
}

const topKeys = ["agentVersion", "alive", "lastBackupAt", "dailyModelSpend", "errorsSinceLastSnapshot", "errorCodes", "jobs"] as const;
const jobKeys = ["name", "lastRunAt", "result", "errorCode"] as const;

export function parseAgentStatus(bytes: Uint8Array, now: Date): StatusParse {
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, fields: { body: "invalid" } };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: false, fields: { body: "invalid" } };
  const input = raw as Record<string, unknown>;
  const nowMs = now.getTime();
  const fields: StatusFieldErrors = {};
  unknownKeys(input, topKeys, "", fields);

  for (const key of ["agentVersion", "alive", "lastBackupAt", "dailyModelSpend", "errorsSinceLastSnapshot", "jobs"] as const) {
    if (!(key in input)) fields[key] = "required";
  }

  const agentVersion = input.agentVersion;
  if ("agentVersion" in input && (typeof agentVersion !== "string" || !version.test(agentVersion) || longDigits.test(agentVersion))) fields.agentVersion = "invalid";

  if ("alive" in input && typeof input.alive !== "boolean") fields.alive = "invalid";

  const lastBackupAt = time(input.lastBackupAt, nowMs);
  if ("lastBackupAt" in input && lastBackupAt === undefined) fields.lastBackupAt = "invalid";

  let spend: { amount: number; currency: AgentSpendCurrency } | undefined;
  if ("dailyModelSpend" in input) {
    const s = input.dailyModelSpend;
    if (typeof s !== "object" || s === null || Array.isArray(s)) fields.dailyModelSpend = "invalid";
    else {
      const { amount, currency } = s as Record<string, unknown>;
      unknownKeys(s as Record<string, unknown>, ["amount", "currency"], "dailyModelSpend.", fields);
      const amountOk = typeof amount === "number" && Number.isFinite(amount) && amount >= 0 && amount <= agentStatusLimits.spend;
      const currencyOk = typeof currency === "string" && (agentSpendCurrencies as readonly string[]).includes(currency);
      if (!amountOk) fields["dailyModelSpend.amount"] = "invalid";
      if (!currencyOk) fields["dailyModelSpend.currency"] = "invalid";
      // до стотни от цента: повече знаци не носят смисъл
      if (amountOk && currencyOk) spend = { amount: Math.round((amount as number) * 10_000) / 10_000, currency: currency as AgentSpendCurrency };
    }
  }

  const errors = input.errorsSinceLastSnapshot;
  if ("errorsSinceLastSnapshot" in input && (typeof errors !== "number" || !Number.isInteger(errors) || errors < 0 || errors > agentStatusLimits.errors)) {
    fields.errorsSinceLastSnapshot = "invalid";
  }

  let errorCodes: string[] | undefined;
  if (input.errorCodes !== undefined) {
    const list = input.errorCodes;
    if (!Array.isArray(list)) fields.errorCodes = "invalid";
    else if (list.length > agentStatusLimits.errorCodes) fields.errorCodes = "tooMany";
    else {
      list.forEach((code, i) => {
        if (!isSlug(code)) fields[`errorCodes.${i}`] = "invalid";
        else if (list.indexOf(code) !== i) fields[`errorCodes.${i}`] = "duplicate";
      });
      errorCodes = list as string[];
    }
  }

  const jobs: AgentJobStatus[] = [];
  if ("jobs" in input) {
    const list = input.jobs;
    if (!Array.isArray(list)) fields.jobs = "invalid";
    else if (list.length > agentStatusLimits.jobs) fields.jobs = "tooMany";
    else {
      const names = new Set<string>();
      list.forEach((job, i) => {
        const at = `jobs.${i}`;
        if (typeof job !== "object" || job === null || Array.isArray(job)) return void (fields[at] = "invalid");
        const j = job as Record<string, unknown>;
        unknownKeys(j, jobKeys, `${at}.`, fields);
        for (const key of ["name", "lastRunAt", "result"] as const) if (!(key in j)) fields[`${at}.${key}`] = "required";
        const nameOk = isSlug(j.name);
        if ("name" in j && !nameOk) fields[`${at}.name`] = "invalid";
        else if (nameOk && names.has(j.name as string)) fields[`${at}.name`] = "duplicate";
        if (nameOk) names.add(j.name as string);
        const lastRunAt = time(j.lastRunAt, nowMs);
        if ("lastRunAt" in j && lastRunAt === undefined) fields[`${at}.lastRunAt`] = "invalid";
        const resultOk = typeof j.result === "string" && (agentJobResults as readonly string[]).includes(j.result);
        if ("result" in j && !resultOk) fields[`${at}.result`] = "invalid";
        if (j.errorCode !== undefined && (!isSlug(j.errorCode) || (resultOk && j.result !== "failed"))) fields[`${at}.errorCode`] = "invalid";
        jobs.push({
          name: j.name as string,
          lastRunAt: lastRunAt ?? null,
          result: j.result as AgentJobResult,
          ...(typeof j.errorCode === "string" ? { errorCode: j.errorCode } : {}),
        });
      });
    }
  }

  if (Object.keys(fields).length) return { ok: false, fields };
  return {
    ok: true,
    report: {
      agentVersion: agentVersion as string,
      alive: input.alive as boolean,
      lastBackupAt: lastBackupAt ?? null,
      dailyModelSpend: spend!,
      errorsSinceLastSnapshot: errors as number,
      ...(errorCodes?.length ? { errorCodes } : {}),
      jobs,
    },
  };
}
