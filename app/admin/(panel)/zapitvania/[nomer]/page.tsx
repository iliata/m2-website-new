import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClaimButton } from "@/components/admin/ClaimButton";
import { Denied } from "@/components/admin/Denied";
import { AssigneeForm, NextContactForm, NoteForm, StatusForm } from "@/components/admin/InquiryForms";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { adminText, resultLabel, statusLabel, surfaceLabelAdmin, typeLabel } from "@/content/admin";
import { money } from "@/lib/catalog/query";
import { isLateUnclaimed, showDay, showTime, sofiaDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import type { InquiryEvent, InquiryItemPrice, InquiryStatus, StaffUser } from "@/lib/admin/types";

const d = adminText.detail;
const ev = adminText.events;

export async function generateMetadata({ params }: { params: Promise<{ nomer: string }> }): Promise<Metadata> {
  return { title: (await params).nomer };
}

function eventText(e: InquiryEvent, staff: StaffUser[]): string {
  const name = (id: string | null) => (id ? staff.find((s) => s.id === id)?.name ?? id : ev.system);
  const who = name(e.actorId);
  switch (e.kind) {
    case "created":
      return ev.created;
    case "claimed":
      return ev.claimed(who);
    case "assigned":
      return e.to ? ev.assigned(who, name(e.to)) : ev.unassigned(who);
    case "status": {
      const base = ev.status(who, statusLabel[e.from as InquiryStatus] ?? e.from ?? "", statusLabel[e.to as InquiryStatus] ?? e.to ?? "");
      if (!e.detail) return base;
      if (e.to === "waiting") return `${base} (до ${showDay(e.detail)})`;
      if (e.to === "closed") {
        const [kind, ...rest] = e.detail.split(": ");
        const label = resultLabel[kind as keyof typeof resultLabel] ?? kind;
        return `${base}: ${label}${rest.length ? `, ${rest.join(": ")}` : ""}`;
      }
      return `${base}: ${e.detail}`;
    }
    case "reopened":
      return ev.reopened(who);
    case "next_contact":
      return e.to ? ev.next(who, showDay(e.to)) : ev.nextCleared(who);
    case "note":
      return ev.note(who);
  }
}

function priceLine(p: InquiryItemPrice | undefined) {
  if (!p) return <span className="ad-muted">{d.priceNone}</span>;
  const unit = p.unit ? `/${p.unit}` : "";
  const cur = p.currency === "EUR" ? "€" : "лв.";
  return (
    <>
      {p.oldAmount && p.oldAmount > p.amount && (
        <s className="ad-muted">
          {money(p.oldAmount)} {cur}
        </s>
      )}{" "}
      <span>
        {money(p.amount)} {cur}
        {unit}
      </span>
    </>
  );
}

export default async function InquiryPage({ params }: { params: Promise<{ nomer: string }> }) {
  const { nomer } = await params;
  const { user, store, denied } = await requirePage("inquiries.read", `inquiry ${nomer}`);
  if (denied) return <Denied />;
  const inq = await store.inquiries.getByNumber(decodeURIComponent(nomer));
  if (!inq) notFound();

  const showPrices = can(user.role, "inquiries.prices");
  const [items, prices, events, notes, staff] = await Promise.all([
    store.inquiries.items(inq.id),
    // цените са отделна част: искат се само ако ролята ги вижда (решение 3)
    showPrices ? store.inquiries.prices(inq.id) : Promise.resolve([] as InquiryItemPrice[]),
    store.inquiries.events(inq.id),
    store.inquiries.notes(inq.id),
    store.staff.list(),
  ]);
  const now = new Date();
  const today = sofiaDay(now);
  const workers = staff.filter((s) => s.active && can(s.role, "inquiries.work"));
  const name = (id: string | null) => (id ? staff.find((s) => s.id === id)?.name ?? id : null);
  const canWork = can(user.role, "inquiries.work");
  const unclaimed = !inq.assigneeId && inq.status === "new";
  const late = unclaimed && isLateUnclaimed(inq.createdAt, now.toISOString());
  const active = inq.status === "new" || inq.status === "in_progress" || inq.status === "waiting";
  const priceOf = new Map(prices.map((p) => [p.itemId, p]));
  const isRoom = inq.type === "room";
  const surfaces = isRoom ? [...new Set(items.map((i) => i.surface ?? "floor"))] : [null];

  return (
    <article className="ad-inquiry" aria-labelledby="inq-title">
      <nav aria-label="Път" className="ad-crumbs">
        <Link href="/admin/zapitvania" className="ad-link">← {d.back}</Link>
      </nav>
      <header className="ad-head ad-inquiry-head">
        <div>
          <h1 id="inq-title" className="ad-title">
            {inq.number}
          </h1>
          <p className="ad-meta">
            <span className="ad-chip">{typeLabel[inq.type]}</span>
            <StatusBadge status={inq.status} />
            <span className="ad-muted">{showTime(inq.createdAt)}</span>
          </p>
          {late && <p className="ad-late ad-late-block">{d.late}</p>}
        </div>
      </header>

      <div className="ad-inquiry-grid">
        <section className="ad-card ad-col-contact" aria-labelledby="h-contact">
          <h2 id="h-contact" className="ad-h2">{d.contact}</h2>
          <dl className="ad-dl">
            <dt>{d.name}</dt>
            <dd>{inq.contact.name}</dd>
            <dt>{d.phone}</dt>
            <dd>
              <a href={`tel:${inq.contact.phone.replace(/\s/g, "")}`} className="ad-link">{inq.contact.phone}</a>
            </dd>
            {inq.contact.email && (
              <>
                <dt>{d.email}</dt>
                <dd>
                  <a href={`mailto:${inq.contact.email}`} className="ad-link">{inq.contact.email}</a>
                </dd>
              </>
            )}
            {inq.contact.preferredTime && (
              <>
                <dt>{d.preferredTime}</dt>
                <dd>{inq.contact.preferredTime}</dd>
              </>
            )}
            <dt>{d.source}</dt>
            <dd>
              {inq.source.label}
              <span className="ad-muted ad-small"> {inq.source.page}</span>
            </dd>
            <dt>{d.received}</dt>
            <dd>{showTime(inq.createdAt)}</dd>
          </dl>
          {inq.type !== "callback" && (
            <>
              <h3 className="ad-h3">{d.message}</h3>
              {/* текстът на клиента е само текст: React го показва безопасно, без HTML */}
              {inq.contact.message ? <p className="ad-message">{inq.contact.message}</p> : <p className="ad-muted">{d.noMessage}</p>}
            </>
          )}
        </section>

        <section className="ad-card ad-col-products" aria-labelledby="h-products">
          {isRoom && (
            <>
              <h2 id="h-room" className="ad-h2">{d.room}</h2>
              {inq.roomImage ? (
                <div className="ad-room">
                  <Image src={inq.roomImage} alt={d.roomAlt(inq.number)} width={960} height={600} sizes="(max-width: 760px) 100vw, 640px" className="ad-room-img" />
                </div>
              ) : (
                <p className="ad-empty-line">{inq.roomImageExpired ? d.roomExpired : d.roomNone}</p>
              )}
            </>
          )}
          <h2 id="h-products" className="ad-h2">{d.products}</h2>
          {items.length === 0 ? (
            <p className="ad-muted">{d.noProducts}</p>
          ) : (
            surfaces.map((sf) => (
              <div key={sf ?? "all"} className="ad-surface">
                {sf && <h3 className="ad-h3">{surfaceLabelAdmin[sf] ?? sf}</h3>}
                <ul className="ad-items">
                  {items
                    .filter((i) => !isRoom || (i.surface ?? "floor") === sf)
                    .map((i) => (
                      <li key={i.id} className="ad-item">
                        <p className="ad-item-name">
                          {i.href && !i.archived ? (
                            <a href={i.href} target="_blank" rel="noopener" className="ad-link">{i.name}</a>
                          ) : (
                            i.name
                          )}
                          {i.archived && <span className="ad-soon">{d.archived}</span>}
                        </p>
                        <dl className="ad-item-facts">
                          <div>
                            <dt>{d.code}</dt>
                            <dd className="ad-code">{i.code}</dd>
                          </div>
                          {i.size && (
                            <div>
                              <dt>{d.size}</dt>
                              <dd>{i.size}</dd>
                            </div>
                          )}
                          {showPrices && (
                            <div>
                              <dt>{d.price}</dt>
                              <dd>{priceLine(priceOf.get(i.id))}</dd>
                            </div>
                          )}
                        </dl>
                      </li>
                    ))}
                </ul>
              </div>
            ))
          )}
        </section>

        <section className="ad-card ad-col-work" aria-labelledby="h-work">
          <h2 id="h-work" className="ad-h2">{d.work}</h2>
          <dl className="ad-dl ad-dl-tight">
            <dt>{d.status}</dt>
            <dd>
              <StatusBadge status={inq.status} />
              {inq.result && <span className="ad-small"> {resultLabel[inq.result.kind]}{inq.result.note ? `: ${inq.result.note}` : ""}</span>}
              {inq.dropReason && <span className="ad-small"> {inq.dropReason}</span>}
            </dd>
            <dt>{d.assignee}</dt>
            <dd>{name(inq.assigneeId) ?? <span className="ad-muted">{d.nobody}</span>}</dd>
            <dt>{d.nextContact}</dt>
            <dd className={inq.nextContactOn && inq.nextContactOn < today ? "ad-alert-text" : undefined}>
              {inq.nextContactOn ? showDay(inq.nextContactOn) : <span className="ad-muted">{d.nextContactNone}</span>}
            </dd>
          </dl>
          {canWork && <ClaimButton number={inq.number} label={d.claim} big available={unclaimed} />}
          {canWork && (
            <div className="ad-work-forms" key={inq.version}>
              <h3 className="ad-h3">{d.changeStatus}</h3>
              <StatusForm number={inq.number} version={inq.version} status={inq.status} today={today} />
              {active && (
                <>
                  <NextContactForm number={inq.number} version={inq.version} nextContactOn={inq.nextContactOn} today={today} canClear={inq.status !== "waiting"} />
                  <AssigneeForm number={inq.number} version={inq.version} assigneeId={inq.assigneeId} staff={workers.map((s) => ({ id: s.id, name: s.name }))} />
                </>
              )}
            </div>
          )}
        </section>
      </div>

      <div className="ad-inquiry-bottom">
        <section className="ad-card" aria-labelledby="h-notes">
          <h2 id="h-notes" className="ad-h2">{d.notes}</h2>
          {canWork && <NoteForm number={inq.number} />}
          {notes.length === 0 ? (
            <p className="ad-muted">{d.notesEmpty}</p>
          ) : (
            <ul className="ad-notes">
              {notes.map((n) => (
                <li key={n.id}>
                  <p className="ad-note-meta">
                    {name(n.authorId)} · {showTime(n.at)}
                  </p>
                  <p className="ad-message">{n.text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="ad-card" aria-labelledby="h-history">
          <h2 id="h-history" className="ad-h2">{d.history}</h2>
          <ol className="ad-history">
            {[...events].reverse().map((e) => (
              <li key={e.id}>
                <time dateTime={e.at} className="ad-muted ad-small">{showTime(e.at)}</time>
                <span>{eventText(e, staff)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
