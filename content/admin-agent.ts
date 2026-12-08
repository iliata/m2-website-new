/**
 * Текстовете на екраните за запитванията от сайта и за състоянието на агента „Сийка“ в панела (M4; правило 10).
 * Статусите тук са тези на агента (lib/inquiries/types.ts), не статусите на служителите в „Запитвания“.
 */
import type { AgentHealth } from "@/lib/agent-status/store";
import type { AgentJobResult } from "@/lib/agent-status/types";
import type { InquirySource, InquiryStatus } from "@/lib/inquiries/types";

export const siteStatusLabel: Record<InquiryStatus, string> = {
  new: "Ново",
  seen: "Видяно",
  claimed: "Поето",
  offer_created: "Има оферта",
  converted: "Продадено",
  closed: "Приключено",
};

/** цветът на значката: същите пет вида като при другите запитвания (styles/admin.css, .ad-status) */
export const siteStatusTone: Record<InquiryStatus, string> = {
  new: "new",
  seen: "in_progress",
  claimed: "in_progress",
  offer_created: "waiting",
  converted: "closed",
  closed: "dropped",
};

export const siteSourceLabel: Record<InquirySource, string> = {
  product: "Продукт",
  visualizer_room: "Стая от визуализатора",
  my_room: "Моята стая",
  general: "Обща форма",
};

export const agentJobResultLabel: Record<AgentJobResult, string> = {
  ok: "Мина",
  failed: "Не успя",
  running: "Върви",
  skipped: "Пропусната",
};

