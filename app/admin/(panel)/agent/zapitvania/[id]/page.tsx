import { DOOR_CONFIGURATOR_PATH } from "@/content/door-configurator";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { CustomerText } from "@/components/admin/CustomerText";
import { Denied } from "@/components/admin/Denied";
import { SiteNoteForm } from "@/components/admin/SiteNoteForm";
import { SiteAssigneeForm, SiteClaimButton } from "@/components/admin/SiteOwnerForms";
import { SiteStatusBadge } from "@/components/admin/SiteStatusBadge";
import { SiteStatusForm } from "@/components/admin/SiteStatusForm";
import { surfaceLabelAdmin } from "@/content/admin";
import { agentAdminText, siteCallbackTimeLabel, siteSourceLabel, siteStatusLabel } from "@/content/admin-agent";
import { customerCopyAdmin } from "@/content/customer-copy";
import { mailAdminText, staffMailText } from "@/content/mail";
import { showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { publicProductLinks } from "@/lib/admin/site-inquiries/links";
import { siteInquiriesBase } from "@/lib/admin/site-inquiries/params";
import { addressLine, location, mainPhone } from "@/lib/content";
import { isActiveStatus, isOverdueNew, overdueNewHours, responseTarget } from "@/lib/inquiries/admin-list";
import { inquiryStoreOrNull } from "@/lib/inquiries/agent-runtime";
import { customerCopy } from "@/lib/inquiries/customer-copy";
import { groupByRoom, roomLabel } from "@/lib/project/state";
import { allowedTransitions } from "@/lib/inquiries/store";
import type { InquiryActor } from "@/lib/inquiries/types";
import { getMailLog } from "@/lib/mail/runtime";
import type { MailKind, MailRecord } from "@/lib/mail/types";

export const metadata: Metadata = { title: "Запитване" };

const d = agentAdminText.detail;
const cc = customerCopyAdmin;
const mt = mailAdminText;

/** Едно писмо: пратено (до кого и кога), изпраща се, или „Имейлът не е изпратен“ с причината */
function mailLine(r: MailRecord): { ok: boolean; text: string } {
  if (r.status === "sent") return { ok: true, text: `${mt.sent(r.sentTo ?? "")} · ${showTime(r.updatedAt)}` };
  if (r.status === "pending") return { ok: true, text: mt.pending };
  const why = r.status === "failed" ? `${mt.failed}${r.error ? ` (${r.error})` : ""}` : r.reason ? mt.reasons[r.reason] : "";
  return { ok: false, text: `${mt.notSent}${why ? `: ${why}` : ""}` };
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** само вътрешен адрес на сайта става връзка; всичко друго се показва като текст */
const internalPath = (value: string | null) => (value && /^\/(?!\/)[^\s\\]*$/.test(value) ? value : null);

export default async function SiteInquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, store, denied } = await requirePage("inquiries.read", "site-inquiry.detail");
  if (denied) return <Denied />;
  const inquiries = inquiryStoreOrNull();
  const inq = inquiries && uuid.test(id) ? await inquiries.getById(id) : null;
  if (!inq) notFound();

  const [staff, linkOf, showroom, mails] = await Promise.all([store.staff.list(), publicProductLinks(), location("showroom"), getMailLog()?.list(inq.id).catch(() => []) ?? Promise.resolve([] as MailRecord[])]);
  // копието до клиента: само преглед, нищо не се изпраща; контактите на шоурума са от „Обекти и работно време“
  // „Моят проект“: продуктите се показват по стаи, както ги е подредил клиентът
  const byRoom = inq.items.some((item) => item.room);
  const itemGroups = byRoom ? groupByRoom(inq.items) : [{ room: null, items: inq.items }];
  const copy = customerCopy(inq, { name: showroom.name, address: addressLine(showroom), phone: mainPhone(showroom).display, email: showroom.emails[0] ?? null });
  const canWork = can(user.role, "inquiries.work");
  const options = allowedTransitions[inq.status];
  const hours = overdueNewHours();
  const now = new Date();
  const overdue = isOverdueNew(inq, now, hours);
  const target = responseTarget(inq, now, hours);
  const workers = staff.filter((s) => s.active && can(s.role, "inquiries.work")).map((s) => ({ id: s.id, name: s.name }));
  const staffName = (id: string) => staff.find((s) => s.id === id)?.name ?? id;
  const assigneeId = inq.assigneeId ?? null;
  // историята: статусите и смените на отговорника заедно, най-новите първи
  const history = [
    ...inq.statusHistory.map((h) => ({ at: h.at, kind: "status" as const, h })),
    ...(inq.assignmentHistory ?? []).map((a) => ({ at: a.at, kind: "assign" as const, a })),
  ].sort((x, y) => y.at.localeCompare(x.at));
  const assignText = (a: { assigneeId: string | null; actor: InquiryActor }) => {
    const who = a.actor.startsWith("admin:") ? staffName(a.actor.slice("admin:".length)) : d.actor[a.actor] ?? a.actor;
    if (a.assigneeId === null) return d.historyAssign.released(who);
    return a.actor === `admin:${a.assigneeId}` ? d.historyAssign.claimed(who) : d.historyAssign.given(who, staffName(a.assigneeId));
  };
  const actorName = (actor: InquiryActor) => {
    if (actor.startsWith("admin:")) {
      const staffId = actor.slice("admin:".length);
      return d.actorAdmin(staff.find((s) => s.id === staffId)?.name ?? staffId);
    }
    return d.actor[actor] ?? actor;
  };
  const v = inq.visualizer;
  const share = internalPath(v?.shareUrl ?? null);
  const sourcePage = internalPath(inq.sourcePage);
  const name = inq.customer.name.trim();

  return (
    <article className="ad-inquiry" aria-labelledby="sinq-title">
      <nav aria-label="Път" className="ad-crumbs">
        <Link href={siteInquiriesBase} className="ad-link">← {d.back}</Link>
      </nav>
      <header className="ad-head ad-inquiry-head">
        <div>
          <h1 id="sinq-title" className="ad-title">{d.title} <span data-inquiry-number>{inq.number}</span></h1>
          <p className="ad-meta">
            <span className="ad-chip">{siteSourceLabel[inq.source]}</span>
            <SiteStatusBadge status={inq.status} />
            <span className="ad-muted">{showTime(inq.createdAt)}</span>
          </p>
          {overdue && <p className="ad-late ad-late-block">{d.overdue(hours)}</p>}
        </div>
      </header>

      <div className="ad-inquiry-grid">
        <section className="ad-card ad-col-contact" aria-labelledby="sh-contact">
          <h2 id="sh-contact" className="ad-h2">{d.contact}</h2>
          <dl className="ad-dl">
            <dt>{d.name}</dt>
            {/* написано от клиента: само текст */}
            <dd data-customer-name>{name || <span className="ad-muted">{d.none}</span>}</dd>
            <dt>{d.phone}</dt>
            <dd>{inq.customer.phone ? <a href={`tel:${inq.customer.phone}`} className="ad-link">{inq.customer.phone}</a> : <span className="ad-muted">{d.none}</span>}</dd>
            <dt>{d.email}</dt>
            <dd>{inq.customer.email ? <a href={`mailto:${inq.customer.email}`} className="ad-link">{inq.customer.email}</a> : <span className="ad-muted">{d.none}</span>}</dd>
            <dt>{d.preferred}</dt>
            <dd>{d.preferredLabel[inq.customer.preferredContact]}</dd>
            {inq.source === "callback" && (
              <>
                <dt>{d.callbackTime}</dt>
                <dd data-callback-time>{inq.preferredTime ? siteCallbackTimeLabel[inq.preferredTime] : d.callbackAnyTime}</dd>
              </>
            )}
            {inq.source === "sample_check" && (
              <>
                <dt>{d.visitDate}</dt>
                <dd data-visit-date>{inq.visitDate ? inq.visitDate.split("-").reverse().join(".") : d.visitAnyDay}</dd>
              </>
            )}
            <dt>{d.source}</dt>
            <dd>
              {siteSourceLabel[inq.source]}
              <span className="ad-muted ad-small"> {sourcePage ?? ""}</span>
              {inq.pro && <span className="ad-small"> · {d.pro}</span>}
            </dd>
            <dt>{d.received}</dt>
            <dd>{showTime(inq.createdAt)}</dd>
            <dt>{d.number}</dt>
            <dd className="ad-code">{inq.number}</dd>
          </dl>
          <p className="ad-hint">{d.numberNote}</p>
          {inq.source === "sample_check" && <p className="ad-hint" data-sample-note>{d.sampleNote}</p>}

          <h3 className="ad-h3" id="sh-message">{d.message}</h3>
          <p className="ad-hint">{d.messageNote}</p>
          {/* Текстът на клиента е данни: показва се като обикновен текст (React го екранира), без HTML и без връзки */}
          {inq.message ? (
            <CustomerText text={inq.message} labelledBy="sh-message" />
          ) : (
            <p className="ad-muted">{d.noMessage}</p>
          )}

          <h3 className="ad-h3">{d.consent}</h3>
          <dl className="ad-dl ad-dl-tight">
            <dt>{d.consent}</dt>
            <dd>{d.consentGiven}</dd>
            <dt>{d.consentVersion}</dt>
            <dd className="ad-code">{inq.consent.policyVersion}</dd>
            <dt>{d.consentAt}</dt>
            <dd>{showTime(inq.consent.timestamp)}</dd>
          </dl>
        </section>

        <section className="ad-card ad-col-products" aria-labelledby="sh-products">
          <h2 id="sh-products" className="ad-h2">{d.products}</h2>
          {inq.items.length === 0 ? (
            <p className="ad-muted">{d.noProducts}</p>
          ) : (
            itemGroups.map((group) => (
              <div key={group.room ?? "none"} className="ad-room" data-inquiry-room={byRoom ? (group.room ?? "none") : undefined}>
                {byRoom && <h3 className="ad-h3">{group.room ? roomLabel(group.room) : d.noRoom}</h3>}
                <ul className="ad-items">
              {group.items.map((item, i) => {
                const href = item.verified ? linkOf(item.productCode) : null;
                return (
                  <li key={`${item.productCode ?? "x"}-${i}`} className="ad-item">
                    <p className="ad-item-name">
                      {item.name}
                      {!item.verified && <span className="ad-soon">{d.unverified}</span>}
                    </p>
                    <dl className="ad-item-facts">
                      <div>
                        <dt>{d.code}</dt>
                        <dd className="ad-code">{item.productCode ?? d.noCode}</dd>
                      </div>
                      {item.quantity !== undefined && (
                        <div>
                          <dt>{d.quantity}</dt>
                          <dd>{item.quantity}{item.unit === "m2" ? " м²" : ""}</dd>
                        </div>
                      )}
                      {item.surface && (
                        <div>
                          <dt>{d.surface}</dt>
                          <dd>{surfaceLabelAdmin[item.surface] ?? item.surface}</dd>
                        </div>
                      )}
                    </dl>
                    {href && (
                      <a href={href} target="_blank" rel="noopener" className="ad-link ad-small">{d.openPublic}</a>
                    )}
                    {item.doorConfig && (
                      <div className="ad-door" data-door-config>
                        <h4 className="ad-h3">{d.door.title}</h4>
                        <dl className="ad-door-lines">
                          {item.doorConfig.lines.map((line, n) => (
                            <div key={n}>
                              <dt>{line.label}</dt>
                              <dd>
                                {line.value}
                                {line.note && <span className="ad-soon">{line.note}</span>}
                                {(line.code || line.mfr) && (
                                  <span className="ad-code ad-door-code">{[line.code ? `${d.door.code} ${line.code}` : "", line.mfr ?? ""].filter(Boolean).join(" · ")}</span>
                                )}
                              </dd>
                            </div>
                          ))}
                          {item.doorConfig.codes?.length ? (
                            <div>
                              <dt>{d.door.codes}</dt>
                              <dd>
                                {item.doorConfig.codes.map((c) => (
                                  <span key={c.code} className="ad-code ad-door-code">{c.label}: {c.code}</span>
                                ))}
                              </dd>
                            </div>
                          ) : null}
                        </dl>
                        <p className="ad-hint">
                          {d.door.priceShown[item.doorConfig.priceShown]}
                          {item.doorConfig.demoData ? ` ${d.door.demo}` : ""}
                        </p>
                        <a href={`${DOOR_CONFIGURATOR_PATH}?${item.doorConfig.share}`} target="_blank" rel="noopener" className="ad-link ad-small">{d.door.open}</a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
              </div>
            ))
          )}
          {inq.areaM2 !== undefined && (
            <dl className="ad-dl ad-dl-tight">
              <dt>{d.area}</dt>
              <dd>{inq.areaM2} м²</dd>
            </dl>
          )}

          {v && (
            <>
              <h2 className="ad-h2">{d.room}</h2>
              <dl className="ad-dl ad-dl-tight">
                <dt>{d.roomLabel}</dt>
                {/* както го е видял клиентът: само текст */}
                <dd>{v.roomType.label}</dd>
                <dt>{d.roomId}</dt>
                <dd className="ad-code">{v.savedRoomId}</dd>
                <dt>{d.roomShare}</dt>
                <dd>{share ? <a href={share} target="_blank" rel="noopener" className="ad-link">{d.roomShareOpen}</a> : <span className="ad-muted">{d.roomShareNone}</span>}</dd>
                <dt>{d.roomPictures}</dt>
                <dd>{v.picturesAttached}</dd>
                {Object.entries(v.productCodesBySurface).map(([surface, codes]) => (
                  <Fragment key={surface}>
                    <dt>{surfaceLabelAdmin[surface] ?? surface}</dt>
                    <dd className="ad-code">{(codes ?? []).join(", ")}</dd>
                  </Fragment>
                ))}
              </dl>
            </>
          )}
        </section>

        <section className="ad-card ad-col-work" aria-labelledby="sh-owner">
          <h2 id="sh-owner" className="ad-h2">{d.owner}</h2>
          <dl className="ad-dl ad-dl-tight">
            <dt>{d.assignee}</dt>
            <dd data-assignee={assigneeId ?? ""}>{assigneeId ? staffName(assigneeId) : <span className="ad-muted">{d.nobody}</span>}</dd>
            <dt>{d.target}</dt>
            <dd data-target={target.state} className={target.state === "overdue" ? "ad-alert-text" : undefined}>
              {target.state === "pending" && d.targetState.pending(showTime(target.dueAt))}
              {target.state === "overdue" && d.targetState.overdue(showTime(target.dueAt))}
              {target.state === "met" && d.targetState.met(showTime(target.respondedAt!))}
              {target.state === "late" && d.targetState.late(showTime(target.respondedAt!), showTime(target.dueAt))}
            </dd>
          </dl>
          <p className="ad-hint">{d.targetNote(hours)}</p>
          {canWork && !assigneeId && isActiveStatus(inq.status) && <SiteClaimButton inquiryId={inq.id} />}
          {canWork && <SiteAssigneeForm inquiryId={inq.id} current={assigneeId} workers={workers} />}

          <h2 id="sh-work" className="ad-h2">{d.work}</h2>
          {!canWork ? (
            <p className="ad-muted">{d.readOnly}</p>
          ) : options.length === 0 ? (
            <p className="ad-muted">{d.final}</p>
          ) : (
            <>
              <p className="ad-hint">{d.workLead}</p>
              <SiteStatusForm inquiryId={inq.id} options={options} hasOffer={!!inq.agentRefs.bizzioOfferNumber} />
            </>
          )}

          <h2 className="ad-h2">{d.agentRefs}</h2>
          <dl className="ad-dl ad-dl-tight">
            <dt>{d.offer}</dt>
            <dd data-offer-number>{inq.agentRefs.bizzioOfferNumber ? <span className="ad-code">{inq.agentRefs.bizzioOfferNumber}</span> : <span className="ad-muted">{d.noOffer}</span>}</dd>
            <dt>{d.id}</dt>
            <dd className="ad-code ad-small">{inq.id}</dd>
          </dl>

          <h2 className="ad-h2" id="sh-notes">{d.notes}</h2>
          <p className="ad-hint">{d.notesLead}</p>
          {(inq.notes ?? []).length === 0 ? (
            <p className="ad-muted" data-notes-empty>{d.noNotes}</p>
          ) : (
            <ol className="ad-notes" data-notes aria-labelledby="sh-notes">
              {/* най-новите първи; текстът е само текст (React го екранира), без връзки и без HTML */}
              {[...(inq.notes ?? [])].reverse().map((note) => (
                <li key={note.id} data-note>
                  <span className="ad-note-text">{note.text}</span>
                  <span className="ad-note-meta">{d.noteBy(staffName(note.authorId), showTime(note.at))}</span>
                </li>
              ))}
            </ol>
          )}
          {canWork && <SiteNoteForm inquiryId={inq.id} />}

          <h2 className="ad-h2">{d.history}</h2>
          <ol className="ad-history" data-status-history>
            {history.map((row, i) =>
              row.kind === "status" ? (
                <li key={`s-${row.at}-${i}`} data-kind="status">
                  <span>
                    {siteStatusLabel[row.h.status]} · {actorName(row.h.actor)}
                  </span>
                  {row.h.note && <span className="ad-small">{row.h.note}</span>}
                  <span className="ad-note-meta">{showTime(row.at)}</span>
                </li>
              ) : (
                <li key={`a-${row.at}-${i}`} data-kind="assign">
                  <span>{assignText(row.a)}</span>
                  <span className="ad-note-meta">{showTime(row.at)}</span>
                </li>
              ),
            )}
          </ol>
        </section>
      </div>

      <section className="ad-card ad-copy" aria-labelledby="sh-mail" data-mail-status>
        <h2 id="sh-mail" className="ad-h2">{mt.title}</h2>
        {mails.length === 0 ? (
          <p className="ad-hint" data-mail-none>{mt.none}</p>
        ) : (
          <dl className="ad-dl ad-dl-tight">
            {(["staff", "customer"] as MailKind[]).map((kind) => {
              const r = mails.find((m) => m.kind === kind);
              if (!r) return null;
              const line = mailLine(r);
              return (
                <Fragment key={kind}>
                  <dt>{mt.kinds[kind]}</dt>
                  <dd data-mail-kind={kind} data-mail-state={r.status} data-mail-reason={r.reason ?? undefined}>
                    {line.ok ? line.text : <span className="ad-badge ad-badge-long">{line.text}</span>}
                    {r.subject?.startsWith(staffMailText.testMark) && <span className="ad-small"> {mt.test}</span>}
                  </dd>
                </Fragment>
              );
            })}
          </dl>
        )}
      </section>

      <section className="ad-card ad-copy" aria-labelledby="sh-copy" data-customer-copy>
        <h2 id="sh-copy" className="ad-h2">{cc.title}</h2>
        <p className="ad-note" data-copy-pending>{cc.pending}</p>
        <p className="ad-hint">{inq.customer.email ? cc.to(inq.customer.email) : cc.noEmail}</p>
        <dl className="ad-dl ad-dl-tight">
          <dt>{cc.subject}</dt>
          <dd data-copy-subject>{copy.subject}</dd>
        </dl>
        <h3 className="ad-h3">{cc.text}</h3>
        {/* шаблонът екранира текста от клиента; тук се показва като обикновен текст */}
        <p className="ad-copy-text" data-copy-text>{copy.text}</p>
        <details className="ad-copy-html">
          <summary>{cc.html}</summary>
          {/* затворена рамка без скриптове и без достъп до панела; съдържанието е от шаблона, с екраниран текст */}
          <iframe className="ad-copy-frame" title={cc.htmlTitle} sandbox="" srcDoc={copy.html} data-copy-html />
        </details>
      </section>
    </article>
  );
}
