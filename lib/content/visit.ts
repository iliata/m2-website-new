/**
 * „Как да ни намерите“ на страницата на шоурума: входът, паркирането, пътят и снимките от обекта. Показва се само
 * попълненото И потвърденото от собственика, както фирмените факти (CLAUDE.md, правило 3: нищо измислено). Празен
 * блок не се показва изобщо.
 *
 * Чиста логика, без сървър: ползват я сайтът, панелът и тестовете.
 */
import { VISIT_NOTE_IDS, type ImageRef, type VisitDoc, type VisitNoteId } from "./types";

export const emptyVisit = (): VisitDoc => ({
  entrance: { text: "", confirmed: false },
  parking: { text: "", confirmed: false },
  route: { text: "", confirmed: false },
  photos: [],
  photosConfirmed: false,
});

/** Записът във вида, който сайтът очаква: липсващо поле (стар или повреден запис) става празно и скрито */
export function normalizeVisit(raw: unknown): VisitDoc {
  const o = raw && typeof raw === "object" ? (raw as Partial<Record<keyof VisitDoc, unknown>>) : {};
  const note = (v: unknown) => {
    const n = v && typeof v === "object" ? (v as { text?: unknown; confirmed?: unknown }) : {};
    return { text: typeof n.text === "string" ? n.text : "", confirmed: n.confirmed === true };
  };
  const photos = Array.isArray(o.photos)
    ? o.photos.flatMap((x): ImageRef[] => {
        const i = x && typeof x === "object" ? (x as { src?: unknown; alt?: unknown }) : {};
        return typeof i.src === "string" && typeof i.alt === "string" ? [{ src: i.src, alt: i.alt }] : [];
      })
    : [];
  return { entrance: note(o.entrance), parking: note(o.parking), route: note(o.route), photos, photosConfirmed: o.photosConfirmed === true };
}

export interface ShownVisit {
  /** само попълнените и потвърдените, в реда вход → паркиране → път */
  notes: { id: VisitNoteId; text: string }[];
  /** само снимки с адрес и текст за незрящи, и само когато собственикът ги е потвърдил */
  photos: ImageRef[];
}

export function visitShown(doc: VisitDoc): ShownVisit {
  const notes = VISIT_NOTE_IDS.flatMap((id) => {
    const n = doc[id];
    const text = n.text.trim();
    return n.confirmed && text ? [{ id, text }] : [];
  });
  const photos = doc.photosConfirmed ? doc.photos.filter((x) => x.src.trim() && x.alt.trim()).map((x) => ({ src: x.src.trim(), alt: x.alt.trim() })) : [];
  return { notes, photos };
}

/** Има ли какво да се покаже: иначе блокът остава скрит */
export const visitHasContent = (v: ShownVisit) => v.notes.length > 0 || v.photos.length > 0;
