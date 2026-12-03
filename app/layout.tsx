import type { Metadata } from "next";
import { Onest } from "next/font/google";
import "@/styles/globals.css";

const onest = Onest({
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-onest",
  display: "swap",
});

export const metadata: Metadata = {
  title: "М2 Флорингс",
  description: "Подове, стени, врати, баня и решения за навън. Шоурум в София, бул. Симеоновско шосе 120.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg" className={onest.variable}>
      <body>{children}</body>
    </html>
  );
}
