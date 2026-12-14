"use client";
import { NavRecover } from "@/components/NavRecover";
import "@/styles/globals.css";
import "@/styles/retail.css";
import "@/styles/polish.css";

/** Грешка извън страницата (в общата рамка): същата предпазна мрежа, със собствени <html> и <body> */
export default function GlobalErrorPage({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="bg">
      <body>
        <NavRecover error={error} />
      </body>
    </html>
  );
}
