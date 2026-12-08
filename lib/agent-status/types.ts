/**
 * Състоянието на агента „Сийка“, което той сам изпраща на сайта (docs/AGENT_CONTRACT.md §5.5; R4 от
 * .scratch/agent-integration/spec.md). Сайтът само приема и показва: не вика агента и не взема решения по тези данни.
 *
 * В снимката НЯМА лични данни и няма свободен текст: само числа, времена, да/не и кратки служебни имена
 * (`validate.ts` пази това). Без React, без Next и без „server-only“: типовете се ползват и от тестовете.
 */

/** как е минало последното пускане на една планирана задача */
export const agentJobResults = ["ok", "failed", "running", "skipped"] as const;
export type AgentJobResult = (typeof agentJobResults)[number];

/** валутата на разхода за езиковия модел */
export const agentSpendCurrencies = ["USD", "EUR"] as const;
export type AgentSpendCurrency = (typeof agentSpendCurrencies)[number];

export interface AgentJobStatus {
  /** кратко служебно име: малки латински букви, цифри и `_ . : -`, до 40 знака („backup“, „inquiry_poll“) */
  name: string;
  /** ISO, UTC; `null` → задачата още не е пускана */
  lastRunAt: string | null;
  result: AgentJobResult;
  /** кратък код на грешката, само при `failed`; същите правила като името */
  errorCode?: string;
}

/** Това, което агентът изпраща */
export interface AgentStatusReport {
  /** версията на агента („1.4.2“) */
  agentVersion: string;
  /** агентът смята ли, че работи нормално */
  alive: boolean;
  /** ISO, UTC; `null` → още няма архив */
  lastBackupAt: string | null;
  /** разходът за езиковия модел от началото на деня */
  dailyModelSpend: { amount: number; currency: AgentSpendCurrency };
  /** брой грешки от предишната снимка насам */
  errorsSinceLastSnapshot: number;
  /** кратките кодове на тези грешки, без повторения, до 10 */
  errorCodes?: string[];
  /** планираните задачи, до 30 */
  jobs: AgentJobStatus[];
}

/** Записаната снимка: изпратеното плюс кога и с кой ключ е дошло */
export interface AgentStatusSnapshot extends AgentStatusReport {
  /** ISO, UTC: часовникът на сайта при приемането */
  receivedAt: string;
  /** id на ключа за изпращане (не тайната) */
  keyId: string;
}
