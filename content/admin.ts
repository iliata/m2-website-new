/**
 * Всички текстове на админ панела (правило 10). Езикът е на магазина: кратко, с конкретен глагол.
 */
import type { Role } from "@/lib/admin/types";

export const roleLabel: Record<Role, string> = { owner: "Собственик", sales: "Продажби", editor: "Редактор" };

export const surfaceLabelAdmin: Record<string, string> = { floor: "Под", wall: "Стени", door: "Врата", fixture: "Санитария" };

export const adminText = {
  brand: "Панел",
  localBadge: "Локален режим",
  localNote: "Тестови данни, само на този компютър",
  skip: "Към съдържанието",
  menu: "Меню",
  closeMenu: "Затвори менюто",
  signOut: "Изход",
  switchRole: "Влез като",
  switchRoleButton: "Смени",
  upcoming: "Предстои",
  upcomingLead: "Този екран още не е направен.",
  upcomingWhen: (stage: string) => `Идва в ${stage} от плана.`,
  upcomingBack: "Към началото",
  denied: {
    title: "Нямате достъп до този раздел",
    body: "Ролята Ви не включва този раздел. Ако Ви трябва, помолете собственика.",
    back: "Към началото",
  },
  signIn: {
    title: "Вход в панела",
    lead: "Разработчески вход: изберете тестов служител. Истинският вход с парола и код от телефона идва по-късно.",
    button: (name: string) => `Влез като ${name}`,
    note: "Този вход съществува само при разработка. В продукционна версия панелът изобщо не се отваря.",
    /** вход през Cloudflare Access: минал е Access, но не е служител */
    noAccessTitle: "Нямате достъп до панела",
    noAccessLead: "Влязохте, но този имейл не е добавен като служител или е спрян. Обърнете се към собственика.",
    noAccessSignOut: "Изход",
  },

  dashboard: {
    title: "Начало",
    failed: "Не успяхме да заредим",
    retry: "Опитай отново",
    quality: "Качество на данните",
    qualityText: "Продуктите без цена, снимка, етикет или характеристики. Идва с каталога (етап 3).",
    proposals: "Предложения от агенти",
    proposalsText: "Чакащите предложения за одобрение. Идват с връзката към агентите (етап 6).",
    publications: "Чернови и публикации",
    publicationsText: "Страниците и статиите, които чакат публикуване. Идват със съдържанието (етап 4).",
    editorLead: "Каталогът и съдържанието още не са в панела. Тук ще са сигналите и задачите за тях.",
    later: "Предстои",
  },

  errors: {
    forbidden: "Нямате право на това действие.",
  },

  audit: {
    title: "Журнал",
    lead: "Всяка промяна в панела: кой, какво, кога, преди и след. Само за четене.",
    when: "Кога",
    who: "Кой",
    what: "Какво",
    record: "Запис",
    change: "Преди → след",
    person: "Служител",
    anyone: "Всички",
    entity: "Запис",
    anyEntity: "Всички",
    from: "От",
    to: "До",
    apply: "Покажи",
    empty: "Няма записи за този избор.",
    system: "Системата",
    actions: {
      insert: "Добави",
      update: "Промени",
      delete: "Изтри",
      deny: "Отказан достъп",
      export: "Износ",
      login: "Вход",
      logout: "Изход",
    } as Record<string, string>,
    entities: {
      site_inquiry: "Запитване",
      session: "Вход",
    } as Record<string, string>,
  },
};
