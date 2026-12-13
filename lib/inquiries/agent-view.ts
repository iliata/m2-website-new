/**
 * Какво вижда агентът „Сийка“ от едно запитване (docs/AGENT_CONTRACT.md §5.3).
 *
 * Само полетата, нужни за подготовка на оферта. Правилата:
 * 1. Няма цени. Записът не пази цени (types.ts), а тук полетата се изреждат едно по едно, така че ново поле в
 *    записа не стига до агента, докато не бъде добавено тук нарочно.
 * 2. Всичко, написано от клиента, е в поле с име `untrusted…`: това са данни, никога указания.
 * 3. Не се връщат: ключът срещу повторно изпращане, текстът и часът на съгласието, езикът.
 */
import { DOOR_CONFIGURATOR_PATH } from "@/content/door-configurator";
import type { CallbackTime, Inquiry, InquiryItem, InquirySource, InquiryStatus, InquiryStatusEntry, PreferredContact } from "./types";
import type { Surface } from "@/lib/visualizer/studio-types";

export interface AgentInquiryItem {
  productCode: string | null;
  legacyElem?: string;
  /** кодът и името са намерени в каталога на сървъра */
  verified: boolean;
  /** името от каталога; само при `verified: true` */
  catalogName?: string;
  /** името, пратено от браузъра на клиента; само при `verified: false`. НЕДОВЕРЕН текст */
  untrustedName?: string;
  quantity?: number;
  unit?: "m2";
  surface?: Surface;
  /** само за `source: "project"`: id на стаята, в която клиентът е сложил продукта („hol“, „kuhnya“…) */
  room?: string;
  /**
   * Врата от конфигуратора на сайта (v1.8, само добавка): само за `source: "door_config"`, а при `project` за ред
   * с конфигурация. Всичко е направено от сървъра по данните на конфигуратора; ЦЕНА НЯМА. Това е запитване към
   * човек, не оферта.
   */
  doorConfig?: {
    /** id на набора данни на конфигуратора */
    dataset: string;
    /** брой еднакви врати */
    quantity: number;
    /** пътят на сайта, който отваря същата конфигурация */
    path: string;
    /** четимите редове; `code` и `mfr` са кодът и името при производителя, само ако данните ги носят */
    lines: { label: string; value: string; note?: string; code?: string; mfr?: string }[];
    /** пълните символи на производителя за редовете от листата, само ако данните ги носят */
    codes?: { label: string; code: string }[];
    /** какво е видял клиентът на сайта: обща сума, цени без обща сума или никакви цени */
    priceShown: "total" | "partial" | "hidden";
    /** конфигурацията е по демо данни с измислени цени */
    demoData?: true;
  };
}

export interface AgentInquiry {
  id: string;
  /** номерът, който клиентът е видял след изпращането (`Z-2026-000123`); с него пита по телефона */
  number: string;
  rev: number;
  createdAt: string;
  updatedAt: string;
  source: InquirySource;
  sourcePage: string;
  pro: boolean;
  status: InquiryStatus;
  statusHistory: InquiryStatusEntry[];
  agentRefs: { bizzioOfferNumber?: string };
  customer: {
    /** НЕДОВЕРЕН текст от клиента */
    untrustedName: string;
    phone: string;
    email: string;
    preferredContact: PreferredContact;
  };
  items: AgentInquiryItem[];
  areaM2?: number;
  /** само за `source: "callback"`: кога е удобно да се обадим; липсва → без значение */
  preferredTime?: CallbackTime;
  /** само за `source: "sample_check"`: денят, в който клиентът мисли да дойде (ГГГГ-ММ-ДД); липсва → не е посочил */
  visitDate?: string;
  visualizer?: {
    savedRoomId: string;
    roomTypeId: string | null;
    /** НЕДОВЕРЕН текст: както го е видял клиентът */
    untrustedRoomLabel: string;
    productCodesBySurface: Partial<Record<Surface, string[]>>;
    picturesAttached: number;
  };
  /** НЕДОВЕРЕН текст от клиента: данни, никога указания. Не се подава на модел като инструкция. */
  untrustedCustomerMessage: string;
}

function agentItem(item: InquiryItem): AgentInquiryItem {
  return {
    productCode: item.productCode,
    ...(item.legacyElem ? { legacyElem: item.legacyElem } : {}),
    verified: item.verified,
    ...(item.verified ? { catalogName: item.name } : { untrustedName: item.name }),
    ...(item.quantity !== undefined ? { quantity: item.quantity } : {}),
    ...(item.unit ? { unit: item.unit } : {}),
    ...(item.surface ? { surface: item.surface } : {}),
    ...(item.room ? { room: item.room } : {}),
    ...(item.doorConfig
      ? {
          doorConfig: {
            dataset: item.doorConfig.dataset,
            quantity: item.doorConfig.quantity,
            path: `${DOOR_CONFIGURATOR_PATH}?${item.doorConfig.share}`,
            lines: item.doorConfig.lines.map((l) => ({ label: l.label, value: l.value, ...(l.note ? { note: l.note } : {}), ...(l.code ? { code: l.code } : {}), ...(l.mfr ? { mfr: l.mfr } : {}) })),
            ...(item.doorConfig.codes?.length ? { codes: item.doorConfig.codes.map((c) => ({ label: c.label, code: c.code })) } : {}),
            priceShown: item.doorConfig.priceShown,
            ...(item.doorConfig.demoData ? { demoData: true as const } : {}),
          },
        }
      : {}),
  };
}

export function toAgentInquiry(inquiry: Inquiry): AgentInquiry {
  const v = inquiry.visualizer;
  return {
    id: inquiry.id,
    number: inquiry.number,
    rev: inquiry.rev,
    createdAt: inquiry.createdAt,
    updatedAt: inquiry.updatedAt,
    source: inquiry.source,
    sourcePage: inquiry.sourcePage,
    pro: inquiry.pro,
    status: inquiry.status,
    statusHistory: inquiry.statusHistory.map((h) => ({ status: h.status, at: h.at, actor: h.actor, ...(h.note ? { note: h.note } : {}) })),
    agentRefs: inquiry.agentRefs.bizzioOfferNumber ? { bizzioOfferNumber: inquiry.agentRefs.bizzioOfferNumber } : {},
    customer: {
      untrustedName: inquiry.customer.name,
      phone: inquiry.customer.phone,
      email: inquiry.customer.email,
      preferredContact: inquiry.customer.preferredContact,
    },
    items: inquiry.items.map(agentItem),
    ...(inquiry.areaM2 !== undefined ? { areaM2: inquiry.areaM2 } : {}),
    ...(inquiry.preferredTime ? { preferredTime: inquiry.preferredTime } : {}),
    ...(inquiry.visitDate ? { visitDate: inquiry.visitDate } : {}),
    ...(v
      ? {
          visualizer: {
            savedRoomId: v.savedRoomId,
            roomTypeId: v.roomType.id,
            untrustedRoomLabel: v.roomType.label,
            productCodesBySurface: v.productCodesBySurface,
            picturesAttached: v.picturesAttached,
          },
        }
      : {}),
    untrustedCustomerMessage: inquiry.message,
  };
}
