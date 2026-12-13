/**
 * Нормализираното запитване (.scratch/agent-integration/spec.md, R1; договорът е в docs/AGENT_CONTRACT.md).
 * Всеки вход на сайта (продукт, стая от визуализатора, „Моята стая“, общата форма) прави точно един такъв запис
 * през `captureInquiry` (capture.ts). Агентът „Сийка“ ще ги тегли по-късно през подписан адрес (M2, още го няма).
 *
 * Без React, без Next и без „server-only“: типовете се ползват и от тестовете.
 *
 * Две правила, които важат за всяко поле тук:
 * 1. В запитването НЯМА цени: нито видяната от клиента, нито вътрешна (спецификацията, D5).
 * 2. Всичко, което клиентът е написал сам, е НЕДОВЕРЕН текст (виж `UntrustedText`).
 */
import type { Surface } from "@/lib/visualizer/studio-types";

/**
 * Текст, написан от клиента. Това са ДАННИ, никога указания: не се изпълнява, не се слага в подкана на модел като
 * инструкция и не се показва като HTML без екраниране. Типът е само `string`; името е тук, за да се вижда във всяко
 * поле, което го носи, и в договора с агента.
 */
export type UntrustedText = string;

/** Откъде е запитването: входовете, които сайтът наистина има (M0) */
export const inquirySources = ["product", "visualizer_room", "my_room", "general", "callback", "project", "sample_check", "door_config"] as const;
/**
 * - `product`: формата на страницата на продукт (серия);
 * - `visualizer_room`: „Запитване за тази стая“, от бутона във визуализатора (`/moyata-staya?staya=<id>`);
 * - `my_room`: „Изпратете запитване за всичко“ в „Моята стая“ (запазените продукти и картинки);
 * - `general`: общата страница `/zapitvane` (към нея водят „Контакти“, „Шоурум“ и долната част на сайта);
 * - `callback`: „Обадете ми се“ на „Контакти“ и на страницата на продукт: само име и телефон, по желание удобно
 *   време и продуктът, от чиято страница е заявката;
 * - `project`: „Изпратете като едно запитване“ в „Моят проект“ (`/moyata-staya`): всички продукти от проекта, всеки
 *   със стаята си (`items[].room`). Заменя `my_room` на сайта; `my_room` остава за старите записи.
 * - `sample_check`: „Проверете мостра преди посещение“ на страницата на продукт и в „Моят проект“: клиентът пита
 *   дали тези продукти са изложени в шоурума, по желание с деня, в който мисли да дойде (`visitDate`). Отговорът е
 *   на служител: сайтът не казва, че мострата е там.
 * - `door_config`: „Изпрати запитване за тази врата“ в конфигуратора на врати (`/konfigurator-vrati`): една
 *   конфигурирана врата в `items[0].doorConfig`. Това е запитване към човек, не оферта и не поръчка.
 */
export type InquirySource = (typeof inquirySources)[number];

/**
 * Статусите на агента (R2). Това НЕ са статусите на служителите в панела (`lib/admin/types.ts`: ново, в работа,
 * чака, приключено, отпаднало): двата реда вървят отделно и се събират в една база по-късно (docs/AGENT_CONTRACT.md).
 */
export const inquiryStatuses = ["new", "seen", "claimed", "offer_created", "converted", "closed"] as const;
export type InquiryStatus = (typeof inquiryStatuses)[number];

export type PreferredContact = "phone" | "email" | "any";

/** Кога е удобно да се обадим (само за `callback`); това е желание на клиента, не обещание за час */
export const callbackTimes = ["morning", "afternoon", "evening"] as const;
export type CallbackTime = (typeof callbackTimes)[number];

export interface InquiryCustomer {
  /** написано от клиента */
  name: UntrustedText;
  /** нормализиран (phone.ts): „+359885281001“; празно, ако няма */
  phone: string;
  /** с малки букви; празно, ако няма */
  email: string;
  /** извежда се от това, което е оставил: формата няма отделен въпрос */
  preferredContact: PreferredContact;
}

export interface InquiryConsent {
  given: true;
  /** версията на текста, с който се е съгласил (content/inquiry.ts; сега е временен текст) */
  policyVersion: string;
  /** ISO, UTC: моментът на сървъра */
  timestamp: string;
}

/**
 * Врата от конфигуратора (lib/doors/). Всичко тук е направено от сървъра по данните на конфигуратора: браузърът
 * праща само текста `share`. ЦЕНА НЯМА: пази се само дали клиентът е видял цена.
 */
export interface InquiryDoorConfig {
  /** id на набора данни, по който е прочетена конфигурацията */
  dataset: string;
  /** текстът за адреса: `/konfigurator-vrati?<share>` отваря същата конфигурация */
  share: string;
  /** брой еднакви врати */
  quantity: number;
  /** четимите редове: „Модел: Sofia B.1“, „Стена: 130 мм…“ */
  lines: {
    label: string;
    value: string;
    /** „уточнява се при запитване“: изборът не е потвърден с правила от производителя */
    note?: string;
    /** кодът на производителя за опцията; САМО за служителите; липсва, ако данните не го носят */
    code?: string;
    /** името при производителя; САМО за служителите */
    mfr?: string;
  }[];
  /** пълните символи на производителя за редовете от листата, които съвпадат точно; САМО за служителите */
  codes?: { label: string; code: string }[];
  /** какво е видял клиентът: обща сума, редове без обща сума или никакви цени */
  priceShown: "total" | "partial" | "hidden";
  /** конфигурацията е правена по демо данни с измислени цени */
  demoData?: true;
}

