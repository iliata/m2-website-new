import Link from "next/link";
import { InteriorPage } from "@/components/retail/InteriorPage";

export default function NotFound() {
  return <InteriorPage title="Страницата не е намерена">
    <p>Потърсете продукт по име или разгледайте каталога по категории.</p>
    <div className="m2-filter-list"><Link href="/produkti">Към каталога</Link><Link href="/tarsene">Търсене</Link><Link href="/">Начало</Link></div>
  </InteriorPage>;
}