export const agentHealthLabel: Record<AgentHealth, string> = {
  never: "Още не се е свързвал",
  online: "На линия",
  offline: "Не се обажда",
  unwell: "Обажда се, но съобщава проблем",
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const agentAdminText = {
  nav: {
    section: "Агент „Сийка“",
    inquiries: "Запитвания от сайта",
    status: "Състояние на агента",
  },

  list: {
    title: "Запитвания от сайта",
    lead: "Всичко, изпратено през формите на сайта, със статуса, който агентът „Сийка“ или служител е отбелязал. Данните са тестови, докато сайтът не е пуснат.",
    search: "Търсене",
    searchPlaceholder: "Име, телефон или код на продукт",
    status: "Статус",
    statusAll: "Всички",
    source: "Откъде",
    sourceAll: "Отвсякъде",
    from: "От дата",
    to: "До дата",
    apply: "Покажи",
    clear: "Изчисти филтрите",
    cols: { received: "Получено", client: "Клиент", source: "Откъде", items: "Продукти", status: "Статус", offer: "Оферта в Bizzio", age: "Чака от" },
    open: (name: string) => `Отвори запитването на ${name}`,
    noName: "Без име",
    noOffer: "—",
    overdue: (hours: number) => `Над ${hours} ч без реакция`,
    overdueNote: (hours: number) => `Запитване, което стои „Ново“ повече от ${hours} часа, се оцветява. Прагът е временен и чака потвърждение от М2.`,
    emptyNone: "Още няма запитвания от сайта.",
    emptyFilter: "Няма съвпадения.",
    count: (from: number, to: number, total: number) => (total === 0 ? "0 запитвания" : total <= to - from + 1 ? plural(total, "запитване", "запитвания") : `${from}–${to} от ${total}`),
    prev: "По-новите",
    next: "По-старите",
    pages: "Страници",
    items: (n: number) => plural(n, "продукт", "продукта"),
    age: (value: number, unit: "minute" | "hour" | "day") => (unit === "minute" ? `${value} мин` : unit === "hour" ? `${value} ч` : plural(value, "ден", "дни")),
  },

  detail: {
    back: "Запитвания от сайта",
    title: "Запитване от сайта",
    id: "Номер в системата",
    contact: "Контакт на клиента",
    name: "Име",
    phone: "Телефон",
    email: "Имейл",
    none: "Не е оставен",
    preferred: "Предпочита",
    preferredLabel: { phone: "по телефон", email: "по имейл", any: "без значение" } as Record<string, string>,
    source: "Откъде е изпратено",
    received: "Получено",
    pro: "От раздела „За професионалисти“",
    products: "Продукти",
    noProducts: "Няма избрани продукти.",
    code: "Код",
    noCode: "Няма код",
    unverified: "Не е намерен в каталога. Името е пратено от браузъра на клиента.",
    quantity: "Количество",
    surface: "Повърхност",
    area: "Квадратура за цялото запитване",
    openPublic: "Виж на сайта",
    room: "Стаята от визуализатора",
    roomLabel: "Стая",
    roomId: "Номер на запазената стая",
    roomShare: "Адрес за споделяне",
    roomShareNone: "Няма. Стаята е запазена само в браузъра на клиента.",
    roomShareOpen: "Отвори стаята",
    roomPictures: "Прикачени картинки",
    roomCodes: "Кодове по повърхност",
    message: "Текст от клиента",
    messageNote: "Написано е от клиента и се показва точно както е въведено, като обикновен текст. Адресите в него не са връзки.",
    noMessage: "Клиентът не е написал нищо.",
    consent: "Съгласие",
    consentGiven: "Дадено",
    consentVersion: "Версия на текста",
    consentAt: "Кога",
    agentRefs: "Данни от агента",
    offer: "Номер на оферта в Bizzio",
    noOffer: "Още няма оферта",
    history: "История на статуса",
    actor: { site: "Сайтът", agent: "Агентът „Сийка“", staff: "Служител" } as Record<string, string>,
    actorAdmin: (name: string) => `${name} (от панела)`,
    work: "Смяна на статуса",
    workLead: "Важат същите правила като за агента: стъпка по стъпка напред или „Приключено“. Запитвания не се трият.",
    newStatus: "Нов статус",
    choose: "Изберете",
    offerNumber: "Номер на оферта в Bizzio (ако има)",
    offerHint: "До 64 знака: букви, цифри, интервал и . / _ # -",
    save: "Запиши статуса",
    final: "Статусът е краен и не се сменя повече.",
    readOnly: "Ролята Ви може само да гледа.",
    overdue: (hours: number) => `Стои „Ново“ повече от ${hours} часа`,
  },

  errors: {
    forbidden: "Нямате право на това действие.",
    notFound: "Запитването го няма.",
    badStatus: "Изберете статус.",
    illegal: (from: string, to: string) => `От „${from}“ не може направо към „${to}“.`,
    badOffer: "Номерът на офертата не е в позволения вид.",
    offerNotAllowed: "Номер на оферта се записва чак от „Има оферта“ нататък.",
    unavailable: "Хранилището на запитванията не е достъпно.",
    generic: "Не успяхме да запишем. Опитайте отново.",
    saved: "Записано",
    unchanged: "Запитването вече е с този статус.",
  },

  status: {
    title: "Състояние на агента",
    lead: "Каквото агентът „Сийка“ сам съобщава за себе си. Сайтът само го показва: не му дава команди и не го проверява.",
    never: "Агентът още не е изпращал състояние. Щом изпрати първата снимка, тя ще се появи тук.",
    offline: (minutes: number, limit: number) => `Последната снимка е отпреди ${duration(minutes)}. Очаква се поне една на ${limit} минути.`,
    offlineNote: (limit: number) => `Прагът от ${limit} минути е временен.`,
    unwell: "Агентът се обажда, но сам съобщава, че не работи нормално.",
    failedJobs: (names: string[]) => `Неуспели задачи: ${names.join(", ")}`,
    latest: "Последна снимка",
    received: "Получена",
    since: "Преди",
    version: "Версия",
    alive: "Работи нормално",
    yes: "Да",
    no: "Не",
    backup: "Последен архив",
    backupNone: "Още няма",
    spend: "Разход за езиковия модел днес",
    errors: "Грешки от предишната снимка",
    errorCodes: "Кодове на грешките",
    jobs: "Планирани задачи",
    noJobs: "Агентът не е съобщил задачи.",
    jobCols: { name: "Задача", lastRun: "Последно пускане", result: "Резултат", code: "Код на грешка" },
    neverRun: "Още не е пускана",
    history: "Последни снимки",
    historyNote: (days: number) => `Пази се история за ${days} дни (временно).`,
    historyCols: { received: "Получена", alive: "Работи", errors: "Грешки", spend: "Разход", failed: "Неуспели задачи" },
    noFailed: "—",
    duration,
  },

  audit: { entity: "Запитване от сайта" },
};

function duration(minutes: number): string {
  if (minutes < 1) return "по-малко от минута";
  if (minutes < 60) return `${minutes} мин`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} ч ${minutes % 60} мин`;
  return plural(Math.floor(minutes / 1440), "ден", "дни");
}
