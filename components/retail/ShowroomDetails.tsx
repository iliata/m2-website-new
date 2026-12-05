import Link from "next/link";
import { site } from "@/content/site";

export function ShowroomDetails() {
  return (
    <div className="m2-destination">
      <div>
        <h2>Шоурум в София</h2>
        <p>Разгледайте цветовете и текстурите на живо. Ако носите снимка на стаята или сте запазили продукти, можем да ги обсъдим на място.</p>
        <p><strong>{site.showroom.address}</strong></p>
        <a className="btn btn-p" href={site.showroom.mapUrl}>Упътване до шоурума</a>
        <a className="btn btn-o" href={site.phone.href}>Обадете се</a>
      </div>
      <aside aria-label="Работно време и връзка">
        <h2>Работно време</h2>
        <dl>{site.showroom.hours.map(({ days, time }) => <div key={days}><dt>{days}</dt><dd>{time}</dd></div>)}</dl>
        <p><a className="m2-text-link" href={site.phone.href}>{site.phone.display}</a></p>
        <Link className="m2-text-link" href="/zapitvane">Изпратете запитване</Link>
      </aside>
    </div>
  );
}
