import Link from "next/link";
import { adminText } from "@/content/admin";

/** Отказ от сървъра: страницата не зарежда данни и не показва нищо от раздела */
export function Denied() {
  const t = adminText.denied;
  return (
    <section className="ad-denied" aria-labelledby="denied-title">
      <h1 id="denied-title" className="ad-title">{t.title}</h1>
      <p className="ad-muted">{t.body}</p>
      <Link href="/admin" className="ad-btn ad-btn-quiet">
        {t.back}
      </Link>
    </section>
  );
}
