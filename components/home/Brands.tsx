import { brands } from "@/content/brands";
import { brandsBlock } from "@/content/home";

/** Марките — само имена, както в макета (истинските партньори от „За нас“). */
export function Brands() {
  return (
    <section data-reveal className="wrap mt-section-brands">
      <p className="lbl mb-5">{brandsBlock.label}</p>
      <ul className="flex flex-wrap gap-x-14 gap-y-3.5 text-brand text-brand-ink max-sm:gap-x-8">
        {brands.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    </section>
  );
}
