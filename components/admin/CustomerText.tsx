/**
 * Текст, написан от клиента (НЕДОВЕРЕН, lib/inquiries/types.ts). Показва се като обикновен текст: React го екранира,
 * няма `dangerouslySetInnerHTML`, няма превръщане на адреси във връзки и няма форматиране. Новите редове се пазят
 * със стил (`white-space: pre-wrap`), не с HTML.
 */
export function CustomerText({ text, labelledBy }: { text: string; labelledBy?: string }) {
  return (
    <p className="ad-message ad-customer-text" data-customer-text aria-labelledby={labelledBy}>
      {text}
    </p>
  );
}
