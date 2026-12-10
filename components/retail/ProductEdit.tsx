import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import { EditorialImage } from "@/components/retail/EditorialImage";
import { variantName } from "@/lib/catalog/query";
import { amountText, priceOrAsk, promoOf } from "@/lib/catalog/price";
import { catalogText } from "@/content/catalog";
import { type CategoryTree, seriesHref } from "@/lib/catalog/routes";
import type { Pick } from "@/lib/catalog/showcase";

export function ProductEdit({ picks, tree }: { picks: Pick[]; tree: CategoryTree }) {
  return (
    <div className="m2-edit-grid">
      {picks.map(({ series, variant }) => (
        <Link prefetch={false} key={variant.id} href={seriesHref(series, tree, variant)} className="m2-edit-item">
          <div className="m2-edit-photo">
            {variant.images[0] && <EditorialImage src={variant.images[0]} alt="" sizes="(max-width: 680px) 46vw, 24vw" />}
            {promoOf(variant) && <span className="m2-offer-mark">{catalogText.tags.promo}</span>}
          </div>
          <div className="m2-edit-detail">
            <div>
              <p className="m2-kicker">{tree.root(series.categoryId)?.name ?? series.brand}</p>
              <h3>{variantName(series, variant)}</h3>
              <p className="m2-edit-price">
                {priceOrAsk(variant.price)}
                {promoOf(variant) && <del><span className="sr-only">{catalogText.oldPrice} </span>{amountText(variant.oldPrice!)}</del>}
              </p>
            </div>
            <ArrowIcon />
          </div>
        </Link>
      ))}
    </div>
  );
}