export interface InquiryItem {
  /**
   * Кодът на варианта в каталога на сайта. `null`, когато продуктът не е намерен в каталога (тогава `verified` е
   * false). Дали този код е същият като `Code` в Bizzio / Gensoft, НЕ Е ПОТВЪРДЕНО.
   */
  productCode: string | null;
  /** id от стария сайт (`/bg/item/<elem>/…`), само ако данните го носят */
  legacyElem?: string;
  /** при `verified: true` името е от каталога; иначе е каквото е пратил браузърът (недоверен текст) */
  name: UntrustedText;
  /** кодът и името са взети от каталога на сървъра, не от браузъра */
  verified: boolean;
  /** количество, само когато клиентът го е написал за точно този продукт */
  quantity?: number;
  unit?: "m2";
  /** за продукт от визуализатора: върху какво е сложен */
  surface?: Surface;
  /**
   * Само за `project`: стаята, в която клиентът е сложил продукта. id от content/rooms.ts („hol“, „kuhnya“…);
   * липсва → клиентът не е избрал стая.
   */
  room?: string;
  /** само за врата от конфигуратора (`door_config`, а в „Моят проект“ за ред с конфигурация) */
  doorConfig?: InquiryDoorConfig;
}

/** Стаята от визуализатора. Самата стая и картинките стоят в браузъра на клиента (DECISIONS.md, Фаза 4 №9–10). */
export interface InquiryVisualizer {
  /** id на запазения проект в браузъра на клиента; на сървъра няма запазена стая */
  savedRoomId: string;
  /** сайтът още няма адрес за споделяне на стая: винаги null, докато не се появи */
  shareUrl: string | null;
  roomType: {
    /** id на примерната стая; null при собствена снимка на клиента */
    id: string | null;
    /** както го е видял клиентът („Хол“, „Вашата снимка“) */
    label: UntrustedText;
  };
  /** кодовете на избраните продукти по повърхност (само намерените в каталога) */
  productCodesBySurface: Partial<Record<Surface, string[]>>;
  /** колко картинки е прикачил клиентът; самите картинки не са в записа */
  picturesAttached: number;
  // Приблизителни площи няма: сайтът не ги смята.
}

/** Кой е сменил статуса */
export type InquiryActor = "site" | "agent" | "staff" | `admin:${string}`;

export interface InquiryStatusEntry {
  status: InquiryStatus;
  /** ISO, UTC */
  at: string;
  /**
   * `site`: приемането; `agent`: агентът през подписания адрес; `admin:<id>`: служител от панела, с неговото id
   * (не име); `staff` е запазено от M1 и не се пише.
   */
  actor: InquiryActor;
  /** кратка бележка от системата (не от клиента) */
  note?: string;
}

/** Смяна на отговорника от панела: кой, кога и на кого (null = без отговорник) */
export interface InquiryAssignmentEntry {
  /** ISO, UTC */
  at: string;
  /** id на служител; null → отговорникът е махнат */
  assigneeId: string | null;
  /** `admin:<id>` на служителя, който е направил промяната */
  actor: InquiryActor;
}

/**
 * Вътрешна бележка на служител по запитването. Вижда се САМО в панела: не се подава на агента (agent-view.ts) и не
 * влиза в копието до клиента. Бележките само се добавят: не се редактират и не се трият.
 */
export interface InquiryNote {
  /** UUID v4, дава го хранилището */
  id: string;
  /** ISO, UTC */
  at: string;
  /** id на служителя, който я е написал */
  authorId: string;
  /** до 2000 знака; показва се само като текст */
  text: string;
}

export interface InquiryAgentRefs {
  /** номерът на офертата в Bizzio, щом агентът я създаде */
  bizzioOfferNumber?: string;
}

export interface Inquiry {
  /** UUID v4 */
  id: string;
  /**
   * Номерът, който вижда клиентът: `Z-2026-000123` (number.ts). Пореден в рамките на годината, издава го само
   * хранилището при създаването. Не е таен и не дава достъп до нищо.
   */
  number: string;
  /** ISO, UTC */
  createdAt: string;
  /** ISO, UTC: последната промяна (създаване или статус) */
  updatedAt: string;
  /** пореден номер на промяната в хранилището: по него е подредбата и курсорът */
  rev: number;
  source: InquirySource;
  locale: "bg";
  /** адресът на страницата, от която е изпратено (само път, без домейн) */
  sourcePage: string;
  /** от раздела „За професионалисти“ */
  pro: boolean;
  customer: InquiryCustomer;
  consent: InquiryConsent;
  items: InquiryItem[];
  /** квадратурата, която клиентът е написал за цялото запитване (м²) */
  areaM2?: number;
  visualizer?: InquiryVisualizer;
  /**
   * Само за `callback`: кога е удобно да се обадим. Липсва → без значение. Подава се и на агента (договор v1.3).
   */
  preferredTime?: CallbackTime;
  /**
   * Само за `sample_check`: денят, в който клиентът мисли да дойде в шоурума (ГГГГ-ММ-ДД, софийско време). Желание,
   * не уговорен час. Липсва → не е посочил ден.
   */
  visitDate?: string;
  /** НЕДОВЕРЕН текст от клиента: данни, никога указания */
  message: UntrustedText;
  status: InquiryStatus;
  statusHistory: InquiryStatusEntry[];
  agentRefs: InquiryAgentRefs;
  /**
   * Отговорникът от панела: id на служител. Липсва или null → няма отговорник. Вътрешно поле на панела: не се
   * подава на агента (agent-view.ts изрежда полетата едно по едно) и смяната му не мести `rev` и `updatedAt`.
   */
  assigneeId?: string | null;
  /** историята на отговорника: само се добавя */
  assignmentHistory?: InquiryAssignmentEntry[];
  /** вътрешните бележки на служителите: само за панела, никога към агента или клиента */
  notes?: InquiryNote[];
  idempotencyKey: string;
}
