import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { CustomerText } from "@/components/admin/CustomerText";
import { Denied } from "@/components/admin/Denied";
import { SiteStatusBadge } from "@/components/admin/SiteStatusBadge";
import { SiteStatusForm } from "@/components/admin/SiteStatusForm";
import { surfaceLabelAdmin } from "@/content/admin";
import { agentAdminText, siteSourceLabel, siteStatusLabel } from "@/content/admin-agent";
import { showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { publicProductLinks } from "@/lib/admin/site-inquiries/links";
import { siteInquiriesBase } from "@/lib/admin/site-inquiries/params";
import { isOverdueNew, overdueNewHours } from "@/lib/inquiries/admin-list";
import { inquiryStoreOrNull } from "@/lib/inquiries/agent-runtime";
import { allowedTransitions } from "@/lib/inquiries/store";
import type { InquiryActor } from "@/lib/inquiries/types";

export const metadata: Metadata = { title: "Запитване от сайта" };

const d = agentAdminText.detail;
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

  const [staff, linkOf] = await Promise.all([store.staff.list(), publicProductLinks()]);
  const canWork = can(user.role, "inquiries.work");
  const options = allowedTransitions[inq.status];
  const hours = overdueNewHours();
  const overdue = isOverdueNew(inq, new Date(), hours);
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
          <h1 id="sinq-title" className="ad-title">{d.title}</h1>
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
            <dt>{d.source}</dt>
            <dd>
              {siteSourceLabel[inq.source]}
              <span className="ad-muted ad-small"> {sourcePage ?? ""}</span>
              {inq.pro && <span className="ad-small"> · {d.pro}</span>}
            </dd>
            <dt>{d.received}</dt>
            <dd>{showTime(inq.createdAt)}</dd>
          </dl>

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
            <ul className="ad-items">
              {inq.items.map((item, i) => {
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
                  </li>
                );
              })}
            </ul>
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

        <section className="ad-card ad-col-work" aria-labelledby="sh-work">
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

          <h2 className="ad-h2">{d.history}</h2>
          <ol className="ad-history" data-status-history>
            {[...inq.statusHistory].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`}>
                <span>
                  {siteStatusLabel[h.status]} · {actorName(h.actor)}
                </span>
                {h.note && <span className="ad-small">{h.note}</span>}
                <span className="ad-note-meta">{showTime(h.at)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
