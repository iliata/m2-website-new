/**
 * Текстовете на екраните „Запитвания“ и „Състояние на агента“ в панела (M4; правило 10). Запитванията са
 * тези от формите на сайта, със статусите от lib/inquiries/types.ts (едни и същи за агента и за служителите).
 */
import type { AgentHealth } from "@/lib/agent-status/store";
import type { AgentJobResult } from "@/lib/agent-status/types";
import type { InquirySource, InquiryStatus } from "@/lib/inquiries/types";

/** Срокът за първа реакция с думи: 24 часа е „един работен ден“ (временна стойност, чака потвърждение от М2) */
const span = (hours: number) => (hours === 24 ? "един работен ден" : `${hours} часа`);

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
  callback: "Обадете ми се",
  project: "Моят проект",
  sample_check: "Проверка на мостра",
  door_config: "Конфигуратор на врати",
};

/** кога е удобно да се обадим (само за „Обадете ми се“) */
export const siteCallbackTimeLabel: Record<string, string> = {
  morning: "Сутрин, до 12 ч.",
  afternoon: "Следобед, от 12 до 17 ч.",
  evening: "След 17 ч.",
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
    inquiries: "Запитвания",
    status: "Състояние на агента",
  },

  list: {
    title: "Запитвания",
    lead: "Всичко, изпратено през формите на сайта, със статуса, който агентът „Сийка“ или служител е отбелязал. Данните са тестови, докато сайтът не е пуснат.",
    search: "Търсене",
    searchPlaceholder: "Име, телефон, код или номер",
    status: "Статус",
    statusAll: "Всички",
    statusActive: "В работа (без приключените)",
    assignee: "Отговорник",
    assigneeAll: "Всички",
    assigneeMine: "Моите",
    assigneeNone: "Без отговорник",
    overdueOnly: "Само просрочените",
    filtersLabel: "Филтри на запитванията",
    source: "Откъде",
    sourceAll: "Отвсякъде",
    from: "От дата",
    to: "До дата",
    apply: "Покажи",
    clear: "Изчисти филтрите",
    cols: { received: "Получено", client: "Клиент", source: "Откъде", items: "Продукти", status: "Статус", assignee: "Отговорник", offer: "Оферта в Bizzio", age: "Чака от", target: "Първа реакция" },
    nobody: "Няма",
    claim: "Поеми",
    claimFor: (name: string) => `Поеми запитването на ${name}`,
    target: {
      pending: (when: string) => `до ${when}`,
      overdue: (when: string) => `срокът мина в ${when}`,
      met: "в срок",
      late: "след срока",
    },
    open: (name: string) => `Отвори запитването на ${name}`,
    noName: "Без име",
    noOffer: "—",
    overdue: "Просрочено",
    targetNote: (hours: number) => `Срокът за първа реакция е ${span(hours)} от получаването; събота и неделя не се броят. Първа реакция е първата смяна на статуса след „Ново“, от агента или от служител.`,
    overdueNote: (hours: number) => `Запитване, което стои „Ново“ повече от ${span(hours)}, се оцветява. Срокът е временен и чака потвърждение от М2.`,
    emptyNone: "Още няма запитвания.",
    emptyFilter: "Няма съвпадения.",
    count: (from: number, to: number, total: number) => (total === 0 ? "0 запитвания" : total <= to - from + 1 ? plural(total, "запитване", "запитвания") : `${from}–${to} от ${total}`),
    prev: "По-новите",
    next: "По-старите",
    pages: "Страници",
    items: (n: number) => plural(n, "продукт", "продукта"),
    age: (value: number, unit: "minute" | "hour" | "day") => (unit === "minute" ? `${value} мин` : unit === "hour" ? `${value} ч` : plural(value, "ден", "дни")),
  },

  detail: {
    back: "Запитвания",
    title: "Запитване",
    number: "Номер за клиента",
    numberNote: "Клиентът вижда този номер след изпращането и го казва, когато пита за запитването си.",
    id: "Вътрешен идентификатор",
    contact: "Контакт на клиента",
    name: "Име",
    phone: "Телефон",
    email: "Имейл",
    none: "Не е оставен",
    preferred: "Предпочита",
    preferredLabel: { phone: "по телефон", email: "по имейл", any: "без значение" } as Record<string, string>,
    callbackTime: "Удобно време за обаждане",
    visitDate: "Кога мисли да дойде в шоурума",
    visitAnyDay: "Не е посочил ден",
    sampleNote: "Клиентът пита дали мострите са изложени. Проверете в шоурума и му потвърдете.",
    callbackAnyTime: "Без значение",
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
    noRoom: "Без избрана стая",
    area: "Квадратура за цялото запитване",
    openPublic: "Виж на сайта",
    door: {
      title: "Конфигурация на врата",
      open: "Отвори конфигурацията на сайта",
      codes: "Символи на производителя",
      code: "код",
      priceShown: { total: "Клиентът е видял ориентировъчна обща цена.", partial: "Клиентът е видял цени за част от редовете, без обща цена.", hidden: "Клиентът не е видял цени." } as Record<string, string>,
      demo: "По демо данни с измислени цени.",
    },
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
    actor: { site: "Сайтът", agent: "Агентът „Сийка“", staff: "Служител" } as Record<string, string>,
    actorAdmin: (name: string) => `${name} (от панела)`,
    owner: "Отговорник и срок",
    assignee: "Отговорник",
    nobody: "Няма отговорник",
    claim: "Поеми",
    giveTo: "Дай на",
    noOne: "Без отговорник",
    saveAssignee: "Запиши отговорника",
    target: "Срок за първа реакция",
    targetState: {
      pending: (when: string) => `Чака реакция до ${when}`,
      overdue: (when: string) => `Срокът мина в ${when}. Още няма реакция.`,
      met: (when: string) => `Реагирано в срок, в ${when}`,
      late: (when: string, due: string) => `Реагирано след срока, в ${when} (срокът беше ${due})`,
    },
    targetNote: (hours: number) => `Срокът е ${span(hours)} от получаването; събота и неделя не се броят. Временен е и чака потвърждение от М2.`,
    notes: "Вътрешни бележки",
    notesLead: "Виждат се само в панела. Клиентът и агентът „Сийка“ не ги получават.",
    noNotes: "Още няма бележки.",
    noteLabel: "Нова бележка",
    noteHint: "До 2000 знака. Бележките не се редактират и не се трият.",
    noteSave: "Добави бележката",
    noteBy: (who: string, when: string) => `${who} · ${when}`,
    history: "История",
    historyAssign: {
      claimed: (who: string) => `${who} пое запитването`,
      given: (who: string, to: string) => `${who} го даде на ${to}`,
      released: (who: string) => `${who} махна отговорника`,
    },
    work: "Смяна на статуса",
    workLead: "Важат същите правила като за агента: стъпка по стъпка напред или „Приключено“. Запитвания не се трият.",
    newStatus: "Нов статус",
    choose: "Изберете",
    offerNumber: "Номер на оферта в Bizzio (ако има)",
    offerHint: "До 64 знака: букви, цифри, интервал и . / _ # -",
    save: "Запиши статуса",
    final: "Статусът е краен и не се сменя повече.",
    readOnly: "Ролята Ви може само да гледа.",
    overdue: (hours: number) => `Стои „Ново“ повече от ${span(hours)}`,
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
    badAssignee: "Изберете активен служител, който работи по запитвания.",
    taken: (who: string) => `Запитването вече е поето от ${who}.`,
    someoneElse: "друг служител",
    sameAssignee: "Отговорникът вече е този.",
    noteEmpty: "Напишете бележката.",
    noteTooLong: "Бележката е твърде дълга. Съкратете я до 2000 знака.",
    noteSaved: "Бележката е добавена",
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

  audit: { entity: "Запитване" },

  dashboard: {
    unclaimed: "Нови без отговорник",
    overdue: "Просрочени",
    overdueNote: (hours: number) => `Над ${span(hours)} без реакция`,
    mine: "Моите в работа",
    active: "В работа",
    allCalm: "Няма чакащи без отговорник",
    noneOverdue: "Всички са в срок",
    team: "Екипът",
    teamCols: { person: "Служител", active: "В работа", overdue: "Просрочени" },
    countersLabel: "Запитвания",
  },
};

function duration(minutes: number): string {
  if (minutes < 1) return "по-малко от минута";
  if (minutes < 60) return `${minutes} мин`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} ч ${minutes % 60} мин`;
  return plural(Math.floor(minutes / 1440), "ден", "дни");
}
