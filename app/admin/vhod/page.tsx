import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { adminText, roleLabel } from "@/content/admin";
import { signInAs } from "@/lib/admin/actions";
import { getAuthProvider } from "@/lib/admin/auth";
import { accessLogoutPath } from "@/lib/admin/auth/access";
import { getStore } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Вход" };

const t = adminText.signIn;

export default async function SignInPage() {
  const auth = getAuthProvider();
  if (!auth) notFound();
  if (auth.kind === "access") {
    // при Access няма избор на служител: който стигне дотук, не е служител (служителят влиза направо в панела)
    if (await auth.currentUser()) redirect("/admin");
    return (
      <main id="main" className="ad-signin">
        <div className="ad-signin-card">
          <p className="ad-brand">
            <span className="ad-logo" aria-hidden="true">m²</span>
            {adminText.brand}
          </p>
          <h1 className="ad-title">{t.noAccessTitle}</h1>
          <p className="ad-muted">{t.noAccessLead}</p>
          <a className="ad-link-btn" href={accessLogoutPath}>
            {t.noAccessSignOut}
          </a>
        </div>
      </main>
    );
  }
  const staff = (await getStore().staff.list()).filter((s) => s.active);
  return (
    <main id="main" className="ad-signin">
      <div className="ad-signin-card">
        <p className="ad-brand">
          <span className="ad-logo" aria-hidden="true">m²</span>
          {adminText.brand}
          <span className="ad-badge">{adminText.localBadge}</span>
        </p>
        <h1 className="ad-title">{t.title}</h1>
        <p className="ad-muted">{t.lead}</p>
        {staff.length === 0 ? (
          <p className="ad-empty">
            Няма тестови служители. Пуснете <code>npm run admin:seed</code> и презаредете страницата.
          </p>
        ) : (
          <ul className="ad-signin-list">
            {staff.map((s) => (
              <li key={s.id}>
                <form action={signInAs}>
                  <input type="hidden" name="userId" value={s.id} />
                  <button className="ad-signin-user" type="submit">
                    <span>{t.button(s.name)}</span>
                    <span className="ad-muted">{roleLabel[s.role]}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <p className="ad-note">{t.note}</p>
      </div>
    </main>
  );
}
