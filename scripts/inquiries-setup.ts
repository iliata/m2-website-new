/**
 * Еднократно, след като ключовете са в .env.local (docs/ACCOUNTS.md, стъпка 3):
 *   npm run inquiries:setup            → създава частното хранилище „zapitvania“ в Supabase
 *   npm run inquiries:setup -- --test  → и праща пробно запитване до office@m2-bg.com
 */
import { readFileSync, existsSync } from "node:fs";

for (const line of existsSync(".env.local") ? readFileSync(".env.local", "utf8").split(/\r?\n/) : []) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

async function main() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key || !process.env.BREVO_API_KEY || !process.env.MAIL_FROM) {
    console.error("Липсват ключове в .env.local (docs/ACCOUNTS.md).");
    process.exit(1);
  }
  const { BUCKET, sendInquiry } = await import("../lib/inquiry");
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const r = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers,
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false, file_size_limit: 5_000_000 }),
  });
  const text = await r.text();
  if (r.ok) console.log("✓ хранилището е създадено:", BUCKET);
  else if (/already exists|Duplicate/i.test(text)) console.log("✓ хранилището вече съществува:", BUCKET);
  else throw new Error(`Supabase ${r.status}: ${text}`);

  if (process.argv.includes("--test")) {
    await sendInquiry({
      name: "Проба от сайта",
      phone: "",
      email: "",
      area: "",
      message: "Пробно запитване: изпращането работи. Може да изтриете това писмо.",
      products: [],
      pictures: [],
      pro: false,
      page: "scripts/inquiries-setup.ts",
    });
    console.log("✓ пробното запитване е изпратено");
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
